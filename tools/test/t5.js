// Task 5: window / crossing selection, toggle, group drag, nudge, delete many + undo
const {chromium}=require('playwright'); const {route,ROOT}=require('./harness.js'); const path=require('path'); const fs=require('fs');
let fails=0; const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m); if(!c) fails++;};
const mk=(id,x)=>({id,kind:"piece",name:id.toUpperCase(),prog:"C",area:16,w:4,h:4,x,y:10,level:"g",note:""});
const PLAN={version:1,levels:[{id:"g",name:"Ground",kind:"floor"},{id:"u",name:"Upper",kind:"floor"}],items:[mk("a",10),mk("b",20),mk("c",30)]};
const PLAN2={version:1,levels:[{id:"site",name:"Site",kind:"site"},{id:"g",name:"Ground",kind:"floor"},{id:"u",name:"Upper",kind:"floor"}],items:[
  {id:"fp",kind:"piece",name:"House footprint",prog:"C",area:100,w:10,h:10,x:50,y:50,level:"site",note:""},
  {id:"fg",kind:"frame",name:"House ground",prog:"C",area:100,w:10,h:10,x:50,y:50,level:"g",note:"",link:"fp"},
  {id:"fu",kind:"frame",name:"House upper",prog:"C",area:100,w:10,h:10,x:50,y:50,level:"u",note:"",link:"fp"},
  {id:"r1",kind:"piece",name:"Living",prog:"C",area:16,w:4,h:4,x:51.25,y:51,level:"g",note:""},
  {id:"r2",kind:"piece",name:"Bedroom",prog:"C",area:16,w:4,h:4,x:51,y:51,level:"u",note:""},
  {id:"t",kind:"piece",name:"Tray room",prog:"C",area:16,w:4,h:4,x:0,y:0,level:null,note:""}],site:{outline:[[0,0],[120,0],[120,100],[0,100]]}};
async function run(file){
  console.log('--- '+file);
  const b=await chromium.launch(); const p=await (await b.newContext({viewport:{width:1300,height:820}})).newPage(); const errs=[];
  p.on('pageerror',e=>errs.push(e.message));
  await p.addInitScript(()=>{ if(!sessionStorage.getItem('t5init')){localStorage.setItem('lim-tour-done','1'),localStorage.setItem('lim-help-off','1'); sessionStorage.setItem('t5init','1');} });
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
  // frame + room inside it + linked footprint/frames: each moves exactly once
  await S(pl=>LIM.openAsNewProject(pl,"T5 sync"),PLAN2); await p.waitForTimeout(300);
  await p.click('[data-lv="g"]'); await p.click('#zFit'); await p.waitForTimeout(200);
  const F=await bb('fg'), R1=await bb('r1');
  await p.keyboard.down('Control'); await p.mouse.click(F.x+F.width*0.85,F.y+F.height*0.85); await p.mouse.click(R1.x+R1.width/2,R1.y+R1.height/2); await p.keyboard.up('Control'); await p.waitForTimeout(100);
  ok(await sel()==='fg,r1','frame and room selected: '+await sel());
  const q0=await pos(); await p.mouse.move(F.x+F.width*0.85,F.y+F.height*0.85); await p.mouse.down(); await p.mouse.move(F.x+F.width*0.85+40,F.y+F.height*0.85+30,{steps:5}); await p.mouse.move(F.x+F.width*0.85+80,F.y+F.height*0.85+60,{steps:5}); await p.mouse.up(); await p.waitForTimeout(200);
  const q1=await pos(), dd=id=>[q1[id][0]-q0[id][0],q1[id][1]-q0[id][1]].join(); const df=dd('fg');
  ok(df!=='0,0','frame moved by '+df); ok(['r1','fp','fu','r2'].every(id=>dd(id)===df),'room, footprint, other frame and its room each moved exactly once: '+['r1','fp','fu','r2'].map(dd).join(' | '));
  // tray room joins the selection, Move to level places it and switches level
  await p.click('#list [data-pick="t"]'); await p.keyboard.down('Control'); const R1b=await bb('r1'); await p.mouse.click(R1b.x+R1b.width/2,R1b.y+R1b.height/2); await p.keyboard.up('Control'); await p.waitForTimeout(100);
  await p.selectOption('#mLevel','u'); await p.waitForTimeout(250);
  ok(await S(()=>LIM.ui.level)==='u','Move to level switches to the target level');
  ok(await S(()=>{const t=LIM.byId('t'); return t.level==='u'&&(t.x!==0||t.y!==0);}),'tray room gets a position in view');
  ok(errs.length===0,'no page errors '+errs.join('|')); await b.close();
}
(async()=>{ for(const f of ['build/app.html','src/index.html']){ try{await run(f);}catch(e){console.log('FAIL '+f+' '+e.message); fails++;} } process.exit(fails?1:0); })();
