// Task 6: 3D navigation (Revit mouse), ViewCube, section box, label declutter, full legend, 2D frame titles
const {chromium}=require('playwright'); const {route,ROOT}=require('./harness.js'); const path=require('path');
let fails=0; const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m); if(!c) fails++;};
const room=(id,lv,prog,x,y,a)=>({id,kind:"piece",name:"Room "+id,prog,area:a,w:Math.sqrt(a),h:Math.sqrt(a),x,y,level:lv,note:""});
const items=[]; let n=0;
for(const [lv,prog] of [["g","C"],["u","G"],["b1","E"]]) for(let k=0;k<12;k++){ n++; items.push(room("r"+n,lv,prog,10+(k%4)*7,10+Math.floor(k/4)*7,9+k*2)); }
items.push(room("s1","site","A",0,0,400));
items.push({id:"f1",kind:"frame",name:"Big frame title",prog:"C",area:400,w:20,h:20,x:10,y:10,level:"g",note:""},{id:"f2",kind:"frame",name:"Small frame",prog:"C",area:16,w:4,h:4,x:10.5,y:10,level:"g",note:""});
const PLAN={version:1,levels:[{id:"site",name:"Site",kind:"site"},{id:"b1",name:"Basement",kind:"floor",below:true},{id:"g",name:"Ground",kind:"floor"},{id:"u",name:"Upper",kind:"floor"}],items,site:{outline:[[0,0],[60,0],[60,40],[0,40]]}};
async function run(file,scheme){
  console.log('--- '+file+' '+scheme);
  const b=await chromium.launch(); const p=await (await b.newContext({viewport:{width:1300,height:820},colorScheme:scheme})).newPage(); const errs=[];
  p.on('pageerror',e=>errs.push(e.message));
  await p.addInitScript(()=>{localStorage.setItem('lim-tour-done','1');localStorage.setItem('lim-help-off','1');});
  await route(p); await p.goto('file://'+path.join(ROOT,file)); await p.waitForTimeout(1200);
  const S=(f,a)=>p.evaluate(f,a);
  await S(pl=>LIM.openAsNewProject(pl,"T6 test"),PLAN); await p.waitForTimeout(300);
  // 2D: the small frame's title would sit on the big one's, so only the big one shows
  await p.click('[data-lv="g"]'); await p.click('#zFit'); await p.waitForTimeout(200);
  const titles=await S(()=>[...document.querySelectorAll('#plan text.fl:not(.fm)')].map(t=>t.textContent).join('|'));
  ok(titles.includes('Big frame')&&!titles.includes('Small frame'),'2D: overlapping frame title hidden: '+titles);
  await p.click('#vStack'); await p.waitForTimeout(900);
  const cam=()=>S(()=>{const g=LIM.gl,c=g.camera,t=g.controls.target,o=c.position.clone().sub(t),d=new THREE.Vector3();c.getWorldDirection(d);
    return {az:Math.atan2(o.x,o.z),dist:o.length(),t:[t.x,t.y,t.z],dy:d.y};});
  const box=await p.locator('#glHost canvas').boundingBox(); const cx=box.x+box.width*0.55, cy=box.y+box.height*0.6;
  const dragBy=async(btn,dx,dy,shift)=>{ if(shift) await p.keyboard.down('Shift'); await p.mouse.move(cx,cy); await p.mouse.down({button:btn}); await p.mouse.move(cx+dx/2,cy+dy/2,{steps:4}); await p.mouse.move(cx+dx,cy+dy,{steps:4}); await p.mouse.up({button:btn}); if(shift) await p.keyboard.up('Shift'); await p.waitForTimeout(150); };
  let c0=await cam(); await dragBy('left',120,0); let c1=await cam(); ok(Math.abs(c1.az-c0.az)>0.2,'left-drag orbits: azimuth '+c0.az.toFixed(2)+' -> '+c1.az.toFixed(2));
  c0=c1; await dragBy('middle',80,40); await p.waitForTimeout(450); c1=await cam(); ok(Math.hypot(...c1.t.map((v,i)=>v-c0.t[i]))>0.5&&Math.abs(c1.az-c0.az)<1e-3,'middle-drag pans (target moves, no turn)');
  c0=c1; await dragBy('right',-60,30); c1=await cam(); ok(Math.hypot(...c1.t.map((v,i)=>v-c0.t[i]))>0.5,'right-drag pans');
  c0=c1; await dragBy('right',100,0,true); c1=await cam(); ok(Math.abs(c1.az-c0.az)>0.2,'Shift+right-drag orbits');
  c0=c1; await dragBy('middle',-100,0,true); c1=await cam(); ok(Math.abs(c1.az-c0.az)>0.2,'Shift+middle-drag orbits');
  c0=c1; await p.mouse.move(cx,cy); await p.mouse.wheel(0,-400); await p.waitForTimeout(150); c1=await cam(); ok(c1.dist<c0.dist*0.8,'wheel zooms in: '+c0.dist.toFixed(1)+' -> '+c1.dist.toFixed(1));
  await p.keyboard.press('f'); await p.waitForTimeout(450); const cf=await cam(); ok(cf.dist>c1.dist,'F zooms to fit');
  // ViewCube
  ok(await p.locator('#vc button').count()===6&&(await S(()=>[...document.querySelectorAll('#vc button')].map(b=>b.textContent).join()))==='TOP,BOTTOM,FRONT,BACK,RIGHT,LEFT','view cube has 6 labelled faces');
  await p.click('#vcHome'); await p.waitForTimeout(500);
  await p.click('#vc button[aria-label="top view"]'); await p.waitForTimeout(500); c1=await cam(); ok(c1.dy<-0.99,'cube TOP looks straight down: '+c1.dy.toFixed(3));
  await p.locator('#vc span[data-d="1 1 1"]').first().dispatchEvent('click'); await p.waitForTimeout(500); c1=await cam();
  ok(Math.abs(c1.az-Math.PI/4)<0.01&&Math.abs(c1.dy+0.577)<0.01,'cube corner turns to that corner view');
  const tf=await S(()=>document.getElementById('vc').style.transform); ok(/matrix3d/.test(tf),'cube follows the camera');
  await p.click('#vcHome'); await p.waitForTimeout(500); c1=await cam(); ok(Math.abs(c1.az-Math.PI/4)<0.01&&c1.dy<-0.5&&c1.dy>-0.65,'Home returns to the default view');
  // click without drag selects
  const pt=await S(()=>{const g=LIM.gl,m=g.pickables.find(m=>m.userData.id==='r24'),b=new THREE.Box3().setFromObject(m),c=b.getCenter(new THREE.Vector3());c.y=b.max.y;c.project(g.camera);const r=g.renderer.domElement.getBoundingClientRect();return [r.left+(c.x+1)/2*r.width,r.top+(1-c.y)/2*r.height];});
  await p.mouse.click(pt[0],pt[1]); await p.waitForTimeout(200); const sel=await S(()=>LIM.ui.sel); ok(sel==='r24','click without drag selects the room: '+sel+' at '+pt);
  ok(await S(()=>LIM.gl.labels.find(l=>l.id==='r24').el.style.visibility)==='visible','selected room label always shows');
  await p.keyboard.press('Escape'); await p.waitForTimeout(200);
  // labels at fit: under half, no overlaps, no glow
  await p.click('#vcHome'); await p.waitForTimeout(500);
  const L=await S(()=>{const vis=LIM.gl.labels.filter(l=>l.el.style.visibility==='visible').map(l=>l.el.getBoundingClientRect()); let ov=0;
    for(let i=0;i<vis.length;i++)for(let j=i+1;j<vis.length;j++){const a=vis[i],b=vis[j]; if(a.left<b.right&&b.left<a.right&&a.top<b.bottom&&b.top<a.bottom) ov++;}
    const l0=LIM.gl.labels[0].el; return {n:LIM.gl.labels.length,v:vis.length,ov,ts:getComputedStyle(l0).textShadow};});
  ok(L.v<L.n*0.5,`labels at fit: ${L.v} of ${L.n} show`); ok(L.ov===0,'no two visible labels overlap'); ok(L.ts==='none','no glow behind label text');
  const mid=await S(()=>{const g=LIM.gl,c=g.controls.target.clone().project(g.camera),r=g.renderer.domElement.getBoundingClientRect();return [r.left+(c.x+1)/2*r.width,r.top+(1-c.y)/2*r.height];});
  await p.mouse.move(mid[0],mid[1]); await p.mouse.wheel(0,-300); await p.waitForTimeout(250);
  const v2=await S(()=>LIM.gl.labels.filter(l=>l.el.style.visibility==='visible').length); ok(v2>L.v,'zooming in reveals more labels: '+v2);
  await p.click('#vcHome'); await p.waitForTimeout(500);
  // legend: all programmes, level headings top to bottom, Site last
  const lg=await S(()=>[...document.querySelectorAll('#lg3b > *')].map(e=>e.className==='lg3h'?'#'+e.textContent:e.dataset.hp).join(','));
  ok(lg==='#Upper,G,#Ground,C,#Basement,E,#Site,A','legend lists every programme under level headings: '+lg);
  await p.click('#lg3b [data-hp="G"]'); await p.waitForTimeout(200);
  ok(await S(()=>LIM.ui.hiProg==='G'&&LIM.gl.pickables.filter(m=>m.material.transparent&&m.material.opacity<0.5).length===24),'legend click dims the other programmes');
  await p.click('#lg3b [data-hp="G"]'); await p.waitForTimeout(200); ok(await S(()=>LIM.ui.hiProg===null),'second click clears the highlight');
  // highlight never sticks: deleting the programme's last room or opening another project clears it
  await p.click('#lg3b [data-hp="E"]'); await p.waitForTimeout(150);
  await S(()=>{LIM.pushHist(); for(const i of LIM.items().filter(i=>i.prog==='E')) i.level=null; LIM.touched();}); await p.waitForTimeout(250);
  ok(await S(()=>LIM.ui.hiProg===null&&LIM.gl.pickables.every(m=>!m.material.transparent)),'highlight clears when no room of that programme is left');
  await p.keyboard.press('Control+z'); await p.waitForTimeout(250);
  await p.click('#lg3b [data-hp="G"]'); await p.waitForTimeout(150);
  await S(pl=>LIM.openAsNewProject(pl,"T6 other"),PLAN); await p.waitForTimeout(400);
  ok(await S(()=>LIM.ui.hiProg===null),'opening another project clears the highlight');
  if(await S(()=>LIM.ui.view)!=='stack'){ await p.click('#vStack'); await p.waitForTimeout(600); }
  // labels keep clear of the panels, and Tab only reaches visible cube faces
  await p.click('#vcHome'); await p.waitForTimeout(500);
  ok(await S(()=>{const ps=['.stackctl','.vcwrap','#lg3'].map(q=>document.querySelector('#stack '+q).getBoundingClientRect());
    return LIM.gl.labels.filter(l=>l.el.style.visibility==='visible').every(l=>{const a=l.el.getBoundingClientRect(); return ps.every(b=>!(a.left<b.right&&b.left<a.right&&a.top<b.bottom&&b.top<a.bottom));});}),'no label under the toolbar, cube or legend');
  ok(await S(()=>[...document.querySelectorAll('#vc button')].filter(b=>b.tabIndex===0).map(b=>b.textContent).sort().join())==='FRONT,RIGHT,TOP','Tab reaches only the visible cube faces');
  // section box: on, then drag the top face down from the front view
  await p.click('#sbBtn'); await p.waitForTimeout(200); ok(await S(()=>!!LIM.ui.sb&&LIM.gl.sb.visible&&LIM.gl.pickables.every(m=>m.material.clippingPlanes&&m.material.clippingPlanes.length===6)),'section box on: 6 clipping planes on every room');
  await p.click('#vc button[aria-label="front view"]',{force:true}); await p.waitForTimeout(500);
  const k0=await S(()=>LIM.gl.clip[3].constant);
  const hp=await S(()=>{const g=LIM.gl,h=g.sbHandles.find(m=>m.userData.k==='y1'),c=h.position.clone().project(g.camera),r=g.renderer.domElement.getBoundingClientRect();return [r.left+(c.x+1)/2*r.width,r.top+(1-c.y)/2*r.height];});
  await p.mouse.move(hp[0],hp[1]); await p.mouse.down(); await p.mouse.move(hp[0],hp[1]+400,{steps:8}); await p.mouse.up(); await p.waitForTimeout(200);
  const sb=await S(()=>{const g=LIM.gl,P=g.clip,up=LIM.items().filter(i=>i.level==='u').map(i=>g.pickables.find(m=>m.userData.id===i.id));
    const clipped=up.every(m=>{const b=new THREE.Box3().setFromObject(m); return P.some(pl=>pl.distanceToPoint(b.min)<0&&pl.distanceToPoint(new THREE.Vector3(b.max.x,b.min.y,b.max.z))<0);});
    return {k:P[3].constant,y1:LIM.ui.sb.y1,clipped,cam:g.camera.position.toArray()};});
  ok(sb.k<k0-2,'dragging the top handle lowers the box: '+k0.toFixed(1)+' -> '+sb.k.toFixed(1)); ok(sb.clipped,'rooms on the upper level are cut away');
  ok(await S(()=>{const u=LIM.items().filter(i=>i.level==='u').map(i=>i.id); return LIM.gl.labels.filter(l=>u.includes(l.id)).every(l=>l.el.style.visibility==='hidden');}),'labels of cut-away rooms hide');
  const png=await S(()=>LIM.snapshot3D({w:400,h:300})); ok(/^data:image\/png/.test(png||'')&&await S(()=>!!LIM.ui.sb&&LIM.gl.sb.visible),'PDF snapshot works and keeps the section box afterwards');
  await p.click('#sbReset'); await p.waitForTimeout(200); ok(await S(()=>LIM.ui.sb.y1>6.5),'Reset box restores the full box');
  await p.click('#vcHome'); await p.waitForTimeout(500);
  await p.screenshot({path:path.join(ROOT,`build/shots/t6-${scheme}${file.includes('build')?'':'-src'}.png`)});
  await p.click('#sbBtn'); await p.waitForTimeout(200); ok(await S(()=>LIM.ui.sb===null&&!LIM.gl.sb.visible&&LIM.gl.pickables.every(m=>!m.material.clippingPlanes)),'section box off removes clipping');
  // narrow window
  await p.setViewportSize({width:400,height:760}); await p.waitForTimeout(400);
  await p.screenshot({path:path.join(ROOT,`build/shots/t6-${scheme}-400${file.includes('build')?'':'-src'}.png`)});
  ok(await S(()=>document.documentElement.scrollWidth<=400),'no sideways scroll at 400 px');
  ok(errs.length===0,'no page errors '+errs.join(' | '));
  await b.close();
}
(async()=>{ await run('build/app.html','light'); await run('build/app.html','dark'); await run('src/index.html','light'); console.log(fails?`${fails} FAILED`:'ALL PASS'); process.exit(fails?1:0); })();
