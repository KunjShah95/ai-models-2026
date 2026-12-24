// The opening, picking a stop, filters and the keyboard.
import fs from 'node:fs';
import { check, launch, open, sleep } from './page.mjs';

globalThis.window = {};
(0, eval)(fs.readFileSync(new URL('../src/data.js', import.meta.url), 'utf8'));
const openWeights = window.MODELS.filter((m) => m.access === 'open-weights').length;
const b = await launch();
async function opening() {
  const p = await open(b);
  check('opening is shown first', await p.locator('#stage').count(), 1);
  check('the app behind it is inert', await p.evaluate(() => document.querySelector('.shell').inert));
  check('headline is readable text', await p.locator('#stage h2').getAttribute('aria-label'), 'Every AI model released in 2026');
  await p.keyboard.press('Escape');
  await p.waitForSelector('#stage', { state: 'detached', timeout: 30000 });
  check('Escape leaves it', await p.evaluate(() => document.querySelector('.shell').inert), false);
  await p.reload(); await p.waitForFunction('window.__ready===true');
  check('it shows once per visit', await p.locator('#stage').count(), 0);
  const q = await open(b);
  const name = await q.evaluate(() => { const d = document.querySelector('.deps button'); d.click(); return d.getAttribute('aria-label').split(',')[0]; });
  await q.waitForSelector('#panel:not(.closed)', { timeout: 30000 });
  check('a departure opens its model', await q.textContent('#pname'), name);
  check('no errors', [...p.errs, ...q.errs], []);
}
async function using() {
  const p = await open(b, '#map');
  await sleep(6000);
  let tip = '';
  for (let y = 170; y < 560 && !tip; y += 9) for (let x = 560; x < 700 && !tip; x += 14) {
    await p.mouse.move(x, y);
    tip = await p.evaluate(() => { const t = document.getElementById('tip'); return t.classList.contains('on') ? t.textContent : ''; });
    if (tip) await p.mouse.click(x, y);
  }
  check('pointing at a stop names it', tip, Boolean);
  await p.waitForSelector('#panel:not(.closed)');
  check('clicking it opens it', tip.includes(await p.textContent('#pname')));
  await p.keyboard.press('ArrowRight'); await sleep(300);
  check('arrow steps to the next', tip.includes(await p.textContent('#pname')), false);
  await p.keyboard.press('Escape'); await sleep(300);
  check('Escape closes it', await p.locator('#panel.closed').count(), 1);
  await p.evaluate(() => document.querySelector('[data-acc=open-weights]').click()); await sleep(300);
  check('filtering counts', await p.textContent('.stagebar'), (t) => t.includes(String(openWeights)));
  await p.keyboard.press('/'); await p.keyboard.type('kimi');
  check('search finds', await p.textContent('#pal-list'), (t) => t.includes('Kimi K3'));
  check('no errors', p.errs, []);
}
await Promise.all([opening(), using()]);
await b.close();
