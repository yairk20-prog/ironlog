/* v5.27: a home screen worth opening — Ketli, points, levels, badges, the
   week, a daily challenge, and today's rings with one-tap adds.

   · the maths: level thresholds, what each kind of session is worth, PRs
     counted once per exercise per workout, water/protein days, the weekly
     goal and streak, the daily challenge rotation, Ketli's moods
   · the screen: everything renders on a fresh install (level 1, no
     badges), a glass from the water ring is stored, the challenge steps and
     completes for its points, Ketli answers a tap, the badge shelf and the
     level sheet open, history turns into points, days and a level-up
   · nothing overflows at 360 px and the page logs no errors */
import pw from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { LAUNCH, localOnly } from './launch.mjs';

const { chromium } = pw;
const ROOT = path.resolve(new URL('..', import.meta.url).pathname);
const BASE = `http://localhost:${process.env.PORT || 8777}/index.html`;
const SHOTS = `${ROOT}/tools/shots27`;
fs.mkdirSync(SHOTS, { recursive: true });
const shot = (p, n) => p.screenshot({ path: `${SHOTS}/${n}.png` });
const errors = [];
const out = {};
let BROWSER = null;
let PAGE = null;
const pause = (page, ms = 300) => page.waitForTimeout(ms);

async function onboard(page) {
  await page.locator('.login .btn', { hasText: 'המשך בלי חשבון' }).click();
  await page.waitForSelector('.onb');
  for (let i = 0; i < 20 && (await page.locator('.onb').count()); i++) {
    await page.locator('.onb-foot .btn.primary').click({ timeout: 5000 }).catch(() => {});
    await pause(page, 320);
  }
  await page.waitForFunction(() => !document.querySelector('.onb'), null, { timeout: 10000 });
  await pause(page, 500);
}

const overflows = (page) => page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1
  || [...document.querySelectorAll('.home *')].some((n) => {
    const r = n.getBoundingClientRect();
    return r.width && (r.right > window.innerWidth + 1 || r.left < -1);
  }));

