// Attack tests against an app HTML. usage: node attack.js <html> [sanitize]
const { chromium } = require('playwright'); const fs=require('fs'); const path=require('path');
const {route,ROOT}=require('./harness.js');
const file=path.resolve(process.argv[2]); const useSan=process.argv[3]==='sanitize';
const X='window.__x=(window.__x||0)+1';
const base=()=>({version:1,updatedAt:5,floorH:3.2,levels:[{id:'site',name:'Site',kind:'site'},{id:'g',name:'Ground',kind:'floor'}],items:[
 {id:'a1',kind:'frame',name:'F',prog:'C',w:10,h:10,area:100,x:0,y:0,level:'g',note:''},
 {id:'a2',kind:'piece',name:'P',prog:'C',w:5,h:5,area:25,x:1,y:1,level:'g',note:''}]});
const mk=(fn)=>{const p=base(); fn(p); return p;};
const cases={
 name_img:mk(p=>{p.items[1].name=`<img src=x onerror="${X}">`; p.items[1].note=`"><svg onload="${X}">`; p.items[0].name=`<svg onload="${X}">`;p.levels[1].name=`<img src=x onerror="${X}">`;p.items[1].group=`<img src=x onerror="${X}">`;}),
 id_break_attr_svg:mk(p=>{p.items[1].id=`q"><img src=x onerror="${X}">`;}),
 id_break_attr_list:mk(p=>{p.items[0].id=`q"><img src=x onerror="${X}">`;p.items[1].id='ok';}),
 id_onpointer:mk(p=>{p.items[1].id=`q" onpointerover="${X}" x="`;}),
 level_id_break:mk(p=>{p.levels[1].id=`g"><img src=x onerror="${X}">`;p.items.forEach(i=>i.level=p.levels[1].id);}),
 num_attr_inject:mk(p=>{p.items[1].x=`1" onpointerover="${X}" y="`;p.items[1].w=`5" onpointerover="${X}`;}),
 prog_proto:mk(p=>{p.items[1].prog='__proto__';}),
 prog_ctor:mk(p=>{p.items[1].prog='constructor';}),
 prog_unknown:mk(p=>{p.items[1].prog='ZZ"><img src=x onerror='+X+'>';}),
 prog_tostring:mk(p=>{p.items[1].prog='toString';}),
 proto_key:JSON.parse('{"__proto__":{"polluted":1},"version":1,"levels":[{"id":"g","name":"G","kind":"floor"}],"items":[{"id":"z","kind":"piece","name":"P","prog":"C","w":5,"h":5,"area":25,"x":1,"y":1,"level":"g","__proto__":{"polluted2":1},"constructor":{"prototype":{"polluted3":1}}}]}'),
 huge_numbers:mk(p=>{p.items[1].w=1e308;p.items[1].h=1e308;p.items[1].area=1e308;p.items[1].x=1e300;}),
 nan_neg_zero:mk(p=>{p.items[1].w=0;p.items[1].h=-5;p.items[1].area=-3;p.items[0].w=null;p.items[0].area='abc';}),
 floors_big:mk(p=>{p.items[1].floors=1e9;p.items[1].t=99;p.items[1].shape='hollow';}),
 wrong_types:{items:[1,null,'s',[],{}],levels:[null,5,{}]},
 items_not_objs:{items:[null,1,'x'],levels:[{id:'g',name:'G',kind:'floor'}]},
 level_missing_id:{items:[{id:'a',kind:'piece',name:'P',prog:'C',w:2,h:2,area:4,x:0,y:0,level:'g'}],levels:[{name:'noid'}]},
 name_object:mk(p=>{p.items[1].name={toString:1};p.items[1].note=[1,2];}),
 name_huge:mk(p=>{p.items[1].name='W'.repeat(2e6);p.items[1].note='N'.repeat(5e6);}),
 many_items:mk(p=>{for(let k=0;k<20000;k++)p.items.push({id:'m'+k,kind:'piece',name:'P'+k,prog:'C',w:2,h:2,area:4,x:(k%200)*2.5,y:Math.floor(k/200)*2.5,level:'g',note:''});}),
 many_levels:mk(p=>{for(let k=0;k<500;k++)p.levels.push({id:'L'+k,name:'Lv'+k,kind:'floor'});p.items[1].floors=6;}),
 progs_inject:mk(p=>{p.progs={Z1:{name:`<img src=x onerror="${X}">`,c:`red"><img src=x onerror="${X}">`},Z2:{name:`<svg onload="${X}">`,c:'#123456'},toString:{name:'t',c:'#123456'}};p.items[1].prog='Z2';p.items[0].prog='Z1';}),
 deep_nested:null, // built below
};
let deep='1'; for(let k=0;k<100000;k++) deep='['+deep+']'; 
const rawCases={deep_nested:`{"items":[],"levels":[],"x":${deep}}`, bigfile50MB:'{"items":[],"levels":[{"id":"g"}],"pad":"'+'A'.repeat(50*1024*1024)+'"}'};
(async()=>{
 const b=await chromium.launch({args:['--js-flags=--max-old-space-size=2048']});
 const out=[];
 async function run(name,raw){
  const p=await b.newPage({viewport:{width:1300,height:820}}); const errs=[]; const dialogs=[];
  p.on('pageerror',e=>errs.push(e.message.slice(0,120))); p.on('dialog',d=>{dialogs.push(d.message());d.dismiss();});
  await p.addInitScript(()=>{try{localStorage.setItem('lim-tour-done','1'),localStorage.setItem('lim-help-off','1')}catch(e){}});
  await route(p); await p.goto('file://'+file); await p.waitForTimeout(500);
  if(useSan){ const san=fs.readFileSync(__dirname+'/sanitize.js','utf8'); await p.evaluate(san+';window.sanitizePlan=sanitizePlan;'); }
  const t0=Date.now();
  fs.mkdirSync(ROOT+'/build/attack',{recursive:true}); const fp=ROOT+'/build/attack/in-'+name+'.json'; fs.writeFileSync(fp,raw); await p.setInputFiles('#importFile',fp);
  let hung=false; try{ await Promise.race([p.evaluate(()=>new Promise(r=>setTimeout(r,1500))),new Promise((_,rej)=>setTimeout(()=>rej('hang'),20000))]); }catch(e){hung=true;}
  // move mouse around to fire hover handlers
  if(!hung){ try{ for(const [x,y] of [[400,300],[500,350],[600,400],[700,300]]) await p.mouse.move(x,y); await p.waitForTimeout(300);}catch(e){} }
  let st={}; try{ st=await p.evaluate(()=>({x:window.__x||0,status:document.getElementById('status').textContent,polluted:[({}).polluted,({}).polluted2,({}).polluted3],
    imgs:document.querySelectorAll('#plan img,#list img,#insp img,#levelTabs img').length,rows:document.querySelectorAll('#list .row').length,items:(window.LIM&&LIM.items().length)}));}catch(e){st={evalErr:String(e).slice(0,80)};}
  out.push({name,ms:Date.now()-t0,hung,dialogs,errs:errs.slice(0,3),...st});
  await p.close();
 }
 for(const [n,c] of Object.entries(cases)) if(c) await run(n,JSON.stringify(c));
 for(const [n,c] of Object.entries(rawCases)) await run(n,c);
 console.log(JSON.stringify(out,null,0).replace(/\},\{/g,'},\n{'));
 await b.close();
})();
