import React, { useEffect, useMemo, useState } from 'react';
import { Alert, Pressable, Text, View } from 'react-native';
import { useStore } from './store';
import {
  Activity, AppState, Block, Course, Evaluation, Log, Preset, ID, ACAD_ID,
  targets, validateLog, validateBlock, splitLog, prefillFor, fmtDur, fmtDate, fmtTime, uid,
  evalContribution, fmtMarks, parseDate, dateStr, monthTitle, addDays, WEEKDAY_SHORT, WEEKDAY_NAMES,
} from './logic';
import { C, ICONS, PALETTE, tint } from './theme';
import {
  Btn, DateField, ErrorText, Field, Icon, IconBtn, Input, Sheet, TargetChips, TimeRange, s, Chip, Divider, RoundBtn,
} from './ui';

const nowMinutes = () => {
  const d = new Date();
  return Math.floor((d.getHours() * 60 + d.getMinutes()) / 5) * 5;
};

const num = (t: string): number | null => {
  if (t.trim() === '') return null;
  const n = Number(t.replace(',', '.'));
  return Number.isFinite(n) ? n : NaN;
};

function confirm(title: string, message: string, action: string, onYes: () => void) {
  Alert.alert(title, message, [
    { text: 'Cancel', style: 'cancel' },
    { text: action, style: 'destructive', onPress: onYes },
  ]);
}

// ===================== Log time =====================
export function LogSheet({ visible, onClose, editing, initial }: {
  visible: boolean; onClose: () => void; editing?: Log | null; initial?: { targetId: ID; date: string; start: number; end: number } | null;
}) {
  const { state, today, update } = useStore();
  const [targetId, setTargetId] = useState<ID | null>(null);
  const [date, setDate] = useState(today);
  const [start, setStart] = useState(0);
  const [end, setEnd] = useState(60);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) return;
    setError(null);
    if (editing) {
      setTargetId(editing.targetId);
      setDate(editing.date);
      setStart(editing.start);
      setEnd(editing.end % 1440);
    } else if (initial) {
      setTargetId(initial.targetId);
      setDate(initial.date);
      setStart(initial.start);
      setEnd(initial.end % 1440);
    } else {
      setTargetId(null);
      setDate(today);
      const n = nowMinutes();
      setStart((n - 60 + 1440) % 1440);
      setEnd(n);
    }
  }, [visible]);

  const prefill = (t: ID | null, d: string) => {
    if (!t || editing) return;
    const p = prefillFor(state, d, t);
    if (p) {
      setStart(p.start);
      setEnd(p.end % 1440);
    }
  };

  const parts = splitLog(date, start, end);
  const list = useMemo(() => targets(state), [state]);

  const save = () => {
    if (!targetId) return setError('Choose an activity.');
    const res = validateLog(state.logs, date, start, end, editing?.id);
    if ('error' in res) return setError(res.error);
    update((st) => {
      const logs = st.logs.filter((l) => l.id !== editing?.id);
      res.forEach((p, i) => logs.push({ id: i === 0 && editing ? editing.id : uid('l'), targetId, ...p }));
      return { ...st, logs, startDate: date < st.startDate ? date : st.startDate };
    });
    onClose();
  };

  const remove = () =>
    editing &&
    confirm('Delete log?', `${fmtTime(editing.start)} – ${fmtTime(editing.end)} on ${fmtDate(editing.date)}`, 'Delete', () => {
      update((st) => ({ ...st, logs: st.logs.filter((l) => l.id !== editing.id) }));
      onClose();
    });

  return (
    <Sheet
      visible={visible}
      title={editing ? 'Edit' : 'Log'}
      onClose={onClose}
      footer={
        <>
          {editing ? <Btn title="Delete" kind="danger" icon="trash-can-outline" onPress={remove} /> : null}
          <Btn title="Cancel" onPress={onClose} style={{ flex: 1 }} />
          <Btn title="Save" kind="primary" onPress={save} style={{ flex: 1 }} />
        </>
      }
    >
      <ErrorText text={error} />
      <Field>
        <TargetChips list={list} value={targetId} onChange={(t) => { setTargetId(t); prefill(t, date); setError(null); }} />
      </Field>
      <Field>
        <DateField value={date} onChange={(d) => { setDate(d); prefill(targetId, d); }} />
      </Field>
      <TimeRange start={start} end={end} onStart={(m) => { setStart(m); setError(null); }} onEnd={(m) => { setEnd(m); setError(null); }} />
      {'error' in parts ? null : (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 8 }}>
          {parts.map((p) => (
            <View key={p.date} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: C.card2, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 8 }}>
              <Icon name="clock-outline" size={16} color={C.accent} />
              <Text style={s.strong}>{fmtDur(p.end - p.start)}</Text>
              {parts.length > 1 ? <Text style={s.muted}>{fmtDate(p.date)}</Text> : null}
            </View>
          ))}
        </View>
      )}
    </Sheet>
  );
}

