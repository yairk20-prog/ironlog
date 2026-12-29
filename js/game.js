/* ==========================================================================
   game.js — the reasons to open the app on a day with nothing to log.

   Points, levels, badges, a weekly streak, a small challenge a day, and
   Ketli (קטלי) — a kettlebell with a face who reacts to how the day is
   going. Everything except the challenge is worked out from what the app
   already stores (workouts, sets, nutrition days, weigh-ins), so it needs
   no migration, survives a restore from backup, and can never disagree
   with the history: delete a workout and its points go with it.

   compute() is pure (data in, state out) so it can be tested directly;
   load() gathers the data for it.
   ========================================================================== */

import * as db from './db.js';
import { todayISO, oneRM, proteinTarget } from './logic.js';
import { dayWater } from './food.js';
import { planDays, goalList } from './programs.js';

export const GLASS_ML = 250;
const DAY = 86400000;

/* ---------- points ---------- */

export const POINTS = {
  workout: 100,        // a full strength session (plan or off-plan)
  cardio: 80,          // any cardio session
  light: 50,           // posture, stretch, a challenge set, a quick pass
  water: 20,           // a day the water target was reached
  protein: 20,         // a day protein reached 95% of its target
  pr: 30,              // a new best (estimated 1RM) on an exercise
  challenge: 40,       // the daily challenge, done
  week: 100            // a week that met the weekly goal
};

const LIGHT = new Set(['posture', 'stretch']);

/** What one finished workout is worth, and what kind it was. */
export function workoutKind(w) {
  if (w.cardio) return 'cardio';
  if (LIGHT.has(w.template_id) || w.challenge || w.quick || (w.slots || []).length <= 2) return 'light';
  return 'workout';
}

/* ---------- levels ----------
   Level L starts at 50·L·(L−1) points: 100 to reach 2, 300 for 3, 1000
   for 5, 4500 for 10. Four sessions a week with water and protein mostly
   hit is roughly 700 a week — a level every week or two early on, slowing
   to one a month by the twenties. */

export const levelStart = (L) => 50 * L * (L - 1);

export function levelOf(xp) {
  let L = 1;
  while (levelStart(L + 1) <= xp) L++;
  const from = levelStart(L);
  const to = levelStart(L + 1);
  return { level: L, from, to, into: xp - from, need: to - xp, pct: (xp - from) / (to - from) };
}

const TITLES = [
  [1, 'מתחיל'], [3, 'בדרך'], [5, 'מתחזק'], [8, 'רציני'], [12, 'חזק'], [17, 'ברזל'], [23, 'אגדה']
];
export const levelTitle = (L) => TITLES.filter(([n]) => L >= n).pop()[1];

/** Ketli grows up: what she wears at each level. */
export function stageOf(L) {
  if (L >= 20) return 5;   // crown
  if (L >= 15) return 4;   // cape
  if (L >= 10) return 3;   // medal
  if (L >= 6) return 2;    // wristbands
  if (L >= 3) return 1;    // headband
  return 0;
}
export const STAGE_NAMES = ['קטלי הקטנה', 'עם סרט זיעה', 'עם מגני יד', 'עם מדליה', 'עם גלימה', 'עם כתר'];

/* ---------- the week ---------- */

/** Sunday of the week that holds iso (weeks start on Sunday here). */
export function weekStart(iso) {
  const d = new Date(`${iso}T12:00:00`);
  d.setDate(d.getDate() - d.getDay());
  return todayISO(d);
}

const addDays = (iso, n) => {
  const d = new Date(`${iso}T12:00:00`);
  d.setDate(d.getDate() + n);
  return todayISO(d);
};

/** How many training days a week the plan asks for (cardio days count). */
export function weeklyGoal(settings) {
  const days = planDays(settings);
  const active = days.filter((d) => d !== 'rest').length;
  return Math.max(1, Math.min(7, Math.round((active * 7) / days.length)));
}

/* ---------- the daily challenge ---------- */

/* Small, doable anywhere, done in pieces through the day. `step` is what
   one tap adds; `auto` ones fill themselves from what is logged. */
