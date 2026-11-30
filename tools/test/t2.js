// Task 2: site image, scale, plot tracing, street edges, setbacks, TER / SER
const {chromium}=require('playwright'); const {route,ROOT}=require('./harness.js'); const path=require('path'); const fs=require('fs');
let fails=0; const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m); if(!c) fails++;};
async function run(file){
  console.log('--- '+file);
  const b=await chromium.launch(); const ctx=await b.newContext({viewport:{width:1300,height:820}}); const p=await ctx.newPage(); const errs=[];
  p.on('pageerror',e=>errs.push(e.message));
  await p.addInitScript(()=>{ if(!sessionStorage.getItem('t2init')){localStorage.setItem('lim-tour-done','1'),localStorage.setItem('lim-help-off','1'); sessionStorage.setItem('t2init','1');} });
  await route(p); await p.goto('file://'+path.join(ROOT,file)); await p.waitForTimeout(1200);
  fs.mkdirSync(ROOT+'/build/shots',{recursive:true});
  const S=(f,a)=>p.evaluate(f,a);
  const tag=file.includes('build')?'b':'s';
  // blank project
  await S(()=>LIM.openAsNewProject({version:1,levels:[{id:"site",name:"Site",kind:"site"},{id:"g",name:"Ground",kind:"floor"},{id:"u",name:"Upper",kind:"floor"}],items:[],site:{outline:[]}},"T2 test"));
  await p.waitForTimeout(400);
  await p.click('[data-lv="site"]'); await p.waitForTimeout(300);
  ok(await S(()=>!document.getElementById('siteToolsBtn').hidden),'Site tools button visible on Site level');
  ok(await S(()=>/Site tools/.test(document.getElementById('siteEmpty').textContent)),'empty hint points to Site tools');
  await p.click('#siteToolsBtn'); await p.waitForTimeout(300);
  ok(await S(()=>!!document.getElementById('stPanel')),'panel present');
  // helper: world -> client
  const w2c=async(x,y)=>p.evaluate(([x,y])=>{const s=document.getElementById('plan'),r=s.getBoundingClientRect(),v=s.viewBox.baseVal,k=r.width/v.width;return [r.left+(x-v.x)*k,r.top+(y-v.y)*k];},[x,y]);
  const click=async(x,y)=>{const [cx,cy]=await w2c(x,y); await p.mouse.move(cx,cy); await p.mouse.down(); await p.mouse.up(); await p.waitForTimeout(500);};
  // wrong file type rejected
  await p.setInputFiles('#stFile',{name:'x.txt',mimeType:'text/plain',buffer:Buffer.from('hello')}); await p.waitForTimeout(400);
  ok(await S(()=>LIM.SITE.image===null)&&/PNG, JPG or WebP/.test(await S(()=>document.getElementById('stPanel').innerText)),'text file rejected');
  // PNG upload
  const b64=await S(()=>{const c=document.createElement('canvas');c.width=400;c.height=300;const x=c.getContext('2d');x.fillStyle='#cde';x.fillRect(0,0,400,300);x.fillStyle='#a33';x.fillRect(50,50,100,80);return c.toDataURL('image/png').split(',')[1];});
  await p.setInputFiles('#stFile',{name:'map.png',mimeType:'image/png',buffer:Buffer.from(b64,'base64')}); await p.waitForTimeout(900);
  const im=await S(()=>LIM.SITE.image);
  ok(im&&/^data:image\/jpeg;base64,/.test(im.src)&&Math.abs(im.w/im.h-4/3)<0.02,'image stored as jpeg data URL, aspect kept');
  ok(await S(()=>!!document.querySelector('#plan image')),'image drawn on Site level');
  // scale: two points 60 m apart -> 100 m
  await click(im.x+im.w*0.2,im.y+im.h*0.5); await click(im.x+im.w*0.2+60,im.y+im.h*0.5);
  ok(await S(()=>!!document.getElementById('stDist')),'distance box appears after two points');
  await p.fill('#stDist','100'); await p.click('#stDistOk'); await p.waitForTimeout(500);
  const im2=await S(()=>LIM.SITE.image);
  ok(Math.abs(im2.w/im.w-100/60)<0.03,'image resized by real/clicked distance ('+im.w+' -> '+im2.w+')');
  // draw plot: rectangle 40 x 30
  await S(()=>{const v=LIM.ui.views[LIM.ui.level]; v.ppm=Math.max(v.ppm,4); LIM.schedule();}); await p.waitForTimeout(300);
  const c0=await S(()=>{const v=LIM.ui.views[LIM.ui.level];return [v.cx,v.cy];});
  const X0=c0[0]-20,Y0=c0[1]-15;
  await p.click('#stTrace'); await p.waitForTimeout(200);
  await click(X0,Y0); await click(X0+40,Y0); await click(X0+40,Y0+30); await click(X0,Y0+30);
  await click(X0,Y0); await p.waitForTimeout(300); // click the first point closes
  const ol=await S(()=>LIM.SITE.outline);
  ok(ol.length===4,'plot closed with 4 corners');
  const A=await S(()=>LIM.siteArea()); ok(Math.abs(A-1200)<40,'plot area about 1200 m2 ('+A.toFixed(1)+')');
  ok(/1,2\d\d(\.\d)? m²/.test(await S(()=>document.getElementById('stPanel').innerText)),'area shown in panel');
  // Esc cancels tracing
  await p.click('#stTrace'); await click(X0-30,Y0-20); await p.keyboard.press('Escape'); await p.waitForTimeout(300);
  ok(await S(()=>LIM.SITE.outline.length)===4&&await S(()=>!document.querySelector('#plan #stRub')),'Esc cancels a redraw, old plot kept');
  // vertex drag
  const [vx,vy]=await w2c(ol[2][0],ol[2][1]); await p.mouse.move(vx,vy); await p.mouse.down(); await p.mouse.move(vx+20,vy+20,{steps:4}); await p.mouse.up(); await p.waitForTimeout(400);
  const ol2=await S(()=>LIM.SITE.outline); ok(Math.abs(ol2[2][0]-ol[2][0])>2,'vertex dragged');
  await S(()=>{LIM.pushHist(); LIM.SITE.outline[2]=[...[LIM.SITE.outline[1][0],LIM.SITE.outline[3][1]]]; LIM.touched();}); // restore a perfect rectangle
  await p.waitForTimeout(300);
  const ol3=await S(()=>LIM.SITE.outline); const bw=Math.hypot(ol3[1][0]-ol3[0][0],ol3[1][1]-ol3[0][1]), bh=Math.hypot(ol3[3][0]-ol3[0][0],ol3[3][1]-ol3[0][1]);
  ok(Math.abs(ol3[1][1]-ol3[0][1])<0.5&&Math.abs(ol3[3][0]-ol3[0][0])<0.5&&Math.abs(ol3[2][0]-ol3[1][0])<0.5&&Math.abs(bw-40)<1&&Math.abs(bh-30)<1,'plot is an exact 40 x 30 rectangle with edge 0 on top ('+bw.toFixed(2)+' x '+bh.toFixed(2)+')');
  // street edge: edge 0 = corner0 -> corner1
  await p.click('#stStreet'); await p.waitForTimeout(200);
  await click((ol3[0][0]+ol3[1][0])/2,(ol3[0][1]+ol3[1][1])/2);
  ok(JSON.stringify(await S(()=>LIM.SITE.setback.streetEdges))==='[0]','street edge 0 marked');
  await click((ol3[0][0]+ol3[1][0])/2,(ol3[0][1]+ol3[1][1])/2);
  ok(JSON.stringify(await S(()=>LIM.SITE.setback.streetEdges))==='[]','clicking again unmarks');
  await click((ol3[0][0]+ol3[1][0])/2,(ol3[0][1]+ol3[1][1])/2);
  await p.keyboard.press('Escape'); await p.waitForTimeout(300);
  // setbacks 6 / 3
  await p.fill('#stSbS','6'); await p.press('#stSbS','Enter'); await p.waitForTimeout(300);
  await p.fill('#stSbN','3'); await p.press('#stSbN','Enter'); await p.waitForTimeout(300);
  const sb=await S(()=>LIM.SITE.setback); ok(sb.street===6&&sb.neighbour===3,'setbacks stored 6 / 3');
  const bi=await S(()=>LIM.buildableInfo());
  const bb=await S(()=>{const o=LIM.SITE.outline;const xs=o.map(q=>q[0]),ys=o.map(q=>q[1]);return [Math.max(...xs)-Math.min(...xs),Math.max(...ys)-Math.min(...ys)];});
  const exp=(bb[0]-6)*(bb[1]-9); // top edge is the street edge, other three 3 m
  ok(bi.poly&&Math.abs(bi.area-exp)<0.5,'buildable area '+(bi.area||0).toFixed(1)+' ~ expected '+exp.toFixed(1));
  ok(await S(()=>document.querySelectorAll('#plan polygon[stroke-dasharray]').length>=2)&&/Buildable limit/.test(await S(()=>document.getElementById('plan').textContent)),'buildable limit drawn and labelled');
  ok(/Buildable area/.test(await S(()=>document.getElementById('stPanel').innerText)),'buildable area in panel');
  // helper geometry checks (core)
  const g=await S(()=>{
    const keep=JSON.stringify(LIM.plan.site), out={};
    const set=(o,se)=>{LIM.plan.site.outline=o;LIM.plan.site.setback={street:6,neighbour:3,streetEdges:se||[]};};
    set([[0,0],[40,0],[40,10],[20,10],[20,30],[0,30]],[0]); const L=LIM.buildableInfo(); out.L=[L.poly&&L.poly.length,L.area,L.warn]; // L-shape (concave)
    set([[0,0],[10,0],[10,10],[0,10]],[]); const T=LIM.buildableInfo(); out.tiny=[!!T.poly,T.warn]; // 10 m plot, 3 m setback each side: 4x4 ok
    LIM.plan.site.setback.neighbour=8; const T2=LIM.buildableInfo(); out.collapse=[!!T2.poly,T2.warn];
    set([[0,0],[40,0],[40,30],[0,30]],[0,2]); LIM.plan.site.setback.street=0; LIM.plan.site.setback.neighbour=0; const Z=LIM.buildableInfo(); out.zero=[Z.area];
    LIM.plan.site=JSON.parse(keep); return out; });
  ok(g.L[0]>=6&&g.L[1]>0&&g.L[1]<500-100,'concave L plot gives a polygon ('+JSON.stringify(g.L)+')');
  ok(g.tiny[0]===true,'small plot ok'); ok(g.collapse[0]===false&&/too deep/.test(g.collapse[1]),'collapsed offset gives a warning, no polygon');
  ok(g.zero[0]===1200,'zero setbacks = plot');
  // template plot (28 corners) still gives a clean result or a warning, never garbage
  const tp=await S(()=>{const id=LIM.openAsNewProject({version:1,levels:[{id:"site",name:"Site",kind:"site"},{id:"g",name:"Ground",kind:"floor"}],items:[]},"tpl"); const i=LIM.buildableInfo(); return [LIM.SITE.outline.length,!!i.poly,i.area,LIM.siteArea(),LIM.SITE.rules.ter,LIM.SITE.setback.streetEdges.length];});
  ok(tp[0]>20&&tp[4]===null&&tp[5]===0,'old-style plan gets template plot, rules null, no street edges');
  ok(tp[1]&&tp[2]<tp[3]&&tp[2]>tp[3]*0.8,'template plot buildable area is sane ('+tp[2].toFixed(0)+' of '+tp[3].toFixed(0)+')');
  await S(()=>{const l=JSON.parse(localStorage.getItem('lim-projects')); const e=l.list.find(x=>x.name==='T2 test'); return e.id;}).then(async id=>{ await S(()=>document.querySelector('#projMenu summary').click()); await p.click('#projOpen'); await p.waitForTimeout(300); await p.click(`#plist [data-act="open"][data-id="${id}"]`); await p.waitForTimeout(600); });
  ok(await S(()=>LIM.plan.name)==='T2 test','back to the test project');
  await p.click('[data-lv="site"]'); await p.waitForTimeout(300); await p.click('#siteToolsBtn'); await p.waitForTimeout(300);
  // TER / SER with a known plan: plot 1200 (re-measure), floor pieces 300 on Ground + 300 on Upper
  const A2=await S(()=>LIM.siteArea());
  await S(()=>{const mk=(id,lv,a,x,y,prog)=>({id,kind:"piece",name:id,prog:prog||"G",area:a,w:20,h:a/20,x,y,level:lv,note:""}); LIM.pushHist();
    LIM.plan.items.push(mk("pg","g",300,0,0),mk("pu","u",300,0,0)); LIM.touched();});
  ok(await S(()=>Math.round(LIM.chargeableArea()))===600&&await S(()=>Math.round(LIM.footprintArea()))===300,'chargeable 600, footprint 300 for the known plan');
  await p.fill('#stTer','1'); await p.press('#stTer','Enter'); await p.waitForTimeout(300);
  await p.fill('#stSer','0.2'); await p.press('#stSer','Enter'); await p.waitForTimeout(300);
  const txt=await S(()=>document.getElementById('stPanel').innerText);
  const remF=Math.round((A2-600)/10)*10, overF=300-0.2*A2;
  ok(txt.includes('You can still add about '+remF.toLocaleString('en-GB')+' m²'),'TER advice: can still add about '+remF+' m2');
  ok(txt.includes('Over the SER limit by '+(Math.round(overF*10)/10).toLocaleString('en-GB',{maximumFractionDigits:1})),'SER advice: over limit by '+overF.toFixed(1));
  ok(await S(()=>!!document.querySelector('#stPanel .st-bar.over'))&&await S(()=>!!document.querySelector('#stPanel .st-bar:not(.over)')),'one bar warning, one fine');
  ok(/Underground levels are not counted\. Check your local regulations for the real limits\./.test(txt)&&!/Underground levels are not counted; check/.test(txt),'assumption + regulation notes shown');
  await S(()=>{LIM.plan.levels.find(l=>l.id==='u').below=true; LIM.schedule();});
  ok(await S(()=>Math.round(LIM.chargeableArea()))===300,'below:true levels are skipped');
  await S(()=>{delete LIM.plan.levels.find(l=>l.id==='u').below;});
  // a building footprint crossing the buildable line
  await S(()=>{const o=LIM.SITE.outline; LIM.pushHist(); LIM.plan.items.push({id:"sp1",kind:"piece",name:"Tower base",prog:"G",area:100,w:10,h:10,x:Math.min(...o.map(q=>q[0]))-1,y:Math.min(...o.map(q=>q[1])),level:"site",note:""}); LIM.touched();}); await p.waitForTimeout(300);
  ok(/Reaches into the setback/.test(await S(()=>document.getElementById('stPanel').innerText))&&/Tower base/.test(await S(()=>document.getElementById('stPanel').innerText)),'footprint crossing the limit is warned');
  await p.screenshot({path:ROOT+`/build/shots/t2-${tag}-1300.png`});
  // opacity slider
  await S(()=>{const s=document.getElementById('stOp'); s.value=0.3; s.dispatchEvent(new Event('input',{bubbles:true})); s.dispatchEvent(new Event('change',{bubbles:true}));}); await p.waitForTimeout(200);
  ok(Math.abs(await S(()=>LIM.SITE.image.opacity)-0.3)<0.01,'opacity slider works');
  // land uses are never flagged; a round footprint partly outside is
  await S(()=>{const o=LIM.SITE.outline; const x0=Math.min(...o.map(q=>q[0])),y1=Math.max(...o.map(q=>q[1])); LIM.pushHist();
    LIM.plan.items.push({id:"lu1",kind:"piece",name:"Orchard land",prog:"F1",area:100,w:10,h:10,x:x0-8,y:y1-4,level:"site",note:""},
      {id:"rd1",kind:"piece",name:"Round hall",prog:"G",area:78.5,w:10,h:10,shape:"circle",x:x0-4,y:y1-4,level:"site",note:""}); LIM.touched();}); await p.waitForTimeout(300);
  let pt=await S(()=>document.getElementById('stPanel').innerText);
  ok(!/Orchard land/.test(pt),'land-use piece in the setback is not flagged'); ok(/Round hall/.test(pt),'round footprint outside the limit is flagged');
  // a thin footprint bridging the notch of a U-shaped buildable area: all its corners are inside, its edge still leaves the polygon
  const U=await S(()=>{const keep=JSON.stringify(LIM.plan.site); const st=LIM.plan.site; st.outline=[[0,0],[30,0],[30,30],[20,30],[20,10],[10,10],[10,30],[0,30]]; st.setback={street:0,neighbour:0,streetEdges:[]};
    LIM.plan.items=LIM.plan.items.filter(i=>i.level!=="site"); LIM.plan.items.push({id:"br",kind:"piece",name:"Bridge block",prog:"G",area:52,w:26,h:2,x:2,y:20,level:"site",note:""},{id:"in1",kind:"piece",name:"Inside block",prog:"G",area:20,w:5,h:4,x:2,y:2,level:"site",note:""}); LIM.touched(); return keep;});
  await p.waitForTimeout(300); pt=await S(()=>document.getElementById('stPanel').innerText);
  ok(/Bridge block/.test(pt)&&!/Inside block/.test(pt),'footprint crossing a concave buildable polygon is flagged, one inside is not');
  await S(k=>{LIM.plan.site=JSON.parse(k); LIM.touched();},U); await p.waitForTimeout(300);
  ok(await S(()=>LIM.SITE.outline.length)===4&&await S(()=>LIM.siteFootprints().length)>=0,'plot restored after the U-shape check');
  // move image: drag, arrow keys, Esc
  const mi0=await S(()=>({x:LIM.SITE.image.x,y:LIM.SITE.image.y,k:document.getElementById('plan').getBoundingClientRect().width/document.getElementById('plan').viewBox.baseVal.width}));
  await p.click('#stMove'); await p.waitForTimeout(200);
  ok(await S(()=>/Drag the picture/.test(document.getElementById('stPanel').innerText)),'move mode shows its instruction');
  await p.mouse.move(700,300); await p.mouse.down(); await p.mouse.move(740,330,{steps:5}); await p.mouse.up(); await p.waitForTimeout(300);
  const mi1=await S(()=>({x:LIM.SITE.image.x,y:LIM.SITE.image.y}));
  ok(Math.abs(mi1.x-mi0.x-40/mi0.k)<0.3&&Math.abs(mi1.y-mi0.y-30/mi0.k)<0.3,'dragging moves the image by the drag distance');
  await p.keyboard.press('ArrowRight'); await p.keyboard.press('ArrowDown'); await p.keyboard.press('ArrowDown'); await p.waitForTimeout(200);
  const mi2=await S(()=>({x:LIM.SITE.image.x,y:LIM.SITE.image.y}));
  ok(Math.abs(mi2.x-mi1.x-0.5)<0.02&&Math.abs(mi2.y-mi1.y-1)<0.02,'arrow keys nudge 0.5 m');
  await p.keyboard.press('Escape'); await p.waitForTimeout(200);
  ok(await S(()=>/^Move image$/.test(document.getElementById('stMove').textContent)),'Esc leaves move mode');
  await p.keyboard.press('ArrowRight'); ok(Math.abs(await S(()=>LIM.SITE.image.x)-mi2.x)<0.001,'arrows do nothing outside move mode');
  // history keeps the picture out of its snapshots, yet undo still brings it back
  const hs=await S(()=>{const big=[];const o=Array.prototype.push;Array.prototype.push=function(...a){for(const x of a) if(typeof x==='string'&&x.includes('data:image/')) big.push(x.length); return o.apply(this,a);};
    try{ for(let i=0;i<5;i++) LIM.pushHist(); }finally{Array.prototype.push=o;} return big.length;});
  ok(hs===0,'history snapshots do not contain the image data');
  const srcA=await S(()=>LIM.SITE.image.src);
  await p.click('#stImgDel'); await p.click('#dYes'); await p.waitForTimeout(300);
  ok(await S(()=>LIM.SITE.image===null),'image removed');
  await p.click('#undo'); await p.waitForTimeout(300);
  ok(await S(()=>LIM.SITE.image&&LIM.SITE.image.src)===srcA,'undo after Remove brings the exact image back');
  await p.setInputFiles('#stFile',{name:'map2.png',mimeType:'image/png',buffer:Buffer.from(b64,'base64')}); await p.waitForTimeout(900); await p.keyboard.press('Escape');
  const srcB=await S(()=>LIM.SITE.image.src);
  await p.click('#undo'); await p.waitForTimeout(300);
  ok(await S(()=>LIM.SITE.image&&LIM.SITE.image.src)===srcA,'undo after Replace restores the earlier image');
  // typed value survives a re-render
  await p.click('#stScale'); await click(mi2.x+20,mi2.y+20); await click(mi2.x+40,mi2.y+20);
  await p.fill('#stDist','12'); await p.focus('#stDist'); await S(()=>LIM.schedule()); await p.waitForTimeout(300);
  ok(await S(()=>document.getElementById('stDist').value)==='12'&&await S(()=>document.activeElement.id)==='stDist','typed distance and focus survive a re-render');
  await p.click('#stCancel'); await p.waitForTimeout(200);
  // storage full: a visible message
  await S(()=>{const o=Storage.prototype.setItem; window.__o=o; Storage.prototype.setItem=function(){throw new Error('quota');}; LIM.pushHist(); LIM.touched();}); await p.waitForTimeout(200);
  ok(await S(()=>/Could not save in this browser/.test(document.querySelector('.status').textContent)),'storage failure shows a visible status message');
  await S(()=>{Storage.prototype.setItem=window.__o; LIM.touched();}); await p.waitForTimeout(200);
  ok(await S(()=>!/Could not save/.test(document.querySelector('.status').textContent)),'message clears once saving works again');
  // 420 px screenshot with a project that has everything
  await p.setViewportSize({width:420,height:820}); await p.waitForTimeout(500);
  ok(await S(()=>document.documentElement.scrollWidth<=window.innerWidth+2),'no horizontal scroll at 420 px');
  await p.screenshot({path:ROOT+`/build/shots/t2-${tag}-420.png`,fullPage:true});
  await p.setViewportSize({width:1300,height:820}); await p.waitForTimeout(300);
  await p.emulateMedia({colorScheme:'dark'}); await p.waitForTimeout(300);
  await p.screenshot({path:ROOT+`/build/shots/t2-${tag}-dark.png`});
  await p.emulateMedia({colorScheme:'light'});
  // save and reload keeps everything
  const before=await S(()=>JSON.stringify(LIM.SITE));
  await p.click('#saveBtn'); await p.waitForTimeout(400); await p.reload(); await p.waitForTimeout(1300);
  const after=await S(()=>JSON.stringify(LIM.SITE));
  ok(before===after&&JSON.parse(after).image&&JSON.parse(after).setback.streetEdges.length===1&&JSON.parse(after).rules.ter===1,'save + reload keeps image, plot, street edge, setbacks, rules');
  // sanitizer: bad images dropped, big numbers clamped
  const sx=await S(()=>{const base={version:1,levels:[{id:"site",name:"Site",kind:"site"},{id:"g",name:"G",kind:"floor"}],items:[]};
    const t=(img,extra)=>{LIM.openAsNewProject({...base,site:{outline:[[0,0],[10,0],[10,10]],image:img,...(extra||{})}},"san"); return LIM.SITE.image;};
    const good='data:image/png;base64,iVBORw0KGgo=';
    return {svg:t({src:'data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=',x:0,y:0,w:10,h:10,opacity:1}),http:t({src:'https://x.y/a.png',x:0,y:0,w:10,h:10}),js:t({src:'javascript:alert(1)'}),quote:t({src:'data:image/png;base64,AAA"onload="x'}),
      big:t({src:'data:image/png;base64,'+'A'.repeat(4194400),x:0,y:0,w:5,h:5}),good:t({src:good,x:1e9,y:-5,w:1e9,h:-3,opacity:7}),
      sb:(t(good,{}),LIM.openAsNewProject({...base,site:{outline:[[0,0],[10,0],[10,10]],setback:{street:-4,neighbour:1e9,streetEdges:[0,0,7,"x",-1,2]},rules:{ter:"abc",ser:9}}},"san2"),[LIM.SITE.setback,LIM.SITE.rules])};});
  ok(sx.svg===null&&sx.http===null&&sx.js===null&&sx.quote===null&&sx.big===null,'svg / http / javascript / quote-break / over-4MB images dropped');
  ok(sx.good&&sx.good.x===10000&&sx.good.w===20000&&sx.good.h===1&&sx.good.opacity===1,'good image kept, numbers clamped');
  ok(sx.sb[0].street===0&&sx.sb[0].neighbour===200&&JSON.stringify(sx.sb[0].streetEdges)==='[0,2]'&&sx.sb[1].ter===null&&sx.sb[1].ser===1,'setbacks and rules clamped / filtered');
  ok(errs.length===0,'no page errors '+errs.join(' | '));
  await b.close();
}
(async()=>{ await run('build/app.html'); console.log(fails?fails+' FAILED':'ALL PASSED'); process.exit(fails?1:0); })();