// ===================== Planned time block =====================
export function BlockSheet({ visible, onClose, presetId, dayIndex, editing }: {
  visible: boolean; onClose: () => void; presetId: ID; dayIndex: number; editing?: Block | null;
}) {
  const { state, update } = useStore();
  const preset = state.presets.find((p) => p.id === presetId);
  const blocks = preset?.days[dayIndex] ?? [];
  const [targetId, setTargetId] = useState<ID | null>(null);
  const [start, setStart] = useState(540);
  const [end, setEnd] = useState(600);
  const [error, setError] = useState<string | null>(null);
  const list = useMemo(() => targets(state), [state]);

  useEffect(() => {
    if (!visible) return;
    setError(null);
    if (editing) {
      setTargetId(editing.targetId);
      setStart(editing.start);
      setEnd(editing.end % 1440);
    } else {
      setTargetId(null);
      const last = Math.max(0, ...blocks.map((b) => b.end));
      const st = last >= 1440 ? 540 : last;
      setStart(st);
      setEnd(Math.min(st + 60, 1440) % 1440);
    }
  }, [visible]);

  const save = () => {
    if (!targetId) return setError('Choose an activity.');
    const res = validateBlock(blocks, start, end, editing?.id);
    if ('error' in res) return setError(res.error);
    update((st) => ({
      ...st,
      presets: st.presets.map((p) => {
        if (p.id !== presetId) return p;
        const days = p.days.map((d) => [...d]);
        const block: Block = { id: editing?.id ?? uid('b'), targetId, start: res.start, end: res.end };
        days[dayIndex] = [...days[dayIndex].filter((b) => b.id !== editing?.id), block].sort((a, b) => a.start - b.start);
        return { ...p, days };
      }),
    }));
    onClose();
  };

  const remove = () => {
    if (!editing) return;
    update((st) => ({
      ...st,
      presets: st.presets.map((p) =>
        p.id !== presetId ? p : { ...p, days: p.days.map((d, i) => (i === dayIndex ? d.filter((b) => b.id !== editing.id) : d)) },
      ),
    }));
    onClose();
  };

  return (
    <Sheet
      visible={visible}
      title={`${WEEKDAY_NAMES[dayIndex]} · ${preset?.name ?? ''}`}
      onClose={onClose}
      footer={
        <>
          {editing ? <Btn title="Delete" kind="danger" icon="trash-can-outline" onPress={remove} /> : null}
          <Btn title="Cancel" onPress={onClose} style={{ flex: 1 }} />
          <Btn title="Save" kind="primary" onPress={save} style={{ flex: 1 }} />
        </>
      }
    >
      <ErrorText text={error} />
      <Field>
        <TargetChips list={list} value={targetId} onChange={(t) => { setTargetId(t); setError(null); }} />
      </Field>
      <TimeRange start={start} end={end} onStart={(m) => { setStart(m); setError(null); }} onEnd={(m) => { setEnd(m); setError(null); }} />
    </Sheet>
  );
}

// ===================== Activity =====================
function usageCount(st: AppState, id: ID) {
  const logs = st.logs.filter((l) => l.targetId === id).length;
  const blocks = st.presets.reduce((a, p) => a + p.days.reduce((b, d) => b + d.filter((x) => x.targetId === id).length, 0), 0);
  return { logs, blocks };
}
function removeTarget(st: AppState, id: ID): AppState {
  return {
    ...st,
    logs: st.logs.filter((l) => l.targetId !== id),
    presets: st.presets.map((p) => ({ ...p, days: p.days.map((d) => d.filter((b) => b.targetId !== id)) })),
  };
}

function ColorPicker({ value, onChange }: { value: string; onChange: (c: string) => void }) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
      {PALETTE.map((c) => (
        <Pressable key={c} onPress={() => onChange(c)}
          style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: c, borderWidth: 3, borderColor: value === c ? C.text : 'transparent' }} />
      ))}
    </View>
  );
}

