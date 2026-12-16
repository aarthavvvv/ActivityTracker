import React, { useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useStore } from '../store';
import {
  addDays, blocksForDate, findTarget, fmtDate, fmtDur, fmtHours, fmtTime, goalRows, GoalRow, ID,
  presetIdForDate, Log, overlaps, hoursNum,
} from '../logic';
import { C, G, STATUS_G, grad, tint } from '../theme';
import { Badge, BigNum, Card, Empty, GBar, Icon, Ring, RoundBtn, Screen, TopRow, s } from '../ui';
import { CalendarSheet, LogSheet, PresetPickerSheet } from '../sheets';
import { runExport } from '../backup';

const h = hoursNum;

export function GoalTile({ row }: { row: GoalRow }) {
  const value = row.planned ? row.logged / row.planned : row.logged ? 1 : 0;
  return (
    <Card style={{ flex: 1, padding: 16, marginBottom: 0 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Badge icon={row.icon} color={row.color} size={30} />
        <Text style={s.name} numberOfLines={1}>{row.name}</Text>
      </View>
      <View style={{ marginTop: 12, marginBottom: 10 }}>
        <BigNum value={h(row.logged)} unit={`/ ${fmtHours(row.planned)}`} size={34} />
      </View>
      <GBar value={value} colors={STATUS_G[row.status]} />
    </Card>
  );
}

export function AcadTile({ row }: { row: GoalRow }) {
  return (
    <Card>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Badge icon={row.icon} color={row.color} size={30} />
        <Text style={[s.name, { flex: 1 }]}>{row.name}</Text>
        <BigNum value={h(row.logged)} unit={`/ ${fmtHours(row.planned)}`} size={28} />
      </View>
      <View style={{ marginTop: 12 }}>
        <GBar value={row.planned ? row.logged / row.planned : row.logged ? 1 : 0} colors={STATUS_G[row.status]} />
      </View>
      {row.children.length ? (
        <View style={{ marginTop: 14, gap: 10 }}>
          {row.children.map((c) => (
            <View key={c.id} style={{ gap: 6 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Text style={s.muted}>{c.name}</Text>
                <Text style={s.muted}>{fmtHours(c.logged)} / {fmtHours(c.planned)}</Text>
              </View>
              <GBar value={c.planned ? c.logged / c.planned : c.logged ? 1 : 0} colors={STATUS_G[c.status]} height={4} />
            </View>
          ))}
        </View>
      ) : null}
    </Card>
  );
}

export function GoalGrid({ rows }: { rows: GoalRow[] }) {
  const plain = rows.filter((r) => !r.children.length);
  const acad = rows.filter((r) => r.children.length);
  const pairs: GoalRow[][] = [];
  for (let i = 0; i < plain.length; i += 2) pairs.push(plain.slice(i, i + 2));
  return (
    <>
      {pairs.map((p) => (
        <View key={p[0].id} style={{ flexDirection: 'row', gap: 12, marginBottom: 12 }}>
          {p.map((r) => <GoalTile key={r.id} row={r} />)}
          {p.length === 1 ? <View style={{ flex: 1 }} /> : null}
        </View>
      ))}
      {acad.map((r) => <AcadTile key={r.id} row={r} />)}
    </>
  );
}

type Item = { kind: 'plan' | 'log'; id: string; targetId: ID; start: number; end: number; log?: Log };

export function DayScreen({ day, setDay, onLogPlanned }: {
  day: string; setDay: (d: string) => void; onLogPlanned: (x: { targetId: ID; date: string; start: number; end: number }) => void;
}) {
  const { state, today, update } = useStore();
  const [calendar, setCalendar] = useState(false);
  const [presetPicker, setPresetPicker] = useState(false);
  const [editing, setEditing] = useState<Log | null>(null);

  const rows = useMemo(() => goalRows(state, [day]), [state, day]);
  const items = useMemo(() => {
    const logs = state.logs.filter((l) => l.date === day);
    const out: Item[] = logs.map((l) => ({ kind: 'log', id: l.id, targetId: l.targetId, start: l.start, end: l.end, log: l }));
    // planned blocks not yet covered by a log of the same activity
    for (const b of blocksForDate(state, day)) {
      const covered = overlaps(logs.filter((l) => l.targetId === b.targetId), b.start, b.end);
      if (!covered) out.push({ kind: 'plan', id: b.id, targetId: b.targetId, start: b.start, end: b.end });
    }
    return out.sort((a, b) => a.start - b.start || (a.kind === 'log' ? -1 : 1));
  }, [state, day]);

  const presetId = presetIdForDate(state, day);
  const presetName = state.presets.find((p) => p.id === presetId)?.name ?? '—';

  const planned = rows.reduce((a, r) => a + r.planned, 0);
  const logged = rows.reduce((a, r) => a + r.logged, 0);
  const reached = rows.filter((r) => r.planned > 0 && r.logged >= r.planned).length;
  const goals = rows.filter((r) => r.planned > 0).length;

  const title = day === today ? 'Today' : day === addDays(today, -1) ? 'Yesterday' : day === addDays(today, 1) ? 'Tomorrow' : fmtDate(day);
  const needsBackup = state.logs.length > 0 && (!state.lastExportAt || Date.now() - new Date(state.lastExportAt).getTime() > 7 * 864e5);

  return (
    <Screen>
      <TopRow
        title={title}
        onTitlePress={() => setCalendar(true)}
        sub={
          <Pressable onPress={() => setPresetPicker(true)} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            <Text style={s.muted}>{title !== fmtDate(day) ? fmtDate(day) + '  ·  ' : ''}{presetName}</Text>
            <Icon name="chevron-down" size={16} color={C.muted} />
          </Pressable>
        }
        right={
          <>
            {needsBackup ? (
              <RoundBtn icon="shield-alert-outline" gradient={G.under} onPress={() =>
                runExport(state, () => update((st) => ({ ...st, lastExportAt: new Date().toISOString() })))
              } />
            ) : null}
            <RoundBtn icon="chevron-left" onPress={() => setDay(addDays(day, -1))} />
            <RoundBtn icon="chevron-right" onPress={() => setDay(addDays(day, 1))} />
          </>
        }
      />

      <Card style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 22 }}>
        <View style={{ flex: 1 }}>
          <BigNum value={h(logged)} unit={`/ ${fmtHours(planned)}`} size={56} />
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 8 }}>
            <Icon name="check-circle-outline" size={16} color={C.accent} />
            <Text style={{ color: C.text, fontSize: 14 }}>{reached}<Text style={s.muted}> / {goals}</Text></Text>
          </View>
        </View>
        <Ring value={planned ? logged / planned : 0} label={`${planned ? Math.round((logged / planned) * 100) : 0}%`} />
      </Card>

      <GoalGrid rows={rows} />

      <Card style={{ paddingVertical: 8 }}>
        {items.length === 0 ? <Empty icon="timeline-clock-outline" /> : items.map((it) => {
          const t = findTarget(state, it.targetId);
          const color = t?.color ?? C.muted;
          const isLog = it.kind === 'log';
          return (
            <Pressable
              key={it.kind + it.id}
              onPress={() => (isLog ? setEditing(it.log!) : onLogPlanned({ targetId: it.targetId, date: day, start: it.start, end: it.end }))}
              style={[s.row, { opacity: isLog ? 1 : 0.55 }]}
            >
              {isLog ? (
                <LinearGradient colors={grad(color)} start={{ x: 0, y: 0 }} end={{ x: 0, y: 1 }} style={{ width: 4, alignSelf: 'stretch', borderRadius: 2 }} />
              ) : (
                <View style={{ width: 4, alignSelf: 'stretch', borderRadius: 2, borderWidth: 1, borderColor: tint(color, 0.7), borderStyle: 'dashed' }} />
              )}
              <Badge icon={t?.icon ?? 'help'} color={color} size={34} />
              <View style={{ flex: 1 }}>
                <Text style={s.name}>{t ? (t.kind === 'course' ? `${t.name} · ACAD` : t.name) : '—'}</Text>
                <Text style={s.muted}>{fmtTime(it.start)} – {fmtTime(it.end)}</Text>
              </View>
              <Text style={[s.text, { fontWeight: '500' }]}>{fmtDur(it.end - it.start)}</Text>
              {!isLog ? <Icon name="plus-circle-outline" size={18} color={C.muted} /> : null}
            </Pressable>
          );
        })}
      </Card>

      <CalendarSheet visible={calendar} onClose={() => setCalendar(false)} value={day} onPick={setDay} />
      <PresetPickerSheet
        visible={presetPicker}
        onClose={() => setPresetPicker(false)}
        value={presetId}
        allowNone
        onPick={(id) => update((st) => ({ ...st, dayPresets: { ...st.dayPresets, [day]: id ?? 'none' } }))}
      />
      <LogSheet visible={!!editing} editing={editing} onClose={() => setEditing(null)} />
    </Screen>
  );
}
