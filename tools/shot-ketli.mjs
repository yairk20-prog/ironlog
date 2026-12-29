/* Every mood and stage of Ketli inside the real app (its stylesheet applies),
   plus the home screen: node tools/shot-ketli.mjs, with serve.mjs running. */
import pw from 'playwright';
import fs from 'node:fs';
import { LAUNCH, localOnly } from './launch.mjs';
const OUT = new URL('./shots-ketli/', import.meta.url).pathname;
fs.mkdirSync(OUT, { recursive: true });
const b = await pw.chromium.launch(LAUNCH);
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, locale: 'he-IL', hasTouch: true, isMobile: true });
await localOnly(ctx);
const p = await ctx.newPage();
p.on('pageerror', (e) => console.log('pageerror', e.message));
await p.goto(`http://localhost:${process.env.PORT || 8777}/index.html`);
await p.locator('.login .btn', { hasText: 'המשך בלי חשבון' }).click();
await p.waitForSelector('.onb');
for (let i = 0; i < 20 && (await p.locator('.onb').count()); i++) { await p.locator('.onb-foot .btn.primary').click({ timeout: 5000 }).catch(() => {}); await p.waitForTimeout(320); }
await p.waitForTimeout(1500);
await p.screenshot({ path: `${OUT}/home.png` });
await p.evaluate(async () => {
  const { ketli } = await import('./js/ketli.js');
  const box = document.createElement('div');
  box.style.cssText = 'position:fixed;inset:0;z-index:9999;background:#17131f;display:grid;grid-template-columns:repeat(3,1fr);gap:6px;padding:10px;align-content:start;font:700 12px Heebo;text-align:center';
  const add = (m, st, label) => { const c = document.createElement('div'); const s = ketli(m, st); s.style.cssText = 'width:120px;height:106px;display:block;margin:auto'; c.append(s, label); box.append(c); };
  for (const m of ['happy', 'eager', 'proud', 'party', 'fire', 'thirsty', 'hungry', 'sleepy', 'chill']) add(m, 0, m);
  for (let st = 0; st <= 5; st++) add(st % 2 ? 'proud' : 'happy', st, `stage ${st}`);
  document.body.append(box);
});
await p.waitForTimeout(400);
await p.screenshot({ path: `${OUT}/all.png`, clip: { x: 0, y: 0, width: 390, height: 670 } });
await b.close();
