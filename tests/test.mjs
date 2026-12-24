// Layout: every view at four screen sizes, with nothing wider than the screen and no page errors. Screenshots go to shots/.
import fs from 'fs';
import { check, launch, open, sleep } from './page.mjs';
fs.mkdirSync('shots', { recursive: true });
const b = await launch();
const sizes = {
  desk: { viewport: { width: 1440, height: 900 }, colorScheme: 'light' },
  dark: { viewport: { width: 1280, height: 720 }, colorScheme: 'dark' },
  tablet: { viewport: { width: 860, height: 900 }, reducedMotion: 'reduce' },
  phone: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true },
};
/** On the map every name is clear of the others, and no big release goes without one. */
const names = () => {
  const bad = [];
  for (const lane of document.querySelectorAll('.lane')) {
    const box = [...lane.querySelectorAll('.nm')].map((n) => [n.textContent, n.getBoundingClientRect()]);
    box.forEach(([a, r], i) => box.slice(i + 1).forEach(([b, s]) => { if (r.left < s.right - 1 && s.left < r.right - 1 && r.top < s.bottom - 1 && s.top < r.bottom - 1) bad.push(`${a} on ${b}`); }));
  }
  document.querySelectorAll('.lmap.all .stop.tick, .stop.t1.tick').forEach((s) => bad.push(`${s.dataset.slug} has no name`));
  return bad;
};
await Promise.all(Object.entries(sizes).map(async ([name, opts]) => {
  const p = await open(b, '', opts);
  await sleep(1500);
  const fits = () => p.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
  check(`${name}: opening fits`, await fits());
  await p.screenshot({ path: `shots/${name}-0opening.png`, timeout: 90000 });
  await p.evaluate(() => document.getElementById('enter').click());
  await p.waitForSelector('#stage', { state: 'detached', timeout: 30000 });
  for (const v of ['map', 'ride', 'ring', 'list']) {
    await p.evaluate((v) => document.querySelector(`[data-view=${v}]`).click(), v);
    await sleep(1500);
    check(`${name}: ${v} fits`, await fits());
    await p.screenshot({ path: `shots/${name}-${v}.png`, timeout: 90000 });
    if (v !== 'map') continue;
    check(`${name}: names are clear, big releases`, await p.evaluate(names), []);
    await p.click('[data-depth=all]'); await sleep(600);
    check(`${name}: names are clear, every release`, await p.evaluate(names), []);
    check(`${name}: every release is on the map`, await p.locator('.stop').count(), await p.evaluate(() => +document.querySelector('.brand p').textContent.match(/\d+/)[0]));
    await p.screenshot({ path: `shots/${name}-map-all.png`, timeout: 90000 });
  }
  check(`${name}: no errors`, p.errs, []);
}));
await b.close();