export const CHALLENGES = [
  { id: 'pushups', ico: '💪', name: '40 שכיבות סמיכה עד הערב', goal: 40, step: 10, unit: 'חזרות', how: 'בכמה סטים שבא לך. קשה? על הברכיים זה גם נחשב.' },
  { id: 'squats', ico: '🦵', name: '60 סקוואטים במשקל גוף', goal: 60, step: 15, unit: 'חזרות', how: 'ארבעה סטים של 15 לאורך היום — גם בהפסקה מהמחשב.' },
  { id: 'plank', ico: '🧱', name: '3 דקות פלאנק בסך הכל', goal: 180, step: 30, unit: 'שניות', how: 'חצי דקה בכל פעם. גב ישר, בטן אסופה.' },
  { id: 'lunges', ico: '🚶', name: '40 מכרעים — 20 לכל רגל', goal: 40, step: 10, unit: 'חזרות', how: 'צעד גדול, ברך אחורית כמעט נוגעת ברצפה.' },
  { id: 'walk', ico: '👟', name: 'הליכה של 20 דקות', goal: 20, step: 5, unit: 'דקות', how: 'אפשר בחלקים — אחרי ארוחה זה הכי טוב.' },
  { id: 'stairs', ico: '🪜', name: '10 קומות במדרגות', goal: 10, step: 2, unit: 'קומות', how: 'במקום המעלית, בכל פעם שיש הזדמנות.' },
  { id: 'wallsit', ico: '🧘', name: '2 דקות ישיבה על הקיר', goal: 120, step: 30, unit: 'שניות', how: 'גב צמוד לקיר, ברכיים ב-90 מעלות.' },
  { id: 'calves', ico: '🦶', name: '100 הרמות עקבים', goal: 100, step: 25, unit: 'חזרות', how: 'על מדרגה, לאט למטה ומהר למעלה.' },
  { id: 'veggies', ico: '🥗', name: 'ירק בשלוש ארוחות היום', goal: 3, step: 1, unit: 'ארוחות', how: 'סלט, מלפפון ביד, ירקות במחבת — הכל נחשב.' },
  { id: 'water', ico: '💧', name: 'לסגור את טבעת המים', auto: 'water', unit: 'כוסות', how: 'מתמלא לבד מהכוסות שאתה רושם.' },
  { id: 'protein', ico: '🥩', name: 'להגיע ליעד החלבון', auto: 'protein', unit: 'ג׳', how: 'מתמלא לבד ממה שאתה רושם בתזונה.' },
  { id: 'stretch', ico: '🤸', name: '5 דקות מתיחות', goal: 1, step: 1, unit: '', how: 'יש סשן מוכן — כפתור "מתיחות" למטה.' }
];

/** The same challenge all day, a different one most days. */
export function challengeFor(iso) {
  let h = 0;
  for (const ch of iso) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return CHALLENGES[h % CHALLENGES.length];
}

/* ---------- badges ---------- */

export const BADGES = [
  { id: 'first', ico: '🏁', name: 'צעד ראשון', desc: 'אימון ראשון', of: (s) => [s.sessions, 1] },
  { id: 'w10', ico: '🔟', name: 'עשירייה', desc: '10 אימונים', of: (s) => [s.sessions, 10] },
  { id: 'w25', ico: '🥉', name: 'רבע מאה', desc: '25 אימונים', of: (s) => [s.sessions, 25] },
  { id: 'w50', ico: '🥈', name: 'חמישים', desc: '50 אימונים', of: (s) => [s.sessions, 50] },
  { id: 'w100', ico: '🥇', name: 'מאה', desc: '100 אימונים', of: (s) => [s.sessions, 100] },
  { id: 'pr1', ico: '⚡', name: 'שיא ראשון', desc: 'שיא אישי בתרגיל', of: (s) => [s.prs, 1] },
  { id: 'pr10', ico: '🏆', name: 'שובר שיאים', desc: '10 שיאים אישיים', of: (s) => [s.prs, 10] },
  { id: 'water7', ico: '💧', name: 'אלוף המים', desc: '7 ימים ביעד המים', of: (s) => [s.waterDays, 7] },
  { id: 'protein7', ico: '🥩', name: 'מכונת חלבון', desc: '7 ימים ביעד החלבון', of: (s) => [s.proteinDays, 7] },
  { id: 'cardio5', ico: '❤️', name: 'לב חזק', desc: '5 אימוני אירובי', of: (s) => [s.cardio, 5] },
  { id: 'km42', ico: '🏃', name: 'מרתון מצטבר', desc: '42 ק״מ בסך הכל', of: (s) => [Math.floor(s.km), 42] },
  { id: 'week1', ico: '📅', name: 'שבוע מושלם', desc: 'עמדת ביעד השבועי', of: (s) => [s.goodWeeks, 1] },
  { id: 'streak4', ico: '🔥', name: 'חודש של ברזל', desc: '4 שבועות ברצף ביעד', of: (s) => [s.bestWeekStreak, 4] },
  { id: 'tons10', ico: '🏗️', name: '10 טון', desc: '10,000 ק״ג הרמת בסך הכל', of: (s) => [Math.floor(s.tons * 10) / 10, 10] },
  { id: 'early', ico: '🌅', name: 'ציפור מוקדמת', desc: 'אימון שהסתיים לפני 8:00', of: (s) => [s.early, 1] },
  { id: 'night', ico: '🦉', name: 'ינשוף', desc: 'אימון שהתחיל אחרי 21:00', of: (s) => [s.night, 1] },
  { id: 'ch10', ico: '🎯', name: 'אוהב אתגרים', desc: '10 אתגרים יומיים', of: (s) => [s.challenges, 10] },
  { id: 'weigh4', ico: '⚖️', name: 'על המשקל', desc: '4 שקילות', of: (s) => [s.weighIns, 4] }
];

