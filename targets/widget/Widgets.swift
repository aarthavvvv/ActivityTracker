import WidgetKit
import SwiftUI

// MARK: - Timeline

struct TempoEntry: TimelineEntry {
  let date: Date
  let snapshot: WidgetSnapshot?
}

/// One entry now and one at each of the next 7 midnights, so the widgets roll over to a new day
/// even if the app isn't opened. The app also reloads the widgets whenever data changes.
struct TempoProvider: TimelineProvider {
  func placeholder(in context: Context) -> TempoEntry { TempoEntry(date: Date(), snapshot: nil) }

  func getSnapshot(in context: Context, completion: @escaping (TempoEntry) -> Void) {
    completion(TempoEntry(date: Date(), snapshot: WidgetSnapshot.load()))
  }

  func getTimeline(in context: Context, completion: @escaping (Timeline<TempoEntry>) -> Void) {
    let snap = WidgetSnapshot.load()
    let now = Date()
    var entries = [TempoEntry(date: now, snapshot: snap)]
    var midnight = Calendar.current.startOfDay(for: now)
    for _ in 0..<7 {
      guard let next = Calendar.current.date(byAdding: .day, value: 1, to: midnight) else { break }
      midnight = next
      entries.append(TempoEntry(date: next, snapshot: snap))
    }
    completion(Timeline(entries: entries, policy: .atEnd))
  }
}

// MARK: - Heatmap (Home Screen, medium)

struct HeatmapView: View {
  let entry: TempoEntry

  private struct Row: Identifiable {
    let id: String
    let symbol: String
    let tint: Color
    let value: (WidgetDay?) -> Double?
    let nonprod: Bool
  }

  private let rows: [Row] = [
    Row(id: "gym", symbol: "dumbbell.fill", tint: Palette.gym, value: { $0?.gym }, nonprod: false),
    Row(id: "nonprod", symbol: "cup.and.saucer.fill", tint: Palette.np, value: { $0?.nonprod }, nonprod: true),
    Row(id: "acad", symbol: "book.fill", tint: Palette.acad, value: { $0?.acad }, nonprod: false),
    Row(id: "dsa", symbol: "chevron.left.forwardslash.chevron.right", tint: Palette.dsa, value: { $0?.dsa }, nonprod: false),
  ]

  var body: some View {
    let week = lastWeek(endingOn: entry.date)
    let days = week.map { entry.snapshot?.day(dayKey($0)) }
    let todayKey = dayKey(entry.date)

    VStack(spacing: 4) {
      ForEach(rows) { row in
        HStack(spacing: 4) {
          Image(systemName: row.symbol)
            .font(.system(size: 10, weight: .semibold))
            .foregroundStyle(row.tint)
            .frame(width: 18)
          ForEach(0..<7, id: \.self) { i in
            RoundedRectangle(cornerRadius: 4, style: .continuous)
              .fill(row.nonprod ? Palette.nonprod(row.value(days[i])) : Palette.heat(row.value(days[i])))
          }
        }
      }
      HStack(spacing: 4) {
        Image(systemName: "calendar")
          .font(.system(size: 11, weight: .semibold))
          .foregroundStyle(.white)
          .frame(width: 18)
        ForEach(0..<7, id: \.self) { i in
          RoundedRectangle(cornerRadius: 5, style: .continuous)
            .fill(Palette.heat(days[i]?.day))
        }
      }
      HStack(spacing: 4) {
        Color.clear.frame(width: 18, height: 1)
        ForEach(0..<7, id: \.self) { i in
          Text(weekdayLetter(week[i]))
            .font(.system(size: 9, weight: dayKey(week[i]) == todayKey ? .bold : .regular))
            .foregroundStyle(dayKey(week[i]) == todayKey ? Color.white : Color.gray)
            .frame(maxWidth: .infinity)
        }
      }
    }
    .widgetURL(URL(string: "tempo://totals"))
  }
}

struct HeatmapWidget: Widget {
  let kind = "TempoHeatmap"

