// Shared by the tests: opens the built index.html in headless Chromium with three.js served from node_modules.
// Needs playwright (npm i -g playwright, or NODE_PATH pointing at it), as tools/og.cjs does.
import { createRequire } from 'module';
import fs from 'fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const three = fs.readFileSync(new URL('../web/node_modules/three/build/three.min.js', import.meta.url));
const html = fs.readFileSync(new URL('../index.html', import.meta.url));

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const launch = (gl = true) => chromium.launch({ args: gl
  ? ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']
  : ['--disable-gpu', '--disable-3d-apis'] });

/** hash '' shows the opening, as on a first visit. */
export async function open(b, hash = '', opts = {}) {
  const c = await b.newContext({ viewport: { width: 1440, height: 900 }, ...opts });
  const p = await c.newPage();
  p.errs = [];
  p.on('pageerror', (e) => p.errs.push(e.message));
  await p.route('**/*', (r) => {
    const u = r.request().url();
    if (u.startsWith('https://app.test/')) return r.fulfill({ contentType: 'text/html', body: html });
    if (u.includes('three.min.js')) return r.fulfill({ contentType: 'application/javascript', body: three, headers: { 'access-control-allow-origin': '*' } });
    return r.abort();
  });
  await p.goto('https://app.test/' + hash, { waitUntil: 'domcontentloaded' });
  if (opts.ready !== false) await p.waitForFunction('window.__ready===true', null, { timeout: 60000 });
  return p;
}

let failed = 0;
export function check(name, got, want = true) {
  const ok = typeof want === 'function' ? want(got) : JSON.stringify(got) === JSON.stringify(want);
  if (!ok) { failed++; process.exitCode = 1; }
  console.log(ok ? 'ok  ' : 'FAIL', name, ok ? '' : `got ${JSON.stringify(got)}`);
}
