// Owner fixes: fresh template has 0 unplaced; loose rooms follow a footprint drag
const {chromium}=require('playwright'); const {route,ROOT}=require('./harness.js'); const path=require('path'); const fs=require('fs');
let fails=0; const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m); if(!c) fails++;};
async function run(file){
  const b=await chromium.launch(); const p=await (await b.newContext({viewport:{width:1300,height:820}})).newPage(); const errs=[];
  p.on('pageerror',e=>errs.push(e.message));
  await p.addInitScript(()=>{ if(!sessionStorage.getItem('t11')){localStorage.clear();localStorage.setItem('lim-tour-done','1');localStorage.setItem('lim-help-off','1');sessionStorage.setItem('t11','1');} });
  await route(p); await p.goto('file://'+path.join(ROOT,file)); await p.waitForTimeout(1200);
  const S=(f,a)=>p.evaluate(f,a);
  ok(await S(()=>LIM.unplacedRooms().length)===0,'fresh template: 0 unplaced ('+await S(()=>LIM.unplacedRooms().map(r=>r.name).join(','))+')');
  const out=await S(()=>{ const it=LIM.items(); return it.filter(r=>r.kind==="piece"&&r.group).map(r=>({r,f:it.find(f=>f.kind==="frame"&&f.level===r.level&&f.name===r.group)})).filter(o=>o.f)
    .filter(({r,f})=>{ const cx=r.x+r.w/2, cy=r.y+r.h/2; return !(cx>f.x-0.5*f.w&&cx<f.x+1.5*f.w&&cy>f.y&&cy<f.y+f.h*1.3); }).map(o=>o.r.name); });
  ok(out.length===0,'template rooms sit on their own building frame (centre within the frame, widened 50% sideways, 30% down): '+out.join(','));
  fs.mkdirSync(ROOT+'/build/shots',{recursive:true});
  await p.click('[data-lv="'+await S(()=>LIM.levels().find(l=>l.kind==="site").id)+'"]'); await p.waitForTimeout(300);
  await p.screenshot({path:ROOT+'/build/shots/owner-site.png'});
  const PLAN={version:1,levels:[{id:"site",name:"Site",kind:"site"},{id:"g",name:"Ground",kind:"floor"}],items:[
    {id:"fp",kind:"piece",name:"House",prog:"C",area:100,w:10,h:10,x:50,y:50,level:"site",note:""},
    {id:"fg",kind:"frame",name:"House g",prog:"C",area:100,w:10,h:10,x:50,y:50,level:"g",note:"",link:"fp"},
    {id:"in",kind:"piece",name:"In frame",prog:"C",area:16,w:4,h:4,x:51,y:51,level:"g",note:""},
    {id:"loose",kind:"piece",name:"Loose",prog:"C",area:16,w:4,h:4,x:62,y:52,level:"g",note:""},
    {id:"far",kind:"piece",name:"Far",prog:"C",area:16,w:4,h:4,x:90,y:52,level:"g",note:""}],site:{outline:[[0,0],[120,0],[120,100],[0,100]]}};
  await S(pl=>LIM.openAsNewProject(pl,"T11"),PLAN); await p.waitForTimeout(300);
  const pos=()=>S(()=>Object.fromEntries(LIM.items().map(i=>[i.id,[i.x,i.y]])));
  const p0=await pos(); await S(()=>LIM.moveWithSync(["fp"],7,3)); const p1=await pos();
  ok(p1.loose[0]-p0.loose[0]===7&&p1.loose[1]-p0.loose[1]===3,'loose room in the zone moved by the same delta');
  ok(p1.in[0]-p0.in[0]===7,'room in the frame moved once');
  ok(p1.far[0]===p0.far[0]&&p1.far[1]===p0.far[1],'room outside the zone stayed');
  await p.click('#undo'); await p.waitForTimeout(250);
  ok(JSON.stringify(await pos())===JSON.stringify(p0),'one undo restores all');
  // two footprints with overlapping zones
  const P2={version:1,levels:PLAN.levels,site:PLAN.site,items:[
    {id:"A",kind:"piece",name:"A",prog:"C",area:100,w:10,h:10,x:50,y:50,level:"site",note:"",tol:8},
    {id:"B",kind:"piece",name:"B",prog:"D",area:100,w:10,h:10,x:72,y:50,level:"site",note:"",tol:12},
    {id:"fa",kind:"frame",name:"Bld A",prog:"C",area:100,w:10,h:10,x:50,y:50,level:"g",note:"",link:"A"},
    {id:"fb",kind:"frame",name:"Bld B",prog:"D",area:100,w:10,h:10,x:72,y:50,level:"g",note:"",link:"B"},
    {id:"la",kind:"piece",name:"la",prog:"C",area:16,w:4,h:4,x:66,y:52,level:"g",note:"",group:"Bld A"},
    {id:"lb",kind:"piece",name:"lb",prog:"D",area:16,w:4,h:4,x:66,y:56,level:"g",note:"",group:"Bld B"},
    {id:"mid",kind:"piece",name:"mid",prog:"C",area:16,w:4,h:4,x:65,y:52,level:"g",note:""}]}; // no group: 75% in A's zone, 100% in B's
  await S(pl=>LIM.openAsNewProject(pl,"T11b"),P2); await p.waitForTimeout(300);
  const q0=await pos(); await S(()=>LIM.moveWithSync(["A"],0,6)); const q1=await pos();
  ok(q1.la[1]-q0.la[1]===6,'loose room of building A moves with A');
  ok(q1.lb[1]===q0.lb[1]&&q1.fb[1]===q0.fb[1],'loose room of building B in the overlap stays');
  ok(q1.mid[1]===q0.mid[1],'ungrouped room with the larger share in B\'s zone stays when A moves');
  await S(()=>LIM.moveWithSync(["B"],0,6)); const q2=await pos();
  ok(q2.mid[1]-q1.mid[1]===6,'it moves when B moves');
  // template rooms sit inside their own building's frame
  ok(!errs.length,'no page errors '+errs.join('|')); await b.close();
}
(async()=>{ await run('build/app.html'); await run('src/index.html'); process.exit(fails?1:0); })();
