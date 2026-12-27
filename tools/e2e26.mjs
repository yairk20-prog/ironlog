/* v5.25: how much — weight, reps and resistance, explained in full.

   Strength:
   · a first session gives a real number to start from (bodyweight, sex,
     experience and the rep range), not "choose a comfortable weight"
   · "כמה משקל וכמה חזרות?" opens the whole answer: today's sets and reps,
     how to tell the weight is right, how to correct it set by set, what the
     weight field means for this equipment — and "התחל מזה" fills the sets
   · later sessions explain why today's weight (up, same, down); bodyweight
     exercises say how to make them easier or harder
   Cardio:
   · a spinning session: climbs and sprints, and for each part the
     resistance (level and knob), cadence, effort and heart rate
   · the program sheet says how much load to set for each kind of part and
     how to read the machine; the treadmill gets speed and incline
   · the run screen shows what to set now; the phase notification carries it */
import pw from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { LAUNCH, localOnly } from './launch.mjs';

const { chromium } = pw;
const ROOT = path.resolve(new URL('..', import.meta.url).pathname);
const BASE = `http://localhost:${process.env.PORT || 8777}/index.html`;
const SHOTS = `${ROOT}/tools/shots26`;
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

const overflows = (page, sel) => page.evaluate((sel) => document.documentElement.scrollWidth > window.innerWidth + 1
  || [...document.querySelectorAll(`${sel} *`)].some((n) => n.getBoundingClientRect().right > window.innerWidth + 1), sel);

