/* ==========================================================================
   guidance.js — how much: the weight to put on, the reps to aim for, and
   the resistance, cadence and speed to set on a cardio machine.

   "Choose a comfortable starting weight" and "low resistance" leave the
   person standing next to the machine guessing. Everything here turns the
   plan into something to set and to feel: a number to start from, how to
   tell it is right, and what to change when it is not.

   Starting weights are deliberately conservative fractions of bodyweight
   (most people's first set at ~10 reps sits around them), adjusted for sex,
   experience and the rep range — a place to start and correct from, never
   a test. Cardio effort uses three scales that agree with each other: the
   1–10 effort scale, the talk test, and heart rate as a share of maximum
   (Tanaka: 208 − 0.7 × age).
   ========================================================================== */

import { fmtW } from './logic.js';

/* ---------- strength: where to start ---------- */

/* Fraction of bodyweight for a man of intermediate experience, ~10 reps.
   perHand: the number is one dumbbell / kettlebell (or one side). */
const START = {
  bb_squat: 0.6, front_squat: 0.45, goblet_squat: { f: 0.2, one: true }, leg_press: 1.0, hack_squat: 0.5,
  deadlift: 0.7, rdl: 0.5, db_rdl: { f: 0.15, perHand: true },
  bb_bench: 0.5, db_bench: { f: 0.18, perHand: true }, machine_chest_press: 0.4, smith_bench: 0.45,
  bb_incline: 0.4, db_incline: { f: 0.15, perHand: true }, machine_incline: 0.35,
  bb_ohp: 0.3, db_shoulder_press: { f: 0.12, perHand: true }, machine_shoulder_press: 0.3,
  bb_row: 0.45, db_row: { f: 0.2, one: true }, tbar_row: 0.4, cable_row: 0.45, machine_row: 0.45,
  lat_pulldown: 0.5, neutral_pulldown: 0.5,
  bb_curl: 0.2, db_curl: { f: 0.08, perHand: true }, hammer_curl: { f: 0.09, perHand: true }, cable_curl: 0.15, preacher_curl: 0.15,
  cable_pushdown: 0.2, rope_pushdown: 0.15, skullcrusher: 0.2, db_overhead_tri: { f: 0.12, one: true }, close_grip_bench: 0.4,
  db_lateral: { f: 0.05, perHand: true }, cable_lateral: { f: 0.04, one: true }, machine_lateral: 0.15,
  db_fly: { f: 0.08, perHand: true }, cable_fly: { f: 0.08, one: true }, pec_deck: 0.3,
  rear_delt_fly: { f: 0.04, perHand: true }, cable_face_pull: 0.2, reverse_pec_deck: 0.2,
  leg_extension: 0.35, leg_curl: 0.3, seated_leg_curl: 0.3,
  standing_calf: 0.6, seated_calf: 0.4,
  hip_thrust: 0.6, cable_kickback: { f: 0.08, one: true }, machine_abduction: 0.4,
  bulgarian_split: { f: 0.1, perHand: true }, walking_lunge: { f: 0.1, perHand: true },
  db_shrug: { f: 0.2, perHand: true },
  kb_swing: { f: 0.2, one: true, kb: true }, kb_thruster: { f: 0.12, one: true, kb: true }, kb_clean: { f: 0.15, one: true, kb: true },
  farmer_carry: { f: 0.3, perHand: true }, renegade_row: { f: 0.1, perHand: true }, turkish_getup: { f: 0.08, one: true, kb: true },
  med_ball_slam: { f: 0.08, one: true }, sled_push: 0.6,
  cable_crunch: 0.3, pallof_press: 0.1, straight_arm_pulldown: 0.2
};

/* lower body: women start closer to men's numbers than for the upper body */
const LOWER = new Set(['squat', 'hinge', 'lunge', 'hip_ext', 'knee_ext', 'knee_flex', 'calf', 'hip_abd']);
const EXPERIENCE = { beginner: 0.75, intermediate: 1, advanced: 1.3 };
const KETTLEBELLS = [4, 6, 8, 10, 12, 14, 16, 20, 24, 28, 32];