  var body: some WidgetConfiguration {
    StaticConfiguration(kind: kind, provider: TempoProvider()) { entry in
      HeatmapView(entry: entry)
        .containerBackground(Color.black, for: .widget)
    }
    .configurationDisplayName("Heatmap")
    .description("Last 7 days")
    .supportedFamilies([.systemMedium])
  }
}

// MARK: - Daily progress (Lock Screen + small Home Screen)

struct DailyProgressView: View {
  let entry: TempoEntry
  @Environment(\.widgetFamily) private var family

  private var today: WidgetDay? { entry.snapshot?.day(dayKey(entry.date)) }
  private var planned: Double { today?.planned ?? 0 }
  private var logged: Double { today?.logged ?? 0 }
  private var fraction: Double { planned > 0 ? min(1, logged / planned) : 0 }
  private var percent: Int { planned > 0 ? Int((logged / planned * 100).rounded()) : 0 }

  var body: some View {
    Group {
      switch family {
      case .accessoryRectangular:
        VStack(alignment: .leading, spacing: 4) {
          HStack(alignment: .firstTextBaseline, spacing: 2) {
            Text(hours(logged)).font(.system(size: 22, weight: .semibold, design: .rounded))
            Text("/ \(hours(planned))h").font(.system(size: 13, weight: .medium)).foregroundStyle(.secondary)
            Spacer(minLength: 4)
            Text("\(percent)%").font(.system(size: 13, weight: .semibold))
          }
          Gauge(value: fraction) { EmptyView() }
            .gaugeStyle(.accessoryLinearCapacity)
        }
      case .accessoryCircular:
        Gauge(value: fraction) {
          Image(systemName: "chart.bar.fill")
        } currentValueLabel: {
          Text("\(percent)")
        }
        .gaugeStyle(.accessoryCircularCapacity)
      case .accessoryInline:
        Text("\(Image(systemName: "chart.bar.fill")) \(hours(logged)) / \(hours(planned))h · \(percent)%")
      default:
        SmallRing(logged: logged, planned: planned, fraction: fraction, percent: percent)
      }
    }
    .widgetURL(URL(string: "tempo://day"))
  }
}

private struct SmallRing: View {
  let logged: Double
  let planned: Double
  let fraction: Double
  let percent: Int

  var body: some View {
    VStack(alignment: .leading, spacing: 6) {
      ZStack {
        Circle().stroke(Color.white.opacity(0.1), lineWidth: 9)
        Circle()
          .trim(from: 0, to: fraction)
          .stroke(
            LinearGradient(colors: [Palette.lime, Palette.limeDeep], startPoint: .topLeading, endPoint: .bottomTrailing),
            style: StrokeStyle(lineWidth: 9, lineCap: .round)
          )
          .rotationEffect(.degrees(-90))
        Text("\(percent)%").font(.system(size: 17, weight: .semibold)).foregroundStyle(.white)
      }
      .frame(width: 74, height: 74)
      Spacer(minLength: 0)
      HStack(alignment: .firstTextBaseline, spacing: 2) {
        Text(hours(logged)).font(.system(size: 26, weight: .light)).foregroundStyle(.white)
        Text("/ \(hours(planned))h").font(.system(size: 12)).foregroundStyle(.gray)
      }
      .lineLimit(1)
      .minimumScaleFactor(0.6)
    }
    .frame(maxWidth: .infinity, alignment: .leading)
  }
}

struct ProgressWidget: Widget {
  let kind = "TempoProgress"

  var body: some WidgetConfiguration {
    StaticConfiguration(kind: kind, provider: TempoProvider()) { entry in
      DailyProgressView(entry: entry)
        .containerBackground(for: .widget) { Color.black }
    }
    .configurationDisplayName("Daily progress")
    .description("Today's logged vs planned time")
    .supportedFamilies([.accessoryRectangular, .accessoryCircular, .accessoryInline, .systemSmall])
  }
}

// MARK: - Bundle

@main
struct TempoWidgets: WidgetBundle {
  var body: some Widget {
    HeatmapWidget()
    ProgressWidget()
  }
}
