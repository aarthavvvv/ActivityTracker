import assert from 'node:assert/strict';
import {
  initialState, splitLog, validateLog, validateBlock, courseMarks, materialize, applyPresetToWeek,
  goalRows, blocksForDate, weekdayIndex, mondayOf, addDays, fmtTime, fmtHours, fmtMarks, prefillFor,
  statusOf, hoursNum, heatDay, widgetSnapshot, type AppState, type Course, type Evaluation,
} from '../src/logic.ts';

let passed = 0;
function test(name: string, fn: () => void) {
  fn();
  passed++;
  console.log('ok -', name);
}

test('dates', () => {
  assert.equal(weekdayIndex('2026-12-14'), 0); // Monday
  assert.equal(weekdayIndex('2026-12-20'), 6); // Sunday
  assert.equal(mondayOf('2026-12-16'), '2026-12-14');
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(fmtTime(0), '12:00 AM');
  assert.equal(fmtTime(1440), '12:00 AM');
  assert.equal(fmtTime(13 * 60 + 5), '1:05 PM');
  assert.equal(fmtHours(45), '0.75h');
});

test('log across midnight is split at 12 AM', () => {
  const parts = splitLog('2026-12-16', 23 * 60, 6 * 60);
  assert.deepEqual(parts, [
    { date: '2026-12-16', start: 1380, end: 1440 },
    { date: '2026-12-17', start: 0, end: 360 },
  ]);
  assert.deepEqual(splitLog('2026-12-16', 600, 0), [{ date: '2026-12-16', start: 600, end: 1440 }]);
  assert.ok('error' in (splitLog('2026-12-16', 600, 600) as object));
});

test('overlapping logs are rejected, touching logs allowed', () => {
  const logs = [{ id: 'l1', targetId: 'gym', date: '2026-12-16', start: 480, end: 540 }];
  assert.ok('error' in (validateLog(logs, '2026-12-16', 500, 600) as object));
  assert.ok(Array.isArray(validateLog(logs, '2026-12-16', 540, 600)));
  assert.ok(Array.isArray(validateLog(logs, '2026-12-16', 500, 600, 'l1'))); // editing itself
  // next-day part of a split log also checked
  const logs2 = [{ id: 'l2', targetId: 'dsa', date: '2026-12-17', start: 60, end: 120 }];
  assert.ok('error' in (validateLog(logs2, '2026-12-16', 1380, 180) as object));
});

test('planned blocks: no midnight crossing, no overlaps, 12 AM end = end of day', () => {
  const blocks = [{ id: 'b1', targetId: 'sleep', start: 60, end: 420 }];
  assert.deepEqual(validateBlock(blocks, 1380, 0), { start: 1380, end: 1440 });
  assert.ok('error' in (validateBlock(blocks, 1380, 360) as object));
  assert.ok('error' in (validateBlock(blocks, 400, 500) as object));
  assert.deepEqual(validateBlock(blocks, 420, 480), { start: 420, end: 480 });
});

test('marks: user example (44-mark eval, 25% of 200, scored 24, avg 22)', () => {
  const c: Course = { id: 'c1', name: 'Maths', total: 200, color: '#fff' };
  const e1: Evaluation = { id: 'e1', courseId: 'c1', name: 'Quiz', max: 44, weight: 25, scored: 24, average: 22 };
  let m = courseMarks(c, [e1]);
  assert.equal(fmtMarks(m.outOf), '50');
  assert.equal(fmtMarks(m.you), '27.27');
  assert.equal(fmtMarks(m.avg), '25');
  assert.equal(m.donePct, 25);
  const e2 = { ...e1, id: 'e2' };
  const ungraded: Evaluation = { ...e1, id: 'e3', scored: null, average: null };
  m = courseMarks(c, [e1, e2, ungraded]);
  assert.equal(fmtMarks(m.outOf), '100');
  assert.equal(fmtMarks(m.you), '54.55');
  assert.equal(fmtMarks(m.avg), '50');
  assert.equal(m.donePct, 50);
  assert.equal(m.allocatedPct, 75);
});

function setup(): AppState {
  let s = initialState('2026-12-10');
  s = {
    ...s,
    courses: [{ id: 'math', name: 'Mathematics', total: 200, color: '#F5B85A' }],
    presets: [
      { id: 'p1', name: 'P1', days: Array.from({ length: 7 }, () => [
        { id: 'b1', targetId: 'sleep', start: 60, end: 420 },
        { id: 'b2', targetId: 'math', start: 780, end: 900 },
      ]) },
      { id: 'p2', name: 'P2', days: Array.from({ length: 7 }, () => [{ id: 'b3', targetId: 'gym', start: 480, end: 540 }]) },
    ],
    defaultPresetId: 'p1',
  };
  return s;
}

test('per-day presets: apply to week, override one day, history frozen', () => {
  let s = setup();
  s = materialize(s, '2026-12-16');
  assert.equal(s.dayPresets['2026-12-10'], 'p1');
  s = applyPresetToWeek(s, 'p2', '2026-12-16'); // Mon 14 .. Sun 20 -> p2
  assert.equal(s.dayPresets['2026-12-14'], 'p2');
  assert.equal(s.dayPresets['2026-12-13'], 'p1'); // previous week untouched
  s = { ...s, dayPresets: { ...s.dayPresets, '2026-12-15': 'p1' } }; // Tuesday override
  assert.equal(blocksForDate(s, '2026-12-15').length, 2);
  assert.equal(blocksForDate(s, '2026-12-16').length, 1);
  assert.equal(blocksForDate(s, '2026-12-30').length, 1); // future -> default (p2)
});

