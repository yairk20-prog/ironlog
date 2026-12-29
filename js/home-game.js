/* ==========================================================================
   home-game.js — the top of "היום": Ketli, the level, today's rings, the
   week, the daily challenge and the badges.

   Built from game.js state. Every control here changes something real (a
   glass of water, a challenge step, food) and then reloads the screen in
   place, so the numbers never drift from what is stored.
   ========================================================================== */

import { el, openSheet, toast, buzz, celebratePR } from './ui.js';
import * as game from './game.js';
import * as quick from './quick.js';
import * as reminders from './reminders.js';
import { createFromTemplate } from './session.js';
import { HEB_DAYS } from './logic.js';

const SVG = 'http://www.w3.org/2000/svg';
const reduced = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/* ---------- Ketli ---------- */

/* The faces: eyes and mouth for each mood, as SVG markup. The body, handle,
   cheeks and stage accessories are shared. */
const EYES = {
  open: '<ellipse cx="45" cy="70" rx="8" ry="10" fill="#fff"/><ellipse cx="75" cy="70" rx="8" ry="10" fill="#fff"/><circle class="k-pupil" cx="46.5" cy="72.5" r="4.6" fill="#1B1426"/><circle class="k-pupil" cx="76.5" cy="72.5" r="4.6" fill="#1B1426"/><circle cx="48" cy="70.5" r="1.7" fill="#fff"/><circle cx="78" cy="70.5" r="1.7" fill="#fff"/>',
  happy: '<path d="M37 72 q8 -10 16 0" stroke="#1B1426" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M67 72 q8 -10 16 0" stroke="#1B1426" stroke-width="4" fill="none" stroke-linecap="round"/>',
  closed: '<path d="M38 72 h14" stroke="#1B1426" stroke-width="4" stroke-linecap="round"/><path d="M68 72 h14" stroke="#1B1426" stroke-width="4" stroke-linecap="round"/>',
  half: '<path d="M37 70 h16 a8 7 0 0 1 -16 0z" fill="#fff"/><path d="M67 70 h16 a8 7 0 0 1 -16 0z" fill="#fff"/><circle cx="46" cy="72.5" r="3.6" fill="#1B1426"/><circle cx="76" cy="72.5" r="3.6" fill="#1B1426"/><path d="M36 69 h18 M66 69 h18" stroke="#1B1426" stroke-width="3" stroke-linecap="round"/>',
  fierce: '<ellipse cx="45" cy="72" rx="8" ry="9" fill="#fff"/><ellipse cx="75" cy="72" rx="8" ry="9" fill="#fff"/><circle cx="46" cy="74" r="4.6" fill="#1B1426"/><circle cx="76" cy="74" r="4.6" fill="#1B1426"/><path d="M35 61 l18 6 M85 61 l-18 6" stroke="#1B1426" stroke-width="4" stroke-linecap="round"/>'
};
const MOUTH = {
  smile: '<path d="M50 88 q10 9 20 0" stroke="#1B1426" stroke-width="4" fill="none" stroke-linecap="round"/>',
  grin: '<path d="M47 86 q13 15 26 0 z" fill="#1B1426"/><path d="M52 91 q8 5 16 0" fill="#FF6F91"/>',
  sad: '<path d="M51 92 q9 -7 18 0" stroke="#1B1426" stroke-width="4" fill="none" stroke-linecap="round"/>',
  o: '<ellipse cx="60" cy="90" rx="5" ry="6" fill="#1B1426"/>',
  drool: '<ellipse cx="60" cy="89" rx="7" ry="6" fill="#1B1426"/><path d="M64 93 q2 8 -1 10 q-3 -2 -1 -10" fill="#7FD3FF"/>',
  calm: '<path d="M53 89 q7 5 14 0" stroke="#1B1426" stroke-width="3.5" fill="none" stroke-linecap="round"/>'
};
const FACES = {
  happy: ['open', 'smile'],
  eager: ['open', 'grin'],
  proud: ['happy', 'grin'],
  party: ['happy', 'grin'],
  thirsty: ['half', 'o'],
  hungry: ['open', 'drool'],
  sleepy: ['closed', 'calm'],
  chill: ['half', 'calm'],
  fire: ['fierce', 'grin']
};
const EXTRAS = {
  thirsty: '<path class="k-drop" d="M92 52 q7 9 3 14 q-6 3 -8 -3 q0 -5 5 -11z" fill="#7FD3FF"/>',
  sleepy: '<text class="k-z" x="88" y="44" font-size="16" font-weight="900" fill="#C9B8FF">z</text><text class="k-z k-z2" x="98" y="32" font-size="12" font-weight="900" fill="#C9B8FF">z</text>',
  party: '<rect class="k-conf" x="16" y="30" width="6" height="6" fill="#FFD23F" transform="rotate(20 19 33)"/><rect class="k-conf" x="98" y="38" width="6" height="6" fill="#3BA4FF" transform="rotate(-15 101 41)"/><circle class="k-conf" cx="24" cy="54" r="3" fill="#2BE08A"/><circle class="k-conf" cx="100" cy="60" r="3" fill="#FF5FA2"/>',
  fire: '<path class="k-flame" d="M60 6 q10 10 4 18 q8 -2 6 -10 q8 10 -2 20 h-16 q-10 -10 -2 -20 q-2 8 6 10 q-6 -8 4 -18z" fill="#FFB020"/>'
};