/** What one is loaded with — decides how the number is written and rounded. */
export function loadKind(exercise) {
  const spec = START[exercise?.id];
  if (exercise?.cat === 'Bodyweight') return 'body';
  if (exercise?.cat === 'Bands') return 'band';
  if (exercise?.bar) return 'barbell';
  if (spec && typeof spec === 'object' && spec.kb) return 'kettlebell';
  if (spec && typeof spec === 'object' && (spec.perHand || spec.one)) return 'dumbbell';
  if (exercise?.cat === 'Machine') return 'machine';
  if (exercise?.cat === 'Cable') return 'cable';
  return 'free';
}

/**
 * A careful first weight for an exercise never logged before.
 * @returns {null | {kg:number, low:number, perHand:boolean, one:boolean, kind:string, text:string}}
 */
export function startingWeight(exercise, settings = {}, range = { min: 8, max: 12 }) {
  const spec = START[exercise?.id];
  if (!spec) return null;
  const { f, perHand = false, one = false } = typeof spec === 'object' ? spec : { f: spec };
  const bw = Number(settings.bodyweight) || 75;
  let k = f * (EXPERIENCE[settings.experience] ?? 1);
  if (settings.sex === 'female') k *= LOWER.has(exercise.pattern) ? 0.75 : 0.6;
  if (range.max <= 6) k *= 1.15;            // strength sets: fewer reps, heavier
  else if (range.min >= 12) k *= 0.8;       // long sets: lighter
  const raw = bw * k;
  const kind = loadKind(exercise);
  const round = (w) => {
    if (kind === 'barbell') {
      const bar = Number(settings.barWeight) || 20;
      const step = (settings.plates?.[settings.plates.length - 1] ?? 1.25) * 2;
      return Math.max(bar, Math.round(w / step) * step);
    }
    if (kind === 'kettlebell') return KETTLEBELLS.reduce((best, b) => (b <= Math.max(w, 4) ? b : best), 4);
    if (kind === 'dumbbell') return w < 10 ? Math.max(1, Math.round(w)) : Math.round(w / 2) * 2;
    return Math.max(5, Math.round(w / 5) * 5);   // a machine or cable stack: 5 kg plates
  };
  const kg = round(raw);
  const low = round(raw * 0.85);
  const each = perHand ? ' בכל יד' : '';
  const span = low < kg ? `${fmtW(low).replace(' ק״ג', '')}–${fmtW(kg)}` : fmtW(kg);
  return { kg, low, perHand, one, kind, text: `${span}${each}` };
}

/* ---------- strength: the whole explanation ---------- */

const KIND_NOTE = {
  barbell: (s) => `המשקל שרושמים הוא הכולל — כולל המוט (${fmtW(Number(s.barWeight) || 20)}). מחשבון הפלטות (עוד אפשרויות) אומר מה לשים בכל צד.`,
  dumbbell: () => 'רושמים את המשקל של משקולת אחת (כתוב עליה), לא את שתיהן יחד.',
  kettlebell: () => 'רושמים את המשקל שכתוב על הקטלבל. אם אין בדיוק — הקרוב הקל יותר.',
  machine: () => 'במכונה: הסיכה בערימה קובעת את המשקל, והמספר כתוב ליד כל לבנה. המשקל "בפועל" משתנה בין מכונות — לכן רושמים את המספר שבערימה ומשווים רק לאותה מכונה.',
  cable: () => 'בכבל: הסיכה בערימה קובעת. בכבלים עם גלגלת כפולה המספר מרגיש קל יותר — זה בסדר, רושמים את מה שכתוב.',
  band: () => 'גומייה: בוחרים עובי/צבע כך שהחזרות האחרונות קשות. כדי להקשות בלי להחליף — עומדים רחוק יותר מהעוגן או מקצרים את הגומייה. בשדה הק״ג אפשר להשאיר 0.',
  body: () => 'משקל גוף: 0 בשדה הק״ג הוא הגוף שלך. מוסיפים משקל (חגורה, תיק) — רושמים רק את התוספת.',
  free: () => 'רושמים את המשקל שמחזיקים.'
};

