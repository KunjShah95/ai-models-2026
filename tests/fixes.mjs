// Links, going idle, and the map and list when WebGL is missing.
import { check, launch, open, sleep } from './page.mjs';
const b = await launch();
const pressed = (p, v) => p.getAttribute(`[data-view=${v}]`, 'aria-pressed');
async function links() {
  const p = await open(b, '#ring-kimi-k2-5'); await sleep(500);
  check('link opens a model in a view', [await p.textContent('#pname'), await pressed(p, 'ring')], ['Kimi K2.5', 'true']);
  check('a link skips the opening', await p.locator('#stage').count(), 0);
  await p.evaluate(() => { location.hash = 'map-gpt-5-5'; }); await sleep(500);
  check('changing the link follows', [await p.textContent('#pname'), await pressed(p, 'map')], ['GPT-5.5', 'true']);
  for (const v of ['ride', 'ring', 'list']) { await p.evaluate((v) => { location.hash = v; }, v); await sleep(400); check(`#${v}`, await pressed(p, v), 'true'); }
  const r = await open(b, '#nonsense');
  check('unknown link opens nothing', await r.locator('#panel.closed').count(), 1);
  check('no errors', [...p.errs, ...r.errs], []);
}
async function idle() {
  const p = await open(b, '#map');
  // It stops 12 seconds after the last movement; a slow machine takes longer to finish moving.
  let still = false, was = -1;
  for (let i = 0; i < 16 && !still; i++) { await sleep(3000); const n = await p.evaluate('__frames()'); still = n === was; was = n; }
  check('drawing stops when idle', still);
}
async function noWebgl() {
  const c = await launch(false);
  const p = await open(c, '', { ready: false }); await p.waitForSelector('.lmap', { timeout: 30000 });
  check('without WebGL the map still works', await p.locator('.stop').count(), (n) => n > 400);
  await p.click('[data-view=list]'); await p.waitForSelector('#list');
  check('and the list opens', await p.textContent('#list'), (t) => t.includes('Kimi K3'));
  await sleep(1500);
  check('and no opening is in the way', await p.locator('#stage').count(), 0);
  await c.close();
}
await Promise.all([links(), idle(), noWebgl()]);
await b.close();
