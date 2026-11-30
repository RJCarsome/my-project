// Task 4: automatic site <-> floors sync, tolerance zone, unplaced functions warning
const {chromium}=require('playwright'); const {route,ROOT}=require('./harness.js'); const path=require('path'); const fs=require('fs');
let fails=0; const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m); if(!c) fails++;};
const PLAN={version:1,levels:[{id:"site",name:"Site",kind:"site"},{id:"b1",name:"Basement 1",kind:"floor",below:true},{id:"g",name:"Ground",kind:"floor"},{id:"u",name:"Upper",kind:"floor"}],items:[
  {id:"fp",kind:"piece",name:"House footprint",prog:"C",area:100,w:10,h:10,x:50,y:50,level:"site",note:""},
  {id:"fg",kind:"frame",name:"House ground",prog:"C",area:100,w:10,h:10,x:50,y:50,level:"g",note:"",link:"fp"},
  {id:"fu",kind:"frame",name:"House upper",prog:"C",area:100,w:10,h:10,x:50,y:50,level:"u",note:"",link:"fp"},
  {id:"r1",kind:"piece",name:"Living",prog:"C",area:16,w:4,h:4,x:51.25,y:51,level:"g",note:""},
  {id:"r2",kind:"piece",name:"Bedroom",prog:"C",area:16,w:4,h:4,x:51,y:51,level:"u",note:""},
  {id:"far",kind:"piece",name:"Far shed",prog:"C",area:16,w:4,h:4,x:68.25,y:52,level:"g",note:""},
  {id:"lone",kind:"frame",name:"Loose block",prog:"C",area:36,w:6,h:6,x:200,y:200,level:"g",note:"",link:""}],
  site:{outline:[[0,0],[120,0],[120,100],[0,100]]}};
