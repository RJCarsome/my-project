// Task 1: projects, templates, general name, per-project site data
const {chromium}=require('playwright'); const {route,ROOT}=require('./harness.js'); const path=require('path'); const fs=require('fs');
let fails=0; const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m); if(!c) fails++;};
async function run(file){
  console.log('--- '+file);
  const b=await chromium.launch(); const ctx=await b.newContext({viewport:{width:1300,height:820}}); const p=await ctx.newPage(); const errs=[];
  p.on('pageerror',e=>errs.push(e.message));
  await p.addInitScript(()=>{ if(!sessionStorage.getItem('t1init')){localStorage.setItem('lim-tour-done','1'),localStorage.setItem('lim-help-off','1'); sessionStorage.setItem('t1init','1');} });
  await route(p); const url='file://'+path.join(ROOT,file);
  await p.goto(url); await p.waitForTimeout(1200);
  fs.mkdirSync(ROOT+'/build/shots',{recursive:true});
  const S=(f)=>p.evaluate(f);
  const menu=async id=>{await p.click('#projMenu summary'); await p.click(id); await p.waitForTimeout(200);};
  ok(await S(()=>document.title)==="Rebal's Test Architectural Programmer",'title is the general name');
  ok((await S(()=>document.querySelector('h1').textContent)).includes("Rebal's Test"),'header h1');
  ok(await S(()=>LIM.plan.name)==="Land in Motion" && await S(()=>LIM.SITE.outline.length)>20,'first run: Land in Motion template with its plot');
  // blank project
  await menu('#projNew');
  ok(await S(()=>document.getElementById('npName').value)==="Land in Motion" && await S(()=>document.getElementById('npKind').value)==="lim",'new dialog preselects template');
  await p.selectOption('#npKind','blank'); ok(await S(()=>document.getElementById('npName').value)==="Untitled project",'blank default name');
  await p.fill('#npName','Blank test'); await p.click('#npF .primary'); await p.waitForTimeout(500);
  ok(await S(()=>LIM.plan.name)==="Blank test" && await S(()=>LIM.SITE.outline.length)===0,'blank project open, empty site');
  await p.click('[data-lv="site"]'); await p.waitForTimeout(400);
  ok(await S(()=>!document.getElementById('siteEmpty').hidden && /No plot yet/.test(document.getElementById('siteEmpty').textContent)),'empty-state hint shown on Site level');
  ok(!(await S(()=>document.body.innerText)).includes('12,330'),'blank project shows no 12,330');
  // rename via header
  await p.click('#projName'); await p.fill('#rnName','Renamed one'); await p.click('#rnF .primary'); await p.waitForTimeout(300);
  ok(await S(()=>document.getElementById('projName').textContent)==="Renamed one" && await S(()=>LIM.plan.name)==="Renamed one",'rename from header');
  // add a room, save, reload
  await p.click('[data-lv="g"]'); await p.click('#addPiece'); await p.fill('#aName','Test room'); await p.click('#addF .primary'); await p.waitForTimeout(400);
  ok(await S(()=>LIM.items().some(i=>i.name==="Test room")),'room added');
  await p.click('#saveBtn'); await p.waitForTimeout(300);
  await p.reload(); await p.waitForTimeout(1200);
  ok(await S(()=>LIM.plan.name)==="Renamed one" && await S(()=>LIM.items().some(i=>i.name==="Test room")),'after reload the project is still current with its room');
  const idx=await S(()=>JSON.parse(localStorage.getItem('lim-projects')));
  ok(idx.list.length===2 && await p.evaluate(l=>l.every(e=>!!localStorage.getItem('lim-proj-'+e.id)),idx.list),'index + one key per project');
  // switch to template
  await p.click('#projMenu summary'); await p.click('#projOpen'); await p.waitForTimeout(300);
  ok(await S(()=>document.querySelectorAll('#plist .prow').length)===2,'list shows both projects');
  await p.screenshot({path:ROOT+'/build/shots/t1-list.png'});
  const limId=idx.list.find(e=>e.name==="Land in Motion").id;
  await p.click(`#plist [data-act="open"][data-id="${limId}"]`); await p.waitForTimeout(600);
  ok(await S(()=>LIM.plan.name)==="Land in Motion" && await S(()=>LIM.SITE.outline.length)>20,'switched to the template, plot present');
  await p.click('[data-lv="site"]'); await p.waitForTimeout(500);
  ok(await S(()=>document.getElementById('siteEmpty').hidden),'no empty hint on template');
  ok(await S(()=>Math.abs(LIM.siteArea()-12330)<40),'template plot area is about 12,330 m2');
  ok((await S(()=>document.body.innerText)).includes('12,3'),'template shows its plot area');
  ok(await p.evaluate(()=>document.querySelector('#plan polygon[stroke-dasharray]')!==null),'plot outline drawn');
  await p.screenshot({path:ROOT+'/build/shots/t1-template.png'});
  // duplicate + delete
  await p.click('#projMenu summary'); await p.click('#projOpen'); await p.waitForTimeout(200);
  const rid=idx.list.find(e=>e.name==="Blank test"||e.name==="Renamed one").id;
  await p.click(`#plist [data-act="dup"][data-id="${rid}"]`); await p.waitForTimeout(300);
  ok(await S(()=>document.querySelectorAll('#plist .prow').length)===3,'duplicate adds a project');
  await p.click(`#plist [data-act="del"][data-id="${rid}"]`); await p.waitForTimeout(200); await p.click('#dYes'); await p.waitForTimeout(300);
  ok(await S(()=>document.querySelectorAll('#plist .prow').length)===2,"delete removes it (with confirm)");
  await p.evaluate(()=>document.getElementById('dlg').close());
  ok(await p.evaluate(id=>localStorage.getItem('lim-proj-'+id)===null,rid),'deleted project key gone');
  // old-format plan import (no site / name)
  const old={version:1,updatedAt:5,levels:[{id:"site",name:"Site",kind:"site"},{id:"g",name:"Ground",kind:"floor"}],items:[{id:"a1",kind:"piece",name:"Old room",prog:"G",area:20,w:5,h:4,x:1,y:1,level:"g",note:""}]};
  fs.mkdirSync(ROOT+'/build/t1',{recursive:true}); fs.writeFileSync(ROOT+'/build/t1/old.json',JSON.stringify(old));
  await p.setInputFiles('#importFile',ROOT+'/build/t1/old.json'); await p.waitForTimeout(600);
  ok(await S(()=>LIM.items().some(i=>i.name==="Old room")) && await S(()=>LIM.SITE.outline.length)>20 && await S(()=>LIM.plan.name)==="Land in Motion",'old-format import shows Land in Motion plot');
  ok(await S(()=>JSON.parse(localStorage.getItem('lim-projects')).list.length)===3,'import created a new project');
  // import of a blank-site file keeps it blank; export carries name+site
  const ex=await S(()=>JSON.parse(JSON.stringify(LIM.plan)));
  ok(ex.site&&ex.site.outline.length>20&&ex.name==="Land in Motion",'plan carries name and site');
  ok(await S(()=>{const id=LIM.openAsNewProject({levels:[{id:"s",name:"Site",kind:"site"}],items:[],name:"API one",site:{outline:[],retained:[],internal:[],context:[],image:null}},"API one"); return !!id && LIM.plan.name==="API one" && LIM.SITE.outline.length===0;}),'openAsNewProject works');
  // hostile site data is clamped
  ok(await S(()=>{const id=LIM.openAsNewProject({levels:[{id:"s",name:"Site",kind:"site"}],items:[],site:{outline:[[1e9,-1e9],["a",2],[3,4,5],null],retained:"x",internal:[[[1,1]],[[0,0],[1,1]]],context:[{kind:"zzz",points:[[0,0],[1,0],[1,1]]}]}}); return LIM.SITE.outline.length===2&&LIM.SITE.outline[0][0]===10000&&LIM.SITE.retained.length===0&&LIM.SITE.internal.length===1&&LIM.SITE.context[0].kind==="parcel";}),'sanitizePlan clamps and filters site');
  // phone width
  await p.setViewportSize({width:400,height:800}); await p.waitForTimeout(400);
  await p.screenshot({path:ROOT+'/build/shots/t1-phone.png'});
  ok(await S(()=>document.documentElement.scrollWidth<=window.innerWidth+1),'no horizontal scroll at 400px');
  console.log('errors:',errs.filter(e=>!/plan\.json/.test(e)).join('|')||'none'); ok(!errs.filter(e=>!/plan\.json/.test(e)).length,'zero pageerror');
  await b.close();
}
(async()=>{ await run('build/app.html'); await run('src/index.html'); console.log(fails?('FAILURES: '+fails):'ALL PASS'); process.exit(fails?1:0); })();
