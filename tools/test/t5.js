// Task 5: window / crossing selection, toggle, group drag, nudge, delete many + undo
const {chromium}=require('playwright'); const {route,ROOT}=require('./harness.js'); const path=require('path'); const fs=require('fs');
let fails=0; const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m); if(!c) fails++;};
const mk=(id,x)=>({id,kind:"piece",name:id.toUpperCase(),prog:"C",area:16,w:4,h:4,x,y:10,level:"g",note:""});
const PLAN={version:1,levels:[{id:"g",name:"Ground",kind:"floor"},{id:"u",name:"Upper",kind:"floor"}],items:[mk("a",10),mk("b",20),mk("c",30)]};
async function run(file){
  console.log('--- '+file);
  const b=await chromium.launch(); const p=await (await b.newContext({viewport:{width:1300,height:820}})).newPage(); const errs=[];
  p.on('pageerror',e=>errs.push(e.message));
  await p.addInitScript(()=>{ if(!sessionStorage.getItem('t5init')){localStorage.setItem('lim-tour-done','1'); sessionStorage.setItem('t5init','1');} });
  await route(p); await p.goto('file://'+path.join(ROOT,file)); await p.waitForTimeout(1200);
  const S=(f,a)=>p.evaluate(f,a);
  await S(pl=>LIM.openAsNewProject(pl,"T5 test"),PLAN); await p.waitForTimeout(300);
  await p.click('[data-lv="g"]'); await p.click('#zFit'); await p.waitForTimeout(200);
  const sel=()=>S(()=>LIM.ui.selSet.slice().sort().join(','));
  const pos=()=>S(()=>Object.fromEntries(LIM.items().map(i=>[i.id,[i.x,i.y]])));
  const bb=id=>p.locator(`#plan [data-id="${id}"] > :first-child`).last().boundingBox();
  const A=await bb('a'),B=await bb('b'),C=await bb('c');
  const box=async(x0,y0,x1,y1)=>{ await p.keyboard.down('Control'); await p.mouse.move(x0,y0); await p.mouse.down(); await p.mouse.move((x0+x1)/2,(y0+y1)/2,{steps:3}); await p.mouse.move(x1,y1,{steps:3});
    const live=await S(()=>{const r=document.querySelector('#plan rect.ants'); return !!r;}); await p.mouse.up(); await p.keyboard.up('Control'); await p.waitForTimeout(150); return live; };
  const top=A.y-10, bot=A.y+A.height+10;
  // window: left to right, B only half inside -> just A
  let live=await box(A.x-10,top,B.x+B.width/2,bot); ok(await sel()==='a','window picks only fully inside: '+await sel()); ok(!live,'window box is not dashed/animated');
  await p.keyboard.press('Escape'); ok(await sel()==='','Esc clears');
  // crossing: right to left, touches B and A, not C
  live=await box(B.x+B.width/2,top,A.x-10,bot); ok(await sel()==='a,b','crossing picks touching: '+await sel()); ok(live,'crossing box has marching ants');
  ok(await S(()=>LIM.ui.sel==='a'||LIM.ui.sel==='b'),'LIM.ui.sel stays a single primary id');
  ok((await S(()=>document.getElementById('insp').textContent)).includes('2 selected'),'inspector shows 2 selected');
  // ctrl-click toggles C in, then out
  await p.keyboard.down('Control'); await p.mouse.click(C.x+C.width/2,C.y+C.height/2); await p.keyboard.up('Control'); await p.waitForTimeout(100);
  ok(await sel()==='a,b,c','ctrl-click adds: '+await sel());
  await p.keyboard.down('Shift'); await p.mouse.click(C.x+C.width/2,C.y+C.height/2); await p.keyboard.up('Shift'); await p.waitForTimeout(100);
  ok(await sel()==='a,b','shift-click removes: '+await sel());
  // group drag moves both by the same delta
  const p0=await pos(); const bA=await bb('a');
  await p.mouse.move(bA.x+bA.width/2,bA.y+bA.height/2); await p.mouse.down(); await p.mouse.move(bA.x+40,bA.y+60,{steps:5}); await p.mouse.move(bA.x+bA.width/2+80,bA.y+bA.height/2+40,{steps:5}); await p.mouse.up(); await p.waitForTimeout(200);
  const p1=await pos(); const da=[p1.a[0]-p0.a[0],p1.a[1]-p0.a[1]], db=[p1.b[0]-p0.b[0],p1.b[1]-p0.b[1]];
  ok(da[0]>0&&da[1]>0&&da[0]===db[0]&&da[1]===db[1],'group drag moves both by '+da); ok(p1.c[0]===p0.c[0]&&p1.c[1]===p0.c[1],'unselected C stays');
  ok(await sel()==='a,b','selection kept after drag');
  // arrow nudge
  await p.keyboard.press('ArrowRight'); await p.waitForTimeout(100); const p2=await pos(); ok(p2.a[0]===p1.a[0]+0.5&&p2.b[0]===p1.b[0]+0.5&&p2.c[0]===p1.c[0],'arrow nudges all selected');
  // send to tray, undo
  await p.click('#mTray'); await p.waitForTimeout(150); ok(await S(()=>LIM.items().filter(i=>!i.level).map(i=>i.id).sort().join())==='a,b','send to tray'); await p.keyboard.press('Control+z'); await p.waitForTimeout(150);
  ok(await S(()=>LIM.byId('a').level)==='g','undo brings them back');
  // delete many + undo
  await p.keyboard.press('Delete'); await p.waitForTimeout(150); ok(await S(()=>LIM.items().length)===1,'Delete removes all selected');
  await p.keyboard.press('Control+z'); await p.waitForTimeout(150); ok(await S(()=>LIM.items().length)===3,'undo restores all three in one step');
  // plain empty-space drag still pans
  const v0=await S(()=>JSON.stringify(LIM.ui.views.g)); await p.mouse.move(600,700); await p.mouse.down(); await p.mouse.move(650,720,{steps:4}); await p.mouse.up(); ok(v0!==await S(()=>JSON.stringify(LIM.ui.views.g)),'plain drag still pans');
  ok(errs.length===0,'no page errors '+errs.join('|')); await b.close();
}
(async()=>{ for(const f of ['build/app.html','src/index.html']){ try{await run(f);}catch(e){console.log('FAIL '+f+' '+e.message); fails++;} } process.exit(fails?1:0); })();