async function main() {
  const browser = BROWSER = await chromium.launch(LAUNCH);
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, locale: 'he-IL', hasTouch: true, isMobile: true });
  await localOnly(ctx);
  const page = PAGE = await ctx.newPage();
  page.setDefaultTimeout(8000);
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  await page.goto(BASE, { waitUntil: 'load' });
  await onboard(page);

  /* ---------- the numbers themselves ---------- */
  out.unit = await page.evaluate(async () => {
    const g = await import('./js/guidance.js');
    const { getExercise } = await import('./js/exercises.js');
    const base = { bodyweight: 80, experience: 'intermediate', barWeight: 20, plates: [25, 20, 15, 10, 5, 2.5, 1.25] };
    const r = { min: 8, max: 12 };
    const bench = g.startingWeight(getExercise('bb_bench'), { ...base, sex: 'male' }, r);
    const benchF = g.startingWeight(getExercise('bb_bench'), { ...base, sex: 'female', bodyweight: 60 }, r);
    const benchNew = g.startingWeight(getExercise('bb_bench'), { ...base, sex: 'male', experience: 'beginner' }, r);
    const db = g.startingWeight(getExercise('db_bench'), { ...base, sex: 'male' }, r);
    const later = g.loadGuide({ exercise: getExercise('bb_bench'), slot: { sets: 4, targetWeight: 60, targetReps: 8, action: 'increase' }, range: r, settings: base, step: 2.5 });
    const push = g.loadGuide({ exercise: getExercise('pushup'), slot: { sets: 3, targetWeight: 0, targetReps: 10, action: 'start' }, range: r, settings: base, step: 2.5 });
    return {
      bench: bench.kg, benchF: benchF.kg, benchNew: benchNew.kg, db: db.text, dbPerHand: db.perHand,
      laterText: later.blocks.map((b) => b.lines.join(' ')).join(' '),
      pushText: push.blocks.map((b) => b.lines.join(' ')).join(' '),
      maxHr30: g.maxHeartRate(30)
    };
  });

  /* ---------- a first workout ---------- */
  await page.locator('.hero .btn.primary', { hasText: 'התחל אימון' }).click();
  await page.waitForFunction(() => location.hash === '#/workout');
  await page.waitForSelector('.target-box');
  await pause(page, 700);
  out.exercise = (await page.locator('.focus-nav .name b').innerText()).trim();
  out.targetNote = (await page.locator('.target-box .tiny').innerText()).trim();
  out.targetVal = (await page.locator('.target-box .t-val').innerText()).trim();
  await page.locator('.target-box .load-link').click();
  await page.waitForSelector('#sheetBody .load-guide');
  await pause(page, 300);
  out.sheetTitle = (await page.locator('#sheetTitle').innerText()).trim();
  out.headings = await page.locator('#sheetBody .load-block h4').allInnerTexts();
  out.sheetText = (await page.locator('#sheetBody .load-guide').innerText()).replace(/\s+/g, ' ');
  out.startShown = (await page.locator('#sheetBody .load-start b').innerText().catch(() => '')).trim();
  await shot(page, '01-load-guide');
  await page.locator('#sheetBody .load-start .btn', { hasText: 'התחל מזה' }).click();
  await pause(page, 600);
  out.rowsAfterStart = await page.locator('.set:not(.warmup)').evaluateAll((rs) => rs.map((r) => r.querySelector('input').value));
  out.startKg = await page.evaluate(async () => {
    const db = await import('./js/db.js');
    const w = (await db.all('workouts')).find((x) => !x.completed);
    return w.slots[w.cursor || 0].targetWeight;
  });
  out.linkAfterStart = await page.locator('.target-box .load-link').count();
  await page.setViewportSize({ width: 360, height: 760 });
  await pause(page, 300);
  out.overflowWorkout = await overflows(page, '.target-box');
  await page.setViewportSize({ width: 390, height: 844 });

  /* ---------- spinning ---------- */
  await page.evaluate(async () => (await import('./js/app.js')).go('cardio'));
  await page.waitForSelector('.cardio-card');
  await pause(page, 500);
  out.spinListed = await page.locator('.cardio-card', { hasText: 'ספינינג' }).count();
  await page.locator('.cardio-card', { hasText: 'ספינינג' }).first().click();
  await page.waitForSelector('#sheetBody .cardio-howto');
  await pause(page, 300);
  out.howTo = (await page.locator('#sheetBody .cardio-howto').innerText()).replace(/\s+/g, ' ');
  out.howToZones = await page.locator('#sheetBody .cardio-howto .howto-zone .howto-pill').allInnerTexts();
  await shot(page, '02-spin-sheet');
  await page.locator('#sheetBody .btn.primary', { hasText: 'התחל' }).click();
  await page.waitForSelector('.cardio-run .cardio-guide');
  await pause(page, 600);
  out.runGuide = (await page.locator('.cardio-guide').innerText()).replace(/\s+/g, ' ');
  out.cue = await page.evaluate(async () => {
    const c = await import('./js/cardio.js');
    const run = await c.getActiveCardio();
    return c.upcomingCues(run, Date.now(), Infinity)[0];
  });
  await shot(page, '03-spin-run');
  out.overflowRun = await overflows(page, '.cardio-guide');
  /* skip the warm-up: the guide follows the phase */
  await page.locator('.cardio-controls .btn', { hasText: 'דלג' }).click();
  await pause(page, 600);
  out.runGuideClimb = (await page.locator('.cardio-guide').innerText()).replace(/\s+/g, ' ');

  /* ---------- the treadmill ---------- */
  /* leave the run screen first: leaving saves the run, so clear it after */
  await page.evaluate(async () => (await import('./js/app.js')).go('home'));
  await pause(page, 400);
  await page.evaluate(async () => (await import('./js/cardio.js')).clearActiveCardio());
  await page.evaluate(async () => (await import('./js/app.js')).go('cardio'));
  await page.waitForSelector('.cardio-card');
  await pause(page, 500);
  await page.locator('.cardio-card', { hasText: 'מכשיר אירובי' }).first().click();
  await page.waitForSelector('#sheetBody .cardio-howto');
  await page.locator('#sheetBody .chip', { hasText: 'הליכון' }).click();
  await pause(page, 300);
  out.treadmill = (await page.locator('#sheetBody .cardio-howto').innerText()).replace(/\s+/g, ' ');

  out.errors = errors;
  console.log(JSON.stringify(out, null, 2));
  await browser.close();

  const u = out.unit;
  const fatal = [
    !(u.bench >= 20 && u.bench <= 60) && `bench start for 80 kg: ${u.bench}`,
    !(u.benchF < u.bench) && `a woman's start (${u.benchF}) should be lighter than a man's (${u.bench})`,
    !(u.benchNew < u.bench) && `a beginner's start (${u.benchNew}) should be lighter (${u.bench})`,
    !(u.dbPerHand && /בכל יד/.test(u.db)) && `dumbbells are per hand: ${u.db}`,
    !/עלית משקל/.test(u.laterText) && `a later session explains the increase: ${u.laterText}`,
    !(/ספסל|ברכיים/.test(u.pushText) && /תיק|מוגבהות/.test(u.pushText)) && `push-ups: easier and harder: ${u.pushText}`,
    u.maxHr30 !== 187 && `max heart rate at 30: ${u.maxHr30}`,
    !/התחל בערך מ-\d/.test(out.targetNote) && `first session note: ${out.targetNote}`,
    !/\d+–\d+ חזרות/.test(out.targetVal) && `first session target: ${out.targetVal}`,
    !/^כמה משקל וחזרות/.test(out.sheetTitle) && `sheet title: ${out.sheetTitle}`,
    !['היום', 'איך יודעים שהמשקל נכון', 'מאיפה מתחילים (פעם ראשונה)', 'מה רושמים'].every((h) => out.headings.includes(h)) && `sections: ${out.headings}`,
    !/נשארו לך בערך 1–2 חזרות/.test(out.sheetText) && 'no explanation of how the last rep should feel',
    !/הוסף .*לסט הבא/.test(out.sheetText) && 'no set-by-set correction',
    !/\d/.test(out.startShown) && `no starting number in the sheet: ${out.startShown}`,
    !(out.startKg > 0 && out.rowsAfterStart.every((v) => Number(v) === out.startKg)) && `"התחל מזה" did not fill the sets: ${out.startKg} / ${out.rowsAfterStart}`,
    out.linkAfterStart !== 1 && 'the explanation link is gone after starting',
    out.overflowWorkout && 'the target box overflows at 360px',
    out.spinListed !== 1 && 'no spinning session in the cardio list',
    !(out.howToZones.includes('טיפוס') && out.howToZones.includes('מאמץ')) && `spin zones explained: ${out.howToZones}`,
    !(/רמה 12–15 מתוך 20/.test(out.howTo) && /RPM/.test(out.howTo) && /כפתור בלי מספרים/.test(out.howTo)) && `spin how-to: ${out.howTo}`,
    !(/התנגדות/.test(out.runGuide) && /קצב דיווש/.test(out.runGuide) && /מאמץ/.test(out.runGuide) && /פעימות בדקה/.test(out.runGuide)) && `run guide: ${out.runGuide}`,
    !/רמה 3–5/.test(out.runGuide) && `warm-up resistance: ${out.runGuide}`,
    !/רמה 12–15/.test(out.runGuideClimb) && `the guide did not follow the phase: ${out.runGuideClimb}`,
    !(out.cue && /RPM/.test(out.cue.body)) && `the phase notification lacks the setting: ${JSON.stringify(out.cue)}`,
    out.overflowRun && 'the run guide overflows',
    !/קמ״ש/.test(out.treadmill) && `treadmill speeds: ${out.treadmill}`,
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