export function ActivitySheet({ visible, onClose, editing }: { visible: boolean; onClose: () => void; editing?: Activity | null }) {
  const { state, update } = useStore();
  const [name, setName] = useState('');
  const [desc, setDesc] = useState('');
  const [color, setColor] = useState(PALETTE[0]);
  const [icon, setIcon] = useState(ICONS[0]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) return;
    setError(null);
    setName(editing?.name ?? '');
    setDesc(editing?.desc ?? '');
    setColor(editing?.color ?? PALETTE[Math.floor(Math.random() * PALETTE.length)]);
    setIcon(editing?.icon ?? 'run');
  }, [visible]);

  const save = () => {
    const n = name.trim().toUpperCase();
    if (!n) return setError('Give the activity a name.');
    if (state.activities.some((a) => a.name === n && a.id !== editing?.id)) return setError('An activity with this name already exists.');
    if (state.courses.some((c) => c.name.toUpperCase() === n)) return setError('A course already has this name.');
    onClose();
    update((st) => {
      if (editing) return { ...st, activities: st.activities.map((a) => (a.id === editing.id ? { ...a, name: n, desc: desc.trim(), color, icon } : a)) };
      const acadIdx = st.activities.findIndex((a) => a.isAcad);
      const acts = [...st.activities];
      acts.splice(acadIdx < 0 ? acts.length : acadIdx, 0, { id: uid('a'), name: n, desc: desc.trim(), color, icon });
      return { ...st, activities: acts };
    });
  };

  const remove = () => {
    if (!editing) return;
    const u = usageCount(state, editing.id);
    confirm(
      `Delete ${editing.name}?`,
      u.logs || u.blocks
        ? `This also deletes its ${u.logs} logged entries and ${u.blocks} planned blocks. This can't be undone.`
        : "This can't be undone.",
      'Delete',
      () => {
        update((st) => ({ ...removeTarget(st, editing.id), activities: st.activities.filter((a) => a.id !== editing.id) }));
        onClose();
      },
    );
  };

  return (
    <Sheet
      visible={visible}
      title={editing ? editing.name : 'Activity'}
      onClose={onClose}
      footer={
        <>
          {editing && !editing.isAcad ? <Btn title="Delete" kind="danger" icon="trash-can-outline" onPress={remove} /> : null}
          <Btn title="Cancel" onPress={onClose} style={{ flex: 1 }} />
          <Btn title="Save" kind="primary" onPress={save} style={{ flex: 1 }} />
        </>
      }
    >
      <ErrorText text={error} />
      <Field><Input value={name} onChangeText={setName} placeholder="Name" autoCapitalize="characters" /></Field>
      <Field><Input value={desc} onChangeText={setDesc} placeholder="Description" /></Field>
      <Field><ColorPicker value={color} onChange={setColor} /></Field>
      <Field>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {ICONS.map((i) => (
            <Pressable key={i} onPress={() => setIcon(i)}
              style={{ width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: icon === i ? tint(color, 0.25) : C.card2, borderWidth: 1, borderColor: icon === i ? color : C.border }}>
              <Icon name={i} size={22} color={icon === i ? color : C.muted} />
            </Pressable>
          ))}
        </View>
      </Field>
    </Sheet>
  );
}