/* ---------- PRs from the set log ---------- */

/** A new best estimated 1RM on an exercise, at most one per exercise per workout. */
export function countPRs(sets, workouts) {
  const when = new Map(workouts.map((w) => [w.id, w.started_at || w.finished_at || 0]));
  const perWorkout = new Map();       // workout → exercise → best e1rm
  for (const s of sets) {
    if (s.is_warmup || !(s.weight_kg > 0) || !(s.reps > 0) || !when.has(s.workout_id)) continue;
    const m = perWorkout.get(s.workout_id) || new Map();
    m.set(s.exercise_id, Math.max(m.get(s.exercise_id) || 0, oneRM(s.weight_kg, s.reps)));
    perWorkout.set(s.workout_id, m);
  }
  const order = [...perWorkout.keys()].sort((a, b) => when.get(a) - when.get(b));
  const best = new Map();
  let prs = 0;
  for (const wid of order) {
    for (const [ex, e1] of perWorkout.get(wid)) {
      const before = best.get(ex);
      if (before != null && e1 > before + 0.01) prs++;
      if (before == null || e1 > before) best.set(ex, e1);
    }
  }
  return prs;
}

/* ---------- everything at once ---------- */

/**
 * The whole game state from stored data.
 * @param {object} d { workouts, sets, days (nutrition logs), weighIns, challengeLog, settings, now }
 */
export function compute(d) {
  const settings = d.settings || {};
  const now = d.now || new Date();
  const today = todayISO(now);
  const workouts = (d.workouts || []).filter((w) => w.completed);
  const profile = { ...settings, goals: goalList(settings) };
  const waterTarget = settings.waterTarget || 3000;

  /* sessions */
  const trainedDays = new Set(workouts.map((w) => w.date));
  let xp = 0;
  const tally = { workout: 0, cardio: 0, light: 0 };
  let early = 0, night = 0, km = 0;
  for (const w of workouts) {
    const k = workoutKind(w);
    tally[k]++;
    xp += POINTS[k];
    if (w.cardio?.distance_km) km += w.cardio.distance_km;
    if (w.finished_at && new Date(w.finished_at).getHours() < 8) early++;
    if (w.started_at && new Date(w.started_at).getHours() >= 21) night++;
  }

  /* nutrition days */
  let waterDays = 0, proteinDays = 0;
  const byDate = new Map();
  for (const day of d.days || []) {
    byDate.set(day.date, day);
    if (dayWater(day) >= waterTarget) { waterDays++; xp += POINTS.water; }
    const pt = proteinTarget(profile, trainedDays.has(day.date));
    if (pt && (day.protein_grams || 0) >= pt * 0.95) { proteinDays++; xp += POINTS.protein; }
  }

  /* bests and volume */
  const prs = countPRs(d.sets || [], workouts);
  xp += prs * POINTS.pr;
  const tons = (d.sets || []).filter((s) => !s.is_warmup).reduce((a, s) => a + (s.weight_kg || 0) * (s.reps || 0), 0) / 1000;

  /* daily challenges */
  const log = d.challengeLog || {};
  const challenges = Object.values(log).filter((c) => c && c.done).length;
  xp += challenges * POINTS.challenge;

  /* weeks */
  const goal = weeklyGoal(settings);
  const thisWeek = weekStart(today);
  const daysInWeek = (ws) => [...trainedDays].filter((iso) => iso >= ws && iso < addDays(ws, 7)).length;
  const first = [...trainedDays].sort()[0];
  let goodWeeks = 0, run = 0, bestWeekStreak = 0, weekStreak = 0;
  if (first) {
    for (let ws = weekStart(first); ws <= thisWeek; ws = addDays(ws, 7)) {
      const ok = daysInWeek(ws) >= goal;
      if (ok) { goodWeeks++; run++; xp += POINTS.week; } else if (ws !== thisWeek) run = 0;
      bestWeekStreak = Math.max(bestWeekStreak, run);
    }
    weekStreak = run;   // the current week counts once it is met; until then the streak stands from last week
  }

  const sessions = workouts.length;
  const stats = {
    sessions, cardio: tally.cardio, prs, waterDays, proteinDays, km, tons, goodWeeks, bestWeekStreak,
    early, night, challenges, weighIns: (d.weighIns || []).length
  };

  const badges = BADGES.map((b) => {
    const [have, need] = b.of(stats);
    return { ...b, have, need, got: have >= need, pct: Math.min(1, have / need) };
  });

  /* this week, Sunday to Saturday */
  const week = Array.from({ length: 7 }, (_, i) => {
    const iso = addDays(thisWeek, i);
    return { iso, dow: i, done: trainedDays.has(iso), today: iso === today, future: iso > today };
  });
  const weekDone = week.filter((x) => x.done).length;

  /* today */
  const td = byDate.get(today);
  const trainedToday = trainedDays.has(today);
  const pTarget = proteinTarget(profile, trainedToday) || 0;
  const water = dayWater(td);
  const todayState = {
    trained: trainedToday,
    glasses: Math.floor(water / GLASS_ML + 0.001),
    glassesTotal: Math.max(1, Math.round(waterTarget / GLASS_ML)),
    waterMl: water,
    waterTarget,
    protein: Math.round(td?.protein_grams || 0),
    proteinTarget: Math.round(pTarget)
  };

  /* today's challenge */
  const ch = challengeFor(today);
  const mine = log[today]?.id === ch.id ? log[today] : { id: ch.id, n: 0, done: false };
  let progress, goalN;
  if (ch.auto === 'water') { progress = todayState.glasses; goalN = todayState.glassesTotal; }
  else if (ch.auto === 'protein') { progress = todayState.protein; goalN = todayState.proteinTarget || 1; }
  else { progress = mine.n || 0; goalN = ch.goal; }
  const challenge = { ...ch, progress: Math.min(progress, goalN), goal: goalN, done: !!mine.done || progress >= goalN };

  return {
    xp, ...levelOf(xp), title: '', stats, badges, earned: badges.filter((b) => b.got).length,
    goal, week, weekDone, weekStreak, bestWeekStreak, today: todayState, challenge
  };
}