let KID = 0;
/** Ketli as an SVG element, for a mood and a stage (what she wears). */
export function ketli(face = 'happy', stage = 0) {
  const gid = `kG${++KID}`;
  const [eyes, mouth] = FACES[face] || FACES.happy;
  const cape = stage >= 4 ? '<path d="M22 62 q-10 40 6 52 l64 0 q16 -12 6 -52 z" fill="#8C5BFF"/>' : '';
  const band = stage >= 1 ? '<path d="M18 56 q42 -16 84 0 l-1 9 q-41 -14 -82 0 z" fill="#FF3B5C"/><path d="M100 58 l12 -6 l-3 10 z" fill="#FF3B5C"/>' : '';
  const wrist = stage >= 2 ? '<rect x="9" y="92" width="11" height="8" rx="3" fill="#3BA4FF" transform="rotate(-30 14 96)"/><rect x="100" y="92" width="11" height="8" rx="3" fill="#3BA4FF" transform="rotate(30 105 96)"/>' : '';
  const medal = stage >= 3 ? '<path d="M52 98 l8 12 l8 -12" stroke="#3BA4FF" stroke-width="5" fill="none"/><circle cx="60" cy="112" r="7" fill="#FFD23F" stroke="#C78A00" stroke-width="2"/>' : '';
  const crown = stage >= 5 ? '<path d="M44 14 l6 -12 l10 9 l10 -9 l6 12 z" fill="#FFD23F" stroke="#C78A00" stroke-width="2"/>' : '';
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('viewBox', '0 0 120 124');
  svg.setAttribute('class', `ketli k-${face}`);
  svg.setAttribute('aria-hidden', 'true');
  svg.innerHTML = `
    <defs><radialGradient id="${gid}" cx=".34" cy=".3" r=".85"><stop offset="0" stop-color="#FFB46A"/><stop offset=".55" stop-color="#FF6A00"/><stop offset="1" stop-color="#D94E00"/></radialGradient></defs>
    ${cape}
    <path d="M38 40 C38 8 82 8 82 40" fill="none" stroke="#3A3344" stroke-width="14" stroke-linecap="round"/>
    <path d="M38 40 C38 8 82 8 82 40" fill="none" stroke="#5E566E" stroke-width="6" stroke-linecap="round"/>
    ${crown}
    <path d="M22 96 l-12 8" stroke="#D94E00" stroke-width="9" stroke-linecap="round"/>
    <path d="M98 96 l12 8" stroke="#D94E00" stroke-width="9" stroke-linecap="round"/>
    ${wrist}
    <ellipse cx="60" cy="78" rx="44" ry="40" fill="url(#${gid})"/>
    ${band}
    <ellipse cx="34" cy="86" rx="7" ry="4.5" fill="#FF4F7B" opacity=".55"/><ellipse cx="86" cy="86" rx="7" ry="4.5" fill="#FF4F7B" opacity=".55"/>
    <g class="k-eyes">${EYES[eyes]}</g>
    ${MOUTH[mouth]}
    ${medal}
    ${EXTRAS[face] || ''}`;
  return svg;
}

