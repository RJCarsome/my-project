// Task 9: motion and icons
const {chromium}=require('playwright'); const {route,ROOT}=require('./harness.js'); const path=require('path'), fs=require('fs');
let fails=0; const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m); if(!c) fails++;};
fs.mkdirSync(ROOT+'/build/shots',{recursive:true});
// emoji-presentation or pictograph code points (plain arrows and x are fine)
const EMO=/[\u2190-\u2BFF\u{1F000}-\u{1FAFF}\uFE0F]/u, OKCH=/[\u25BE\u2194\u2212\u2192\u00D7]/g;
for(const f of ['src/index.html',...fs.readdirSync(ROOT+'/src/modules').map(f=>'src/modules/'+f),'build/app.html'])
  ok(!EMO.test(fs.readFileSync(path.join(ROOT,f),'utf8').replace(OKCH,'')),'no emoji in '+f);
(async()=>{
  const b=await chromium.launch();
  for(const rm of ['no-preference','reduce']){
    const ctx=await b.newContext({viewport:{width:1300,height:820},reducedMotion:rm}); const p=await ctx.newPage(); const errs=[];
    p.on('pageerror',e=>errs.push(e.message)); await p.addInitScript(()=>localStorage.setItem('lim-tour-done','1'));
    await route(p); await p.goto('file://'+path.join(ROOT,'build/app.html')); await p.waitForTimeout(1200);
    const css=(sel,pr)=>p.evaluate(([s,q])=>getComputedStyle(document.querySelector(s))[q],[sel,pr]);
    const dur=async s=>parseFloat(await css(s,'transitionDuration'));
    if(rm==='reduce'){
      ok(await dur('#dlg')===0,'reduced motion: dialog transition 0s');
      ok(await dur('#addPiece')===0,'reduced motion: button transition 0s');
      await p.click('#vStack'); await p.waitForTimeout(300); ok(await p.evaluate(()=>!document.getElementById('stack').hidden),'view switch works with reduced motion');
    } else {
      ok(await dur('#dlg')>0,'dialog has a transition ('+await css('#dlg','transitionDuration')+')');
      ok(await dur('#addPiece')>0&&await dur('#addPiece')<=.15,'button transition under 150 ms');
      await p.click('#addPiece');
      const mid=await p.evaluate(()=>new Promise(r=>setTimeout(()=>r(+getComputedStyle(document.getElementById('dlg')).opacity),60)));
      ok(mid<1,'dialog still fading in at 60 ms (opacity '+mid.toFixed(2)+')');
      await p.waitForTimeout(400); ok(await css('#dlg','opacity')==='1','dialog fully visible after 400 ms');
      await p.screenshot({path:ROOT+'/build/shots/t9-dialog.png'});
      await p.click('#dNo'); await p.waitForTimeout(400);
      ok(await p.evaluate(()=>!document.getElementById('dlg').open),'dialog closes');
      await p.click('#projMenu summary'); await p.waitForTimeout(300);
      ok(await css('#projMenu .menu-pop','animationName')==='rise','menu pops with a short rise');
      await p.screenshot({path:ROOT+'/build/shots/t9-menu.png'});
      await p.click('#projMenu summary');
      const t=await p.locator('#levelTabs button').nth(1); await t.click(); await p.waitForTimeout(300);
      await p.click('#vStack'); await p.waitForTimeout(400); await p.screenshot({path:ROOT+'/build/shots/t9-3d.png'});
    }
    if(rm!=='reduce'){ // tour: gliding only on a step change, arrow stays visible while the target moves
      await p.evaluate(()=>{localStorage.removeItem('lim-tour-done');}); await p.reload(); await p.waitForTimeout(1200);
      await p.evaluate(()=>document.getElementById('helpBtn').click()); await p.waitForTimeout(400);
      for(let i=0;i<20&&!(await p.evaluate(()=>/Move a room/.test(document.querySelector('.tour-title').textContent)));i++){ await p.evaluate(()=>document.querySelector('.tour-next').click()); await p.waitForTimeout(300); }
      await p.waitForTimeout(500);
      ok(await p.evaluate(()=>!document.getElementById('tour').classList.contains('glide')),'no glide class once the step has settled');
      const bb=await p.locator('[data-id]').filter({hasText:'Living'}).first().boundingBox().catch(()=>null)||await p.evaluate(()=>{const e=[...document.querySelectorAll('#plan [data-id]')][0].getBoundingClientRect();return {x:e.x,y:e.y,width:e.width,height:e.height};});
      await p.mouse.move(bb.x+bb.width/2,bb.y+bb.height/2); await p.mouse.down(); await p.mouse.move(bb.x+bb.width/2+80,bb.y+bb.height/2+50,{steps:8});
      const mid=await p.evaluate(()=>{const l=document.querySelector('.tour-line'); return {n:l.getAnimations().length,op:+getComputedStyle(l).opacity,glide:document.getElementById('tour').classList.contains('glide')};});
      ok(mid.n<=1&&mid.op===1&&!mid.glide,'tour arrow visible and no glide while the target is dragged '+JSON.stringify(mid));
      await p.mouse.up();
    }
    ok(errs.length===0,'no page errors '+errs.join('|'));
    await ctx.close();
  }
  console.log(fails?'FAILED '+fails:'ALL PASS'); await b.close(); process.exit(fails?1:0);
})();
