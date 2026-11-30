// Task 7: PDF export shows the site (template + blank project with image, plot, rules)
const {chromium}=require('playwright'); const {route,ROOT}=require('./harness.js'); const path=require('path'), fs=require('fs'), cp=require('child_process');
let fails=0; const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m); if(!c) fails++;};
fs.mkdirSync(ROOT+'/build/shots',{recursive:true});
const blank=src=>({version:1,levels:[{id:"site",name:"Site",kind:"site"},{id:"g",name:"Ground",kind:"floor"}],
  items:[{id:"s1",kind:"piece",name:"Tower footprint",prog:"C",area:300,w:20,h:15,x:20,y:12,level:"site",note:""},
         {id:"r1",kind:"piece",name:"Hall",prog:"C",area:300,w:20,h:15,x:20,y:12,level:"g",note:""}],
  site:{outline:[[0,0],[60,0],[60,40],[0,40]],image:{src,x:-5,y:-5,w:70,h:50,opacity:0.6},setback:{street:5,neighbour:3,streetEdges:[2]},rules:{ter:1.5,ser:0.4}}});
async function run(file,grey){
  console.log('--- '+file);
  const b=await chromium.launch(); const ctx=await b.newContext({viewport:{width:1300,height:820},acceptDownloads:true}); const p=await ctx.newPage(); const errs=[];
  p.on('pageerror',e=>errs.push(e.message)); await p.addInitScript(()=>{localStorage.setItem('lim-tour-done','1');localStorage.setItem('lim-help-off','1');});
  await route(p); await p.goto('file://'+path.join(ROOT,file)); await p.waitForTimeout(1500);
  async function exportPdf(tag){
    await p.click('#fileMenu summary'); await p.click('#pdfBtn'); await p.waitForTimeout(400);
    const [dl]=await Promise.all([p.waitForEvent('download',{timeout:120000}).catch(()=>null),p.click('#dlg button.primary')]);
    if(!dl) return 0; const f=ROOT+'/build/shots/t7-'+tag+'.pdf'; await dl.saveAs(f); return f;
  }
  const check=(f,tag)=>{ const sz=f?fs.statSync(f).size:0; ok(sz>100*1024,tag+': PDF size '+sz);
    if(f){ const pages=+(/Pages:\s+(\d+)/.exec(cp.execSync('pdfinfo '+f)+'')||[0,0])[1]; ok(pages>=4,tag+': pages '+pages);
      cp.execSync(`pdftoppm -r 40 -f 1 -l 4 -png ${f} ${ROOT}/build/shots/t7-${tag}`); } };
  await p.waitForTimeout(300);
  check(await exportPdf('template'),'template');
  const src=await p.evaluate(()=>{const c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d');x.fillStyle='#9ab';x.fillRect(0,0,64,64);x.fillStyle='#c96';x.fillRect(10,10,30,20);return c.toDataURL('image/png');});
  await p.evaluate(pl=>LIM.openAsNewProject(pl,"T7 blank"),blank(src)); await p.waitForTimeout(400);
  const svg=await p.evaluate(()=>{const s=LIM.levels().find(l=>l.kind==="site"); return LIM.printSVG(s.id,{}).svg;});
  ok(/<image /.test(svg),'site image in print SVG'); ok(/#b8651b/i.test(svg),'street edge in print SVG'); ok(/#6d3fa5/i.test(svg),'buildable limit in print SVG'); ok(/tolz/.test(svg),'tolerance zone in print SVG');
  ok(!/st-vh/.test(svg),'no editing handles in print');
  check(await exportPdf('blank'),'blank');
  ok(errs.length===0,'no page errors '+errs.join('|')); await b.close();
}
(async()=>{ await run('build/app.html'); console.log(fails?'FAILED '+fails:'ALL PASS'); process.exit(fails?1:0); })();