/* ---------- small pieces ---------- */

function ring(pct, color, track) {
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('viewBox', '0 0 80 80');
  svg.setAttribute('class', 'g-ring-svg');
  const C = 2 * Math.PI * 32;
  const off = C * (1 - Math.max(0, Math.min(1, pct)));
  svg.innerHTML = `<circle cx="40" cy="40" r="32" fill="none" stroke="${track}" stroke-width="9"/>`
    + `<circle class="g-ring-arc" cx="40" cy="40" r="32" fill="none" stroke="${color}" stroke-width="9" stroke-linecap="round"`
    + ` stroke-dasharray="${C.toFixed(1)}" stroke-dashoffset="${off.toFixed(1)}" transform="rotate(-90 40 40)" style="--c:${C.toFixed(1)}"/>`;
  return svg;
}

/* "+40" stays "+40" inside Hebrew text: the sign and number are isolated left-to-right. */
export const plus = (n) => `\u2066+${n}\u2069`;
const pts = (n) => `${plus(n)} נק׳`;

/* ---------- the block ---------- */

/**
 * Everything game-like at the top of home, around the hero.
 * @returns {{ top: Node, below: Node }} what goes above the hero and below it
 */
export async function homeGame(ctx, { active, planned, rest }) {
  let st = await game.load(ctx.settings);
  if (await game.settleAutoChallenge(st)) {
    st = await game.load(ctx.settings);
    setTimeout(() => toast(`אתגר היום הושלם! ${pts(game.POINTS.challenge)}`, 'ok'), 400);
  }
  const news = await game.news(st);
  if (news.levelUp || news.badges.length) {
    setTimeout(() => {
      if (news.levelUp) celebratePR(`רמה ${st.level}!`);
      const lines = [
        news.levelUp ? `עלית לרמה ${st.level} · ${st.title}` : null,
        ...news.badges.map((b) => `תג חדש: ${b.ico} ${b.name}`)
      ].filter(Boolean);
      toast(lines.join(' · '), 'ok');
    }, 500);
  }

  const m = game.mood(st, { active, planned, rest, name: ctx.settings.userName || '', now: new Date() });
  const stage = game.stageOf(st.level);

  /* ---- level + streak ---- */
  const top = el('div', { class: 'g-top' }, [
    el('button', { class: 'g-lvl', 'aria-label': `רמה ${st.level}`, onclick: () => levelSheet(st) }, [
      el('div', { class: 'g-lvl-ring', style: { '--p': `${Math.round(st.pct * 100)}%` } }, [
        el('b', { class: 'num', text: String(st.level) })
      ]),
      el('div', { class: 'g-lvl-txt' }, [
        el('small', { text: `רמה ${st.level} · ${st.title}` }),
        el('div', { class: 'g-xp' }, [el('span', { style: { width: `${Math.max(3, Math.round(st.pct * 100))}%` } })]),
        el('small', { class: 'g-xp-left', text: `עוד ${st.need} נק׳ לרמה ${st.level + 1}` })
      ])
    ]),
    el('button', { class: `g-fire${st.weekStreak ? '' : ' cold'}`, onclick: () => streakSheet(st) }, [
      el('b', { class: 'num', text: st.weekStreak ? `🔥 ${st.weekStreak}` : `🔥 ${st.weekDone}/${st.goal}` }),
      el('small', { text: st.weekStreak ? (st.weekStreak === 1 ? 'שבוע ברצף' : 'שבועות ברצף') : 'השבוע לרצף' })
    ])
  ]);

  /* ---- Ketli ---- */
  const bubble = el('div', { class: 'g-bubble', 'aria-live': 'polite', text: m.line });
  const buddy = el('button', { class: `g-buddy mood-${m.face}`, 'aria-label': 'קטלי' }, [ketli(m.face, stage)]);
  let poke = Math.floor(Math.random() * game.POKES.length);
  buddy.addEventListener('click', () => {
    buzz(8);
    buddy.classList.remove('boing');
    void buddy.offsetWidth;
    buddy.classList.add('boing');
    poke = (poke + 1 + Math.floor(Math.random() * 3)) % game.POKES.length;
    bubble.textContent = game.POKES[poke];
    bubble.classList.remove('pop');
    void bubble.offsetWidth;
    bubble.classList.add('pop');
  });
  const scene = el('div', { class: 'g-scene' }, [
    el('div', { class: 'g-stage' }, [buddy, el('div', { class: 'g-shadow' })]),
    el('div', { class: 'g-say' }, [
      bubble,
      el('small', { class: 'g-name', text: `קטלי · ${game.STAGE_NAMES[stage]}` })
    ])
  ]);

  /* ---- rings ---- */
  const t = st.today;
  const addGlass = async (e) => {
    e.stopPropagation();
    const rec = await quick.addWater(quick.GLASS_ML);
    reminders.syncDay(rec);
    quick.refreshCard();
    buzz(12);
    const after = Math.floor(((rec.water_ml || 0) + (rec.drinks_ml || 0)) / quick.GLASS_ML + 0.001);
    toast(after >= t.glassesTotal && t.glasses < t.glassesTotal ? `טבעת המים נסגרה! ${pts(game.POINTS.water)} 💧` : `כוס מים נוספה · ${after}/${t.glassesTotal}`, 'ok');
    ctx.reload();
  };
  const addFood = (e) => { e.stopPropagation(); ctx.quick('food'); };
  const restToday = !t.trained && rest;
  const rings = el('div', { class: 'g-rings' }, [
    el('button', { class: 'g-ring r-train', onclick: () => ctx.go(t.trained ? 'history' : 'plan') }, [
      ring(t.trained || restToday ? 1 : 0, restToday ? '#2BE08A' : '#FF5C00', restToday ? '#0E2A1C' : '#2A1A10'),
      el('div', { class: 'g-ring-v' }, [
        el('b', { class: 'num', text: t.trained ? '✓' : restToday ? '😌' : '0/1' }),
        el('small', { text: t.trained ? 'בוצע' : restToday ? 'מנוחה' : 'אימון' })
      ]),
      el('span', { class: 'g-ring-l', text: 'אימון' })
    ]),
    el('button', { class: 'g-ring r-water', onclick: () => ctx.go('nutrition') }, [
      ring(t.glasses / t.glassesTotal, '#3BA4FF', '#0F2236'),
      el('div', { class: 'g-ring-v' }, [
        el('b', { class: 'num', text: `${t.glasses}/${t.glassesTotal}` }),
        el('small', { text: 'כוסות' })
      ]),
      el('span', { class: 'g-ring-l', text: 'מים' }),
      el('span', { class: 'g-plus water', role: 'button', 'aria-label': 'הוסף כוס מים', onclick: addGlass, text: '+' })
    ]),
    el('button', { class: 'g-ring r-protein', onclick: () => ctx.go('nutrition') }, [
      ring(t.proteinTarget ? t.protein / t.proteinTarget : 0, '#2BE08A', '#0E2A1C'),
      el('div', { class: 'g-ring-v' }, [
        el('b', { class: 'num', text: String(t.protein) }),
        el('small', { text: t.proteinTarget ? `יעד ${t.proteinTarget} ג׳` : 'גרם' })
      ]),
      el('span', { class: 'g-ring-l', text: 'חלבון' }),
      el('span', { class: 'g-plus food', role: 'button', 'aria-label': 'הוסף מאכל', onclick: addFood, text: '+' })
    ])
  ]);

  /* ---- the week ---- */
  const left = Math.max(0, st.goal - st.weekDone);
  const week = el('div', { class: 'g-card g-week' }, [
    el('div', { class: 'g-h' }, [
      el('b', { text: 'השבוע שלך' }),
      el('small', { text: left ? `יעד ${st.goal} אימונים · נשארו ${left}` : `יעד ${st.goal} הושג! ${pts(game.POINTS.week)} 🎉` })
    ]),
    el('div', { class: 'g-days' }, st.week.map((d) => el('div', {
      class: `g-day${d.done ? ' done' : ''}${d.today ? ' today' : ''}${d.future ? ' future' : ''}`
    }, [
      el('small', { text: HEB_DAYS[d.dow] }),
      el('i', { text: d.done ? '✓' : d.today ? '💪' : '' })
    ])))
  ]);

  /* ---- today's challenge ---- */
  const ch = st.challenge;
  const pct = ch.goal ? ch.progress / ch.goal : 0;
  let chAction = null;
  if (ch.done) {
    chAction = el('span', { class: 'g-ch-done', text: `✓ ${pts(game.POINTS.challenge)}` });
  } else if (ch.auto === 'water') {
    chAction = el('button', { class: 'g-btn3d blue sm', onclick: addGlass, text: '+ כוס' });
  } else if (ch.auto === 'protein') {
    chAction = el('button', { class: 'g-btn3d green sm', onclick: addFood, text: '+ אוכל' });
  } else {
    chAction = el('button', {
      class: 'g-btn3d purple sm',
      onclick: async () => {
        const r = await game.stepChallenge(1);
        buzz(r.justDone ? [0, 30, 40, 30] : 10);
        if (r.justDone) {
          celebratePR('אתגר הושלם!');
          toast(`אתגר היום הושלם! ${pts(game.POINTS.challenge)}`, 'ok');
        }
        ctx.reload();
      },
      text: ch.goal === 1 ? 'עשיתי ✓' : plus(ch.step)
    });
  }
  const challenge = el('div', { class: `g-card g-ch${ch.done ? ' done' : ''}` }, [
    el('div', { class: 'g-ch-ico', text: ch.ico }),
    el('div', { class: 'grow' }, [
      el('small', { class: 'g-kicker', text: 'אתגר היום' }),
      el('b', { text: ch.name }),
      el('p', { text: ch.done ? 'כל הכבוד! מחר מחכה אתגר חדש.' : ch.how }),
      el('div', { class: 'g-bar' }, [el('span', { style: { width: `${Math.round(pct * 100)}%` } })]),
      el('small', { class: 'g-ch-n', text: ch.goal === 1 && !ch.auto ? (ch.done ? 'בוצע' : 'עוד לא') : `${ch.progress} מתוך ${ch.goal}${ch.unit ? ` ${ch.unit}` : ''}` })
    ]),
    chAction
  ]);
  if (ch.id === 'stretch' && !ch.done) {
    challenge.appendChild(el('button', {
      class: 'g-link', onclick: async () => { await createFromTemplate('stretch', ctx.settings, { offPlan: true }); ctx.go('workout'); }
    }, ['לסשן המתיחות ›']));
  }

  /* ---- badges: the next three within reach, and the shelf ---- */
  const next = st.badges.filter((b) => !b.got).sort((a, b) => b.pct - a.pct).slice(0, 3);
  const lastGot = st.badges.filter((b) => b.got).slice(-1);
  const show = [...lastGot, ...next].slice(0, 3);
  const badges = el('div', { class: 'g-card g-badges' }, [
    el('div', { class: 'g-h' }, [
      el('b', { text: 'התגים שלך' }),
      el('button', { class: 'g-link', onclick: () => badgeSheet(st), text: `${st.earned} מתוך ${st.badges.length} · הכל ›` })
    ]),
    el('div', { class: 'g-badge-row' }, show.map(badgeTile))
  ]);

  const below = el('div', { class: 'g-below' }, [
    rings,
    week,
    challenge,
    badges
  ]);
  return { top: el('div', { class: 'g-head' }, [top, scene]), below, state: st };
}

