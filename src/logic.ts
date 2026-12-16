// Pure logic for Tempo: no React Native imports, so it can be unit-tested with plain Node.

export type ID = string;

export type Activity = {
  id: ID;
  name: string;
  desc: string;
  color: string;
  icon: string;
  isAcad?: boolean; // the ACAD group; its courses are logged/scheduled individually
};

export type Course = { id: ID; name: string; total: number; color: string };

export type Evaluation = {
  id: ID;
  courseId: ID;
  name: string;
  max: number; // marks the evaluation is out of
  weight: number; // % of the course total this evaluation is worth
  scored: number | null;
  average: number | null;
};

/** Planned block. start/end are minutes since midnight; end may be 1440 (12 AM, end of day). */
export type Block = { id: ID; targetId: ID; start: number; end: number };

/** days[0] = Monday ... days[6] = Sunday */
export type Preset = { id: ID; name: string; days: Block[][] };

export type Log = { id: ID; targetId: ID; date: string; start: number; end: number };

export type AppState = {
  version: 1;
  activities: Activity[];
  courses: Course[];
  evals: Evaluation[];
  presets: Preset[];
  defaultPresetId: ID | null;
  /** Preset used on each day. Past days are frozen here so later changes never rewrite history. */
  dayPresets: Record<string, ID | 'none'>;
  logs: Log[];
  startDate: string;
  lastExportAt: string | null;
};

export const ACAD_ID = 'acad';
export const DAY_MIN = 1440;

