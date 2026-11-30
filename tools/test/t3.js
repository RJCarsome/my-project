// Task 3: levels (add, underground, reorder, delete), Delete key, + key, tray drag and drop, 3D with basement
const {chromium}=require('playwright'); const {route,ROOT}=require('./harness.js'); const path=require('path'); const fs=require('fs');
let fails=0; const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m); if(!c) fails++;};
async function run(file){
  console.log('--- '+file);
  const b=await chromium.launch(); const ctx=await b.newContext({viewport:{width:1300,height:820}}); const p=await ctx.newPage(); const errs=[];
  p.on('pageerror',e=>errs.push(e.message));
  await p.addInitScript(()=>{ if(!sessionStorage.getItem('t3init')){localStorage.setItem('lim-tour-done','1'),localStorage.setItem('lim-help-off','1'); sessionStorage.setItem('t3init','1');} });
  await route(p); await p.goto('file://'+path.join(ROOT,file)); await p.waitForTimeout(1200);
  fs.mkdirSync(ROOT+'/build/shots',{recursive:true});
  const S=(f,a)=>p.evaluate(f,a); const tag=file.includes('build')?'b':'s';
  await S(()=>LIM.openAsNewProject({version:1,levels:[{id:"site",name:"Site",kind:"site"},{id:"g",name:"Ground",kind:"floor"},{id:"u",name:"Upper",kind:"floor"}],items:[
    {id:"a",kind:"piece",name:"Alpha",prog:"L",area:20,w:5,h:4,x:2,y:2,level:"g",note:""},
    {id:"b",kind:"piece",name:"Beta",prog:"L",area:20,w:5,h:4,x:12,y:2,level:"u",note:""},
    {id:"c",kind:"piece",name:"Gamma",prog:"L",area:16,w:4,h:4,x:0,y:0,level:null,note:""}],site:{outline:[]}},"T3 test"));
  await p.waitForTimeout(400);
  const names=()=>S(()=>LIM.levels().map(l=>l.name).join('|'));
  // add basements
  await p.click('#addLevel'); ok(await S(()=>document.getElementById('lvName').value)==="Level 3",'default above name'); 
  await p.check('#lvDown'); ok(await S(()=>document.getElementById('lvName').value)==="Basement 1",'default basement name');
  await p.click('#lvF .primary'); await p.waitForTimeout(300);
  ok(await names()==="Site|Basement 1|Ground|Upper",'basement placed before Ground: '+await names());
  ok(await S(()=>LIM.levels()[1].below===true),'below flag');
  await p.click('#addLevel'); await p.check('#lvDown'); ok(await S(()=>document.getElementById('lvName').value)==="Basement 2",'second default name'); await p.click('#lvF .primary'); await p.waitForTimeout(300);
  ok(await names()==="Site|Basement 2|Basement 1|Ground|Upper",'order '+await names());
  await p.click('#addLevel'); await p.fill('#lvName','Roof'); await p.click('#lvF .primary'); await p.waitForTimeout(300);
  ok(await names()==="Site|Basement 2|Basement 1|Ground|Upper|Roof",'roof on top');
  // move up / down via menu; cannot cross groups
  await p.click('[data-lv="g"]'); await p.click('#lvMenu'); ok(await p.isDisabled('#lvDnB'),'Ground cannot move below basements');
  await p.click('#lvUpB'); await p.waitForTimeout(200); ok(await names()==="Site|Basement 2|Basement 1|Upper|Ground|Roof",'moved up '+await names());
  await p.click('#lvDnB'); await p.click('#dNo'); await p.waitForTimeout(200); ok(await names()==="Site|Basement 2|Basement 1|Ground|Upper|Roof",'moved back');
  await p.click('[data-lv="site"]'); await p.click('#lvMenu'); ok(!(await S(()=>!!document.getElementById('lvUpB'))),'Site has no move/delete'); await p.click('#dNo');
  // drag a tab (Roof onto Ground -> different group stays? both above ground)
  const box=async sel=>{const r=await p.locator(sel).boundingBox(); return [r.x+r.width/2,r.y+r.height/2];};
  let [rx,ry]=await box('[data-lv="u"]'); let [ux,uy]=await box('[data-lv="g"]');
  await p.mouse.move(rx,ry); await p.mouse.down(); await p.mouse.move(rx-20,ry,{steps:4}); await p.mouse.move(ux,uy,{steps:6}); await p.mouse.up(); await p.waitForTimeout(300);
  ok(await names()==="Site|Basement 2|Basement 1|Upper|Ground|Roof",'tab drag reorder '+await names());
  // tab drag onto Site is refused
  [rx,ry]=await box('[data-lv="u"]'); [ux,uy]=await box('[data-lv="site"]');
  await p.mouse.move(rx,ry); await p.mouse.down(); await p.mouse.move(ux,uy,{steps:8}); await p.mouse.up(); await p.waitForTimeout(200);
  ok(await names()==="Site|Basement 2|Basement 1|Upper|Ground|Roof",'cannot drag above Site / across groups');
  // restore order via undo? just fix using menu
  await p.click('[data-lv="u"]'); await p.click('#lvMenu'); await p.click('#lvUpB'); await p.click('#dNo');
  ok(await names()==="Site|Basement 2|Basement 1|Ground|Upper|Roof",'order restored');
  // rename
  await p.click('[data-lv="L_none"]').catch(()=>{});
  await p.click('[data-lv="u"]'); await p.click('#lvMenu'); await p.fill('#lvRn','First floor'); await p.click('#lvR .primary'); await p.waitForTimeout(200);
  ok((await names()).includes('First floor'),'rename');
  // TER ignores basement
  const before=await S(()=>LIM.chargeableArea());
  await S(()=>{const l=LIM.levels().find(x=>x.name==='Basement 1'); LIM.plan.items.push({id:'bp',kind:'piece',name:'Store',prog:'L',area:30,w:6,h:5,x:20,y:20,level:l.id,note:''}); LIM.touched();}); await p.waitForTimeout(200);
  ok(await S(()=>LIM.chargeableArea())===before,'basement piece not in TER');
  // 3D with basement
  await p.click('[data-lv="'+await S(()=>LIM.levels().find(x=>x.name==='Basement 1').id)+'"]'); await p.click('#vStack'); await p.waitForTimeout(900);
  await p.screenshot({path:ROOT+'/build/shots/t3-'+tag+'-3d.png'});
  ok(await S(()=>!!document.querySelector('#stack canvas')),'3D canvas present');
  await p.click('#vPlan'); await p.waitForTimeout(300);
  // delete level: rooms go to tray
  const bid=await S(()=>LIM.levels().find(x=>x.name==='Basement 1').id);
  await p.click('[data-lv="'+bid+'"]'); await p.click('#lvMenu'); await p.click('#lvDelB'); await p.click('#dYes'); await p.waitForTimeout(300);
  ok(!(await names()).includes('Basement 1'),'level deleted');
  ok(await S(()=>{const i=LIM.items().find(x=>x.id==='bp'); return !!i&&i.level===null;}),'its room went to the tray');
  await p.keyboard.press('Control+z'); await p.waitForTimeout(200);
  ok((await names()).includes('Basement 1')&&await S(()=>LIM.items().find(x=>x.id==='bp').level)===bid,'undo restores level and room');
  // Delete key + undo
  await p.click('[data-lv="g"]'); await p.waitForTimeout(200);
  await S(()=>{LIM.ui.sel='a'; LIM.schedule();}); await p.waitForTimeout(200);
  await p.keyboard.press('Delete'); await p.waitForTimeout(200);
  ok(await S(()=>!LIM.items().some(i=>i.id==='a')),'Delete key removes selected room');
  await p.keyboard.press('Control+z'); await p.waitForTimeout(200);
  ok(await S(()=>LIM.items().some(i=>i.id==='a')),'undo restores it');
  // Delete in a text field does not delete
  await S(()=>{LIM.ui.sel='a'; LIM.schedule();}); await p.waitForTimeout(200);
  await p.focus('#search'); await p.keyboard.press('Delete'); await p.keyboard.press('Backspace');
  ok(await S(()=>LIM.items().some(i=>i.id==='a')),'Delete in a text field keeps the room');
  await p.evaluate(()=>document.activeElement.blur());
  // + key opens add dialog
  await p.keyboard.press('+'); await p.waitForTimeout(200);
  ok(await S(()=>!!document.getElementById('addF')),'+ opens Add a space'); await p.click('#dNo');
  await p.keyboard.press('='); await p.waitForTimeout(200); ok(await S(()=>!!document.getElementById('addF')&&document.getElementById('dlg').open),'= opens Add a space');
  await p.keyboard.press('Delete'); ok(await S(()=>LIM.items().some(i=>i.id==='a')),'Delete ignored while dialog open'); await p.click('#dNo');
  // drag from tray to plan
  const gid='g'; await p.click('[data-lv="g"]'); await p.waitForTimeout(300);
  const row=p.locator('#list [data-pick="c"]'); const rb=await row.boundingBox();
  const pb=await p.locator('#plan').boundingBox(); const tx=pb.x+pb.width*0.6, ty=pb.y+pb.height*0.5;
  const exp=await S(([tx,ty])=>{const s=document.getElementById('plan'),r=s.getBoundingClientRect(),v=s.viewBox.baseVal,k=r.width/v.width;return [v.x+(tx-r.left)/k,v.y+(ty-r.top)/k];},[tx,ty]);
  await p.mouse.move(rb.x+rb.width/2,rb.y+rb.height/2); await p.mouse.down(); await p.mouse.move(rb.x+rb.width/2+30,rb.y+rb.height/2+10,{steps:3}); await p.mouse.move(tx,ty,{steps:8});
  ok(await S(()=>document.body.classList.contains('dnd-plan')),'drop target highlighted');
  await p.mouse.up(); await p.waitForTimeout(300);
  const c=await S(()=>LIM.items().find(i=>i.id==='c'));
  ok(c.level==='g'&&Math.abs(c.x+c.w/2-exp[0])<=1&&Math.abs(c.y+c.h/2-exp[1])<=1,'tray room placed at drop point '+JSON.stringify([c.x+c.w/2,c.y+c.h/2])+' vs '+JSON.stringify(exp));
  // drag placed room onto the tray
  await p.keyboard.press('Control+z'); await p.waitForTimeout(200); ok(await S(()=>LIM.items().find(i=>i.id==='c').level===null),'undo of placement');
  await S(()=>{LIM.items().find(i=>i.id==='a').level='g';LIM.touched();}); await p.waitForTimeout(200);
  const [ax,ay]=await S(()=>{const i=LIM.items().find(x=>x.id==='a'),s=document.getElementById('plan'),r=s.getBoundingClientRect(),v=s.viewBox.baseVal,k=r.width/v.width;return [r.left+(i.x+i.w/2-v.x)*k,r.top+(i.y+i.h/2-v.y)*k];});
  const lb=await p.locator('#list').boundingBox();
  await p.mouse.move(ax,ay); await p.mouse.down(); await p.mouse.move(ax-30,ay,{steps:3}); await p.mouse.move(lb.x+lb.width/2,lb.y+lb.height/2,{steps:8}); await p.mouse.up(); await p.waitForTimeout(300);
  ok(await S(()=>LIM.items().find(i=>i.id==='a').level===null),'placed room dropped on tray is unplaced');
  // click still selects from list
  await p.click('#list [data-pick="a"]'); ok(await S(()=>LIM.ui.sel)==='a','click on list row still selects');
  // import sanitise: below survives, order normalised
  await S(()=>LIM.openAsNewProject({version:1,levels:[{id:"u",name:"Up",kind:"floor"},{id:"b2",name:"B2",kind:"floor",below:true},{id:"gg",name:"Gr",kind:"floor",below:"yes"},{id:"s",name:"S",kind:"site",below:true},{id:"b1",name:"B1",kind:"floor",below:true}],items:[],site:{outline:[]}},"T3 order"));
  await p.waitForTimeout(400);
  const ord=await S(()=>LIM.levels().map(l=>l.id+(l.below===true?"!":"")).join(','));
  ok(ord==='s,b2!,b1!,u,gg','import orders levels, keeps only boolean below on floors: '+ord);
  ok(await S(()=>LIM.ui.level)==='u','project with basements opens on the first floor above ground, not the basement');
  // narrow screen
  await p.setViewportSize({width:400,height:800}); await p.waitForTimeout(300); await p.screenshot({path:ROOT+'/build/shots/t3-'+tag+'-400.png'});
  console.log(await S(()=>[document.documentElement.scrollWidth,innerWidth,document.body.scrollWidth,[...document.querySelectorAll('*')].filter(e=>e.getBoundingClientRect().right>innerWidth+1).slice(0,6).map(e=>e.id||e.className||e.tagName)]));ok(await S(()=>document.documentElement.scrollWidth<=window.innerWidth+1),'no horizontal scroll at 400px');
  ok(errs.length===0,'no page errors '+errs.join(' | '));
  await b.close();
}
(async()=>{ await run('build/app.html'); await run('src/index.html'); console.log(fails?fails+' FAILED':'ALL PASS'); process.exit(fails?1:0); })();