/** Everything compute() needs, from the database. */
export async function load(settings, now = new Date()) {
  const [workouts, sets, days, weighIns, challengeLog] = await Promise.all([
    db.all('workouts'),
    db.all('set_logs'),
    db.all('nutrition_logs'),
    db.all('body_logs').then((r) => r.filter((x) => x.weight > 0)).catch(() => []),
    db.setting('challengeLog', {})
  ]);
  const st = compute({ workouts, sets, days, weighIns, challengeLog, settings, now });
  st.title = levelTitle(st.level);
  return st;
}

/**
 * Add to today's challenge (a tap is one step). Auto challenges fill
 * themselves; a done challenge is marked once, for its points.
 * @returns {Promise<{n:number, done:boolean, justDone:boolean}>}
 */
export async function stepChallenge(by = 1, now = new Date()) {
  const today = todayISO(now);
  const ch = challengeFor(today);
  const log = { ...(await db.setting('challengeLog', {})) };
  const cur = log[today]?.id === ch.id ? { ...log[today] } : { id: ch.id, n: 0, done: false };
  if (ch.auto) return { n: cur.n, done: cur.done, justDone: false };
  const wasDone = cur.done;
  cur.n = Math.max(0, Math.min(ch.goal, (cur.n || 0) + by * ch.step));
  cur.done = cur.n >= ch.goal;
  log[today] = cur;
  /* Keep a season of history — enough for the badge, small enough to sync. */
  const keep = Object.keys(log).sort().slice(-400);
  const trimmed = Object.fromEntries(keep.map((k) => [k, log[k]]));
  await db.setSetting('challengeLog', trimmed);
  return { n: cur.n, done: cur.done, justDone: cur.done && !wasDone };
}

/** An auto challenge that just filled up is recorded so its points stay. */
export async function settleAutoChallenge(state, now = new Date()) {
  const ch = state.challenge;
  if (!ch.auto || !ch.done) return false;
  const today = todayISO(now);
  const log = { ...(await db.setting('challengeLog', {})) };
  if (log[today]?.id === ch.id && log[today].done) return false;
  log[today] = { id: ch.id, n: ch.progress, done: true };
  await db.setSetting('challengeLog', log);
  return true;
}

