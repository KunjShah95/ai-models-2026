// Records the film frame by frame from a built dist/ (python3 src/build.py).
// usage: node tools/film/record.cjs dist out.mp4 [--w 1920 --h 1080 --fps 30 --from 0 --to 62.2 --light]
//        node tools/film/record.cjs dist stills/ --sample 2.5,14.5,40   (PNG stills, fast)
// The page clock and animation frames are virtual, so every frame lands exactly on time however slow the GPU.
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path'), { spawn } = require('child_process');
const args = process.argv.slice(2), dist = args[0], out = args[1];
const opt = k => { const i = args.indexOf('--'+k); return i<0 ? null : args[i+1]; };
const FROM = +(opt('from')||0), TO = opt('to')!=null ? +opt('to') : 62.2;
const W = +(opt('w')||1920), H = +(opt('h')||1080), FPS = +(opt('fps')||30), sample = opt('sample'), dark = !args.includes('--light');
// three's export map hides build/three.min.js, so find it next to the main entry.
const three = fs.readFileSync(path.join(path.dirname(require.resolve('three')), 'three.min.js'));
(async()=>{
  const b = await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
  const ctx = await b.newContext({viewport:{width:W,height:H}, deviceScaleFactor:1, colorScheme: dark?'dark':'light'});
  await ctx.addInitScript(()=>{ let vt = 0; let q = []; let seed = 20260101; Math.random = ()=>{ seed = (seed*1664525 + 1013904223) >>> 0; return seed/4294967296; };
    performance.now = ()=>vt; window.requestAnimationFrame = cb=>{ q.push(cb); return q.length; }; window.cancelAnimationFrame = ()=>{};
    window.__step = ms=>{ vt += ms; const c = q; q = []; c.forEach(f=>{ try{ f(vt); }catch(e){ console.error(e.message); } }); };
  });
  const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', e=>errs.push(e.message)); p.on('console', m=>{ if (m.type()==='error') errs.push(m.text()); });
  await p.route('**/*', r=>{ const u = new URL(r.request().url());
    if (u.host==='app.test'){ const f = path.join(dist, u.pathname==='/'?'index.html':u.pathname); return fs.existsSync(f)&&fs.statSync(f).isFile() ? r.fulfill({path:f}) : r.fulfill({status:404}); }
    if (u.href.includes('three')) return r.fulfill({status:200, contentType:'application/javascript', body:three, headers:{'access-control-allow-origin':'*'}});
    if (u.host.startsWith('fonts.g')) return r.continue();
    return r.abort(); });
  await p.goto('https://app.test/?rec');
  await p.waitForFunction('window.__ready===true', {timeout:60000});
  await p.evaluate(()=>document.fonts.ready);
  const n = Math.round(TO*FPS), dtms = 1000/FPS, i0 = Math.round(FROM*FPS);
  const want = sample ? new Set(sample.split(',').map(s=>Math.round(+s*FPS))) : null;
  let ff = null;
  if (!want){
    fs.mkdirSync(path.dirname(out), {recursive:true});
    ff = spawn('ffmpeg', ['-y','-loglevel','error','-f','image2pipe','-framerate',String(FPS),'-c:v','mjpeg','-i','-','-c:v','libx264','-preset','slow','-crf','20','-pix_fmt','yuv420p','-profile:v','high','-movflags','+faststart', out], {stdio:['pipe','inherit','inherit']});
  } else fs.mkdirSync(out, {recursive:true});
  const t0 = Date.now();
  if (i0) await p.evaluate(([k,ms])=>{ window.__skipRender = true; for (let j=0;j<k;j++) window.__step(ms); window.__skipRender = false; }, [i0, dtms]);
  for (let i=i0;i<n;i++){
    await p.evaluate(([ms,skip])=>{ window.__skipRender = skip; window.__step(ms); }, [dtms, !!want && !want.has(i)]);
    if (want){ if (want.has(i)) await p.screenshot({path:`${out}/t${(i/FPS).toFixed(1).padStart(4,'0')}.png`}); }
    else { const buf = await p.screenshot({type:'jpeg', quality:95}); if (!ff.stdin.write(buf)) await new Promise(r=>ff.stdin.once('drain', r)); }
    if (i % (FPS*5) === 0) console.log('t', (i/FPS).toFixed(0)+'s', ((Date.now()-t0)/1000).toFixed(0)+'s elapsed');
  }
  if (ff){ ff.stdin.end(); await new Promise(r=>ff.on('close', r)); }
  console.log('done', errs.slice(0,5), await p.evaluate(()=>window.__filmDone||false));
  await b.close();
})();
