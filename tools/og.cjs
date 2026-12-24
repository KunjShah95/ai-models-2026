// Draws public/og.png (1200x630) from the built site: the map view under a station sign.
// usage: python3 src/build.py && node tools/og.cjs   (needs playwright and three, as tools/film/render.sh does)
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const root = path.resolve(__dirname, '..'), dist = path.join(root, 'dist');
const three = fs.readFileSync(path.join(path.dirname(require.resolve('three')), 'three.min.js'));
(async () => {
  const { count, models } = JSON.parse(fs.readFileSync(path.join(dist, 'data/models.json')));
  const labs = +/(\d+) AI model releases from (\d+) labs/.exec(fs.readFileSync(path.join(dist, 'index.html'), 'utf8'))[2];
  const open = models.filter((m) => m.access !== 'closed').length;
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 1200, height: 630 }, colorScheme: 'dark', reducedMotion: 'reduce' });
  await p.route('**/*', (r) => {
    const u = new URL(r.request().url());
    if (u.host === 'app.test') return r.fulfill({ path: path.join(dist, u.pathname === '/' ? 'index.html' : u.pathname) });
    if (u.href.includes('three')) return r.fulfill({ contentType: 'application/javascript', body: three, headers: { 'access-control-allow-origin': '*' } });
    return u.host.startsWith('fonts.g') ? r.continue() : r.abort();
  });
  await p.goto('https://app.test/#map');
  await p.waitForFunction('window.__ready===true', null, { timeout: 60000 });
  await p.evaluate(() => document.fonts.ready);
  await p.waitForTimeout(2500);
  await p.evaluate(([count, labs, open]) => {
    const css = document.createElement('style');
    css.textContent = `.top,#strip,.viewctl,#hint,#tip{display:none!important}
      #gl{transform:translateY(96px) scale(1.04)}
      #og{position:absolute;inset:0 0 auto;z-index:40;padding:40px 52px 90px;background:linear-gradient(#0b0d10 62%,transparent);color:#f4f1e8;font-family:Overpass,sans-serif}
      #og h1{margin:0;font:900 92px/.9 'Big Shoulders Display',sans-serif;text-transform:uppercase}
      #og h1 b{color:#ffb000;font-weight:900}
      #og p{display:flex;gap:12px;margin:20px 0 0;font:700 19px 'Overpass Mono',monospace;text-transform:uppercase;letter-spacing:.04em}
      #og p span{padding:7px 14px;border-radius:6px;background:#1c2025}
      #og p span:first-child{background:#ffb000;color:#171000}`;
    document.head.append(css);
    const el = document.createElement('div');
    el.id = 'og';
    el.innerHTML = `<h1>Every AI model<br>released in <b>2026</b></h1><p><span>${count} releases</span><span>${labs} labs</span><span>${open} downloadable</span></p>`;
    document.getElementById('app').append(el);
  }, [count, labs, open]);
  await p.waitForTimeout(800);
  await p.screenshot({ path: path.join(root, 'public/og.png') });
  await b.close();
  console.log('wrote public/og.png', count, labs, open);
})();
