const {chromium}=require('playwright'); const {route,ROOT}=require('./harness.js'); const path=require('path');
async function run(file,full){
  const b=await chromium.launch(); const p=await b.newPage({viewport:{width:1300,height:820}}); const errs=[];
  p.on('pageerror',e=>errs.push(e.message));
  await route(p); await p.goto('file://'+path.join(ROOT,file)); await p.waitForTimeout(1200);
  const before=await p.evaluate(()=>JSON.stringify(LIM.plan.items.map(i=>i.name)));
  await p.evaluate(()=>document.getElementById('helpBtn').click()); await p.waitForTimeout(400);
  const shot=async n=>{ if(full) await p.screenshot({path:ROOT+'/build/shots/E-'+n+'.png'}); };
  const title=()=>p.evaluate(()=>document.querySelector('.tour-title').textContent);
  const next=async()=>{await p.evaluate(()=>document.querySelector('.tour-next').click()); await p.waitForTimeout(250);};
  const titles=[]; let guard=0;
  while(guard++<40){
    const t=await title(); titles.push(t);
    const nxt=await p.evaluate(()=>document.querySelector('.tour-next').textContent);
    if(t==="The site"){ await shot('site'); await p.click('[data-lv="ts"]'); await p.waitForTimeout(1200); }
    else if(t==="Put the building on the site"){
      const id=await p.evaluate(()=>LIM.items().find(i=>i.name==="Sample house footprint").id);
      await p.click(`[data-id="${id}"]`,{force:true}); await p.waitForTimeout(400); await shot('place');
      await p.evaluate(()=>[...document.querySelectorAll('#insp button')].find(b=>b.textContent.trim()==="Place on footprint").click()); await p.waitForTimeout(1200);
    } else if(t==="Add site elements"){
      await shot('elem');
      if(full){ await p.click('#elemBtn'); await p.waitForTimeout(500); await p.screenshot({path:ROOT+'/build/shots/E-elem-dlg.png'});
        await p.evaluate(()=>{const c=[...document.querySelectorAll('.ar-card')].find(c=>/Car bay/i.test(c.querySelector('b').textContent)); c.querySelector('[data-add]').click();}); await p.waitForTimeout(1200); }
    } else if(t==="Brief check") await shot('check');
    else if(t==="View options") await shot('view');
    else if(t==="Saving") await shot('save');
    else if(t==="Checks"&&full){ /* escape test: open dialog during tour */ }
    if(nxt==="Finish"){ await next(); break; }
    await p.waitForTimeout(1000); if((await title())===t) await next();
  }
  if(full){ // Escape with dialog open must not end the tour
    await p.evaluate(()=>document.getElementById('helpBtn').click()); await p.waitForTimeout(300);
    for(let i=0;i<4;i++) await next();
    await p.evaluate(()=>{LIM.openDlg('<p>x</p>')}); await p.keyboard.press('Escape'); await p.waitForTimeout(300);
    const still=await p.evaluate(()=>LIM.ui.tour); console.log('tour alive after Esc in dialog:',still);
    await p.evaluate(()=>{const d=document.getElementById('dlg'); if(d.open) d.close();});
    await p.keyboard.press('Escape'); await p.waitForTimeout(300);
    console.log('tour ended by Esc:',!(await p.evaluate(()=>LIM.ui.tour)));
    // phone
    await p.setViewportSize({width:420,height:860});
    await p.evaluate(()=>document.getElementById('helpBtn').click()); await p.waitForTimeout(300);
    for(let i=0;i<13;i++) await next();
    console.log('phone step:',await title()); await p.waitForTimeout(500); await p.screenshot({path:ROOT+'/build/shots/E-site-phone.png'});
    await p.evaluate(()=>document.querySelector('.tour-skip').click());
  }
  const after=await p.evaluate(()=>({names:JSON.stringify(LIM.plan.items.map(i=>i.name)),tour:LIM.ui.tour,draft:localStorage.getItem('lim-draft'),dis:['pdfBtn','saveBtn','syncBtn'].map(i=>document.getElementById(i)&&document.getElementById(i).disabled)}));
  console.log(file,'steps:',titles.length,JSON.stringify(titles));
  console.log('restored:',after.names===before||after.names.includes('Teaching classroom'),'tour off:',!after.tour,'draft:',after.draft,'locks after:',after.dis);
  console.log('errors:',errs.join('|')||'none'); await b.close();
}
(async()=>{ await run('build/app.html',true); await run('src/index.html',false); })();
