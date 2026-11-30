// Task 8: "Make a project with your AI" prompt + import of the AI's answer (and of a normal layout export)
const {chromium}=require('playwright'); const {route,ROOT}=require('./harness.js'); const path=require('path'), fs=require('fs');
let fails=0; const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m); if(!c) fails++;};
fs.mkdirSync(ROOT+'/build/shots',{recursive:true});
const X='window.__x=(window.__x||0)+1', BAD=`<img src=x onerror="${X}">`;
async function run(file){
  console.log('--- '+file);
  const b=await chromium.launch(); const ctx=await b.newContext({viewport:{width:1300,height:820}}); const p=await ctx.newPage(); const errs=[];
  p.on('pageerror',e=>errs.push(e.message)); await p.addInitScript(()=>{localStorage.setItem('lim-tour-done','1');localStorage.setItem('lim-help-off','1');});
  await route(p); await p.goto('file://'+path.join(ROOT,file)); await p.waitForTimeout(1200);
  const S=f=>p.evaluate(f);
  const open=async()=>{ await p.click('#fileMenu summary'); await p.click('#aiBtn'); await p.waitForTimeout(200); };
  const paste=async t=>{ await p.evaluate(t=>{document.getElementById('aiA').value=t;},t); await p.click('#aiGo'); await p.waitForTimeout(400); };
  await open();
  const prompt=await S(()=>document.getElementById('aiP').value);
  ok(/rtap-brief/.test(prompt)&&/NET m²/.test(prompt)&&/ONE JSON object/.test(prompt),'dialog shows the prompt');
  ok(prompt.split('\n').length<=60,'prompt under 60 lines ('+prompt.split('\n').length+')');
  ok(/Copy this prompt/.test(await S(()=>document.getElementById('dlg').innerText)),'three steps shown');
  await p.click('#aiCopy'); await p.waitForTimeout(200);
  ok(await S(()=>document.getElementById('aiCopy').textContent==='Copied'||/Ctrl\+C/.test(document.getElementById('aiMsg').textContent)),'copy prompt works (or falls back to select)');
  await p.screenshot({path:ROOT+'/build/shots/t8-dialog.png'});
  // 1. the tiny example from the prompt
  const ex=prompt.split('\n').find(l=>l.startsWith('{"format"'));
  const n0=await S(()=>JSON.parse(localStorage.getItem('lim-projects')).list.length);
  await paste(ex);
  ok(await S(()=>LIM.plan.name)==='Small library','example imports as a new project');
  ok(await S(()=>JSON.parse(localStorage.getItem('lim-projects')).list.length)===n0+1,'one more project stored');
  const pc=await S(()=>LIM.items().filter(i=>i.kind==='piece').map(i=>i.name+'|'+i.area+'|'+(i.level||'')));
  ok(pc.length===6&&pc.includes('Study room 1|15|l1')&&pc.includes('Study room 2|15|l1'),'count expands: '+pc.join(','));
  ok(await S(()=>Math.abs(LIM.siteArea()-600)<1),'square plot of 600 m2');
  ok(await S(()=>LIM.items().some(i=>i.kind==='label'&&i.level==='site'&&/Approximate plot/.test(i.name))),'approximate plot label on Site');
  ok(await S(()=>LIM.SITE.rules.ter===null&&LIM.SITE.setback.streetEdges.length===0),'no invented rules, no street edges');
  const cult=await S(()=>{const i=LIM.items().find(i=>i.name==='Reading room'); return {code:i.prog,name:LIM.PROG[i.prog]&&LIM.PROG[i.prog].name,c:LIM.PROG[i.prog]&&LIM.PROG[i.prog].c};});
  ok(cult.name==='Culture'&&/^#[0-9a-f]{6}$/i.test(cult.c),'new programme Culture with a palette colour');
  ok(await S(()=>{const cs=new Set(Object.values(LIM.plan.progs).map(v=>v.c)); return cs.size===Object.keys(LIM.plan.progs).length;}),'new programmes get distinct colours');
  const sum=await S(()=>document.getElementById('dlg').innerText);
  ok(/Imported 6 spaces on 1 level\./.test(sum)&&/Added toilets/.test(sum)&&/approximate square/.test(sum),'summary dialog with assumptions');
  ok(await S(()=>[...document.querySelectorAll('#list .grp-h')].some(h=>/Culture/.test(h.textContent))),'programme shows in the Spaces list');
  await p.screenshot({path:ROOT+'/build/shots/t8-summary.png'}); await p.click('#dNo');
  await p.click('#saveBtn'); await p.waitForTimeout(1000); await p.reload(); await p.waitForFunction(()=>window.LIM&&LIM.plan.name==='Small library',null,{timeout:8000}).catch(()=>{}); await p.waitForTimeout(300);
  {const st=await S(()=>{const i=LIM.items().find(i=>i.name==='Reading room'); return LIM.plan.name+'/'+(i&&i.prog)+'/'+(i&&LIM.PROG[i.prog]&&LIM.PROG[i.prog].name);}); ok(st==='Small library/P1/Culture','after reload the new programme is still there: '+st);}
  // 2. a messy answer: a sentence, ```json fences, numbers as text, basements, buildings, rules
  const messy={format:'rtap-brief',version:1,name:'Messy school',plot:{area_m2:'2500',ter:'1.6',ser:'40%',street_setback_m:'6',neighbour_setback_m:4},
    levels:[{name:'Basement 1',below_ground:true},{name:'Ground',below_ground:false},'First'],
    buildings:[{name:'Block A',levels:['Ground','First']},{name:'Block B',levels:['Ground']}],
    spaces:[{name:'Classroom',programme:'Education',area_m2:'60',count:'4',level:'ground',building:'Block A'},
      {name:'Lab',programme:'education',area_m2:80,level:'First',building:'Block A',shape:'L',floors:'2'},
      {name:'Hall',programme:'Culture',area_m2:300,level:'Ground',building:'Block B'},
      {name:'Car park',programme:'Parking',area_m2:600,level:'Basement 1'},
      {name:'Store',programme:'Storage',area_m2:20},{name:'Bad',area_m2:'abc'}],unknown:{x:1},assumptions:['Four classrooms.','A braces } inside text {']};
  await open(); await paste('Sure! Here is your project:\n```json\n'+JSON.stringify(messy,null,2)+'\n```\nLet me know if you want changes {ok}.');
  ok(await S(()=>LIM.plan.name)==='Messy school','messy answer imports');
  const lv=await S(()=>LIM.levels().map(l=>l.name+(l.below?'(b)':'')).join(','));
  ok(lv==='Site,Basement 1(b),Ground,First,Level 4','levels (Lab spans two floors, so one is added) and basement: '+lv);
  ok(await S(()=>LIM.items().filter(i=>/^Classroom \d$/.test(i.name)&&i.area===60).length)===4,'string numbers parsed, count 4');
  ok(await S(()=>{const l=LIM.items().find(i=>i.name==='Lab'); return l.shape==='L'&&l.floors===2;}),'shape and floors kept');
  ok(await S(()=>!LIM.PROG.PK||LIM.items().find(i=>i.name==='Car park').prog==='PK'),'Parking maps to the built-in code (when the site module is loaded)');
  ok(await S(()=>{const it=LIM.items(); return it.find(i=>i.name==='Lab').prog===it.find(i=>i.name==='Classroom 1').prog;}),'programme names match without case');
  ok(await S(()=>LIM.items().find(i=>i.name==='Store').level)===null,'space without a level goes to the tray');
  ok(await S(()=>!LIM.items().some(i=>i.name==='Bad')),'space without a valid area skipped');
  const fr=await S(()=>LIM.items().filter(i=>i.kind==='frame').map(f=>f.name+'@'+LIM.levels().find(l=>l.id===f.level).name).sort().join(','));
  ok(fr==='Block A@First,Block A@Ground,Block B@Ground','frames per building and level: '+fr);
  ok(await S(()=>{const it=LIM.items(), f=it.find(i=>i.kind==='frame'&&i.name==='Block A'&&LIM.levels().find(l=>l.id===i.level).name==='Ground');
    return it.filter(i=>/^Classroom/.test(i.name)).every(c=>LIM.inside(c,f));}),'rooms packed inside their building frame');
  ok(await S(()=>{const it=LIM.items().filter(i=>i.kind==='piece'&&i.level); return it.every(i=>i.x>=60);}),'rooms on the workbench beside the plot');
  ok(await S(()=>LIM.SITE.rules.ter===1.6&&Math.abs(LIM.SITE.rules.ser-0.4)<1e-9&&LIM.SITE.setback.street===6&&LIM.SITE.setback.neighbour===4),'rules and setbacks into site');
  const sum2=await S(()=>document.getElementById('dlg').innerText);
  ok(/Imported 8 spaces on 4 levels/.test(sum2)&&/1 is waiting in the tray/.test(sum2)&&/Check local regulations/.test(sum2)&&/braces \}/.test(sum2),'messy summary: '+sum2.replace(/\n/g,' ').slice(0,160));
  await p.click('#dNo');
  await open(); await paste(JSON.stringify({format:'rtap-brief',version:1,name:'Shapes',levels:[{name:'Ground'}],spaces:[{name:'Stair',programme:'Circulation',area_m2:36,level:'Ground',floors:3},{name:'Court',programme:'Culture',area_m2:100,level:'Ground',shape:'hollow'}]}));
  ok(await S(()=>{const l=LIM.items().find(i=>i.name==='Stair'); return l.floors===3&&Math.abs(l.w*l.h-12)<0.05&&LIM.levels().filter(v=>v.kind!=='site').length>=3;}),'3-floor stair drawn at 12 m2 per floor, levels added');
  ok(await S(()=>{const l=LIM.items().find(i=>i.name==='Court'),d=l.t*Math.min(l.w,l.h)/2; return l.shape==='hollow'&&l.t===0.4&&Math.abs(l.w*l.h-(l.w-2*d)*(l.h-2*d)-100)<0.05;}),'hollow court nets 100 m2');
  await p.click('#dNo');
  // 3. malicious strings stay inert
  const mal={format:'rtap-brief',name:BAD,levels:[{name:BAD}],buildings:[{name:BAD}],
    spaces:[{name:BAD,programme:BAD,area_m2:10,level:BAD,building:BAD,notes:BAD,shape:BAD},{name:'"><svg onload="'+X+'">',programme:'__proto__',area_m2:5,count:2},{name:'ctor',programme:'constructor',area_m2:5}],assumptions:[BAD]};
  await open(); await paste(JSON.stringify(mal));
  ok(await S(()=>LIM.items().filter(i=>i.kind==='piece').length)===4,'malicious answer imports as plain text');
  for(const v of ['plan','stack']){ await S(v=>LIM.setView(v),v); await p.waitForTimeout(300); }
  await S(()=>LIM.setView('plan')); await p.mouse.move(500,400); await p.mouse.move(600,350); await p.waitForTimeout(300);
  ok(await S(()=>(window.__x||0)===0&&document.querySelectorAll('#dlg img,#plan img,#list img,#levelTabs img,#insp img').length===0),'no script ran, no img element');
  ok(await S(()=>({}).name===undefined&&Object.prototype.toString.call({})==='[object Object]'),'no prototype pollution');
  await p.screenshot({path:ROOT+'/build/shots/t8-malicious.png'}); await p.click('#dNo');
  // 4. 10,000 spaces are capped; huge counts too
  const big={format:'rtap-brief',levels:['Ground'],spaces:Array.from({length:10000},(_,k)=>({name:'R'+k,programme:'P'+(k%60),area_m2:10,level:'Ground'}))};
  await open(); const t0=Date.now(); await paste(JSON.stringify(big));
  const nb=await S(()=>LIM.items().length);
  ok(nb>0&&nb<=5000,'10,000 spaces capped to '+nb+' items in '+(Date.now()-t0)+' ms');
  ok(await S(()=>Object.keys(LIM.plan.progs).length)<=40,'at most 40 new programmes');
  ok(/Only the first/.test(await S(()=>document.getElementById('dlg').innerText)),'summary says some were left out');
  ok(/21 programmes were merged into Other/.test(await S(()=>document.getElementById('dlg').innerText)),'summary says how many programmes went into Other');
  ok(await S(()=>{const o=Object.entries(LIM.plan.progs).find(([k,v])=>v.name==='Other'); return !!o&&LIM.items().filter(i=>i.name==='R59'||i.name==='R45').every(i=>i.prog===o[0])&&!LIM.items().some(i=>i.kind==='piece'&&i.prog==='L');}),'programmes after the 40th go to one shared Other, never Landscape');
  await p.click('#dNo');
  await open(); await paste(JSON.stringify({format:'rtap-brief',spaces:[{name:'Many',area_m2:3,count:1e9}]}));
  ok(await S(()=>LIM.items().filter(i=>i.kind==='piece').length)===500,'one entry expands to at most 500');
  await p.click('#dNo');
  // 5. a normal layout export through the same box; then garbage
  const exp=await S(()=>JSON.stringify(Object.assign(JSON.parse(JSON.stringify(LIM.plan)),{name:'Exported copy'})));
  await open(); await paste(exp);
  ok(await S(()=>LIM.plan.name)==='Exported copy'&&await S(()=>LIM.items().filter(i=>i.kind==='piece').length)===500,'layout export imports through the paste box');
  const n1=await S(()=>JSON.parse(localStorage.getItem('lim-projects')).list.length);
  await open(); await paste(JSON.stringify({format:'rtap-brief',spaces:[{name:'No area'},{name:'Zero',area_m2:0},5]}));
  ok(/not an answer/.test(await S(()=>document.getElementById('aiMsg').textContent))&&await S(()=>JSON.parse(localStorage.getItem('lim-projects')).list.length)===n1,'answer with no valid spaces: message, no project');
  await p.click('#dNo');
  await open(); await paste('I could not read your brief, sorry.');
  ok(/not an answer/.test(await S(()=>document.getElementById('aiMsg').textContent))&&await S(()=>JSON.parse(localStorage.getItem('lim-projects')).list.length)===n1,'garbage: plain message, no project');
  await p.setViewportSize({width:400,height:800}); await p.waitForTimeout(200);
  ok(await S(()=>document.getElementById('dlg').scrollWidth<=document.getElementById('dlg').clientWidth+1),'dialog fits at 400 px');
  await p.screenshot({path:ROOT+'/build/shots/t8-400.png'}); await p.click('#dNo');
  // 6. the programmes of one project do not leak into another
  await S(()=>LIM.openAsNewProject({version:1,levels:[{id:'g',name:'Ground',kind:'floor'}],items:[]},'Plain'));
  ok(await S(()=>!Object.values(LIM.PROG).some(v=>v.name==='Culture'||v.name==='Education')),'custom programmes leave with their project');
  // 6b. while a project with its own programmes is open, a layout file using such a code without "progs" gets a real programme
  await S(()=>LIM.openAsNewProject({version:1,levels:[{id:'g',name:'Ground',kind:'floor'}],items:[{id:'a',kind:'piece',name:'Mine',prog:'P1',area:5,level:'g'}],progs:{P1:{name:'Mine prog',c:'#aabbcc'}}},'Has P1'));
  ok(await S(()=>LIM.PROG.P1&&LIM.PROG.P1.name==='Mine prog'),'project with its own P1 open');
  const fp0=ROOT+'/build/shots/t8-noprogs.json'; fs.writeFileSync(fp0,JSON.stringify({version:1,name:'No progs',levels:[{id:'g',name:'Ground',kind:'floor'}],items:[{id:'b',kind:'piece',name:'Orphan',prog:'P1',area:5,level:'g'}]}));
  await p.setInputFiles('#importFile',fp0); await p.waitForTimeout(500);
  ok(await S(()=>{const i=LIM.items().find(i=>i.name==='Orphan'); return LIM.plan.name==='No progs'&&!!i&&!!LIM.PROG[i.prog]&&i.prog!=='P1';}),'imported file does not keep the other project\'s code');
  // 7. file import of an AI answer through the File menu
  const fp=ROOT+'/build/shots/t8-answer.json'; fs.writeFileSync(fp,'```json\n'+ex+'\n```');
  await p.setInputFiles('#importFile',fp); await p.waitForTimeout(500);
  ok(await S(()=>LIM.plan.name)==='Small library','AI answer file imports through Import layout file');
  ok(errs.length===0,'no page errors '+errs.join('|')); await b.close();
}
(async()=>{ for(const f of ['build/app.html','src/index.html']) await run(f); console.log(fails?fails+' FAILED':'ALL PASS'); process.exit(fails?1:0); })();