function badgeTile(b) {
  return el('div', { class: `g-badge${b.got ? '' : ' lock'}` }, [
    el('div', { class: 'g-medal', text: b.ico }),
    el('b', { text: b.name }),
    el('small', { text: b.got ? b.desc : `${fmtN(b.have)}/${fmtN(b.need)} · ${b.desc}` }),
    b.got ? null : el('div', { class: 'g-bar mini' }, [el('span', { style: { width: `${Math.round(b.pct * 100)}%` } })])
  ]);
}

const fmtN = (n) => (Number.isInteger(n) ? String(n) : n.toFixed(1));

/* ---------- sheets ---------- */

function badgeSheet(st) {
  openSheet(`התגים שלך · ${st.earned}/${st.badges.length}`, () => el('div', { class: 'g-shelf' },
    [...st.badges].sort((a, b) => (b.got - a.got) || (b.pct - a.pct)).map(badgeTile)));
}

function levelSheet(st) {
  const P = game.POINTS;
  const rows = [
    ['אימון כוח', P.workout], ['אימון אירובי', P.cardio], ['יציבה / מתיחות / אתגר / זריז', P.light],
    ['שיא אישי בתרגיל', P.pr], ['יום ביעד המים', P.water], ['יום ביעד החלבון', P.protein],
    ['אתגר היום', P.challenge], ['שבוע ביעד האימונים', P.week]
  ];
  openSheet(`רמה ${st.level} · ${st.title}`, () => el('div', { class: 'stack' }, [
    el('div', { class: 'g-lvl-big' }, [
      ketli('proud', game.stageOf(st.level)),
      el('div', {}, [
        el('b', { class: 'num', text: `${st.xp} נק׳` }),
        el('small', { text: `עוד ${st.need} לרמה ${st.level + 1}` })
      ])
    ]),
    el('div', { class: 'g-bar' }, [el('span', { style: { width: `${Math.round(st.pct * 100)}%` } })]),
    el('div', { class: 'section-title', text: 'איך צוברים נקודות' }),
    el('div', { class: 'g-points' }, rows.map(([k, v]) => el('div', {}, [el('span', { text: k }), el('b', { text: plus(v) })]))),
    el('div', { class: 'section-title', text: 'קטלי גדלה איתך' }),
    el('div', { class: 'g-stages' }, [1, 3, 6, 10, 15, 20].map((L, i) => el('div', { class: st.level >= L ? 'on' : '' }, [
      ketli(st.level >= L ? 'happy' : 'sleepy', i),
      el('small', { text: `רמה ${L}` })
    ]))),
    el('p', { class: 'tiny dim', style: { lineHeight: '1.55', margin: 0 }, text: 'הנקודות מחושבות מההיסטוריה שלך — אימון שנמחק מוריד את הנקודות שלו, ושחזור מגיבוי מחזיר הכל.' })
  ]));
}

function streakSheet(st) {
  openSheet('רצף שבועי', () => el('div', { class: 'stack' }, [
    el('div', { class: 'g-fire-big', text: `🔥 ${st.weekStreak}` }),
    el('p', { style: { margin: 0, lineHeight: '1.6' }, text: `שבוע נספר ברצף כשמגיעים בו ליעד: ${st.goal} ימי אימון (כמו בתוכנית שלך, כולל אירובי). רצף לפי שבועות ולא לפי ימים — יום מנוחה הוא חלק מהתוכנית, הוא לא שובר כלום.` }),
    el('p', { class: 'tiny dim', style: { margin: 0 }, text: `השיא שלך: ${st.bestWeekStreak} שבועות ברצף · השבוע: ${st.weekDone}/${st.goal}` })
  ]));
}

export const _test = { ring, reduced };
