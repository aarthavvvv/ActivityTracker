import React, { useMemo } from 'react';
import { Pressable, Text, View, useWindowDimensions } from 'react-native';
import { useStore } from '../store';
import { addDays, datesBetween, firstLogDate, fmtHours, fmtMonthDay, goalRows, hoursNum, heatDay, HeatCell, weekdayIndex, findTarget } from '../logic';
import { C, heatColor, nonprodColor, HEAT_EMPTY } from '../theme';
import { Badge, BigNum, Card, Empty, Icon, Ring, Screen, TopRow, s } from '../ui';
import { AcadTile, GoalGrid } from './DayScreen';

const h = hoursNum;

export function TotalsScreen({ onOpenDay }: { onOpenDay: (d: string) => void }) {
  const { state, today } = useStore();
  const start = firstLogDate(state);
  const dates = useMemo(() => (start ? datesBetween(start, today) : []), [start, today]);
  const rows = useMemo(() => goalRows(state, dates), [state, dates]);
  const planned = rows.reduce((a, r) => a + r.planned, 0);
  const logged = rows.reduce((a, r) => a + r.logged, 0);

  const week = useMemo(() => {
    const days = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6)); // oldest on the left
    return days.map((d) => ({ date: d, before: !start || d < start, ...heatDay(state, d) }));
  }, [state, start, today]);

  return (
    <Screen>
      <TopRow title="Totals" sub={start ? `${fmtMonthDay(start)} – ${fmtMonthDay(today, false)}` : undefined} />

      {!start ? (
        <Card><Empty icon="chart-arc" /></Card>
      ) : (
        <>
          <Card style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 22 }}>
            <View style={{ flex: 1 }}>
              <BigNum value={h(logged)} unit={`/ ${fmtHours(planned)}`} size={52} />
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 8 }}>
                <Icon name="calendar-month-outline" size={16} color={C.accent} />
                <Text style={{ color: C.text, fontSize: 14 }}>{dates.length}<Text style={s.muted}> d</Text></Text>
              </View>
            </View>
            <Ring value={planned ? logged / planned : 0} label={`${planned ? Math.round((logged / planned) * 100) : 0}%`} />
          </Card>

          <Card>
            <HeatGrid week={week} today={today} onOpenDay={onOpenDay} />
          </Card>

          <GoalGrid rows={rows} />
        </>
      )}
    </Screen>
  );
}

const LETTERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
const ROWS: { id: string; nonprod?: boolean }[] = [{ id: 'gym' }, { id: 'nonprod', nonprod: true }, { id: 'acad' }, { id: 'dsa' }];

function HeatGrid({ week, today, onOpenDay }: {
  week: { date: string; before: boolean; rows: Record<string, HeatCell>; day: HeatCell }[];
  today: string;
  onOpenDay: (d: string) => void;
}) {
  const { state } = useStore();
  const { width } = useWindowDimensions();
  const gap = 6;
  const label = 30;
  const size = (width - 32 - 36 - label - gap * 7) / 7;

  const color = (c: HeatCell, before: boolean, np?: boolean) =>
    before || c.ratio === null ? HEAT_EMPTY : np ? nonprodColor(c.ratio) : heatColor(c.ratio);

  const Row = ({ icon, tintColor, pick, np, big }: { icon: string; tintColor: string; pick: (w: (typeof week)[number]) => HeatCell; np?: boolean; big?: boolean }) => (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap }}>
      <View style={{ width: label, alignItems: 'center' }}>
        {big ? <Icon name={icon} size={20} color={tintColor} /> : <Badge icon={icon} color={tintColor} size={26} />}
      </View>
      {week.map((w) => (
        <Pressable key={w.date} disabled={w.before} onPress={() => onOpenDay(w.date)}
          style={{ width: size, height: big ? size * 1.1 : size * 0.78, borderRadius: 10, backgroundColor: color(pick(w), w.before, np) }} />
      ))}
    </View>
  );

  return (
    <View style={{ gap }}>
      {ROWS.map((r) => {
        const t = findTarget(state, r.id);
        if (!t) return null;
        return <Row key={r.id} icon={t.icon} tintColor={t.color} np={r.nonprod} pick={(w) => w.rows[r.id]} />;
      })}
      <View style={{ height: 4 }} />
      <Row icon="calendar-check-outline" tintColor={C.text} pick={(w) => w.day} big />
      <View style={{ flexDirection: 'row', gap, marginTop: 2 }}>
        <View style={{ width: label }} />
        {week.map((w) => (
          <Text key={w.date} style={{ width: size, textAlign: 'center', fontSize: 12, fontWeight: w.date === today ? '700' : '400', color: w.date === today ? C.text : C.muted }}>
            {LETTERS[weekdayIndex(w.date)]}
          </Text>
        ))}
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8 }}>
        <View style={{ width: label }} />
        <View style={{ flex: 1, height: 6, borderRadius: 3, flexDirection: 'row', overflow: 'hidden' }}>
          {Array.from({ length: 24 }, (_, i) => <View key={i} style={{ flex: 1, backgroundColor: heatColor(i / 23) }} />)}
        </View>
      </View>
    </View>
  );
}
