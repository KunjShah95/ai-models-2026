// Draws public/og.png (1200x630) from the built site: the departures board over the lines, as on the opening screen.
// usage: python3 src/build.py && node tools/og.cjs   (needs playwright, and npm ci in web/)
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const root = path.resolve(__dirname, '..'), dist = path.join(root, 'dist');
const three = fs.readFileSync(path.join(root, 'web/node_modules/three/build/three.min.js'));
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
  await p.goto('https://app.test/');
  await p.waitForFunction('window.__ready===true', null, { timeout: 60000 });
  await p.evaluate(() => document.fonts.ready);
  await p.evaluate(([count, labs, open]) => {
    const css = document.createElement('style');
    css.textContent = `.st-cta,.deps,.sboard header{display:none!important}
      .sboard{--cw:62px!important;margin-top:64px!important;padding:26px 24px 20px!important}
      .sboard>p{margin-top:18px!important;font-size:27px!important;font-weight:700}`;
    document.head.append(css);
    document.querySelector('.sboard>p').textContent = `${count} releases, ${labs} labs, ${open} you can download`;
  }, [count, labs, open]);
  await p.waitForTimeout(2500);
  await p.screenshot({ path: path.join(root, 'public/og.png') });
  await b.close();
  console.log('wrote public/og.png', count, labs, open);
})();
