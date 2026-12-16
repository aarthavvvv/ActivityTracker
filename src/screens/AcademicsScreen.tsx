import React, { useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useStore } from '../store';
import {
  AppState, Course, Evaluation, ID, courseMarks, datesBetween, firstLogDate, evalContribution, fmtDur, fmtMarks, sumByTarget,
} from '../logic';
import { C, G, grad, tint } from '../theme';
import { BigNum, Card, Empty, GBar, Icon, Ring, RoundBtn, Screen, TopRow, s } from '../ui';
import { CourseSheet, EvalSheet } from '../sheets';

function useTime(state: AppState, today: string) {
  return useMemo(() => {
    const first = firstLogDate(state);
    return sumByTarget(state, first ? datesBetween(first, today) : []);
  }, [state, today]);
}

function DiffChip({ diff }: { diff: number }) {
  const up = diff >= 0;
  return (
    <LinearGradient colors={up ? G.met : G.under} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 3, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 14 }}>
      <Icon name={up ? 'trending-up' : 'trending-down'} size={15} color={C.onAccent} />
      <Text style={{ color: C.onAccent, fontWeight: '700', fontSize: 13 }}>{up ? '+' : ''}{fmtMarks(diff)}</Text>
    </LinearGradient>
  );
}

export function AcademicsScreen() {
  const { state, today } = useStore();
  const [openId, setOpenId] = useState<ID | null>(null);
  const [newCourse, setNewCourse] = useState(false);
  const time = useTime(state, today);

  const course = state.courses.find((c) => c.id === openId);
  if (course) return <CourseDetail course={course} time={time} onBack={() => setOpenId(null)} />;

  const ids = ['acad', ...state.courses.map((c) => c.id)];
  const logged = ids.reduce((a, id) => a + (time.logged.get(id) ?? 0), 0);
  const planned = ids.reduce((a, id) => a + (time.planned.get(id) ?? 0), 0);

  return (
    <Screen>
      <TopRow title="Academics" right={<RoundBtn icon="plus" gradient={G.accent} onPress={() => setNewCourse(true)} />} />

      <Card style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 22 }}>
        <View style={{ flex: 1 }}>
          <BigNum value={fmtDur(logged)} size={48} />
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 8 }}>
            <Icon name="target" size={16} color="#C9B6FF" />
            <Text style={s.muted}>{fmtDur(planned)}</Text>
          </View>
        </View>
        <Ring value={planned ? logged / planned : 0} colors={['#D9CCFF', '#8B5CF6']} label={`${planned ? Math.round((logged / planned) * 100) : 0}%`} />
      </Card>

      {state.courses.length === 0 ? <Card><Empty icon="school-outline" /></Card> : null}
      {state.courses.map((c) => {
        const m = courseMarks(c, state.evals);
        const cl = time.logged.get(c.id) ?? 0, cp = time.planned.get(c.id) ?? 0;
        return (
          <Pressable key={c.id} onPress={() => setOpenId(c.id)}>
            <Card>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                <Text style={[s.strong, { fontSize: 17 }]}>{c.name}</Text>
                {m.graded ? <DiffChip diff={m.diff} /> : <Icon name="chevron-right" color={C.faint} />}
              </View>
              {m.graded ? (
                <>
                  <View style={{ marginTop: 10 }}>
                    <BigNum value={fmtMarks(m.you)} unit={`/ ${fmtMarks(m.outOf)}`} size={40} />
                  </View>
                  <View style={{ gap: 6, marginTop: 10 }}>
                    <GBar value={m.outOf ? m.you / m.outOf : 0} colors={grad(c.color)} />
                    <GBar value={m.outOf ? m.avg / m.outOf : 0} colors={['#55555E', '#3A3A40']} height={4} />
                  </View>
                </>
              ) : null}
              <View style={{ flexDirection: 'row', gap: 16, marginTop: 14 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                  <Icon name="clock-outline" size={15} color={C.muted} />
                  <Text style={s.muted}>{fmtDur(cl)} / {fmtDur(cp)}</Text>
                </View>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                  <Icon name="clipboard-text-outline" size={15} color={C.muted} />
                  <Text style={s.muted}>{m.graded}/{state.evals.filter((e) => e.courseId === c.id).length}</Text>
                </View>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                  <Icon name="trophy-outline" size={15} color={C.muted} />
                  <Text style={s.muted}>{fmtMarks(c.total)}</Text>
                </View>
              </View>
            </Card>
          </Pressable>
        );
      })}
      <CourseSheet visible={newCourse} onClose={() => setNewCourse(false)} />
    </Screen>
  );
}