test('goal rows: courses roll up into ACAD; statuses', () => {
  let s = materialize(setup(), '2026-12-16');
  s = { ...s, logs: [
    { id: 'l1', targetId: 'sleep', date: '2026-12-16', start: 60, end: 330 }, // 4.5h of 6h
    { id: 'l2', targetId: 'math', date: '2026-12-16', start: 780, end: 960 }, // 3h of 2h
  ] };
  const rows = goalRows(s, ['2026-12-16']);
  const sleep = rows.find((r) => r.id === 'sleep')!;
  const acad = rows.find((r) => r.id === 'acad')!;
  assert.equal(sleep.status, 'under');
  assert.equal(acad.planned, 120);
  assert.equal(acad.logged, 180);
  assert.equal(acad.status, 'over');
  assert.equal(acad.children[0].name, 'Mathematics');
  assert.equal(statusOf(60, 60), 'met');
  // totals across two days sum each day's own preset
  const two = goalRows(s, ['2026-12-15', '2026-12-16']);
  assert.equal(two.find((r) => r.id === 'sleep')!.planned, 720);
});

test('prefill uses the planned block', () => {
  const s = materialize(setup(), '2026-12-16');
  assert.deepEqual(prefillFor(s, '2026-12-16', 'math'), { start: 780, end: 900 });
  assert.equal(prefillFor(s, '2026-12-16', 'dsa'), null);
});


test('editing a log keeps midnight handling consistent', () => {
  // A log ending at 12 AM is stored as end 1440; the form shows 0 and must re-save as 1440.
  const parts = validateLog([], '2026-12-16', 1380, 1440 % 1440);
  assert.deepEqual(parts, [{ date: '2026-12-16', start: 1380, end: 1440 }]);
  // editing a log into an overnight one splits it, checking both days against other logs
  const logs = [
    { id: 'a', targetId: 'dsa', date: '2026-12-16', start: 1200, end: 1260 },
    { id: 'b', targetId: 'gym', date: '2026-12-17', start: 400, end: 460 },
  ];
  assert.ok(Array.isArray(validateLog(logs, '2026-12-16', 1320, 300, 'a')));
  assert.ok('error' in (validateLog(logs, '2026-12-16', 1320, 420, 'a') as object));
});

test('hours formatting for big numbers', () => {
  assert.equal(hoursNum(270), '4.5');
  assert.equal(hoursNum(395), '6.58');
  assert.equal(hoursNum(9790), '163');
  assert.equal(hoursNum(1500), '25');
});

test('deleting a preset leaves its days empty, not broken', () => {
  let s = materialize(setup(), '2026-12-16');
  s = { ...s, presets: s.presets.filter((p) => p.id !== 'p1') };
  assert.equal(blocksForDate(s, '2026-12-16').length, 0);
});


test('heatmap day score ignores NONPROD and caps each activity at its plan', () => {
  let s = materialize(setup(), '2026-12-16');
  s = {
    ...s,
    presets: [{ id: 'p1', name: 'P1', days: Array.from({ length: 7 }, () => [
      { id: 'g', targetId: 'gym', start: 480, end: 540 }, // 1h
      { id: 'd', targetId: 'dsa', start: 600, end: 720 }, // 2h
      { id: 'm', targetId: 'math', start: 780, end: 840 }, // 1h ACAD
      { id: 'n', targetId: 'nonprod', start: 1080, end: 1140 }, // 1h, not counted
    ]) }],
    logs: [
      { id: 'l1', targetId: 'dsa', date: '2026-12-16', start: 600, end: 900 }, // 5h of 2h -> counts 2h
      { id: 'l2', targetId: 'nonprod', date: '2026-12-16', start: 1080, end: 1200 },
    ],
  };
  const h = heatDay(s, '2026-12-16');
  assert.equal(h.day.planned, 240);
  assert.equal(h.day.logged, 120);
  assert.equal(h.day.ratio, 0.5);
  assert.equal(h.rows.dsa.ratio, 1);
  assert.equal(h.rows.gym.ratio, 0);
  assert.equal(h.rows.nonprod.ratio, 1);
  assert.equal(heatDay(s, '2026-12-17').day.ratio, 0); // planned, nothing logged
});


test('widget snapshot covers 14 days with progress and heat ratios', () => {
  let s = materialize(setup(), '2026-12-16');
  s = { ...s, logs: [{ id: 'l1', targetId: 'sleep', date: '2026-12-16', start: 60, end: 330 }] };
  const snap = widgetSnapshot(s, '2026-12-16');
  assert.equal(snap.days.length, 14);
  assert.equal(snap.days[0].d, '2026-12-10');
  const t = snap.days.find((x) => x.d === '2026-12-16')!;
  assert.equal(t.planned, 480); // 6h sleep + 2h maths
  assert.equal(t.logged, 270);
  assert.equal(t.day, 0); // maths planned, nothing productive logged
  assert.equal(snap.days[0].day, null); // before first log
  assert.equal(snap.days[13].planned, 480); // future day still knows its plan
});

console.log(`\n${passed} tests passed`);