/* Bodyweight: what to do when the range is out of reach, or too easy. */
const BODY_SCALE = {
  horiz_push: ['ידיים על ספסל או קיר (ככל שגבוה יותר — קל יותר), או על הברכיים', 'רגליים מוגבהות על ספסל, או תיק עם משקל על הגב'],
  incline_push: ['רגליים על מדרגה נמוכה יותר', 'רגליים גבוהות יותר, או תיק על הגב'],
  vert_pull: ['גומייה תחת הברכיים, מכונת סיוע, או רק ירידה איטית של 3–5 שניות', 'חגורת משקל או תיק'],
  horiz_pull: ['גוף זקוף יותר (הרגליים קרובות יותר לעוגן)', 'רגליים מוגבהות, או לעצור שנייה למעלה'],
  tri_ext: ['מקבילים על ספסל, או רגליים על הרצפה', 'חגורת משקל, או רגליים מוגבהות'],
  squat: ['לשבת לכיסא ולקום (עומק קבוע)', 'להחזיק בקבוקי מים או תיק, או להאט את הירידה ל-3 שניות'],
  lunge: ['להחזיק בקיר', 'להחזיק בקבוקים/משקולות בידיים'],
  hip_ext: ['שתי רגליים', 'רגל אחת, או משקל על הירכיים'],
  hinge: ['טווח קצר יותר', 'להחזיק משקולת לחזה'],
  calf: ['שתי רגליים, על הרצפה', 'רגל אחת, על מדרגה']
};

/**
 * Everything about "how much" for one exercise in today's workout.
 * @param {object} p
 * @param {object} p.exercise
 * @param {object} p.slot  the workout slot (sets, targetWeight, targetReps, seconds, action)
 * @param {{min:number,max:number}} p.range
 * @param {object} p.settings
 * @param {number} p.step  the weight step for this exercise
 * @returns {{title:string, blocks:Array<{h:string, lines:string[]}>, start:null|object}}
 */
export function loadGuide({ exercise, slot, range, settings = {}, step = 2.5 }) {
  const kind = loadKind(exercise);
  const first = slot.action === 'start' || !(slot.targetWeight > 0);
  const blocks = [];
  const timed = !!slot.seconds;

  if (timed) {
    blocks.push({ h: 'היום', lines: [`${slot.sets} סטים של ${slot.seconds} שניות.`, 'מחזיקים את כל הזמן בתנוחה נקייה. אם הגב שוקע או הטכניקה נשברת לפני הסוף — עוצרים שם, ורושמים כמה שניות היו.'] });
    blocks.push({ h: 'בפעם הבאה', lines: ['החזקת את כל הזמן בכל הסטים? בפעם הבאה מוסיפים 5–10 שניות.'] });
    return { title: exercise.name, blocks, start: null };
  }

  blocks.push({
    h: 'היום',
    lines: [
      `${slot.sets} סטים של ${range.min}–${range.max} חזרות.`,
      range.max <= 6 ? 'טווח של כוח: מעט חזרות במשקל כבד, ומנוחה ארוכה ביניהן.'
        : range.min >= 12 ? 'טווח של סיבולת: הרבה חזרות במשקל קל-בינוני, מנוחה קצרה.'
          : 'טווח של בניית שריר: מספיק כבד כדי שהחזרות האחרונות יהיו קשות.'
    ]
  });

  blocks.push({
    h: 'איך יודעים שהמשקל נכון',
    lines: [
      `החזרה האחרונה בסט (בין ${range.min} ל-${range.max}) קשה — אבל הטכניקה עדיין נקייה, ונשארו לך בערך 1–2 חזרות "במאגר".`,
      `עשית יותר מ-${range.max} וזה הרגיש קל? המשקל קל מדי.`,
      `לא הגעת ל-${range.min}, או שהטכניקה נשברה (גב מתעגל, ניתור, חצי טווח)? המשקל כבד מדי.`,
      'קצב: 2 שניות בירידה, שנייה בעלייה, בלי לנתר ובלי לזרוק.'
    ]
  });

  let start = null;
  if (kind === 'body') {
    const scale = BODY_SCALE[exercise.pattern];
    blocks.push({
      h: first ? 'מאיפה מתחילים' : 'להקל או להקשות',
      lines: [
        'מתחילים במשקל הגוף בלבד (0 בשדה הק״ג).',
        scale ? `לא מגיע ל-${range.min} חזרות? ${scale[0]}.` : `לא מגיע ל-${range.min}? מקצרים את הטווח או נעזרים בתמיכה.`,
        scale ? `עושה יותר מ-${range.max + 3} בקלות? ${scale[1]} — ורושמים רק את המשקל שנוסף.` : `עושה יותר מ-${range.max + 3} בקלות? מוסיפים משקל ורושמים רק את התוספת.`
      ]
    });
  } else if (first) {
    start = startingWeight(exercise, settings, range);
    const lines = [];
    if (start) {
      lines.push(`התחל מ-${start.text}. זו נקודת התחלה זהירה לפי משקל הגוף שלך${settings.sex === 'female' ? ', המין' : ''} והניסיון — לא מבחן.`);
    } else {
      lines.push('התחל במשקל שנראה לך קל — את ההתאמה עושים תוך כדי.');
    }
    lines.push(
      `סט 1: עשה ${range.min}–${range.max} חזרות ושים לב לחזרה האחרונה.`,
      `היה קל (יכולת עוד 4+)? הוסף ${fmtW(step * (kind === 'barbell' ? 2 : 1))} לסט הבא. היה קשה מדי או לא הגעת ל-${range.min}? הורד ${fmtW(step)}.`,
      'עד הסט השלישי מוצאים את המשקל הנכון. מה שרשמת הוא הבסיס של הפעם הבאה — האפליקציה זוכרת וממשיכה ממנו.'
    );
    blocks.push({ h: 'מאיפה מתחילים (פעם ראשונה)', lines });
  } else {
    const w = fmtW(slot.targetWeight);
    blocks.push({
      h: 'המשקל של היום',
      lines: [
        slot.action === 'increase' ? `${w} — עלית משקל, כי בפעם הקודמת סגרת את כל הסטים על ${range.max}. אפשר שהחזרות יירדו קצת; זה צפוי.`
          : slot.action === 'deload' ? `${w} — הורדנו קצת, כי בפעם הקודמת רוב הסטים לא הגיעו ל-${range.min}. המטרה: טכניקה נקייה וחזרה לעלייה.`
            : `${w} — אותו משקל כמו בפעם הקודמת, והמטרה ${slot.targetReps} חזרות.`,
        `כשכל הסטים מגיעים ל-${range.max} חזרות במשקל הזה — בפעם הבאה האפליקציה מעלה (בערך ${fmtW(step)}).`
      ]
    });
  }

  blocks.push({ h: 'מה רושמים', lines: [KIND_NOTE[kind](settings)] });
  if (exercise.cue) blocks.push({ h: 'דגש לביצוע', lines: [exercise.cue] });
  return { title: exercise.name, blocks, start };
}