function CourseDetail({ course, time, onBack }: {
  course: Course; time: { planned: Map<ID, number>; logged: Map<ID, number> }; onBack: () => void;
}) {
  const { state } = useStore();
  const [editCourse, setEditCourse] = useState(false);
  const [evalSheet, setEvalSheet] = useState<{ open: boolean; editing: Evaluation | null }>({ open: false, editing: null });
  const evals = state.evals.filter((e) => e.courseId === course.id);
  const m = courseMarks(course, state.evals);
  const logged = time.logged.get(course.id) ?? 0;
  const planned = time.planned.get(course.id) ?? 0;

  return (
    <Screen>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 6, marginBottom: 14 }}>
        <RoundBtn icon="chevron-left" onPress={onBack} />
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <RoundBtn icon="pencil-outline" onPress={() => setEditCourse(true)} />
          <RoundBtn icon="plus" gradient={G.accent} onPress={() => setEvalSheet({ open: true, editing: null })} />
        </View>
      </View>
      <TopRow title={course.name} sub={`${fmtMarks(course.total)}`} />

      <View style={{ flexDirection: 'row', gap: 12, marginBottom: 12 }}>
        <Card style={{ flex: 1, marginBottom: 0 }}>
          <Icon name="account" color={course.color} />
          <View style={{ marginTop: 10 }}>
            <BigNum value={m.graded ? fmtMarks(m.you) : '—'} unit={m.graded ? `/ ${fmtMarks(m.outOf)}` : undefined} size={32} />
          </View>
        </Card>
        <Card style={{ flex: 1, marginBottom: 0 }}>
          <Icon name="account-group" color={C.muted} />
          <View style={{ marginTop: 10 }}>
            <BigNum value={m.graded ? fmtMarks(m.avg) : '—'} unit={m.graded ? `/ ${fmtMarks(m.outOf)}` : undefined} size={32} />
          </View>
        </Card>
      </View>

      <Card>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
          {m.graded ? <DiffChip diff={m.diff} /> : <View />}
          <Text style={s.muted}>{fmtMarks(m.donePct)}%</Text>
        </View>
        <GBar value={m.donePct / 100} colors={grad(course.color)} height={8} />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 16 }}>
          <Icon name="clock-outline" size={16} color={C.muted} />
          <Text style={s.text}>{fmtDur(logged)}<Text style={s.muted}> / {fmtDur(planned)}</Text></Text>
        </View>
        <View style={{ marginTop: 8 }}>
          <GBar value={planned ? logged / planned : logged ? 1 : 0}
            colors={logged > planned ? G.over : logged === planned && planned ? G.met : G.under} />
        </View>
      </Card>

      <Card style={{ paddingVertical: 6 }}>
        {evals.length === 0 ? <Empty icon="clipboard-text-outline" /> : evals.map((e) => {
          const worth = evalContribution(course, e);
          const graded = e.scored !== null && e.average !== null;
          const you = graded ? (e.scored! / e.max) * worth : 0;
          const avg = graded ? (e.average! / e.max) * worth : 0;
          return (
            <Pressable key={e.id} onPress={() => setEvalSheet({ open: true, editing: e })} style={[s.row, { opacity: graded ? 1 : 0.55 }]}>
              <View style={{ flex: 1, gap: 3 }}>
                <Text style={s.strong}>{e.name}</Text>
                <Text style={s.muted}>
                  {graded ? `${fmtMarks(e.scored!)}/${fmtMarks(e.max)} · ` : ''}{fmtMarks(e.weight)}%
                </Text>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={{ color: graded ? (you >= avg ? C.green : C.red) : C.muted, fontSize: 18, fontWeight: '500' }}>
                  {graded ? fmtMarks(you) : '—'}<Text style={s.muted}> / {fmtMarks(worth)}</Text>
                </Text>
                {graded ? <Text style={s.muted}>{fmtMarks(avg)}</Text> : null}
              </View>
            </Pressable>
          );
        })}
      </Card>

      <CourseSheet visible={editCourse} editing={course} onClose={() => setEditCourse(false)} onDeleted={onBack} />
      <EvalSheet visible={evalSheet.open} editing={evalSheet.editing} course={course} onClose={() => setEvalSheet({ open: false, editing: null })} />
    </Screen>
  );
}