/**
 * Level-ups and badges since the last look — each celebrated once. The
 * very first look records what is there without a fanfare, so someone with
 * months of history isn't greeted by fifteen popups.
 */
export async function news(state) {
  const seen = await db.setting('gameSeen', null);
  const got = state.badges.filter((b) => b.got).map((b) => b.id);
  await db.setSetting('gameSeen', { level: state.level, badges: got });
  if (!seen) return { levelUp: false, badges: [] };
  const fresh = state.badges.filter((b) => b.got && !(seen.badges || []).includes(b.id));
  return { levelUp: state.level > (seen.level || 1), badges: fresh };
}

/* ---------- Ketli ---------- */

/**
 * How Ketli feels and what she says, from the day so far.
 * @param {object} st compute() state
 * @param {object} ctx { active:boolean, planned:string|null (what the plan has today), rest:boolean, name, now }
 */
export function mood(st, { active = false, planned = null, rest = false, name = '', now = new Date() } = {}) {
  const h = now.getHours();
  const t = st.today;
  const hi = name ? `${name}, ` : '';
  /* A workout name mixes Hebrew with Latin letters ("דחיפה A"): isolated, it keeps its order inside the sentence. */
  if (planned) planned = `\u2068${planned}\u2069`;
  const waterDone = t.glasses >= t.glassesTotal;
  const proteinDone = t.proteinTarget && t.protein >= t.proteinTarget * 0.95;
  const expected = Math.max(0, Math.min(1, (h - 8) / 12)) * t.glassesTotal;

  if (active) return { face: 'fire', line: `${hi}אנחנו באמצע אימון! חוזרים להשלים? 🔥` };
  if (waterDone && proteinDone && (t.trained || rest)) return { face: 'party', line: 'סגרת הכל היום! אני רוקדת 🎉' };
  if (h >= 23 || h < 5) return { face: 'sleepy', line: planned ? `לילה טוב 😴 מחר: ${planned}` : 'לילה טוב 😴 שינה טובה = שריר טוב' };
  if (h >= 11 && t.glasses < expected - 2) {
    return { face: 'thirsty', line: t.glasses ? `שתית רק ${t.glasses} כוסות היום… אני מתייבשת 🥵 עוד כוס?` : 'עוד לא שתית היום אפילו כוס… אני מתייבשת 🥵' };
  }
  if (h >= 17 && t.proteinTarget && t.protein < t.proteinTarget * 0.5) {
    return { face: 'hungry', line: `רק ${t.protein} ג׳ חלבון עד עכשיו… בטן מקרקרת 🍗` };
  }
  if (t.trained) return { face: 'proud', line: proteinDone ? 'אימון בכיס וחלבון ביעד. גאה בך 💪' : 'אימון בכיס 💪 עכשיו חלבון ומים, ואני מרוצה' };
  if (rest) return { face: 'chill', line: 'יום מנוחה. השרירים גדלים עכשיו, תן להם 😌' };
  if (planned) {
    if (h < 12) return { face: 'eager', line: `${hi}בוקר טוב! היום ${planned}. מתי יוצאים? 😃` };
    return { face: 'eager', line: `${hi}${planned} מחכה לנו היום. אני מוכנה! 🏋️` };
  }
  return { face: 'happy', line: 'היי! מה עושים היום? 😊' };
}

/* What she says when poked — a small surprise each tap. */
export const POKES = [
  'ידעת? השריר נבנה במנוחה, לא באימון עצמו.',
  'שתי כוסות מים לפני אימון = כוח וסיבולת טובים יותר.',
  'שינה של 7 שעות שווה יותר מכל תוסף.',
  'חלבון בכל ארוחה עדיף על הכל בבת אחת בערב.',
  'הסט האחרון הוא זה שבונה. השאר הם חימום 😉',
  'תעשה לי טובה, תשתה כוס מים 🙏',
  'עקביות > שלמות. אימון קצר עדיף על אימון שלא קרה.',
  'הליכה של 10 דקות אחרי ארוחה מורידה את הסוכר בדם.',
  'אוי, זה דגדג! 😂',
  'אני משקולת, לא כרית 😤',
  'כל אימון = נקודות. כל נקודה = אני גדלה 🌱',
  'נשימה החוצה במאמץ, פנימה בחזרה.',
  'קפה לפני אימון? 30–60 דקות לפני זה הכי אפקטיבי ☕',
  'מתיחות אחרי אימון, לא לפני. לפני — חימום דינמי.',
  'אני כבר מחכה לאימון הבא 😍',
  'שיא אישי מגיע מעוד חזרה אחת, לא מעוד 10 ק״ג.'
];