/* ---------- cardio: how hard, and what to set ---------- */

/** Effort (1–10), talk test and heart rate (% of maximum) for each zone. */
const ZONE_EFFORT = {
  warm: { rpe: '3–4', talk: 'אפשר לדבר בחופשיות', hr: [50, 60] },
  walk: { rpe: '2–3', talk: 'הנשימה חוזרת לרגיל', hr: [50, 65] },
  recover: { rpe: '2–3', talk: 'הנשימה חוזרת לרגיל', hr: [50, 65] },
  rest: { rpe: '1–2', talk: 'עומדים, נושמים', hr: [50, 65] },
  steady: { rpe: '5–6', talk: 'אפשר לדבר במשפטים, לא לשיר', hr: [65, 75] },
  run: { rpe: '6–7', talk: 'משפטים קצרים', hr: [70, 80] },
  climb: { rpe: '7–8', talk: 'משפטים קצרים בקושי', hr: [75, 85] },
  hard: { rpe: '8–9', talk: 'מילה-שתיים בלבד', hr: [85, 92] },
  cool: { rpe: '2–3', talk: 'אפשר לדבר בחופשיות', hr: [50, 60] }
};
/* the same zone name means different things in different programs */
const PROGRAM_EFFORT = {
  easyrun: { run: { rpe: '5–6', talk: 'קצב שיחה — משפטים שלמים', hr: [60, 70] } },
  rope: { run: { rpe: '7–8', talk: 'מילים בודדות', hr: [75, 85] } },
  hiit: { hard: { rpe: '8–9', talk: 'בלי לדבר', hr: [80, 90] } }
};

/** Maximum heart rate (Tanaka), from age. */
export const maxHeartRate = (age) => Math.round(208 - 0.7 * (Number(age) || 30));

