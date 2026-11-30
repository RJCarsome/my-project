const {chromium}=require('playwright'); const {route,ROOT}=require('./harness.js'); const path=require('path');
// Walks the welcome tour, doing each step's action like a user would.
async function run(file,full){
  const b=await chromium.launch(); const p=await b.newPage({viewport:{width:1300,height:820}}); const errs=[];
  p.on('pageerror',e=>errs.push(e.message));
  await route(p); await p.goto('file://'+path.join(ROOT,file)); await p.waitForTimeout(1200);
  if(!(await p.evaluate(()=>LIM.ui.tour))) errs.push('tour did not start by itself on the first visit');
  const shot=async n=>{ if(full) await p.screenshot({path:ROOT+'/build/shots/E-'+n+'.png'}); };
  const title=()=>p.evaluate(()=>document.querySelector('.tour-title').textContent);
  const next=async()=>{await p.evaluate(()=>document.querySelector('.tour-next').click()); await p.waitForTimeout(250);};
  const box=async name=>{ const id=await p.evaluate(n=>LIM.items().find(i=>i.name===n).id,name); return p.locator(`#plan [data-id="${id}"]`).last().boundingBox(); };
  const drag=async(x0,y0,x1,y1)=>{ await p.mouse.move(x0,y0); await p.mouse.down(); await p.mouse.move((x0+x1)/2,(y0+y1)/2,{steps:6}); await p.mouse.move(x1,y1,{steps:6}); await p.mouse.up(); await p.waitForTimeout(1200); };
  const titles=[]; let guard=0;
  while(guard++<20){
    const t=await title(); titles.push(t); await shot('step'+titles.length);
    const nxt=await p.evaluate(()=>document.querySelector('.tour-next').textContent);
    if(t==="Rooms"){ // drag the Living room from the tray list into the frame
      const id=await p.evaluate(()=>LIM.items().find(i=>i.name==="Living room").id);
      const row=await p.locator(`#list [data-pick="${id}"]`).first().boundingBox(); const f=await box("Sample house (6 × 8 m)");
      await drag(row.x+row.width/2,row.y+row.height/2,f.x+f.width/2,f.y+f.height/2);
      if(!(await p.evaluate(()=>LIM.items().find(i=>i.name==="Living room").level==="tg"))) errs.push('tray drag did not place the Living room');
    } else if(t==="Shape and area"){ await p.selectOption('#fShape','L'); await p.waitForTimeout(1200); }
    else if(t==="The site, in sync"){
      const unp=await p.evaluate(()=>LIM.unplacedRooms().map(i=>i.name)); if(unp.length) errs.push('tour sample rooms unplaced: '+unp);
      const bb=await box("Sample house footprint"); const cx=bb.x+bb.width/2, cy=bb.y+bb.height/2;
      await drag(cx,cy,cx+60,cy+40);
      const fol=await p.evaluate(()=>{const f=LIM.items().find(i=>i.name==="Sample house (6 × 8 m)"),u=LIM.items().find(i=>i.name==="Sample house upper (6 × 8 m)"),q=LIM.items().find(i=>i.name==="Sample house footprint"); return f.x!==66&&f.x===q.x&&u.x===q.x&&f.y===q.y;});
      console.log('building followed footprint:',fol); if(!fol) errs.push('building did not follow the footprint');
    } else if(t==="See it in 3D"){ await p.click('#vStack'); await p.waitForTimeout(1200); }
    if(nxt==="Finish"){ await next(); break; }
    if((await title())===t) await next();
  }
  if(titles.length!==8) errs.push('expected 8 welcome steps, got '+titles.length);
  if(full){ // Help button: dialog with the tour and every area card
    await p.evaluate(()=>document.getElementById('helpBtn').click()); await p.waitForTimeout(300);
    const n=await p.evaluate(()=>document.querySelectorAll('#dlg [data-hcard]').length); console.log('help list cards:',n); if(n<10) errs.push('help list has '+n+' cards');
    await p.screenshot({path:ROOT+'/build/shots/E-help.png'});
    await p.evaluate(()=>document.getElementById('hTour').click()); await p.waitForTimeout(300);
    for(let i=0;i<2;i++) await next();
    await p.evaluate(()=>{LIM.openDlg('<p>x</p>')}); await p.keyboard.press('Escape'); await p.waitForTimeout(300);
    const still=await p.evaluate(()=>LIM.ui.tour); console.log('tour alive after Esc in dialog:',still); if(!still) errs.push('Esc in a dialog ended the tour');
    await p.evaluate(()=>{const d=document.getElementById('dlg'); if(d.open) d.close();});
    await p.keyboard.press('Escape'); await p.waitForTimeout(300);
    const ended=!(await p.evaluate(()=>LIM.ui.tour)); console.log('tour ended by Esc:',ended); if(!ended) errs.push('Esc did not end the tour');
    // phone
    await p.setViewportSize({width:420,height:860});
    await p.evaluate(()=>document.getElementById('helpBtn').click()); await p.waitForTimeout(300);
    await p.evaluate(()=>document.getElementById('hTour').click()); await p.waitForTimeout(300);
    for(let i=0;i<5;i++) await next();
    console.log('phone step:',await title()); await p.waitForTimeout(500); await p.screenshot({path:ROOT+'/build/shots/E-site-phone.png'});
    await p.evaluate(()=>document.querySelector('.tour-skip').click());
  }
  const after=await p.evaluate(()=>({names:JSON.stringify(LIM.plan.items.map(i=>i.name)),tour:LIM.ui.tour,projs:Object.keys(localStorage).filter(k=>k.startsWith('lim-proj-')).map(k=>localStorage.getItem(k)).join().includes('Tutorial sample'),dis:['pdfBtn','saveBtn','syncBtn'].map(i=>document.getElementById(i)&&document.getElementById(i).disabled)}));
  console.log(file,'steps:',titles.length,JSON.stringify(titles));
  // the tour starts on the first visit, so the real project is the template
  const restored=after.names.includes('Teaching classroom')&&!after.names.includes('Sample house footprint'); console.log('restored:',restored,'tour off:',!after.tour,'sample written to projects:',after.projs,'locks after:',after.dis);
  if(!restored) errs.push('real project not restored'); if(after.projs) errs.push('tour sample was saved as a project'); if(after.dis.some(Boolean)) errs.push('buttons still locked');
  console.log('errors:',errs.join('|')||'none'); if(errs.length) process.exitCode=1; await b.close();
}
(async()=>{ await run('build/app.html',true); await run('src/index.html',false); })();