// ===================== Course =====================
export function CourseSheet({ visible, onClose, editing, onDeleted }: {
  visible: boolean; onClose: () => void; editing?: Course | null; onDeleted?: () => void;
}) {
  const { state, update } = useStore();
  const [name, setName] = useState('');
  const [total, setTotal] = useState('');
  const [color, setColor] = useState(PALETTE[4]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) return;
    setError(null);
    setName(editing?.name ?? '');
    setTotal(editing ? String(editing.total) : '');
    setColor(editing?.color ?? PALETTE[(state.courses.length + 4) % PALETTE.length]);
  }, [visible]);

  const save = () => {
    const n = name.trim();
    const t = num(total);
    if (!n) return setError('Give the course a name.');
    if (state.activities.some((a) => a.name.toUpperCase() === n.toUpperCase()))
      return setError(`${n.toUpperCase()} is already an activity. Use a different course name.`);
    if (state.courses.some((c) => c.id !== editing?.id && c.name.toUpperCase() === n.toUpperCase()))
      return setError('A course already has this name.');
    if (t === null || Number.isNaN(t) || t <= 0) return setError('Course total must be a number above 0.');
    update((st) =>
      editing
        ? { ...st, courses: st.courses.map((c) => (c.id === editing.id ? { ...c, name: n, total: t, color } : c)) }
        : { ...st, courses: [...st.courses, { id: uid('c'), name: n, total: t, color }] },
    );
    onClose();
  };

  const remove = () => {
    if (!editing) return;
    const u = usageCount(state, editing.id);
    const ev = state.evals.filter((e) => e.courseId === editing.id).length;
    confirm(
      `Delete ${editing.name}?`,
      `This also deletes its ${ev} evaluations, ${u.logs} logged entries and ${u.blocks} planned blocks. This can't be undone.`,
      'Delete',
      () => {
        update((st) => ({
          ...removeTarget(st, editing.id),
          courses: st.courses.filter((c) => c.id !== editing.id),
          evals: st.evals.filter((e) => e.courseId !== editing.id),
        }));
        onClose();
        onDeleted?.();
      },
    );
  };

  return (
    <Sheet
      visible={visible}
      title={editing ? editing.name : 'Course'}
      onClose={onClose}
      footer={
        <>
          {editing ? <Btn title="Delete" kind="danger" icon="trash-can-outline" onPress={remove} /> : null}
          <Btn title="Cancel" onPress={onClose} style={{ flex: 1 }} />
          <Btn title="Save" kind="primary" onPress={save} style={{ flex: 1 }} />
        </>
      }
    >
      <ErrorText text={error} />
      <Field><Input value={name} onChangeText={setName} placeholder="Course name" /></Field>
      <Field label="Total marks">
        <Input value={total} onChangeText={setTotal} placeholder="200" keyboardType="decimal-pad" />
      </Field>
      <Field><ColorPicker value={color} onChange={setColor} /></Field>
    </Sheet>
  );
}

// ===================== Evaluation =====================
export function EvalSheet({ visible, onClose, course, editing }: {
  visible: boolean; onClose: () => void; course: Course; editing?: Evaluation | null;
}) {
  const { state, update } = useStore();
  const [name, setName] = useState('');
  const [max, setMax] = useState('');
  const [weight, setWeight] = useState('');
  const [scored, setScored] = useState('');
  const [average, setAverage] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) return;
    setError(null);
    setName(editing?.name ?? '');
    setMax(editing ? String(editing.max) : '');
    setWeight(editing ? String(editing.weight) : '');
    setScored(editing?.scored != null ? String(editing.scored) : '');
    setAverage(editing?.average != null ? String(editing.average) : '');
  }, [visible]);

  const m = num(max), w = num(weight), sc = num(scored), av = num(average);
  const otherWeight = state.evals.filter((e) => e.courseId === course.id && e.id !== editing?.id).reduce((a, e) => a + e.weight, 0);

  const save = () => {
    if (!name.trim()) return setError('Give the evaluation a name.');
    if (m === null || Number.isNaN(m) || m <= 0) return setError('"Out of" must be a number above 0.');
    if (w === null || Number.isNaN(w) || w <= 0 || w > 100) return setError('Weight must be between 0 and 100%.');
    for (const [label, v] of [['Your marks', sc], ['Average', av]] as const) {
      if (v !== null && (Number.isNaN(v) || v < 0 || v > m)) return setError(`${label} must be between 0 and ${m}.`);
    }
    const ev: Evaluation = { id: editing?.id ?? uid('e'), courseId: course.id, name: name.trim(), max: m, weight: w, scored: sc, average: av };
    const go = () => {
      update((st) => ({ ...st, evals: editing ? st.evals.map((e) => (e.id === ev.id ? ev : e)) : [...st.evals, ev] }));
      onClose();
    };
    if (otherWeight + w > 100) {
      Alert.alert('Weights exceed 100%', `This course's evaluations would add up to ${fmtMarks(otherWeight + w)}%. Save anyway?`, [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Save', onPress: go },
      ]);
    } else go();
  };

  const remove = () =>
    editing && confirm(`Delete ${editing.name}?`, "This can't be undone.", 'Delete', () => {
      update((st) => ({ ...st, evals: st.evals.filter((e) => e.id !== editing.id) }));
      onClose();
    });

  const worth = w && !Number.isNaN(w) ? evalContribution(course, { weight: w } as Evaluation) : null;

  return (
    <Sheet
      visible={visible}
      title={course.name}
      onClose={onClose}
      footer={
        <>
          {editing ? <Btn title="Delete" kind="danger" icon="trash-can-outline" onPress={remove} /> : null}
          <Btn title="Cancel" onPress={onClose} style={{ flex: 1 }} />
          <Btn title="Save" kind="primary" onPress={save} style={{ flex: 1 }} />
        </>
      }
    >
      <ErrorText text={error} />
      <Field><Input value={name} onChangeText={setName} placeholder="Evaluation name" /></Field>
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <View style={{ flex: 1 }}>
          <Field label="Out of"><Input value={max} onChangeText={setMax} placeholder="44" keyboardType="decimal-pad" /></Field>
        </View>
        <View style={{ flex: 1 }}>
          <Field label="Weight %"><Input value={weight} onChangeText={setWeight} placeholder="25" keyboardType="decimal-pad" /></Field>
        </View>
      </View>
      {worth !== null ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: -4, marginBottom: 16, marginLeft: 4 }}>
          <Icon name="equal" size={16} color={C.accent} />
          <Text style={s.strong}>{fmtMarks(worth)}<Text style={s.muted}> / {fmtMarks(course.total)}</Text></Text>
        </View>
      ) : null}
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <View style={{ flex: 1 }}>
          <Field label="Scored"><Input value={scored} onChangeText={setScored} placeholder="—" keyboardType="decimal-pad" /></Field>
        </View>
        <View style={{ flex: 1 }}>
          <Field label="Average"><Input value={average} onChangeText={setAverage} placeholder="—" keyboardType="decimal-pad" /></Field>
        </View>
      </View>
    </Sheet>
  );
}

