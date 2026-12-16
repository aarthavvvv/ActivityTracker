import Foundation
import SwiftUI

/// App Group shared with the app. AltStore appends the Apple ID's team ID to the group and
/// writes the real identifier into Info.plist ("ALTAppGroups"), so prefer that when present.
enum TempoAppGroup {
  static let base = "group.com.aarthav.tempo"

  static var id: String {
    if let groups = Bundle.main.object(forInfoDictionaryKey: "ALTAppGroups") as? [String],
       let match = groups.first(where: { $0.hasPrefix(base) }) {
      return match
    }
    return base
  }
}

/// Mirrors `WidgetDay` / `WidgetSnapshot` in src/logic.ts.
struct WidgetDay: Codable {
  let d: String
  let gym: Double?
  let nonprod: Double?
  let acad: Double?
  let dsa: Double?
  let day: Double?
  let planned: Double
  let logged: Double
}

struct WidgetSnapshot: Codable {
  let v: Int
  let generated: String
  let days: [WidgetDay]

  static func load() -> WidgetSnapshot? {
    guard let json = UserDefaults(suiteName: TempoAppGroup.id)?.string(forKey: "snapshot"),
          let data = json.data(using: .utf8) else { return nil }
    return try? JSONDecoder().decode(WidgetSnapshot.self, from: data)
  }

  func day(_ key: String) -> WidgetDay? { days.first { $0.d == key } }
}

// MARK: - Dates

func dayKey(_ date: Date) -> String {
  let c = Calendar.current.dateComponents([.year, .month, .day], from: date)
  return String(format: "%04d-%02d-%02d", c.year ?? 0, c.month ?? 0, c.day ?? 0)
}

/// The last 7 days ending on `date`, oldest first.
func lastWeek(endingOn date: Date) -> [Date] {
  let start = Calendar.current.startOfDay(for: date)
  return (0..<7).reversed().compactMap { Calendar.current.date(byAdding: .day, value: -$0, to: start) }
}

func weekdayLetter(_ date: Date) -> String {
  ["S", "M", "T", "W", "T", "F", "S"][Calendar.current.component(.weekday, from: date) - 1]
}

/// 270 -> "4.5", 395 -> "6.58" (matches the app's big numbers).
func hours(_ minutes: Double) -> String {
  let h = minutes / 60
  let d: Double = h < 10 ? 100 : h < 100 ? 10 : 1
  let r = (h * d).rounded() / d
  return r == r.rounded() ? String(Int(r)) : String(r)
}

// MARK: - Colours (same scales as src/theme.ts)

private func rgb(_ hex: UInt32) -> (Double, Double, Double) {
  (Double((hex >> 16) & 0xFF) / 255, Double((hex >> 8) & 0xFF) / 255, Double(hex & 0xFF) / 255)
}

private func scale(_ stops: [UInt32], _ t: Double) -> Color {
  let x = max(0, min(1, t)) * Double(stops.count - 1)
  let i = min(stops.count - 2, Int(x))
  let f = x - Double(i)
  let a = rgb(stops[i]), b = rgb(stops[i + 1])
  return Color(red: a.0 + (b.0 - a.0) * f, green: a.1 + (b.1 - a.1) * f, blue: a.2 + (b.2 - a.2) * f)
}

enum Palette {
  static let empty = Color(red: 0x14 / 255, green: 0x14 / 255, blue: 0x17 / 255)
  static let lime = Color(red: 0xC9 / 255, green: 0xF7 / 255, blue: 0x6B / 255)
  static let limeDeep = Color(red: 0x7F / 255, green: 0xDB / 255, blue: 0x5A / 255)

  /// red (little done) -> orange -> yellow (all done)
  static func heat(_ r: Double?) -> Color { r.map { scale([0xE8264F, 0xFF7A2F, 0xFFE24A], $0) } ?? empty }
  /// NONPROD's own violet scale
  static func nonprod(_ r: Double?) -> Color { r.map { scale([0x2B2140, 0x7B4FD6, 0xC9A2FF], $0) } ?? empty }

  static let gym = Color(red: 0x7D / 255, green: 0xE3 / 255, blue: 0x9A / 255)
  static let np = Color(red: 0xFF / 255, green: 0x8A / 255, blue: 0xC6 / 255)
  static let acad = Color(red: 0xFF / 255, green: 0xC4 / 255, blue: 0x6B / 255)
  static let dsa = Color(red: 0x78 / 255, green: 0xB4 / 255, blue: 0xFF / 255)
}
