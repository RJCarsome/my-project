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
  ok(!errs.length,'no page errors '+errs.join('|')); await b.close();
}
(async()=>{ await run('build/app.html'); await run('src/index.html'); process.exit(fails?1:0); })();