/* What to set on each machine, by zone. Levels are for a console with
   1–20 levels; a spinning bike's knob has no numbers, so it is described
   from "just touching" (see BIKE_HOWTO). */
const BIKE = {
  warm: { res: 'קלה — רמה 3–5 מתוך 20', knob: 'מגע קל: מרגישים את "הכביש" אבל מסובבים בלי מאמץ', rpm: '80–90' },
  steady: { res: 'בינונית — רמה 7–10 מתוך 20', knob: 'מהמגע הקל: עוד סיבוב עד סיבוב וחצי של הכפתור', rpm: '80–95' },
  climb: { res: 'כבדה — רמה 12–15 מתוך 20', knob: 'מהבינונית: עוד 1–2 סיבובים — כמו עלייה תלולה', rpm: '60–70' },
  hard: { res: 'בינונית-כבדה — רמה 9–12 מתוך 20', knob: 'בינונית ועוד רבע סיבוב — מספיק כדי לא "לקפוץ" על האוכף', rpm: '100–115' },
  recover: { res: 'קלה — רמה 3–5 מתוך 20', knob: 'חזרה למגע הקל', rpm: '75–85' },
  cool: { res: 'קלה מאוד — רמה 2–4 מתוך 20', knob: 'כמעט בלי התנגדות', rpm: '70–80' }
};
const TREADMILL = {
  warm: 'מהירות 5–6 קמ״ש, שיפוע 1%',
  steady: 'הליכה מהירה 6–6.5 קמ״ש בשיפוע 3–6%, או ריצה קלה 7.5–9 קמ״ש בשיפוע 1%',
  hard: 'ריצה 10–13 קמ״ש, שיפוע 1%',
  recover: 'הליכה 5–6 קמ״ש, שיפוע 1%',
  cool: 'הליכה 4.5–5 קמ״ש, שיפוע 0'
};
const ELLIPTICAL = {
  warm: 'רמה 3–5 מתוך 20 · 110–130 צעדים בדקה',
  steady: 'רמה 6–9 מתוך 20 · 130–150 צעדים בדקה',
  hard: 'רמה 10–14 מתוך 20 · 150–165 צעדים בדקה',
  recover: 'רמה 3–5 מתוך 20',
  cool: 'רמה 2–4 מתוך 20'
};
const ROWER = {
  warm: 'קצב 18–20 חתירות בדקה · דמפר 3–5 · משיכה רכה',
  steady: 'קצב 22–24 חתירות בדקה · דמפר 3–5 · משיכה בכוח בינוני',
  hard: 'קצב 26–30 חתירות בדקה · דמפר 3–5 · משיכה מלאה',
  recover: 'קצב 18–20 · משיכה רכה',
  cool: 'קצב 18 · משיכה רכה מאוד'
};
const OUTDOOR = {
  walk: { warm: 'הליכה רגילה', steady: 'כ-6 קמ״ש — 110–120 צעדים בדקה', cool: 'הליכה איטית' },
  runwalk: { warm: 'הליכה בקצב עולה', run: 'ריצה קלה — לאט יותר ממה שנראה לך', walk: 'הליכה רגילה', cool: 'הליכה איטית' },
  easyrun: { warm: 'הליכה מהירה ואז ריצה איטית', run: 'ריצה בקצב שאפשר לדבר בו — אם מתנשפים, להאט', cool: 'הליכה' },
  intervals: { warm: 'ריצה קלה', hard: 'מהיר — 85–90% ממה שאתה יכול, קצב שאפשר להחזיק דקה שלמה', recover: 'ריצה איטית מאוד או הליכה', cool: 'הליכה' }
};

/** The machine behind a run: 'bike' | 'treadmill' | 'elliptical' | 'rower' | null. */
export function machineOf(run) {
  if (run?.program === 'spin') return 'bike';
  if (run?.program === 'machine') return run.variant || 'bike';
  return null;
}

/**
 * What to aim for in a phase: effort, talk test, heart rate, and the
 * machine's settings.
 * @returns {{rows: Array<{k:string, v:string}>, short:string}}
 */
