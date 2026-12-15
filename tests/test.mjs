import chromium from '@sparticuz/chromium';
import puppeteer from 'puppeteer-core';
import fs from 'fs';
const three = fs.readFileSync('node_modules/three/build/three.min.js');
const html = fs.readFileSync(new URL('../index.html', import.meta.url));
const out = '/home/user/browsertest/shots'; fs.mkdirSync(out,{recursive:true});
const b = await puppeteer.launch({ executablePath: await chromium.executablePath(), args:[...chromium.args,'--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'], headless:'shell' });
async function run(name, vp, opts={}){
  const p = await b.newPage(); await p.setViewport(vp);
  if (opts.dark) await p.emulateMediaFeatures([{name:'prefers-color-scheme', value:'dark'}]);
  if (opts.reduce) await p.emulateMediaFeatures([{name:'prefers-reduced-motion', value:'reduce'}]);
  const errs=[]; p.on('console', m=>{ if (['error','warning'].includes(m.type())) errs.push(m.type()+': '+m.text()); }); p.on('pageerror', e=>errs.push('pageerror: '+e.message));
  await p.setRequestInterception(true);
  p.on('request', r=>{ const u=r.url();
    if (u==='https://app.test/') return r.respond({status:200, contentType:'text/html', body:html});
    if (u.includes('three.min.js')) return r.respond({status:200, contentType:'application/javascript', body:three});
    if (u.includes('fonts.g')) return r.abort();
    r.continue(); });
  await p.goto('https://app.test/', {waitUntil:'domcontentloaded'});
  await p.waitForFunction('window.__ready===true', {timeout:30000}).catch(()=>errs.push('NOT READY'));
  await new Promise(r=>setTimeout(r, opts.reduce?1500:4500));
  const sw = await p.evaluate(()=>[document.documentElement.scrollWidth, innerWidth]);
  await p.screenshot({path:`${out}/${name}-1ride.png`});
  if (opts.steps!==false){
    await p.click('[data-view="map"]'); await new Promise(r=>setTimeout(r,2500)); await p.screenshot({path:`${out}/${name}-2map.png`});
    await p.click('[data-view="ring"]'); await new Promise(r=>setTimeout(r,2500)); await p.screenshot({path:`${out}/${name}-3ring.png`});
    await p.click('[data-view="ride"]'); await new Promise(r=>setTimeout(r,1500));
    await p.keyboard.press('ArrowRight'); for (let i=0;i<40;i++) await p.keyboard.press('ArrowRight');
    await new Promise(r=>setTimeout(r,2500)); await p.screenshot({path:`${out}/${name}-4select.png`});
    await p.click('#filtersBtn'); await new Promise(r=>setTimeout(r,800)); await p.screenshot({path:`${out}/${name}-5filters.png`});
    await p.click('#filtersBtn');
    await p.click('#listBtn'); await new Promise(r=>setTimeout(r,600)); await p.screenshot({path:`${out}/${name}-6list.png`});
  }
  console.log(name, 'scroll', sw, 'errs', errs.length? errs.slice(0,8) : 'none');
  await p.close();
}
await run('desk', {width:1440,height:900});
await run('dark', {width:1440,height:900}, {dark:true});
await run('phone', {width:390,height:844, isMobile:true, hasTouch:true, deviceScaleFactor:2});
await run('reduce', {width:700,height:900}, {reduce:true, steps:false});
await b.close();