// ---------- ids ----------
export function uid(prefix: string): ID {
  return `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

// ---------- dates (local, as YYYY-MM-DD strings) ----------
const pad = (n: number) => String(n).padStart(2, '0');

export function dateStr(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
export function todayStr(): string {
  return dateStr(new Date());
}
export function parseDate(s: string): Date {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d, 12); // noon avoids DST edge cases
}
export function addDays(s: string, n: number): string {
  const d = parseDate(s);
  d.setDate(d.getDate() + n);
  return dateStr(d);
}
/** Monday = 0 ... Sunday = 6 */
export function weekdayIndex(s: string): number {
  return (parseDate(s).getDay() + 6) % 7;
}
export function mondayOf(s: string): string {
  return addDays(s, -weekdayIndex(s));
}
export function datesBetween(from: string, to: string): string[] {
  const out: string[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) out.push(d);
  return out;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
export const WEEKDAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
export const WEEKDAY_SHORT = WEEKDAYS;

export function fmtDate(s: string, withYear = false): string {
  const d = parseDate(s);
  const base = `${WEEKDAYS[weekdayIndex(s)]}, ${MONTHS[d.getMonth()]} ${d.getDate()}`;
  return withYear ? `${base}, ${d.getFullYear()}` : base;
}
export function fmtMonthDay(s: string, withYear = true): string {
  const d = parseDate(s);
  return `${MONTHS[d.getMonth()]} ${d.getDate()}${withYear ? `, ${d.getFullYear()}` : ''}`;
}
export function monthTitle(year: number, month: number): string {
  return `${['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][month]} ${year}`;
}

// ---------- time ----------
export function fmtTime(min: number): string {
  const m = ((min % DAY_MIN) + DAY_MIN) % DAY_MIN;
  const h = Math.floor(m / 60);
  const mm = m % 60;
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${pad(mm)} ${h < 12 ? 'AM' : 'PM'}`;
}
/** 90 -> "1.5h", 45 -> "0.75h", 0 -> "0h" */
export function fmtHours(min: number): string {
  const h = Math.round((min / 60) * 100) / 100;
  return `${h}h`;
}
/** Hours for big numbers: 2 decimals under 10h, 1 under 100h, whole above. */
export function hoursNum(min: number): string {
  const h = min / 60;
  const d = h < 10 ? 100 : h < 100 ? 10 : 1;
  return String(Math.round(h * d) / d);
}

/** 90 -> "1h 30m" */
export function fmtDur(min: number): string {
  const h = Math.floor(min / 60);
  const m = min % 60;
  if (h && m) return `${h}h ${m}m`;
  if (h) return `${h}h`;
  return `${m}m`;
}

// ---------- intervals ----------
export function overlaps(list: { start: number; end: number }[], start: number, end: number): boolean {
  return list.some((i) => start < i.end && end > i.start);
}

export type LogPart = { date: string; start: number; end: number };

/** A log whose end is at/before its start crosses midnight and is split across the two days. */
export function splitLog(date: string, start: number, end: number): LogPart[] | { error: string } {
  if (start === end) return { error: 'Start and end time are the same.' };
  if (end > start) return [{ date, start, end }];
  const parts: LogPart[] = [{ date, start, end: DAY_MIN }];
  if (end > 0) parts.push({ date: addDays(date, 1), start: 0, end });
  return parts;
}

/** Validate a new/edited log. Returns the parts to save or an error. */
export function validateLog(
  logs: Log[],
  date: string,
  start: number,
  end: number,
  excludeId?: ID,
): LogPart[] | { error: string } {
  const parts = splitLog(date, start, end);
  if ('error' in parts) return parts;
  for (const p of parts) {
    const sameDay = logs.filter((l) => l.date === p.date && l.id !== excludeId);
    const clash = sameDay.find((l) => p.start < l.end && p.end > l.start);
    if (clash) {
      return {
        error: `Overlaps an existing log on ${fmtDate(p.date)} (${fmtTime(clash.start)} – ${fmtTime(clash.end)}).`,
      };
    }
  }
  return parts;
}

/** Planned blocks never cross midnight. A "To" of 12:00 AM means the end of the day. */
export function validateBlock(
  blocks: Block[],
  start: number,
  end: number,
  excludeId?: ID,
): { start: number; end: number } | { error: string } {
  const e = end === 0 ? DAY_MIN : end;
  if (e <= start) {
    return { error: "Planned blocks can't cross midnight. Split it into two blocks, e.g. 11 PM – 12 AM and 12 AM – 7 AM." };
  }
  const others = blocks.filter((b) => b.id !== excludeId);
  const clash = others.find((b) => start < b.end && e > b.start);
  if (clash) return { error: `Overlaps another block (${fmtTime(clash.start)} – ${fmtTime(clash.end)}).` };
  return { start, end: e };
}

// ---------- presets per day ----------
export function presetIdForDate(s: AppState, date: string): ID | null {
  const v = s.dayPresets[date];
  if (v === 'none') return null;
  if (v) return s.presets.some((p) => p.id === v) ? v : null;
  return s.defaultPresetId;
}

/** Freeze the preset for every past day up to today that has none yet. */
export function materialize(s: AppState, today: string): AppState {
  let changed = false;
  const dp = { ...s.dayPresets };
  for (let d = s.startDate; d <= today; d = addDays(d, 1)) {
    if (!(d in dp)) {
      dp[d] = s.defaultPresetId ?? 'none';
      changed = true;
    }
  }
  return changed ? { ...s, dayPresets: dp } : s;
}

export function applyPresetToWeek(s: AppState, presetId: ID, today: string): AppState {
  const mon = mondayOf(today);
  const dp = { ...s.dayPresets };
  for (let i = 0; i < 7; i++) dp[addDays(mon, i)] = presetId;
  return { ...s, defaultPresetId: presetId, dayPresets: dp };
}

export function blocksForDate(s: AppState, date: string): Block[] {
  const id = presetIdForDate(s, date);
  const p = s.presets.find((x) => x.id === id);
  if (!p) return [];
  return [...p.days[weekdayIndex(date)]].sort((a, b) => a.start - b.start);
}

// ---------- targets & groups ----------
export type Target = { id: ID; name: string; color: string; icon: string; kind: 'activity' | 'course' };

export function targets(s: AppState): Target[] {
  const out: Target[] = [];
  for (const a of s.activities) {
    out.push({ id: a.id, name: a.name, color: a.color, icon: a.icon, kind: 'activity' });
    if (a.isAcad) {
      for (const c of s.courses) out.push({ id: c.id, name: c.name, color: c.color, icon: 'book-open-variant', kind: 'course' });
    }
  }
  return out;
}
export function findTarget(s: AppState, id: ID): Target | undefined {
  return targets(s).find((t) => t.id === id);
}
/** Courses count towards ACAD. */
export function groupOf(s: AppState, targetId: ID): ID {
  return s.courses.some((c) => c.id === targetId) ? ACAD_ID : targetId;
}

// ---------- planned vs logged ----------
export type Status = 'over' | 'met' | 'under' | 'none';
export function statusOf(planned: number, logged: number): Status {
  if (planned === 0 && logged === 0) return 'none';
  if (logged > planned) return 'over';
  if (logged === planned) return 'met';
  return 'under';
}

export type GoalRow = {
  id: ID;
  name: string;
  color: string;
  icon: string;
  planned: number;
  logged: number;
  status: Status;
  children: GoalRow[];
};

/** Per-target minutes summed over the given dates. */
export function sumByTarget(s: AppState, dates: string[]): { planned: Map<ID, number>; logged: Map<ID, number> } {
  const set = new Set(dates);
  const planned = new Map<ID, number>();
  const logged = new Map<ID, number>();
  for (const d of dates) {
    for (const b of blocksForDate(s, d)) planned.set(b.targetId, (planned.get(b.targetId) ?? 0) + (b.end - b.start));
  }
  for (const l of s.logs) {
    if (set.has(l.date)) logged.set(l.targetId, (logged.get(l.targetId) ?? 0) + (l.end - l.start));
  }
  return { planned, logged };
}

export function goalRows(s: AppState, dates: string[]): GoalRow[] {
  const { planned, logged } = sumByTarget(s, dates);
  const rows: GoalRow[] = [];
  for (const a of s.activities) {
    let p = planned.get(a.id) ?? 0;
    let l = logged.get(a.id) ?? 0;
    const children: GoalRow[] = [];
    if (a.isAcad) {
      for (const c of s.courses) {
        const cp = planned.get(c.id) ?? 0;
        const cl = logged.get(c.id) ?? 0;
        p += cp;
        l += cl;
        children.push({ id: c.id, name: c.name, color: c.color, icon: 'book-open-variant', planned: cp, logged: cl, status: statusOf(cp, cl), children: [] });
      }
    }
    rows.push({ id: a.id, name: a.name, color: a.color, icon: a.icon, planned: p, logged: l, status: statusOf(p, l), children });
  }
  return rows;
}

export function firstLogDate(s: AppState): string | null {
  let min: string | null = null;
  for (const l of s.logs) if (min === null || l.date < min) min = l.date;
  return min;
}

/** Planned time from the first planned block for a target on a date, to prefill the Log form. */
export function prefillFor(s: AppState, date: string, targetId: ID): { start: number; end: number } | null {
  const b = blocksForDate(s, date).filter((x) => x.targetId === targetId);
  if (!b.length) return null;
  const loggedToday = s.logs.filter((l) => l.date === date);
  const free = b.find((x) => !overlaps(loggedToday, x.start, x.end)) ?? b[0];
  return { start: free.start, end: free.end };
}

// ---------- academics ----------
export type CourseMarks = {
  outOf: number; // course-total marks covered by graded evaluations
  you: number;
  avg: number;
  diff: number;
  donePct: number; // % of the course total graded so far
  allocatedPct: number; // % of the course total assigned to evaluations (graded or not)
  graded: number;
};

export function evalContribution(course: Course, e: Evaluation): number {
  return (e.weight / 100) * course.total;
}

export function courseMarks(course: Course, evals: Evaluation[]): CourseMarks {
  const mine = evals.filter((e) => e.courseId === course.id);
  let outOf = 0, you = 0, avg = 0, donePct = 0, allocatedPct = 0, graded = 0;
  for (const e of mine) {
    allocatedPct += e.weight;
    if (e.scored === null || e.average === null || !(e.max > 0)) continue;
    const c = evalContribution(course, e);
    outOf += c;
    you += (e.scored / e.max) * c;
    avg += (e.average / e.max) * c;
    donePct += e.weight;
    graded++;
  }
  return { outOf, you, avg, diff: you - avg, donePct, allocatedPct, graded };
}

export function fmtMarks(n: number): string {
  const r = Math.round(n * 100) / 100;
  return String(r);
}

// ---------- initial state & backup validation ----------
export function initialState(today: string): AppState {
  const presetId = 'p_week1';
  return {
    version: 1,
    activities: [
      { id: 'sleep', name: 'SLEEP', desc: 'Rest & recovery', color: '#A78BFA', icon: 'weather-night' },
      { id: 'gym', name: 'GYM', desc: 'Fitness & training', color: '#7DDC8A', icon: 'dumbbell' },
      { id: 'dsa', name: 'DSA', desc: 'Data structures & algorithms', color: '#6EA8FE', icon: 'code-tags' },
      { id: 'nonprod', name: 'NONPROD', desc: 'Downtime & leisure', color: '#F472B6', icon: 'coffee' },
      { id: ACAD_ID, name: 'ACAD', desc: 'Courses', color: '#F5B85A', icon: 'book-open-variant', isAcad: true },
    ],
    courses: [],
    evals: [],
    presets: [{ id: presetId, name: 'Week Preset 1', days: [[], [], [], [], [], [], []] }],
    defaultPresetId: presetId,
    dayPresets: {},
    logs: [],
    startDate: today,
    lastExportAt: null,
  };
}

export function isValidState(x: unknown): x is AppState {
  const s = x as AppState;
  return (
    !!s &&
    typeof s === 'object' &&
    s.version === 1 &&
    Array.isArray(s.activities) &&
    Array.isArray(s.courses) &&
    Array.isArray(s.evals) &&
    Array.isArray(s.presets) &&
    Array.isArray(s.logs) &&
    typeof s.dayPresets === 'object' &&
    typeof s.startDate === 'string'
  );
}

// ---------- 7-day heatmap ----------
export const HEAT_ROWS = ['gym', 'nonprod', ACAD_ID, 'dsa'] as const;
/** Activities counted towards the overall day score (NONPROD is shown but not counted). */
export const PRODUCTIVE = ['gym', ACAD_ID, 'dsa'];

export type HeatCell = { planned: number; logged: number; ratio: number | null };

/**
 * ratio = logged / planned, capped at 1. null when nothing was planned or logged.
 * Logging something with nothing planned counts as 1.
 */
function cell(planned: number, logged: number): HeatCell {
  if (!planned && !logged) return { planned, logged, ratio: null };
  return { planned, logged, ratio: planned ? Math.min(1, logged / planned) : 1 };
}

export function heatDay(s: AppState, date: string): { rows: Record<string, HeatCell>; day: HeatCell } {
  const g = goalRows(s, [date]);
  const rows: Record<string, HeatCell> = {};
  for (const id of HEAT_ROWS) {
    const r = g.find((x) => x.id === id);
    rows[id] = cell(r?.planned ?? 0, r?.logged ?? 0);
  }
  // Day score: each productive activity contributes at most its planned time,
  // so overdoing one activity can't hide skipping another.
  let planned = 0, logged = 0, extra = 0;
  for (const id of PRODUCTIVE) {
    const r = g.find((x) => x.id === id);
    if (!r) continue;
    planned += r.planned;
    logged += Math.min(r.logged, r.planned);
    if (!r.planned) extra += r.logged;
  }
  const day = planned ? { planned, logged, ratio: logged / planned } : cell(0, extra);
  return { rows, day };
}

// ---------- widget snapshot ----------
/**
 * Data the iOS widgets read. Covers the last 7 days plus the next 7, so the widgets stay correct
 * (rolling over at midnight, showing planned time) even if the app isn't opened for a few days.
 * Ratios are 0..1 or null (nothing planned or logged).
 */
export type WidgetDay = {
  d: string;
  gym: number | null; nonprod: number | null; acad: number | null; dsa: number | null;
  day: number | null;
  planned: number; // all activities, minutes (matches the Day tab progress)
  logged: number;
};
export type WidgetSnapshot = { v: 1; generated: string; days: WidgetDay[] };

export function widgetSnapshot(s: AppState, today: string): WidgetSnapshot {
  const first = firstLogDate(s);
  const days: WidgetDay[] = [];
  for (let i = -6; i <= 7; i++) {
    const d = addDays(today, i);
    const h = heatDay(s, d);
    const before = !first || d < first;
    const g = goalRows(s, [d]);
    const r = (id: string) => (before ? null : h.rows[id]?.ratio ?? null);
    days.push({
      d,
      gym: r('gym'), nonprod: r('nonprod'), acad: r(ACAD_ID), dsa: r('dsa'),
      day: before ? null : h.day.ratio,
      planned: g.reduce((a, x) => a + x.planned, 0),
      logged: g.reduce((a, x) => a + x.logged, 0),
    });
  }
  return { v: 1, generated: new Date().toISOString(), days };
}
