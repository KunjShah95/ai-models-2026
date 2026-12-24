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
  const stop = p.locator('.stop[data-slug=gpt-5-5] .dot');
  await stop.hover();
  const tip = await p.textContent('.ltip');
  await stop.click();
  check('pointing at a stop names it', tip, (t) => t.startsWith('GPT-5.5'));
  await p.waitForSelector('#panel:not(.closed)');
  check('clicking it opens it', tip.includes(await p.textContent('#pname')));
  await p.keyboard.press('ArrowRight'); await sleep(300);
  check('arrow steps to the next', tip.includes(await p.textContent('#pname')), false);
  await p.keyboard.press('Escape'); await sleep(300);
  check('Escape closes it', await p.locator('#panel.closed').count(), 1);
  await p.evaluate(() => document.querySelector('[data-acc=open-weights]').click()); await sleep(300);
  check('filtering counts', await p.textContent('.stagebar'), (t) => t.includes(String(openWeights)));
  await p.evaluate(() => document.querySelector('.active .clear').click());
  await p.click('.plate2 >> text=Moonshot'); await sleep(300);
  check('a lab name shows only that lab', await p.locator('.lane').count(), 1);
  await p.click('.plate2 >> text=Moonshot'); await sleep(300);
  check('and again shows them all', await p.locator('.lane').count(), (n) => n > 20);
  await p.keyboard.press('/'); await p.keyboard.type('kimi');
  check('search finds', await p.textContent('#pal-list'), (t) => t.includes('Kimi K3'));
  await p.keyboard.press('Escape');
  await p.click('[data-view=list]'); await p.fill('#listFind', 'kimi k3'); await sleep(500);
  check('find narrows the list', await p.locator('.lrow').count(), (n) => n > 0 && n < 12);
  await p.click('.lrow[data-row=kimi-k3]');
  check('a row opens its model', await p.textContent('#pname'), 'Kimi K3');
  await p.keyboard.press('Escape'); await p.fill('#listFind', '');
  await p.click('.toc >> text=Mar'); await sleep(2500);
  check('the index goes to a month', await p.textContent('.toc [aria-current] span'), 'Mar');
  check('no errors', p.errs, []);
}
await Promise.all([opening(), using()]);
await b.close();