async function main() {
  const browser = BROWSER = await chromium.launch(LAUNCH);
  const ctx = await browser.newContext({ viewport: { width: 360, height: 780 }, deviceScaleFactor: 1, locale: 'he-IL', hasTouch: true, isMobile: true });
  await localOnly(ctx);
  const page = PAGE = await ctx.newPage();
  page.setDefaultTimeout(8000);
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  await page.goto(BASE, { waitUntil: 'load' });
  await onboard(page);

  /* ---------- the maths ---------- */
  out.unit = await page.evaluate(async () => {
    const g = await import('./js/game.js');
    const iso = (d) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
    const at = (s) => new Date(s);
    const lv = [0, 99, 100, 299, 300, 999, 1000, 4500].map((x) => g.levelOf(x).level);

    const W = (id, date, extra = {}) => ({ id, date, completed: 1, started_at: at(`${date}T18:00:00`).getTime(), finished_at: at(`${date}T19:00:00`).getTime(), slots: [{}, {}, {}, {}], template_id: 'push_a', ...extra });
    const workouts = [
      W('a', '2026-12-06'), W('b', '2026-12-08'), W('c', '2026-12-10'),
      W('d', '2026-12-13', { cardio: { distance_km: 5 }, slots: [] }),
      W('e', '2026-12-15', { template_id: 'stretch' }),
      W('x', '2026-12-16', { completed: 0 })
    ];
    const S = (id, w, ex, kg, reps, ts, warm = false) => ({ id, workout_id: w, exercise_id: ex, weight_kg: kg, reps, timestamp: ts, is_warmup: warm });
    const sets = [
      S(1, 'a', 'bench', 60, 8, 1), S(2, 'a', 'bench', 62.5, 8, 2),
      S(3, 'b', 'bench', 65, 8, 3), S(4, 'b', 'bench', 67.5, 8, 4),      // one PR, not two
      S(5, 'c', 'bench', 60, 8, 5),                                      // no PR
      S(6, 'c', 'squat', 100, 5, 6), S(7, 'c', 'bench', 100, 1, 7, true) // a warm-up never counts
    ];
    const days = [
      { date: '2026-12-06', water_ml: 3000, protein_grams: 200 },
      { date: '2026-12-07', water_ml: 1000, protein_grams: 10 }
    ];
    const settings = { rotation: 'ppl6', waterTarget: 3000, bodyweight: 80, sex: 'male', goals: ['muscle'] };
    const st = g.compute({ workouts, sets, days, weighIns: [], challengeLog: { '2026-12-10': { id: 'pushups', done: true } }, settings, now: at('2026-12-16T12:00:00') });

    const prs = g.countPRs(sets, workouts.filter((w) => w.completed));
    /* 3 lifts ×100 + cardio 80 + stretch 50 + water 20 + protein 20 + PR 30 + challenge 40 (+ weeks) */
    const base = 300 + 80 + 50 + 20 + 20 + 30 + 40;

    /* the weekly goal and streak: a 4-day plan, two weeks met in a row */
    const st4 = g.compute({
      workouts: ['2026-12-06', '2026-12-07', '2026-12-08', '2026-12-09', '2026-12-13', '2026-12-14', '2026-12-15', '2026-12-16'].map((d, i) => W(`w${i}`, d)),
      sets: [], days: [], settings: { rotation: 'ppl3' }, now: at('2026-12-16T12:00:00')
    });

    const moodAt = (h, today, opts = {}) => g.mood({ today: { glasses: 0, glassesTotal: 12, protein: 0, proteinTarget: 130, trained: false, ...today } }, { now: at(`2026-12-16T${String(h).padStart(2, '0')}:00:00`), ...opts }).face;

    const ids = new Set();
    for (let d = new Date('2026-12-01T12:00:00'); d < new Date('2027-01-01T12:00:00'); d.setDate(d.getDate() + 1)) ids.add(g.challengeFor(iso(d)).id);

    return {
      lv, prs, xp: st.xp, base, goodWeeks: st.stats.goodWeeks,
      sessions: st.stats.sessions, cardio: st.stats.cardio, km: st.stats.km,
      waterDays: st.stats.waterDays, proteinDays: st.stats.proteinDays,
      goal3: g.weeklyGoal({ rotation: 'ppl3' }), goal6: g.weeklyGoal({ rotation: 'ppl6' }),
      week4: { goal: st4.goal, streak: st4.weekStreak, done: st4.weekDone, days: st4.week.map((d) => d.done ? 1 : 0).join('') },
      sameDay: g.challengeFor('2026-12-16').id === g.challengeFor('2026-12-16').id,
      variety: ids.size,
      moods: {
        thirsty: moodAt(15, {}),
        sleepy: moodAt(23, { glasses: 12 }),
        fire: moodAt(15, {}, { active: true }),
        proud: moodAt(10, { trained: true }),
        eager: moodAt(9, {}, { planned: 'דחיפה A' }),
        chill: moodAt(9, {}, { rest: true }),
        party: moodAt(14, { glasses: 12, protein: 130, trained: true }),
        hungry: moodAt(18, { glasses: 12, protein: 20 })
      },
      eagerLine: g.mood({ today: { glasses: 0, glassesTotal: 12, protein: 0, proteinTarget: 130 } }, { now: at('2026-12-16T09:00:00'), planned: 'דחיפה A' }).line
    };
  });

  /* ---------- a fresh install ---------- */
  await page.waitForSelector('.home .g-scene .ketli');
  out.fresh = await page.evaluate(() => ({
    level: document.querySelector('.g-lvl-ring b')?.textContent,
    rings: document.querySelectorAll('.g-rings .g-ring').length,
    days: document.querySelectorAll('.g-week .g-day').length,
    today: document.querySelectorAll('.g-week .g-day.today').length,
    challenge: document.querySelector('.g-ch b')?.textContent,
    badges: document.querySelectorAll('.g-badges .g-badge').length,
    bubble: document.querySelector('.g-bubble')?.textContent,
    /* the app's icon rule outlines every svg in white; Ketli must opt out */
    outline: getComputedStyle(document.querySelector('.g-buddy .ketli path')).stroke,
    heroFirstAfterGame: !!document.querySelector('.home > .g-head + .hero'),
    startBtn: document.querySelector('.home .hero .btn.primary')?.textContent
  }));
  out.overflowFresh = await overflows(page);
  await shot(page, 'fresh');

  /* Ketli answers a tap */
  const before = out.fresh.bubble;
  await page.locator('.g-buddy').click();
  await pause(page, 400);
  out.bubbleAfterPoke = await page.locator('.g-bubble').textContent();
  out.boing = await page.locator('.g-buddy.boing').count();

  /* a glass from the water ring */
  await page.locator('.g-plus.water').click();
  await page.waitForFunction(() => /^1\//.test(document.querySelector('.r-water .g-ring-v b')?.textContent || ''));
  out.waterRing = await page.locator('.r-water .g-ring-v b').textContent();
  out.waterStored = await page.evaluate(async () => {
    const db = await import('./js/db.js');
    const { todayISO } = await import('./js/logic.js');
    return (await db.all('nutrition_logs')).find((r) => r.date === todayISO())?.water_ml || 0;
  });

  /* the daily challenge: step it to done (or, for an automatic one, check it says so) */
  const ch = await page.evaluate(async () => {
    const g = await import('./js/game.js');
    const { todayISO } = await import('./js/logic.js');
    return g.challengeFor(todayISO());
  });
  out.challengeId = ch.id;
  const xpBefore = await page.evaluate(async () => (await import('./js/game.js')).load(await (await import('./js/db.js')).settingsAll()).then((s) => s.xp));
  if (!ch.auto) {
    const taps = Math.ceil(ch.goal / ch.step);
    for (let i = 0; i < taps; i++) {
      await page.locator('.g-ch .g-btn3d').click();
      await page.waitForFunction((n) => {
        const t = document.querySelector('.g-ch-n')?.textContent || '';
        return document.querySelector('.g-ch.done') || t.startsWith(String(n));
      }, Math.min(ch.goal, (i + 1) * ch.step));
    }
    await page.waitForSelector('.g-ch.done');
    out.challengeDone = true;
    out.xpGain = (await page.evaluate(async () => (await import('./js/game.js')).load(await (await import('./js/db.js')).settingsAll()).then((s) => s.xp))) - xpBefore;
  } else {
    out.challengeDone = 'auto';
    out.autoButton = await page.locator('.g-ch .g-btn3d').count();
  }

  /* the badge shelf and the level sheet */
  await page.locator('.g-badges .g-link').click();
  await page.waitForSelector('.g-shelf');
  out.shelf = await page.locator('.g-shelf .g-badge').count();
  out.badgeCount = await page.evaluate(async () => (await import('./js/game.js')).BADGES.length);
  await shot(page, 'badges');
  await page.keyboard.press('Escape');
  await page.evaluate(async () => (await import('./js/ui.js')).closeSheet?.());
  await pause(page, 400);
  await page.locator('.g-lvl').click();
  await page.waitForSelector('.g-points');
  out.pointsRows = await page.locator('.g-points > div').count();
  out.stages = await page.locator('.g-stages .ketli').count();
  out.pointsText = await page.locator('.g-points').innerText();
  await page.evaluate(async () => (await import('./js/ui.js')).closeSheet?.());
  await pause(page, 400);

  /* ---------- history turns into points ---------- */
  await page.evaluate(async () => {
    const db = await import('./js/db.js');
    const { todayISO } = await import('./js/logic.js');
    const day = (n) => { const d = new Date(); d.setDate(d.getDate() - n); d.setHours(18, 0, 0, 0); return d; };
    for (const n of [0, 1, 2, 3, 6, 8, 9]) {
      const d = day(n);
      await db.put('workouts', { id: `seed${n}`, date: todayISO(d), type: 'Push', template_id: 'push_a', name: 'דחיפה A', started_at: d.getTime(), finished_at: d.getTime() + 3600e3, completed: 1, slots: [{}, {}, {}, {}] });
      await db.put('set_logs', { id: `ss${n}`, workout_id: `seed${n}`, exercise_id: 'bb_bench', set_order: 1, weight_kg: 80 - n, reps: 8, is_warmup: false, timestamp: d.getTime() });
    }
  });
  await page.evaluate(async () => (await import('./js/app.js')).reload());
  await page.waitForFunction(() => document.querySelector('.g-lvl-ring b')?.textContent !== '1');
  await pause(page, 900);
  out.after = await page.evaluate(() => ({
    level: Number(document.querySelector('.g-lvl-ring b')?.textContent),
    trainedRing: document.querySelector('.r-train .g-ring-v b')?.textContent,
    weekDone: document.querySelectorAll('.g-week .g-day.done').length,
    bubble: document.querySelector('.g-bubble')?.textContent,
    toast: document.querySelector('.toast, #toast')?.textContent || '',
    badgesEarned: document.querySelectorAll('.g-badges .g-badge:not(.lock)').length
  }));
  out.expectWeekDone = await page.evaluate(async () => {
    const { todayISO } = await import('./js/logic.js');
    const ws = new Date(); ws.setDate(ws.getDate() - ws.getDay());
    const from = todayISO(ws);
    return [0, 1, 2, 3, 6, 8, 9].map((n) => { const d = new Date(); d.setDate(d.getDate() - n); return todayISO(d); }).filter((d) => d >= from).length;
  });
  out.overflowAfter = await overflows(page);
  await shot(page, 'after');

  /* the food "+" goes to the nutrition screen's add sheet */
  await page.locator('.g-plus.food').click();
  await page.waitForFunction(() => location.hash.includes('nutrition'));
  await page.waitForSelector('.sheet', { state: 'attached' }).catch(() => {});
  out.foodSheet = await page.locator('.sheet').count();

  out.errors = errors;
  console.log(JSON.stringify(out, null, 2));
  await browser.close();

  const u = out.unit;
  const f = out.fresh;
  const fatal = [
    u.lv.join(',') !== '1,1,2,2,3,4,5,10' && `level thresholds: ${u.lv}`,
    u.prs !== 1 && `PRs: one per exercise per workout, warm-ups never (${u.prs})`,
    !(u.xp >= u.base && (u.xp - u.base) % 100 === 0) && `points: ${u.xp} (expected ${u.base} plus whole weeks)`,
    (u.sessions !== 5 || u.cardio !== 1 || u.km !== 5) && `sessions ${u.sessions} cardio ${u.cardio} km ${u.km}`,
    (u.waterDays !== 1 || u.proteinDays !== 1) && `water days ${u.waterDays}, protein days ${u.proteinDays}`,
    (u.goal3 < 2 || u.goal3 > 5 || u.goal6 !== 6) && `weekly goals: ppl3 ${u.goal3}, ppl6 ${u.goal6}`,
    !(u.week4.streak >= 1 && u.week4.done === 4 && u.week4.days === '1111000') && `week state: ${JSON.stringify(u.week4)}`,
    !u.sameDay && 'the challenge changes during the day',
    u.variety < 8 && `only ${u.variety} different challenges in a month`,
    Object.entries(u.moods).some(([k, v]) => k !== v) && `moods: ${JSON.stringify(u.moods)}`,
    !/דחיפה A/.test(u.eagerLine) && `Ketli names today's workout: ${u.eagerLine}`,
    f.level !== '1' && `fresh level: ${f.level}`,
    f.rings !== 3 && `rings: ${f.rings}`,
    (f.days !== 7 || f.today !== 1) && `week strip: ${f.days} days, ${f.today} today`,
    !f.challenge && 'no daily challenge',
    f.badges !== 3 && `badge preview: ${f.badges}`,
    !f.bubble && 'Ketli says nothing',
    f.outline !== 'none' && `Ketli is drawn with the icon outline: ${f.outline}`,
    !f.heroFirstAfterGame && 'the workout hero should come right after Ketli',
    !/התחל אימון/.test(f.startBtn || '') && `start button: ${f.startBtn}`,
    out.bubbleAfterPoke === before && 'Ketli did not answer a tap',
    !out.boing && 'no bounce on tap',
    !/^1\//.test(out.waterRing) && `water ring after one glass: ${out.waterRing}`,
    out.waterStored !== 250 && `stored water: ${out.waterStored}`,
    out.challengeDone === true && out.xpGain < 40 && `challenge points: ${out.xpGain}`,
    out.challengeDone === 'auto' && out.autoButton !== 1 && 'an automatic challenge has no way to add',
    out.shelf !== out.badgeCount && `badge shelf: ${out.shelf}/${out.badgeCount}`,
    out.pointsRows !== 8 && `points table: ${out.pointsRows}`,
    !/\+100/.test(out.pointsText.replace(/[\u2066-\u2069]/g, '')) && `points table text: ${out.pointsText}`,
    out.stages !== 6 && `Ketli stages: ${out.stages}`,
    !(out.after.level >= 4) && `level after seven workouts: ${out.after.level}`,
    out.after.trainedRing !== '✓' && `today's workout ring: ${out.after.trainedRing}`,
    out.after.weekDone !== out.expectWeekDone && `week shows ${out.after.weekDone}, expected ${out.expectWeekDone}`,
    out.after.badgesEarned < 1 && 'no badge earned after seven workouts',
    out.foodSheet < 1 && 'the food + did not open the add sheet',
    out.overflowFresh && 'home overflows at 360px (fresh)',
    out.overflowAfter && 'home overflows at 360px (with history)',
    errors.length && `page errors: ${errors.join(' | ')}`
  ].filter(Boolean);
  if (fatal.length) { console.error('FAIL:', fatal.join(' | ')); process.exitCode = 1; return; }
  console.log('PASS');
}

main().catch(async (e) => {
  console.error('FATAL', e);
  if (PAGE) await PAGE.screenshot({ path: `${SHOTS}/fatal.png` }).catch(() => {});
  if (BROWSER) await BROWSER.close().catch(() => {});
  process.exitCode = 2;
});