export function phaseGuide(phase, run, settings = {}) {
  const zone = phase?.zone || 'steady';
  const effort = PROGRAM_EFFORT[run?.program]?.[zone] || ZONE_EFFORT[zone] || ZONE_EFFORT.steady;
  const max = maxHeartRate(settings.age);
  const hr = `${Math.round((max * effort.hr[0]) / 100)}–${Math.round((max * effort.hr[1]) / 100)} פעימות בדקה`;
  const rows = [];
  let short = '';
  const machine = machineOf(run);
  /* a zone the table lacks falls back to its nearest neighbour */
  const near = (table) => table[zone] ?? table[{ walk: 'recover', rest: 'recover', run: 'steady' }[zone]] ?? table.steady;
  if (machine === 'bike') {
    const b = near(BIKE);
    rows.push({ k: 'התנגדות', v: b.res }, { k: 'בספינינג (כפתור)', v: b.knob }, { k: 'קצב דיווש', v: `${b.rpm} סיבובים בדקה (RPM)` });
    short = `${b.res.split(' — ')[1] || b.res} · ${b.rpm} RPM`;
  } else if (machine === 'treadmill') {
    rows.push({ k: 'מהירות ושיפוע', v: near(TREADMILL) });
    short = near(TREADMILL);
  } else if (machine === 'elliptical') {
    rows.push({ k: 'רמה וקצב', v: near(ELLIPTICAL) });
    short = near(ELLIPTICAL);
  } else if (machine === 'rower') {
    rows.push({ k: 'קצב וכוח', v: near(ROWER) });
    short = near(ROWER);
  } else if (OUTDOOR[run?.program]?.[zone]) {
    rows.push({ k: 'קצב', v: OUTDOOR[run.program][zone] });
  }
  rows.push({ k: 'מאמץ', v: `${effort.rpe} מתוך 10 · ${effort.talk}` }, { k: 'דופק (אם יש שעון)', v: hr });
  return { rows, short };
}

/** How to read a machine's settings before starting — shown with the program. */
export function machineHowTo(machine) {
  const effort = 'סולם המאמץ: 1 = ישיבה על הספה, 5–6 = מזיע ונושם מהר אבל מדבר במשפטים, 8–9 = מילה-שתיים בלבד, 10 = מקסימום. אם המספרים על המכשיר לא מתאימים לתחושה — התחושה קובעת.';
  if (machine === 'bike') {
    return [
      'אופני כושר עם מסך: הרמות כאן הן מתוך 20. במסך עם 1–10 — לחלק בשתיים; עם 1–32 — להכפיל בערך ב-1.5.',
      'אופני ספינינג (כפתור בלי מספרים): מסובבים את הכפתור שמאלה עד שהדוושות מסתובבות כמעט לבד — זה "אפס". משם ימינה עד שמרגישים מגע קל — זו ההתנגדות הקלה. כל רבע סיבוב משם = מדרגה.',
      'קצב הדיווש (RPM) מופיע ברוב המסכים. אם אין: לספור כמה פעמים ברך ימין עולה ב-15 שניות ולהכפיל ב-4.',
      'בטיחות: לא מדוושים מהר בלי התנגדות בכלל — הרגליים "בורחות". ובספרינט — מספיק התנגדות כדי לא לקפוץ על האוכף.',
      'גובה אוכף: כשהדוושה למטה, הברך כמעט ישרה (כיפוף קל).',
      effort
    ];
  }
  if (machine === 'treadmill') return ['המהירויות הן נקודת התחלה: אם מתנשפים יותר מהמאמץ שכתוב — להוריד חצי קמ״ש; אם קל — להעלות.', 'שיפוע 1% מדמה ריצה בחוץ. לא להיאחז בידיות בזמן הליכה בשיפוע — זה מבטל את העבודה.', effort];
  if (machine === 'elliptical') return ['הרמה היא ההתנגדות (1–20 ברוב המכשירים; עם 1–10 — לחלק בשתיים). הצעדים לדקה מופיעים במסך (SPM).', 'הידיים דוחפות ומושכות — לא רק מחזיקות.', effort];
  if (machine === 'rower') return ['הדמפר (הידית בצד הגלגל) הוא לא "רמת קושי": 3–5 נכון כמעט לכולם. 10 רק מעייף את הגב.', 'הקושי בא מהכוח של כל משיכה ומהקצב (חתירות בדקה, SPM על המסך). סדר: רגליים, גב, ידיים — ובחזרה הפוך.', effort];
  return [effort];
}