async function run(file){
  console.log('--- '+file);
  const b=await chromium.launch(); const ctx=await b.newContext({viewport:{width:1300,height:820}}); const p=await ctx.newPage(); const errs=[];
  p.on('pageerror',e=>errs.push(e.message));
  await p.addInitScript(()=>{ if(!sessionStorage.getItem('t4init')){localStorage.setItem('lim-tour-done','1'),localStorage.setItem('lim-help-off','1'); sessionStorage.setItem('t4init','1');} });
  await route(p); await p.goto('file://'+path.join(ROOT,file)); await p.waitForTimeout(1200);
  fs.mkdirSync(ROOT+'/build/shots',{recursive:true});
  const S=(f,a)=>p.evaluate(f,a); const tag=file.includes('build')?'b':'s';
  await S(pl=>LIM.openAsNewProject(pl,"T4 test"),PLAN); await p.waitForTimeout(300);
  const pos=()=>S(()=>Object.fromEntries(LIM.items().map(i=>[i.id,[i.x,i.y,i.w,i.h]])));
  const badge=()=>S(()=>{const b=document.getElementById('unplacedBtn'); return b.hidden?"":b.textContent;});
  const goLv=async id=>{ await p.click(`[data-lv="${id}"]`); await p.waitForTimeout(200); };
  const drag=async(id,dx,dy,fr=0.5)=>{ const bb=await p.locator(`#plan [data-id="${id}"] > :first-child`).last().boundingBox(); const x=bb.x+bb.width*fr,y=bb.y+bb.height*fr;
    await p.mouse.move(x,y); await p.mouse.down(); await p.mouse.move(x+dx/2,y+dy/2,{steps:4}); await p.mouse.move(x+dx,y+dy,{steps:4}); await p.mouse.up(); await p.waitForTimeout(250); };

  // warning + site drawing
  ok(await badge()==="1 unplaced function",'badge shows 1 unplaced: "'+await badge()+'"');
  await goLv('site');
  let html=await S(()=>document.getElementById('plan').innerHTML);
  ok(html.includes('x="51.25"'),'room inside the zone is drawn on the Site level');
  ok(!html.includes('x="68.25"'),'room outside the zone is not drawn on the Site level');
  ok((await S(()=>document.querySelectorAll('#plan .tolz').length))===1,'one dashed tolerance zone drawn');
  ok(await S(()=>document.querySelector('#plan .tolz').getAttribute('stroke-dasharray')!==null),'zone is dashed');
  const zb=await S(()=>{const pts=document.querySelector('#plan .tolz').getAttribute('points').split(' ').map(q=>q.split(',').map(Number)); const xs=pts.map(q=>q[0]),ys=pts.map(q=>q[1]); return [Math.min(...xs),Math.max(...xs),Math.min(...ys),Math.max(...ys)];});
  ok(Math.abs(zb[0]-45)<0.01&&Math.abs(zb[1]-65)<0.01&&Math.abs(zb[2]-45)<0.01&&Math.abs(zb[3]-65)<0.01,'zone offset by the default 5 m: '+zb.map(v=>v.toFixed(2)));
  await p.screenshot({path:ROOT+`/build/shots/t4-${tag}-site.png`});

  // move the footprint: linked frames and rooms on all floors follow by the same delta
  const p0=await pos();
  await drag('fp',80,40);
  let p1=await pos(); const dx=p1.fp[0]-p0.fp[0], dy=p1.fp[1]-p0.fp[1];
  ok(dx!==0&&dy!==0,`footprint moved by ${dx}, ${dy}`);
  ok(['fg','fu','r1','r2'].every(k=>Math.abs(p1[k][0]-p0[k][0]-dx)<1e-9&&Math.abs(p1[k][1]-p0[k][1]-dy)<1e-9),'frames and rooms on Ground and Upper moved by the same delta');
  ok(p1.far[0]===p0.far[0]&&p1.lone[0]===p0.lone[0],'unlinked items stayed');
  await p.click('#undo'); await p.waitForTimeout(250);
  let p2=await pos(); ok(JSON.stringify(p2)===JSON.stringify(p0),'one undo restores footprint and all frames');

  // move a frame on a floor: footprint and the other floor follow
  await goLv('g'); await drag('fg',-60,0,0.85);
  p1=await pos(); const fx=p1.fg[0]-p0.fg[0];
  ok(fx<0,'frame moved by '+fx); ok(await S(()=>LIM.ui.sel)==='fg','the frame was dragged');
  ok(Math.abs(p1.fp[0]-p0.fp[0]-fx)<1e-9&&Math.abs(p1.fu[0]-p0.fu[0]-fx)<1e-9&&Math.abs(p1.r2[0]-p0.r2[0]-fx)<1e-9,'footprint and upper frame + room followed the frame');
  ok(Math.abs(p1.r1[0]-p0.r1[0]-fx)<1e-9,'room inside the frame carried');
  await p.click('#undo'); await p.waitForTimeout(250); ok(JSON.stringify(await pos())===JSON.stringify(p0),'undo restores after frame move');

  // arrow keys use the same sync
  await S(()=>{LIM.ui.sel="fu"; LIM.schedule();}); await goLv('u'); await S(()=>{LIM.ui.sel="fu"; LIM.schedule();}); await p.waitForTimeout(150);
  await p.keyboard.press('ArrowRight'); await p.waitForTimeout(150); p1=await pos();
  ok(p1.fp[0]===p0.fp[0]+0.5&&p1.fg[0]===p0.fg[0]+0.5&&p1.r1[0]===p0.r1[0]+0.5,'arrow key on a frame moves footprint and other floor');
  await p.click('#undo'); await p.waitForTimeout(200);

  // rotate the footprint: frames turn about the footprint centre (make it non-square first)
  await S(()=>{ const it=LIM.items(); const f=it.find(i=>i.id==="fg"); f.w=6; f.h=10; LIM.schedule(); });
  await goLv('site'); await S(()=>{LIM.ui.sel="fp"; LIM.schedule();}); await p.waitForTimeout(150);
  await p.keyboard.press('r'); await p.waitForTimeout(200); p1=await pos();
  ok(p1.fg[2]===10&&p1.fg[3]===6,'linked frame rotated (w/h swapped) with the footprint');
  ok(Math.abs(p1.fg[0]+p1.fg[2]/2-55)<0.6&&Math.abs(p1.fg[1]+p1.fg[3]/2-53)<0.6,'frame centre turned about the footprint centre: '+(p1.fg[0]+p1.fg[2]/2)+','+(p1.fg[1]+p1.fg[3]/2));
  await p.click('#undo'); await p.waitForTimeout(200);
  await S(()=>{ const f=LIM.items().find(i=>i.id==="fg"); f.w=10; f.h=10; LIM.schedule(); }); await p.waitForTimeout(100);

  // resize the footprint in the inspector: buildings stay centred on it
  await S(()=>{LIM.ui.sel="fp"; LIM.schedule();}); await p.waitForTimeout(150);
  await p.fill('#fW','20'); await p.press('#fW','Enter'); await p.waitForTimeout(200); p1=await pos();
  const c=[p1.fp[0]+p1.fp[2]/2,p1.fp[1]+p1.fp[3]/2], cf=[p1.fg[0]+p1.fg[2]/2,p1.fg[1]+p1.fg[3]/2];
  ok(Math.abs(c[0]-cf[0])<1e-6&&Math.abs(c[1]-cf[1])<1e-6,'after resize the frame is still centred on the footprint');
  await p.click('#undo'); await p.waitForTimeout(200); ok(JSON.stringify(await pos())===JSON.stringify(p0),'undo restores after resize');

  // tolerance input changes the status
  await S(()=>{LIM.ui.sel="fp"; LIM.schedule();}); await p.waitForTimeout(150);
  ok(await S(()=>document.getElementById('fTol')?.value)==="5",'inspector shows tolerance 5');
  await p.fill('#fTol','15'); await p.press('#fTol','Enter'); await p.waitForTimeout(250);
  ok(await badge()==="",'tol 15: the far room counts as placed, badge hidden');
  html=await S(()=>document.getElementById('plan').innerHTML); ok(html.includes('x="68.25"'),'far room now drawn on the Site level');
  await p.fill('#fTol','99'); await p.press('#fTol','Enter'); await p.waitForTimeout(200);
  ok(await S(()=>LIM.items().find(i=>i.id==="fp").tol)===50,'tolerance capped at 50');
  await p.fill('#fTol','0'); await p.press('#fTol','Enter'); await p.waitForTimeout(200);
  ok(await badge()==="1 unplaced function",'tol 0: far room unplaced again');
  await p.fill('#fTol','5'); await p.press('#fTol','Enter'); await p.waitForTimeout(200);

  // basement rooms count; list dialog with Show
  await S(()=>{ LIM.pushHist(); LIM.plan.items.push({id:"deep",kind:"piece",name:"Deep store",prog:"C",area:9,w:3,h:3,x:300,y:300,level:"b1",note:""},{id:"deep2",kind:"piece",name:"Plant room",prog:"C",area:9,w:3,h:3,x:52,y:52,level:"b1",note:""}); LIM.touched(); });
  await p.waitForTimeout(200);
  ok(await badge()==="2 unplaced functions",'basement room outside counts: '+await badge());
  await p.click('#unplacedBtn'); await p.waitForTimeout(200);
  ok(await S(()=>document.querySelectorAll('#dlg [data-up]').length)===2,'list has 2 rows');
  ok(await S(()=>/Deep store/.test(document.getElementById('dlg').textContent)&&/Basement 1/.test(document.getElementById('dlg').textContent)),'list names room and level');
  await p.screenshot({path:ROOT+`/build/shots/t4-${tag}-list.png`});
  await p.click('#dlg [data-up="deep"]'); await p.waitForTimeout(200);
  ok(await S(()=>LIM.ui.level==="b1"&&LIM.ui.sel==="deep"&&!document.getElementById('dlg').open),'Show switches level and selects the room');
  ok(await S(()=>document.querySelectorAll('#plan .tolz').length)>=1,'zone drawn faintly on a floor with the site underlay');

  // new frame on a floor links by zone, else by programme; a picked car bay / tree is never used
  await goLv('site'); await S(()=>{ LIM.pushHist(); LIM.plan.items.push({id:"bay",kind:"piece",name:"Car bay",prog:"R",area:12.5,w:2.5,h:5,x:20,y:20,level:"site",note:""}); LIM.ui.sel="bay"; LIM.touched(); }); await p.waitForTimeout(150); await goLv('g');
  await p.click('#addPiece'); await p.waitForTimeout(200); await p.fill('#aName','Annex'); await p.check('#aFrame'); await p.fill('#aArea','36'); await p.selectOption('#aProg','C');
  await p.click('#addF button[type=submit], #addF .primary'); await p.waitForTimeout(250);
  const an=await S(()=>{const a=LIM.items().find(i=>i.name==="Annex"); return a&&[a.link,a.x+a.w/2,a.y+a.h/2];});
  ok(an&&an[0]==="fp",'new frame linked to the footprint of its programme: '+JSON.stringify(an));
  ok(an&&Math.abs(an[1]-55)<1&&Math.abs(an[2]-55)<1,'new frame placed on its footprint');
  await p.click('#undo'); await p.waitForTimeout(150);
  await S(()=>{ LIM.ui.views.g={cx:300,cy:200,ppm:10}; LIM.schedule(); }); await p.waitForTimeout(150); // away from every zone
  await p.click('#addPiece'); await p.waitForTimeout(200); await p.fill('#aName','Kiosk'); await p.check('#aFrame'); await p.fill('#aArea','9'); await p.selectOption('#aProg','L');
  await p.click('#addF button[type=submit], #addF .primary'); await p.waitForTimeout(250);
  ok(await S(()=>{const a=LIM.items().find(i=>i.name==="Kiosk"); return a&&!a.link;}),'frame outside every zone with no matching footprint stays unlinked (selected car bay ignored)');
  await p.click('#undo'); await p.waitForTimeout(150); await p.click('#undo'); await p.waitForTimeout(150);
  ok(await S(()=>!LIM.items().some(i=>i.id==="bay")),'car bay removed again');

  // sync panel: an explicit "None" link is respected; a frame without a link can be linked
  await p.click('#syncBtn'); await p.waitForTimeout(200);
  ok(await S(()=>![...document.querySelectorAll('#dlg button')].some(b=>/Place on footprint/.test(b.textContent))),'no Place on footprint button left');
  ok((await S(()=>[...document.querySelectorAll('#dlg [data-link]')].filter(b=>!b.disabled).length))===0,'no Link offered for a frame set to None');
  await p.click('#syAll'); await p.waitForTimeout(200);
  ok(await S(()=>LIM.items().find(i=>i.id==="lone").link)==="",'Link all keeps the None choice');
  await S(()=>document.getElementById('dlg').close());
  await S(()=>{ delete LIM.items().find(i=>i.id==="lone").link; }); 
  await p.click('#syncBtn'); await p.waitForTimeout(200);
  const lb=await S(()=>[...document.querySelectorAll('#dlg [data-link]')].filter(b=>!b.disabled).map(b=>b.dataset.link));
  ok(lb.includes('fp'),'Link to footprint offered for the unlinked frame: '+JSON.stringify(lb));
  await S(()=>[...document.querySelectorAll('#dlg [data-link]')].find(b=>!b.disabled).click()); await p.waitForTimeout(200);
  ok(await S(()=>LIM.items().find(i=>i.id==="lone").link)==="fp",'loose frame linked');
  await S(()=>document.getElementById('dlg').close());
  await p.click('#undo'); await p.waitForTimeout(150);
  ok(await S(()=>LIM.items().find(i=>i.id==="lone").link===undefined),'undo unlinks');
  ok(await S(()=>!document.querySelector('#insp #bPlace')),'no Place on footprint in the inspector');

  // R key and Rotate button give the same result
  await goLv('site'); await S(()=>{ const f=LIM.items().find(i=>i.id==="fp"); f.w=7; f.h=100/7; LIM.ui.sel="fp"; LIM.schedule(); }); await p.waitForTimeout(150);
  const q0=await pos(); await p.keyboard.press('r'); await p.waitForTimeout(150); const kR=await pos(); await p.click('#undo'); await p.waitForTimeout(150);
  ok(JSON.stringify(await pos())===JSON.stringify(q0),'undo after R');
  await S(()=>{LIM.ui.sel="fp"; LIM.schedule();}); await p.waitForTimeout(150); await p.click('#bRot'); await p.waitForTimeout(150);
  ok(JSON.stringify(await pos())===JSON.stringify(kR),'Rotate button matches the R key');
  await p.click('#undo'); await p.waitForTimeout(150);

  // sanitizePlan: tol
  const san=await S(()=>{ const id1=LIM.openAsNewProject({version:1,levels:[{id:"s",name:"Site",kind:"site"},{id:"g",name:"Ground",kind:"floor"}],items:[
    {id:"a",kind:"piece",name:"A",prog:"C",area:9,w:3,h:3,x:0,y:0,level:"s",tol:999},{id:"b",kind:"piece",name:"B",prog:"C",area:9,w:3,h:3,x:0,y:0,level:"s",tol:"<x>"},{id:"c",kind:"piece",name:"C",prog:"C",area:9,w:3,h:3,x:0,y:0,level:"s",tol:-4}]},"T4 san");
    return LIM.items().map(i=>i.tol); });
  ok(JSON.stringify(san)==='[50,null,0]','sanitizePlan clamps / drops tol: '+JSON.stringify(san));
  // no footprints at all: no warning
  await S(()=>LIM.openAsNewProject({version:1,levels:[{id:"s",name:"Site",kind:"site"},{id:"g",name:"Ground",kind:"floor"}],items:[{id:"x",kind:"piece",name:"Lonely",prog:"L",area:9,w:3,h:3,x:900,y:900,level:"g"}]},"T4 none"));
  await p.waitForTimeout(250); ok(await badge()==="",'no footprints: no warning');

  // phone width + dark mode
  await S(pl=>LIM.openAsNewProject(pl,"T4 phone"),PLAN); await p.waitForTimeout(250);
  await p.setViewportSize({width:400,height:820}); await p.waitForTimeout(300);
  ok(await S(()=>document.documentElement.scrollWidth<=400),'no horizontal scroll at 400 px');
  await p.screenshot({path:ROOT+`/build/shots/t4-${tag}-phone.png`});
  await p.setViewportSize({width:1300,height:820}); await p.emulateMedia({colorScheme:'dark'}); await goLv('site'); await p.waitForTimeout(300);
  await p.screenshot({path:ROOT+`/build/shots/t4-${tag}-dark.png`});
  ok(await S(()=>getComputedStyle(document.documentElement).getPropertyValue('--tol-line').trim())==="#d9b65c",'dark token for the zone');

  ok(errs.length===0,'no page errors '+JSON.stringify(errs));
  await b.close();
}
(async()=>{ for(const f of ['build/app.html','src/index.html']) await run(f); console.log(fails?`${fails} FAILED`:'ALL PASS'); process.exit(fails?1:0); })();
