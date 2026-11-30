const { chromium } = require('playwright'); const {route,ROOT}=require('./harness.js'); const fs=require('fs');
(async()=>{ const b=await chromium.launch(); const out=[];
 for(const [name,url,useRoute] of [['artifact','file://'+ROOT+'/build/app.html',true],['github','http://localhost:8766/index.html',false]]){
  const ctx=await b.newContext({viewport:{width:1300,height:820},acceptDownloads:true}); const p=await ctx.newPage();
  const errs=[], hosts=new Set(); p.on('pageerror',e=>errs.push(e.message)); p.on('request',r=>{try{hosts.add(new URL(r.url()).host)}catch(e){}});
  await p.addInitScript(()=>{localStorage.setItem('lim-tour-done','1');localStorage.setItem('lim-help-off','1');}); if(useRoute) await route(p);
  await p.goto(url); await p.waitForTimeout(2000);
  const ver=await p.evaluate(()=>window.jspdf&&window.jspdf.jsPDF&&(window.jspdf.jsPDF.version||'?'));
  await p.click('#fileMenu summary'); await p.click('#pdfBtn'); await p.waitForTimeout(500);
  const btn=await p.$('#dlg button.primary'); 
  const [dl]=await Promise.all([p.waitForEvent('download',{timeout:90000}).catch(()=>null), btn.click()]);
  let size=0; if(dl){const f=ROOT+'/build/shots/final-'+name+'.pdf'; await dl.saveAs(f); size=fs.statSync(f).size;}
  out.push({name,jspdf:ver,pdfBytes:size,hosts:[...hosts].filter(h=>h),errs});
  await ctx.close(); }
 console.log(JSON.stringify(out,null,1)); await b.close(); })();
