import React, { useState } from 'react';
import { Alert, Pressable, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useStore } from '../store';
import {
  Activity, Block, ID, applyPresetToWeek, findTarget, fmtDate, fmtDur, fmtMonthDay, fmtTime, mondayOf, addDays,
  weekdayIndex, WEEKDAY_NAMES,
} from '../logic';
import { C, G, grad } from '../theme';
import { Badge, Btn, Card, Empty, Icon, IconBtn, RoundBtn, Screen, TopRow, s } from '../ui';
import { ActivitySheet, BlockSheet, PresetEditSheet, PresetPickerSheet } from '../sheets';
import { pickBackup } from '../storage';
import { runExport } from '../backup';

const LETTERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

export function ManageScreen() {
  const { state, today, update, replace } = useStore();
  const [presetId, setPresetId] = useState<ID>(state.defaultPresetId ?? state.presets[0].id);
  const [dayIndex, setDayIndex] = useState(weekdayIndex(today));
  const [picker, setPicker] = useState(false);
  const [presetEdit, setPresetEdit] = useState<{ open: boolean; editing: boolean }>({ open: false, editing: false });
  const [block, setBlock] = useState<{ open: boolean; editing: Block | null }>({ open: false, editing: null });
  const [activity, setActivity] = useState<{ open: boolean; editing: Activity | null }>({ open: false, editing: null });

  const preset = state.presets.find((p) => p.id === presetId) ?? state.presets[0];
  const blocks = preset.days[dayIndex];
  const mon = mondayOf(today);

  const apply = () =>
    Alert.alert(`Apply ${preset.name}?`, `${fmtMonthDay(mon, false)} – ${fmtMonthDay(addDays(mon, 6), false)} and future weeks.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Apply', onPress: () => update((st) => applyPresetToWeek(st, preset.id, today)) },
    ]);

  const copyDay = () =>
    Alert.alert(`Copy ${WEEKDAY_NAMES[dayIndex]} to every day?`, preset.name, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Copy',
        onPress: () => update((st) => ({
          ...st,
          presets: st.presets.map((p) => p.id !== preset.id ? p : { ...p, days: p.days.map((_, di) => blocks.map((b) => ({ ...b, id: `${b.id}_${di}_${Date.now().toString(36)}` }))) }),
        })),
      },
    ]);

  const doExport = () => runExport(state, () => update((st) => ({ ...st, lastExportAt: new Date().toISOString() })));

  const doImport = async () => {
    try {
      const s2 = await pickBackup();
      if (s2 === 'cancelled') return;
      Alert.alert('Restore backup?', `${s2.logs.length} logs · ${s2.courses.length} courses · ${s2.presets.length} presets. Current data will be replaced.`, [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Restore', style: 'destructive', onPress: () => { replace(s2); setPresetId(s2.defaultPresetId ?? s2.presets[0].id); } },
      ]);
    } catch (e: any) {
      Alert.alert('Import failed', String(e?.message ?? e));
    }
  };

  const total = blocks.reduce((a, b) => a + b.end - b.start, 0);

  return (
    <Screen>
      <TopRow title="Plan" right={<RoundBtn icon="plus" onPress={() => setPresetEdit({ open: true, editing: false })} />} />

      <Card>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Pressable onPress={() => setPicker(true)} style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Icon name="layers-outline" color={C.accent} />
            <Text style={[s.strong, { fontSize: 18 }]} numberOfLines={1}>{preset.name}</Text>
            <Icon name="chevron-down" color={C.muted} />
          </Pressable>
          <IconBtn icon="pencil-outline" onPress={() => setPresetEdit({ open: true, editing: true })} />
        </View>

        <View style={{ flexDirection: 'row', gap: 6, marginTop: 16 }}>
          {LETTERS.map((d, i) => {
            const active = i === dayIndex;
            const has = preset.days[i].length > 0;
            return (
              <Pressable key={i} onPress={() => setDayIndex(i)} style={{ flex: 1 }}>
                {active ? (
                  <LinearGradient colors={G.accent} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={dayChip}>
                    <Text style={{ color: C.onAccent, fontWeight: '700' }}>{d}</Text>
                  </LinearGradient>
                ) : (
                  <View style={[dayChip, { backgroundColor: C.card2 }]}>
                    <Text style={{ color: has ? C.text : C.faint, fontWeight: '600' }}>{d}</Text>
                  </View>
                )}
              </Pressable>
            );
          })}
        </View>

        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 18, marginBottom: 4 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Icon name="clock-outline" size={16} color={C.muted} />
            <Text style={s.text}>{fmtDur(total)}</Text>
          </View>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <RoundBtn icon="content-copy" size={40} onPress={copyDay} disabled={blocks.length === 0} />
            <RoundBtn icon="plus" size={40} gradient={G.accent} onPress={() => setBlock({ open: true, editing: null })} />
          </View>
        </View>

        {blocks.length === 0 ? <Empty icon="timeline-clock-outline" /> : blocks.map((b) => {
          const t = findTarget(state, b.targetId);
          return (
            <Pressable key={b.id} onPress={() => setBlock({ open: true, editing: b })} style={s.row}>
              <LinearGradient colors={grad(t?.color ?? C.muted)} style={{ width: 4, alignSelf: 'stretch', borderRadius: 2 }} />
              <Badge icon={t?.icon ?? 'help'} color={t?.color ?? C.muted} size={36} />
              <View style={{ flex: 1 }}>
                <Text style={s.name}>{t?.name ?? '—'}</Text>
                <Text style={s.muted}>{fmtTime(b.start)} – {fmtTime(b.end)}</Text>
              </View>
              <Text style={s.muted}>{fmtDur(b.end - b.start)}</Text>
            </Pressable>
          );
        })}

        <Btn title="Apply to this week" icon="calendar-sync" kind="primary" onPress={apply} style={{ marginTop: 12 }} />
      </Card>

      <Card>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 14 }}>
          {state.activities.map((a) => (
            <Pressable key={a.id} onPress={() => setActivity({ open: true, editing: a })} style={{ alignItems: 'center', width: 64, gap: 6 }}>
              <Badge icon={a.icon} color={a.color} size={52} />
              <Text style={[s.name, { fontSize: 11 }]} numberOfLines={1}>{a.name}</Text>
            </Pressable>
          ))}
          <Pressable onPress={() => setActivity({ open: true, editing: null })} style={{ alignItems: 'center', width: 64, gap: 6 }}>
            <View style={{ width: 52, height: 52, borderRadius: 26, borderWidth: 1, borderColor: C.border, borderStyle: 'dashed', alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="plus" color={C.muted} />
            </View>
          </Pressable>
        </View>
      </Card>

      <Card>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Btn title="Export" icon="cloud-upload-outline" kind="primary" onPress={doExport} style={{ flex: 1 }} />
          <Btn title="Restore" icon="cloud-download-outline" onPress={doImport} style={{ flex: 1 }} />
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 12, justifyContent: 'center' }}>
          <Icon name="shield-check-outline" size={15} color={state.lastExportAt ? C.green : C.red} />
          <Text style={s.muted}>{state.lastExportAt ? fmtDate(state.lastExportAt.slice(0, 10), true) : '—'}</Text>
        </View>
      </Card>

      <PresetPickerSheet visible={picker} onClose={() => setPicker(false)} value={preset.id} onPick={(id) => id && setPresetId(id)} />
      <PresetEditSheet
        visible={presetEdit.open}
        editing={presetEdit.editing ? preset : null}
        copyFrom={preset}
        onCreated={setPresetId}
        onClose={() => setPresetEdit({ open: false, editing: false })}
      />
      <BlockSheet visible={block.open} editing={block.editing} presetId={preset.id} dayIndex={dayIndex} onClose={() => setBlock({ open: false, editing: null })} />
      <ActivitySheet visible={activity.open} editing={activity.editing} onClose={() => setActivity({ open: false, editing: null })} />
    </Screen>
  );
}

const dayChip = { height: 42, borderRadius: 21, alignItems: 'center' as const, justifyContent: 'center' as const };