// ===================== Calendar =====================
export function CalendarSheet({ visible, onClose, value, onPick }: {
  visible: boolean; onClose: () => void; value: string; onPick: (d: string) => void;
}) {
  const { state, today } = useStore();
  const [ym, setYm] = useState(() => { const d = parseDate(value); return { y: d.getFullYear(), m: d.getMonth() }; });
  useEffect(() => {
    if (visible) { const d = parseDate(value); setYm({ y: d.getFullYear(), m: d.getMonth() }); }
  }, [visible]);
  const logged = useMemo(() => new Set(state.logs.map((l) => l.date)), [state.logs]);

  const first = dateStr(new Date(ym.y, ym.m, 1, 12));
  const lead = (new Date(ym.y, ym.m, 1).getDay() + 6) % 7;
  const daysInMonth = new Date(ym.y, ym.m + 1, 0).getDate();
  const cells: (string | null)[] = [...Array(lead).fill(null), ...Array.from({ length: daysInMonth }, (_, i) => addDays(first, i))];
  while (cells.length % 7) cells.push(null);
  const move = (n: number) => setYm(({ y, m }) => { const d = new Date(y, m + n, 1); return { y: d.getFullYear(), m: d.getMonth() }; });

  return (
    <Sheet visible={visible} onClose={onClose}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
        <IconBtn icon="chevron-left" onPress={() => move(-1)} color={C.text} size={26} />
        <Text style={s.strong}>{monthTitle(ym.y, ym.m)}</Text>
        <IconBtn icon="chevron-right" onPress={() => move(1)} color={C.text} size={26} />
      </View>
      <View style={{ flexDirection: 'row' }}>
        {WEEKDAY_SHORT.map((w) => <Text key={w} style={[s.muted, { flex: 1, textAlign: 'center', marginBottom: 6 }]}>{w}</Text>)}
      </View>
      {Array.from({ length: cells.length / 7 }, (_, r) => (
        <View key={r} style={{ flexDirection: 'row' }}>
          {cells.slice(r * 7, r * 7 + 7).map((d, i) => {
            if (!d) return <View key={i} style={{ flex: 1, height: 48 }} />;
            const sel = d === value, isToday = d === today;
            return (
              <Pressable key={d} onPress={() => { onPick(d); onClose(); }} style={{ flex: 1, height: 48, alignItems: 'center', justifyContent: 'center' }}>
                <View style={{ width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', backgroundColor: sel ? C.accent : 'transparent', borderWidth: isToday && !sel ? 1 : 0, borderColor: C.accent }}>
                  <Text style={{ color: sel ? C.onAccent : C.text, fontWeight: sel || isToday ? '700' : '400' }}>{parseDate(d).getDate()}</Text>
                </View>
                {logged.has(d) ? <View style={{ width: 4, height: 4, borderRadius: 2, backgroundColor: sel ? C.text : C.accent, marginTop: 1 }} /> : <View style={{ height: 5 }} />}
              </Pressable>
            );
          })}
        </View>
      ))}
      <View style={{ alignItems: 'center', marginTop: 16 }}>
        <RoundBtn icon="calendar-today" gradient={['#E8FF8A', '#7FDB5A']} onPress={() => { onPick(today); onClose(); }} />
      </View>
    </Sheet>
  );
}

// ===================== Preset picker / editor =====================
export function PresetPickerSheet({ visible, onClose, value, onPick, allowNone }: {
  visible: boolean; onClose: () => void; value: ID | null; onPick: (id: ID | null) => void; allowNone?: boolean;
}) {
  const { state } = useStore();
  const opts: { id: ID | null; name: string }[] = [...state.presets.map((p) => ({ id: p.id as ID | null, name: p.name })), ...(allowNone ? [{ id: null, name: 'None' }] : [])];
  return (
    <Sheet visible={visible} title="Presets" onClose={onClose}>
      {opts.map((o, i) => (
        <View key={o.id ?? 'none'}>
          {i ? <Divider /> : null}
          <Pressable onPress={() => { onPick(o.id); onClose(); }} style={[s.row, { justifyContent: 'space-between' }]}>
            <Text style={s.text}>{o.name}</Text>
            {value === o.id ? <Icon name="check" color={C.accent} /> : null}
          </Pressable>
        </View>
      ))}
    </Sheet>
  );
}

export function PresetEditSheet({ visible, onClose, editing, copyFrom, onCreated }: {
  visible: boolean; onClose: () => void; editing?: Preset | null; copyFrom?: Preset | null; onCreated?: (id: ID) => void;
}) {
  const { state, update } = useStore();
  const [name, setName] = useState('');
  const [copy, setCopy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) return;
    setError(null);
    setCopy(false);
    setName(editing?.name ?? `Week Preset ${state.presets.length + 1}`);
  }, [visible]);

  const save = () => {
    const n = name.trim();
    if (!n) return setError('Give the preset a name.');
    if (editing) {
      update((st) => ({ ...st, presets: st.presets.map((p) => (p.id === editing.id ? { ...p, name: n } : p)) }));
    } else {
      const id = uid('p');
      const days = copy && copyFrom ? copyFrom.days.map((d) => d.map((b) => ({ ...b, id: uid('b') }))) : [[], [], [], [], [], [], []];
      update((st) => ({ ...st, presets: [...st.presets, { id, name: n, days }] }));
      onCreated?.(id);
    }
    onClose();
  };

  const remove = () => {
    if (!editing) return;
    if (state.presets.length <= 1) return setError('You need at least one preset.');
    const used = Object.values(state.dayPresets).filter((v) => v === editing.id).length;
    confirm(
      `Delete ${editing.name}?`,
      used ? `${used} days use this preset. Their planned time will become empty, which changes your Totals. This can't be undone.` : "This can't be undone.",
      'Delete',
      () => {
        update((st) => {
          const dayPresets = { ...st.dayPresets };
          for (const k of Object.keys(dayPresets)) if (dayPresets[k] === editing.id) dayPresets[k] = 'none';
          const presets = st.presets.filter((p) => p.id !== editing.id);
          return { ...st, presets, dayPresets, defaultPresetId: st.defaultPresetId === editing.id ? presets[0].id : st.defaultPresetId };
        });
        onClose();
      },
    );
  };

  return (
    <Sheet
      visible={visible}
      title="Preset"
      onClose={onClose}
      footer={
        <>
          {editing ? <Btn title="Delete" kind="danger" icon="trash-can-outline" onPress={remove} /> : null}
          <Btn title="Cancel" onPress={onClose} style={{ flex: 1 }} />
          <Btn title="Save" kind="primary" onPress={save} style={{ flex: 1 }} />
        </>
      }
    >
      <ErrorText text={error} />
      <Field><Input value={name} onChangeText={setName} placeholder="Name" /></Field>
      {!editing && copyFrom ? (
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Chip icon="file-outline" label="Empty" active={!copy} onPress={() => setCopy(false)} />
          <Chip icon="content-copy" label={copyFrom.name} active={copy} onPress={() => setCopy(true)} />
        </View>
      ) : null}
    </Sheet>
  );
}
