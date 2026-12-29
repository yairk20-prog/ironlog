/* Every screen (and the main sheets) with some history in it, for looking at:
   node tools/shot-app.mjs [out-dir], with serve.mjs running. Not a test. */
import pw from 'playwright';
import fs from 'node:fs';
import { LAUNCH, localOnly } from './launch.mjs';
const OUT = process.argv[2] || new URL('./shots-app/', import.meta.url).pathname;
fs.mkdirSync(OUT, { recursive: true });
const W = Number(process.env.W || 390);
const b = await pw.chromium.launch(LAUNCH);
const ctx = await b.newContext({ viewport: { width: W, height: 844 }, deviceScaleFactor: 1, locale: 'he-IL', hasTouch: true, isMobile: true });
await localOnly(ctx);
const p = await ctx.newPage();
p.setDefaultTimeout(5000);
p.on('pageerror', (e) => console.log('pageerror', e.message));
const shot = (n, full = true) => p.screenshot({ path: `${OUT}/${n}.png`, fullPage: full });
const step = async (n, fn) => { try { await fn(); } catch (e) { console.log(`skip ${n}: ${e.message.split('\n')[0]}`); } };
const close = async () => { await p.evaluate(async () => (await import('./js/ui.js')).closeSheet()); await p.waitForTimeout(350); };
const go = async (r) => { await p.evaluate((x) => { location.hash = `#/${x}`; }, r); await p.waitForTimeout(700); };
await p.goto(`http://localhost:${process.env.PORT || 8777}/index.html`);
await p.waitForSelector('.login .btn'); await shot('00-login', false);
await p.locator('.login .btn', { hasText: 'המשך בלי חשבון' }).click();
await p.waitForSelector('.onb'); await p.waitForTimeout(400);
for (let i = 0; i < 20 && (await p.locator('.onb').count()); i++) {
  if (i < 7) await shot(`01-onb${i}`, false);
  await p.locator('.onb-foot .btn.primary').click().catch(() => {}); await p.waitForTimeout(260);
}
await p.evaluate(async () => {
  const db = await import('./js/db.js'); const { todayISO } = await import('./js/logic.js');
  const day = (n) => { const d = new Date(); d.setDate(d.getDate() - n); d.setHours(18, 0, 0, 0); return d; };
  for (const n of [1, 3, 5, 8, 10, 12, 15, 19, 24]) {
    const d = day(n), id = `s${n}`;
    await db.put('workouts', { id, date: todayISO(d), type: 'Push', template_id: 'push_a', name: 'דחיפה A · חזה מוביל', started_at: d.getTime(), finished_at: d.getTime() + 3.1e6, duration_seconds: 3100, completed: 1, slots: [{ ex: 'bb_bench', sets: 3 }, { ex: 'db_bench', sets: 3 }, { ex: 'cable_fly', sets: 3 }, { ex: 'db_ohp', sets: 3 }] });
    for (let k = 1; k <= 3; k++) await db.put('set_logs', { id: `${id}-${k}`, workout_id: id, exercise_id: 'bb_bench', set_order: k, weight_kg: 72.5 - Math.round(n / 4) * 2.5, reps: 8, is_warmup: false, timestamp: d.getTime() + k });
    await db.put('body_logs', { id: `b${n}`, date: todayISO(d), weight: 80 + n * 0.1, timestamp: d.getTime() });
    await db.put('nutrition_logs', { id: `n${n}`, date: todayISO(d), items: [{ id: 'a', name: 'חזה עוף', meal: 'lunch', grams: 200, kcal: 330, p: 62, c: 0, f: 7, protein: 62 }], calories_consumed: 1900, protein_grams: 135, carbs_grams: 180, fat_grams: 60, water_ml: 3000 });
  }
});
if (process.env.THEME) await p.evaluate(async (c) => (await import('./js/db.js')).setSetting('themeColor', c), process.env.THEME);
await p.reload(); await p.waitForTimeout(1000);
const sheet = (n, sel, opt) => step(n, async () => { await p.locator(sel, opt).first().click(); await p.waitForTimeout(500); await shot(n, false); await close(); });
await go('home'); await shot('02-home');
await go('plan'); await shot('03-plan');
await go('nutrition');
await step('food', async () => {
  await p.locator('.day-hero .btn.primary').click(); await p.waitForTimeout(500); await shot('05-addfood', false);
  await p.locator('.sheet .add-tile, .sheet-panel .add-tile').first().click(); await p.waitForTimeout(500); await shot('06-foodlist', false);
  await p.locator('.food-row-main').first().click(); await p.waitForTimeout(500); await shot('07-portion', false);
  await p.locator('.sheet-panel .btn.primary').last().click(); await p.waitForTimeout(500); await close();
});
await go('home'); await go('nutrition'); await shot('04-nutrition');
await go('history'); await shot('08-history');
await go('more'); await shot('09-more');
for (const r of ['settings', 'coach', 'posture', 'library', 'body', 'cardio']) { await go(r); await shot(`1-${r}`); }
await go('library'); await sheet('11-exercise', '.lib-card');
await go('cardio'); await step('cardio', async () => {
  await p.locator('.cardio-card', { hasText: 'HIIT' }).last().click(); await p.waitForTimeout(500); await shot('12-cardio-sheet', false);
  await p.locator('.sheet-panel .btn.primary').last().click(); await p.waitForTimeout(900); await shot('13-cardio-run', false);
  await p.evaluate(async () => (await import('./js/cardio.js')).clearActiveCardio()); });
await go('home'); await p.evaluate(async () => (await import('./js/cardio.js')).clearActiveCardio()); await p.reload(); await p.waitForTimeout(800);
await step('workout', async () => {
  await p.locator('.home .hero .btn.primary').click(); await p.waitForTimeout(900); await shot('14-workout');
  await p.locator('.load-link').click(); await p.waitForTimeout(500); await shot('15-load', false); await close();
  await p.locator('.set-go').first().click(); await p.waitForTimeout(900); await shot('16-rest', false);
});
await step('rest', () => p.locator('.rest-close').click()); await p.waitForTimeout(400); await shot('16b-after-rest', false);
await go('home'); await p.evaluate(async () => { const db = await import('./js/db.js'); for (const w of await db.all('workouts')) if (!w.completed) await db.del('workouts', w.id); await db.setSetting('lastSummary', 's1'); });
await go('summary'); await shot('17-summary', false);
await p.evaluate(async () => { const db = await import('./js/db.js'); await db.clear('workouts'); await db.clear('set_logs'); });
await go('history'); await shot('18-empty', false);
await b.close();
