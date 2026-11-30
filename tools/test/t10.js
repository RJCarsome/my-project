// Task 10: first-time tips per area, Help dialog, "Show me", "Don't show tips again", screenshots.
const {chromium}=require('playwright'); const {route,ROOT}=require('./harness.js'); const path=require('path');
let fails=0; const ok=(c,m)=>{ console.log((c?'PASS ':'FAIL ')+m); if(!c) fails++; };
const OPEN={ // how a user first opens each area
  projects:p=>p.click('#projMenu summary'),
  levels:p=>p.click('#lvMenu'),
  site:p=>p.click('#levelTabs [data-lv]'),
  select:p=>p.evaluate(()=>{ const f=LIM.items().filter(i=>i.level===LIM.ui.level).slice(0,2); LIM.ui.sel=f[0].id; LIM.ui.more=[f[1].id]; LIM.schedule(); }),
  sync:p=>p.evaluate(()=>document.getElementById('syncBtn').click()),
  view3d:p=>p.click('#vStack'),
  pdf:p=>p.evaluate(()=>document.getElementById('pdfBtn').click()),
  ai:p=>p.evaluate(()=>document.getElementById('aiBtn').click()),
  check:p=>p.evaluate(()=>document.getElementById('checkBtn').click()),
  elem:p=>p.evaluate(()=>document.getElementById('elemBtn').click()),
  display:p=>p.click('#viewMenu summary'),
};
const card=p=>p.evaluate(()=>[...document.querySelectorAll('.helpcard')].map(c=>c.dataset.k+(c.closest('dialog')?':dialog':'')));
async function reset(p){ // close things the way a user does (Esc closes a dialog, a floating tip and menus), then go back to a floor plan
  for(let i=0;i<2;i++){ await p.keyboard.press('Escape'); await p.waitForTimeout(150); }
  const g=p.locator('body > .helpcard [data-hok]'); if(await g.count()) await g.click();
  await p.evaluate(()=>{ LIM.ui.sel=null; LIM.ui.level=LIM.levels().find(l=>l.kind!=='site').id; LIM.setView('plan'); });
  await p.waitForTimeout(300);
}
(async()=>{
  const b=await chromium.launch();
  const ctx=await b.newContext({viewport:{width:1300,height:820}}); const p=await ctx.newPage(); const errs=[];
  p.on('pageerror',e=>errs.push(e.message));
  await p.addInitScript(()=>{ if(!sessionStorage.getItem('t10')){ localStorage.setItem('lim-tour-done','1'); sessionStorage.setItem('t10','1'); } });
  await route(p); await p.goto('file://'+path.join(ROOT,'build/app.html')); await p.waitForTimeout(1500);
  ok((await card(p)).length===0,'no tip on a plain floor plan at start');
  for(const k of Object.keys(OPEN)){
    await OPEN[k](p); await p.waitForTimeout(600);
    const c=await card(p); ok(c.length===1&&c[0].split(':')[0]===k,`${k}: tip opens the first time (${c})`);
    await reset(p); await OPEN[k](p); await p.waitForTimeout(600);
    ok((await card(p)).length===0,`${k}: no tip the second time`); await reset(p);
  }
  const seen=await p.evaluate(()=>JSON.parse(localStorage.getItem('lim-help-seen')));
  ok(Object.keys(OPEN).every(k=>seen[k]===1),'lim-help-seen holds every area');
  // ? button reopens a tip, and toggles it closed
  await p.click('#vStack'); await p.waitForTimeout(400); await p.click('[data-help="view3d"]'); await p.waitForTimeout(300);
  ok((await card(p))[0]==='view3d','? reopens the 3D tip');
  await p.click('[data-help="view3d"]'); await p.waitForTimeout(200); ok((await card(p)).length===0,'? again closes it');
  // Show me: spotlight steps on the sample, then the real project comes back
  const names=await p.evaluate(()=>JSON.stringify(LIM.items().map(i=>i.name)));
  await p.click('[data-help="view3d"]'); await p.waitForTimeout(300); await p.click('.helpcard [data-hshow]'); await p.waitForTimeout(800);
  ok(await p.evaluate(()=>LIM.ui.tour&&/of 4/.test(document.querySelector('.tour-step').textContent)&&LIM.ui.view==='stack'),'Show me runs a 4-step mini tour in 3D');
  for(let i=0;i<4;i++){ await p.evaluate(()=>document.querySelector('.tour-next').click()); await p.waitForTimeout(250); }
  ok(await p.evaluate(n=>!LIM.ui.tour&&JSON.stringify(LIM.items().map(i=>i.name))===n&&localStorage.getItem('lim-tour-done')==='1',names),'mini tour ends, project restored, welcome flag untouched');
  await reset(p);
  // Help dialog: tour + every card
  await p.click('#helpBtn'); await p.waitForTimeout(300);
  ok(await p.evaluate(()=>document.querySelectorAll('#dlg [data-hcard]').length===11&&!!document.getElementById('hTour')),'Help lists the welcome tour and 11 tips');
  await p.click('#dlg [data-hcard="select"]'); await p.waitForTimeout(300); ok((await card(p))[0]==='select','Help list opens a tip');
  await reset(p);
  // screenshots of 3 tips at desktop and phone width
  for(const [w,h] of [[1300,820],[420,860]]){
    await p.setViewportSize({width:w,height:h});
    await p.click('#vStack'); await p.waitForTimeout(500); await p.click('[data-help="view3d"]'); await p.waitForTimeout(400);
    await p.screenshot({path:`${ROOT}/build/shots/t10-3d-${w}.png`}); await reset(p);
    await p.click('#levelTabs [data-lv]'); await p.waitForTimeout(500); await p.click('[data-help="site"]'); await p.waitForTimeout(400);
    await p.screenshot({path:`${ROOT}/build/shots/t10-site-${w}.png`}); await reset(p);
    await OPEN.pdf(p); await p.waitForTimeout(500); await p.click('#dlg [data-help="pdf"]'); await p.waitForTimeout(400);
    await p.screenshot({path:`${ROOT}/build/shots/t10-pdf-${w}.png`}); await reset(p);
  }
  await p.setViewportSize({width:1300,height:820});
  // Don't show tips again: stops every automatic tip
  await p.evaluate(()=>localStorage.removeItem('lim-help-seen')); await p.reload(); await p.waitForTimeout(1500);
  await p.click('#vStack'); await p.waitForTimeout(500); ok((await card(p))[0]==='view3d','after a reload with no seen list the 3D tip shows again');
  await p.click('.helpcard [data-hoff]'); await p.waitForTimeout(200);
  ok(await p.evaluate(()=>localStorage.getItem('lim-help-off')==='1'),'lim-help-off saved');
  let none=true; for(const k of ['levels','site','sync','pdf']){ await reset(p); await OPEN[k](p); await p.waitForTimeout(500); if((await card(p)).length) none=false; }
  ok(none,"Don't show tips again stops all automatic tips");
  await reset(p); await p.click('#levelTabs [data-lv]'); await p.waitForTimeout(300); await p.click('[data-help="site"]'); await p.waitForTimeout(300);
  ok((await card(p))[0]==='site','? still works with tips off');
  // a tip shown inside a dialog must not block later tips once the dialog is closed
  await reset(p); await p.evaluate(()=>{localStorage.removeItem('lim-help-off');localStorage.removeItem('lim-help-seen');}); await p.reload(); await p.waitForTimeout(1500);
  await OPEN.check(p); await p.waitForTimeout(500); ok((await card(p))[0]==='check:dialog','Brief check tip inside its dialog');
  await p.keyboard.press('Escape'); await p.waitForTimeout(300);
  ok((await card(p)).length===0,'closing the dialog with Esc removes its tip');
  await p.click('#vStack'); await p.waitForTimeout(600); ok((await card(p))[0]==='view3d','the 3D tip still opens after a dialog tip');
  // tips never open during the welcome tour
  await reset(p); await p.evaluate(()=>{localStorage.removeItem('lim-help-off');localStorage.removeItem('lim-help-seen');}); await p.reload(); await p.waitForTimeout(1500);
  await p.click('#helpBtn'); await p.click('#hTour'); await p.waitForTimeout(300);
  await p.evaluate(()=>{ for(let i=0;i<6;i++) document.querySelector('.tour-next').click(); }); await p.waitForTimeout(300); await p.click('#vStack'); await p.waitForTimeout(800);
  ok((await card(p)).length===0&&await p.evaluate(()=>LIM.ui.tour),'no tip pops up during the welcome tour');
  ok(errs.length===0,'no page errors '+errs.join('|'));
  console.log(fails?'FAILED '+fails:'ALL PASS'); await b.close(); process.exit(fails?1:0);
})();
