/* Rebal's Test Architectural Programmer - "Export PDF" presentation module (no AI, runs fully in the browser).
   Adds a toolbar button that opens a checklist and builds a presentation PDF with jsPDF. */
(function(){
"use strict";
const L=window.LIM; if(!L) return;
const plotM2=()=>(L.siteArea?L.siteArea():0); // area of the current project's plot (0 = no plot yet)
const PW=420, PH=297;               // design space = A3 landscape in mm; other papers scale by k
const MX=15, CT=25, CB=278;         // margin, content top, content bottom (design mm)
const PAPERS={A3:{name:"A3 landscape",w:420},A4:{name:"A4 landscape",w:297},A1:{name:"A1 landscape",w:841}};
const SECTIONS=[
 ["cover","Cover page","Title, subtitle, a large 3D view and key figures"],
 ["summary","Project summary","Key figures and your short description"],
 ["legend","Legend","Every programme with its colour, area and room count"],
 ["site","Site plan","Site image, plot, setbacks, buildings and tolerance zones, with site figures"],
 ["floors","Floor plans","One page per floor, with a room key"],
 ["views3d","3D views","Buildings from two sides, and the site in 3D"],
 ["schedule","Area schedule","Every room by programme, with subtotals"],
 ["fit","Fit check","How full each frame is"],
 ["links","Relationships","Distances between programmes that should be close"],
 ["issues","Issues and checklist","Overlaps, loose rooms and anything to fix"],
 ["notes","Notes page","A blank ruled page for hand notes"]
];
const META_KEY="lim-pdf-meta";

/* ---------- small helpers ---------- */
const esc=L.esc, fmt=L.fmt;
const tick=()=>new Promise(r=>setTimeout(r));
function wa(s){ // keep only characters Helvetica/WinAnsi can draw; map common others to readable text
  return String(s==null?"":s).replace(/[\u2018\u2019\u201a]/g,"'").replace(/[\u201c\u201d\u201e]/g,'"')
    .replace(/\u2194/g,"<->").replace(/[\u2192\u279c\u2794]/g,"->").replace(/\u2190/g,"<-")
    .replace(/[\u2713\u2714\u2705\u2611]/g,"OK").replace(/\u2264/g,"<=").replace(/\u2265/g,">=").replace(/\u2248/g,"~")
    .replace(/[\u2212]/g,"-").replace(/[\u2009\u202f\u00a0\u2002\u2003\u200a\u2007\u2008]/g," ")
    .replace(/[\u200b-\u200d\ufe0f\u2060\ufeff]/g,"")
    .replace(/[\u{1F000}-\u{1FAFF}\u2600-\u27BF]/gu,"")
    .replace(/[^\x20-\x7e\u00a1-\u00ff\u2013\u2014\u2022\u2026\u20ac\u2122]/g,"?");
}
function hex(c){ // "#rgb"/"#rrggbb" -> [r,g,b]
  c=String(c||"").trim(); let m=c.match(/^#([0-9a-f]{3})$/i); if(m) return m[1].split("").map(h=>parseInt(h+h,16));
  m=c.match(/^#([0-9a-f]{6})$/i); if(m) return [0,2,4].map(i=>parseInt(m[1].substr(i,2),16));
  m=c.match(/rgba?\(\s*(\d+)[ ,]+(\d+)[ ,]+(\d+)/i); if(m) return [+m[1],+m[2],+m[3]];
  return [136,136,136];
}
const mix=(a,b,t)=>a.map((v,i)=>Math.round(v*(1-t)+b[i]*t));
const WHITE=[255,255,255];
const grey=c=>{const g=Math.round(.3*c[0]+.59*c[1]+.11*c[2]);return [g,g,g];};
const isoToday=()=>{const d=new Date();return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");};
const slug=s=>String(s||"").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"")||"programme";
function loadMeta(){
  const d={title:(L.plan&&L.plan.name)||"Project",subtitle:"",student:"",studio:"",tutor:"",date:isoToday(),desc:""};
  try{const s=JSON.parse(localStorage.getItem(META_KEY)||"null"); if(s&&typeof s==="object") for(const k in d) if(typeof s[k]==="string"&&k!=="date"&&k!=="title") d[k]=s[k];}catch(e){} // the title follows the project name
  return d;
}
function saveMeta(m){try{localStorage.setItem(META_KEY,JSON.stringify(m));}catch(e){}}

/* ---------- analysis (pure reads of the plan) ---------- */
function facts(){
  const items=L.items(), lvls=L.levels();
  const site=lvls.find(l=>l.kind==="site")||null, floors=lvls.filter(l=>l.kind!=="site");
  const floorIds=new Set(floors.map(l=>l.id));
  const siteIds=new Set(lvls.filter(l=>l.kind==="site").map(l=>l.id));
  const pieces=items.filter(i=>i.kind==="piece"), frames=items.filter(i=>i.kind==="frame");
  const onFloors=pieces.filter(p=>p.level&&floorIds.has(p.level));
  const progArea=onFloors.reduce((s,p)=>s+p.area,0);
  const landIn=site?L.plotFill(site.id):{sum:0,n:0};
  const low=floors[0];
  const lowFrames=low?frames.filter(f=>f.level===low.id&&L.ptIn(f.x+f.w/2,f.y+f.h/2,L.SITE.outline)):[];
  const footprint=lowFrames.reduce((s,f)=>s+f.area,0);
  const homeFrames=frames.filter(f=>/^home\b/i.test(f.name||""));
  const homeKeys=new Set(homeFrames.map(f=>(String(f.name).match(/^home\s*\d*/i)||[f.name])[0].toLowerCase().replace(/\s+/g,"")));
  let residents=0;
  for(const f of homeFrames) for(const p of pieces){ if(p.level===f.level&&L.inside(p,f)){const m=String(p.note||"").match(/(\d+)\s*residents?/i); if(m) residents+=+m[1];} }
  const over={}; let overN=0;
  for(const l of lvls){const s=L.overlaps(l.id); over[l.id]=s; overN+=s.size;}
  const tray=pieces.filter(p=>!p.level);
  const fits=frames.map(f=>{const sum=L.frameFill(f).sum; const d=sum-f.area; return {f,sum,pct:f.area>0?sum/f.area*100:0,st:Math.abs(d)<=0.1?"full":(d<0?"under":"over")};});
  const outside=site?pieces.filter(p=>p.level===site.id&&!L.ptIn(p.x+p.w/2,p.y+p.h/2,L.SITE.outline)):[];
  return {siteIds,rooms:pieces.filter(p=>!siteIds.has(p.level)),landUses:pieces.filter(p=>siteIds.has(p.level)),items,lvls,site,floors,pieces,frames,onFloors,progArea,landIn,footprint,coverage:plotM2()?footprint/plotM2()*100:0,homes:homeKeys.size,residents,over,overN,tray,fits,outside,
    notFull:fits.filter(x=>x.st!=="full")};
}
function rectGap(p,q){
  const dx=Math.max(0,Math.max(p.x,q.x)-Math.min(p.x+p.w,q.x+q.w));
  const dy=Math.max(0,Math.max(p.y,q.y)-Math.min(p.y+p.h,q.y+q.h));
  return Math.hypot(dx,dy);
}
function progList(F,src){ // programmes that have pieces, in PROG order
  const by={}; for(const p of (src||F.pieces)){(by[p.prog]||(by[p.prog]=[])).push(p);}
  const codes=Object.keys(L.PROG).filter(c=>by[c]); for(const c of Object.keys(by)) if(!codes.includes(c)) codes.push(c);
  return codes.map(c=>({code:c,name:(L.PROG[c]||{name:c}).name,c:(L.PROG[c]||{c:"#cccccc"}).c,items:by[c],area:by[c].reduce((s,p)=>s+p.area,0)}));
}
function estimatePages(F,sel){
  let n=0; const has=k=>sel.has(k);
  if(has("cover"))n++; if(has("summary"))n++; if(has("legend"))n++; if(has("site"))n++;
  n+=sel.floors.length; if(has("views3d"))n++;
  if(has("schedule")){const pl=progList(F); const pl2=progList(F,F.rooms); const rows=F.rooms.length+pl2.length*2+2; n+=(F.landUses.length?Math.max(1,Math.ceil((F.landUses.length+3)/((CB-CT-8)/5.2-1))):0)+Math.max(1,Math.ceil(rows/((CB-CT-8)/5.2-1)));}
  if(has("fit")) n+=Math.max(1,Math.ceil(F.frames.length/((CB-CT-8)/6.2-1)));
  if(has("links"))n++; if(has("issues"))n++; if(has("notes"))n++;
  return n;
}

/* ---------- drawing layer (design mm -> paper mm) ---------- */
function makeD(doc,k,tok){
  const D={k,doc,tok};
  const ink=hex(tok["--ink"]||"#173a28"), muted=hex(tok["--muted"]||"#5d6f63"), accent=hex(tok["--accent"]||"#2f6b47"), line=hex(tok["--line"]||"#d5ddd2"), gridc=hex(tok["--grid"]||"#e3e9df");
  Object.assign(D,{ink,muted,accent,lineC:line,gridc,zebra:mix(gridc,WHITE,.55),white:WHITE});
  const fc=c=>doc.setFillColor(c[0],c[1],c[2]), dc=c=>doc.setDrawColor(c[0],c[1],c[2]), tc=c=>doc.setTextColor(c[0],c[1],c[2]);
  D.font=(size,bold)=>{doc.setFont("helvetica",bold?"bold":"normal"); doc.setFontSize(size*k);};
  D.tw=(s,size,bold)=>{D.font(size,bold); return doc.getTextWidth(wa(s))/k;};
  D.text=(s,x,y,o={})=>{D.font(o.size||10,o.bold); tc(o.color||ink); doc.text(wa(s),x*k,y*k,{align:o.align||"left"});};
  D.fit=(s,w,size,bold)=>{s=wa(s); if(D.tw(s,size,bold)<=w) return s; while(s.length>1&&D.tw(s+"...",size,bold)>w) s=s.slice(0,-1); return s+"...";};
  D.lh=size=>size*0.3528*1.28;
  D.para=(s,x,y,w,o={})=>{ // wrapped text; returns y after last line
    const size=o.size||10; D.font(size,o.bold); tc(o.color||ink);
    let lines=doc.splitTextToSize(wa(s),w*k);
    if(o.maxLines&&lines.length>o.maxLines){lines=lines.slice(0,o.maxLines); lines[o.maxLines-1]=D.fit(lines[o.maxLines-1]+"...",w,size,o.bold);}
    const lh=D.lh(size); lines.forEach((ln,i)=>doc.text(ln,x*k,(y+i*lh)*k,{align:o.align||"left"}));
    return y+lines.length*lh;
  };
  D.rect=(x,y,w,h,o={})=>{
    const st=o.fill&&o.stroke?"FD":o.fill?"F":"S"; if(o.fill) fc(o.fill); if(o.stroke) dc(o.stroke); else if(!o.fill) dc(line); doc.setLineWidth((o.lw||0.2)*k);
    if(o.r) doc.roundedRect(x*k,y*k,w*k,h*k,o.r*k,o.r*k,st); else doc.rect(x*k,y*k,w*k,h*k,st);
  };
  D.line=(x1,y1,x2,y2,o={})=>{dc(o.color||line); doc.setLineWidth((o.lw||0.2)*k); if(o.dash) doc.setLineDashPattern(o.dash.map(v=>v*k),0); doc.line(x1*k,y1*k,x2*k,y2*k); if(o.dash) doc.setLineDashPattern([],0);};
  D.tri=(x1,y1,x2,y2,x3,y3,col)=>{fc(col); doc.triangle(x1*k,y1*k,x2*k,y2*k,x3*k,y3*k,"F");};
  D.circle=(x,y,r,o={})=>{if(o.fill) fc(o.fill); dc(o.stroke||ink); doc.setLineWidth((o.lw||0.3)*k); doc.circle(x*k,y*k,r*k,o.fill?"FD":"S");};
  D.img=(url,x,y,w,h)=>{doc.addImage(url,"PNG",x*k,y*k,w*k,h*k,undefined,"FAST");};
  return D;
}

/* ---------- the builder ---------- */
async function build(opt,progress){
  const jsPDF=window.jspdf.jsPDF, F=facts(), M=opt.meta;
  const paper=PAPERS[opt.paper]||PAPERS.A3, k=paper.w/PW, PWmm=paper.w, PHmm=PH*k;
  const tok=L.lightTokens();
  const doc=new jsPDF({orientation:"landscape",unit:"mm",format:[PWmm,PHmm],compress:true});
  const D=makeD(doc,k,tok);
  const title=wa(M.title||(L.plan&&L.plan.name)||"Project"), dateStr=wa(M.date||isoToday());
  const pages=[]; // section name per page
  const cache={};
  function header(section){
    D.text(title,MX,14,{size:10,bold:true,color:D.accent});
    D.text(section,PW-MX,14,{size:10,color:D.muted,align:"right"});
    D.line(MX,18,PW-MX,18,{lw:0.25}); D.rect(MX,17.6,30,0.8,{fill:D.accent,stroke:D.accent,lw:0.01});
  }
  function newPage(section,o={}){
    if(pages.length) doc.addPage([PWmm,PHmm],"landscape");
    pages.push(section); if(!o.cover) header(section); return CT;
  }
  const sw=(x,y,w,h,code)=>{
    let c=hex((L.PROG[code]||{c:"#cccccc"}).c); if(opt.grey) c=grey(c);
    D.rect(x,y,w,h,{fill:c,stroke:mix(c,[0,0,0],.45),lw:0.15,r:Math.min(0.8,h/4)});
    if(opt.grey){const sz=Math.max(4,Math.min(h*2.1,7)); D.text(code,x+w/2,y+h/2+sz*0.12,{size:sz,bold:true,color:[30,30,30],align:"center"});}
  };
  const snap=(key,o)=>{ if(!(key in cache)){ let u=null; try{u=L.snapshot3D(o);}catch(e){u=null;} cache[key]=u; } return cache[key]; };
  const snapB=az=>snap("b"+az,{w:2000,h:1250,az,el:32});
  const snapS=()=>snap("s",{site:true,w:2000,h:1250,az:45,el:32});

  /* scale bar + north arrow + plan placement */
  function placePlan(r,png,bx,by,bw,bh){
    const asp=r.w/r.h; let w=Math.min(bw,bh*asp), h=w/asp;
    const x=bx+(bw-w)/2, y=by;
    D.rect(x,y,w,h,{stroke:D.lineC,lw:0.3});
    D.img(png,x,y,w,h);
    D.rect(x,y,w,h,{stroke:D.lineC,lw:0.3});
    const mmPerM=w/r.bounds.w; // design mm per metre
    // north arrow, top right
    const nx=x+w-14, ny=y+3;
    D.rect(nx-9,ny-1,22,21,{fill:D.white,stroke:D.lineC,lw:0.2,r:1.5});
    D.tri(nx+2,ny+1.5,nx-1.8,ny+11,nx+5.8,ny+11,D.ink);
    D.line(nx+2,ny+11,nx+2,ny+14,{lw:0.5,color:D.ink});
    D.text("N",nx+2,ny+16.2,{size:7,bold:true,align:"center"});
    D.text("North assumed up - verify",nx+2,ny+19.2,{size:3.6,color:D.muted,align:"center"});
    return {x,y,w,h,mmPerM};
  }
  function scaleBar(x,y,mmPerM,maxW){
    const opts=[1,2,5,10,20,50,100,200]; let m=opts[0];
    for(const o of opts){ if(o*mmPerM<=80) m=o; }
    for(const o of opts){ if(o*mmPerM>=40&&o*mmPerM<=80){m=o;break;} }
    const len=m*mmPerM, seg=len/2;
    D.rect(x,y,seg,1.6,{fill:D.ink,stroke:D.ink,lw:0.2}); D.rect(x+seg,y,seg,1.6,{fill:D.white,stroke:D.ink,lw:0.2});
    D.text("0",x,y+5,{size:6.5,align:"center"}); D.text(String(m/2),x+seg,y+5,{size:6.5,align:"center"}); D.text(m+" m",x+len,y+5,{size:6.5,align:"center"});
    return len;
  }
  const NOMINAL=[100,200,250,500,1000,1250,2000,2500,5000];
  function nominal(mmPerM){
    const real=1000/(mmPerM*k); let best=NOMINAL[0],bd=1e9;
    for(const n of NOMINAL){const d=Math.abs(Math.log(real/n)); if(d<bd){bd=d;best=n;}}
    return best;
  }
  function legendStrip(x,y,w,codes){
    let cx=x, cy=y; const size=7;
    for(const code of codes){
      const nm=(L.PROG[code]||{name:code}).name; const tw=D.tw(nm,size)+9;
      if(cx+tw>x+w){cx=x; cy+=6;}
      sw(cx,cy-3,6,3.8,code); D.text(nm,cx+7.5,cy,{size}); cx+=tw+4;
    }
    return cy+3;
  }
  async function planImage(levelId){
    const r=L.printSVG(levelId,{maxPx:2400}); const png=await L.svgToPng(r,1); return {r,png};
  }
  function nameOf(id){const l=L.levels().find(v=>v.id===id); return l?l.name:"Tray";}

  /* ----- table renderer ----- */
  function table(cols,rows,o){
    const rh=o.rh||5.2, size=o.size||8, x0=MX; let y=o.y||CT;
    const totalW=cols.reduce((s,c)=>s+c.w,0);
    const head=()=>{
      D.rect(x0,y,totalW,rh+0.6,{fill:D.accent,stroke:D.accent,lw:0.01});
      let cx=x0; for(const c of cols){ const tx=c.align==="r"?cx+c.w-1.5:cx+1.5+(c.pad||0); D.text(D.fit(c.h,c.w-3,size,true),tx,y+rh*0.72,{size,bold:true,color:D.white,align:c.align==="r"?"right":"left"}); cx+=c.w; }
      y+=rh+0.6;
    };
    head(); let zi=0;
    for(const row of rows){
      const h=row.h||rh;
      if(y+h>CB-2){ newPage(o.section+" (cont.)"); y=CT; head(); zi=0; }
      const t=row.t||"row";
      if(t==="group"){ let c=hex((L.PROG[row.code]||{c:"#ccc"}).c); if(opt.grey) c=grey(c);
        D.rect(x0,y,totalW,h,{fill:mix(c,WHITE,.55),stroke:mix(c,WHITE,.55),lw:0.01}); sw(x0+1.5,y+1,6,h-2,row.code);
        D.text(D.fit(row.label,totalW-14,size+0.5,true),x0+9.5,y+h*0.72,{size:size+0.5,bold:true}); y+=h; zi=0; continue; }
      if(t==="sub"||t==="total"){
        const tot=t==="total"; D.rect(x0,y,totalW,h,{fill:tot?D.ink:mix(D.gridc,WHITE,.2),stroke:tot?D.ink:D.lineC,lw:0.1});
        let cx=x0; row.cells.forEach((cell,i)=>{const c=cols[i]; if(cell!=null&&cell!==""){ const tx=c.align==="r"?cx+c.w-1.5:cx+1.5+(c.pad||0); D.text(D.fit(String(cell),c.w-3,size,true),tx,y+h*0.72,{size,bold:true,color:tot?D.white:D.ink,align:c.align==="r"?"right":"left"}); } cx+=c.w;});
        y+=h; zi=0; continue; }
      if(zi++%2===1) D.rect(x0,y,totalW,h,{fill:D.zebra,stroke:D.zebra,lw:0.01});
      let cx=x0;
      row.cells.forEach((cell,i)=>{ const c=cols[i];
        if(typeof cell==="function") cell(cx,y,c.w,h);
        else if(cell!=null&&cell!==""){ const tx=c.align==="r"?cx+c.w-1.5:cx+1.5+(c.pad||0); D.text(D.fit(String(cell),c.w-3,size,false),tx,y+h*0.72,{size,align:c.align==="r"?"right":"left",color:row.color||D.ink}); }
        cx+=c.w; });
      y+=h;
    }
    D.line(x0,y,x0+totalW,y,{lw:0.25,color:D.muted});
    return y;
  }

  /* ----- sections ----- */
  const sections={};

  sections.cover=async()=>{
    newPage("Cover",{cover:true});
    D.rect(0,0,PW,6,{fill:D.accent,stroke:D.accent,lw:0.01});
    const hx=165,hy=22,hw=240,hh=150;
    const hero=snapB(45);
    if(hero){D.img(hero,hx,hy,hw,hh);} else {
      let ok=false;
      if(F.site){try{const {r,png}=await planImage(F.site.id); const asp=r.w/r.h; const w=Math.min(hw,hh*asp),h=w/asp; D.img(png,hx+(hw-w)/2,hy,w,h); ok=true;}catch(e){}}
      if(!ok) D.text("3D view not available",hx+hw/2,hy+hh/2,{size:12,color:D.muted,align:"center"});
    }
    D.rect(hx,hy,hw,hh,{stroke:D.lineC,lw:0.3});
    D.text("PRESENTATION",MX,38,{size:9,bold:true,color:D.accent});
    let y=D.para(title,MX,56,140,{size:36,bold:true,maxLines:3});
    y=D.para(M.subtitle||"",MX,y+4,140,{size:16,color:D.muted,maxLines:3});
    if(M.desc) D.para(M.desc,MX,Math.max(y+8,120),140,{size:10,color:D.ink,maxLines:7});
    // key figures
    const hasPlot=plotM2()>0;
    const figs=[hasPlot&&[fmt(plotM2())+" m²","Plot area"],hasPlot&&[fmt(F.landIn.sum)+" m²","Land uses placed in the plot"],[fmt(F.progArea)+" m²","Total programme floor area"],
      hasPlot&&[fmt(F.coverage)+" %","Site coverage (ground footprint)"],[String(F.onFloors.length),"Rooms in the buildings"]].filter(Boolean);
    const cw=(PW-2*MX-(figs.length-1)*5)/figs.length; figs.forEach((f,i)=>{ const x=MX+i*(cw+5), fy=186;
      D.rect(x,fy,cw,34,{fill:mix(D.gridc,WHITE,.5),stroke:D.lineC,lw:0.2,r:2}); D.rect(x,fy+4,1.2,26,{fill:D.accent,stroke:D.accent,lw:0.01});
      D.text(D.fit(f[0],cw-8,22,true),x+6,fy+16,{size:22,bold:true,color:D.accent}); D.para(f[1],x+6,fy+23,cw-9,{size:8.5,color:D.muted,maxLines:2}); });
    // metadata
    const meta=[["STUDENT",M.student],["STUDIO / COURSE",M.studio],["TUTOR",M.tutor],["DATE",M.date]]; const mw=(PW-2*MX)/4;
    D.line(MX,236,PW-MX,236,{lw:0.25});
    meta.forEach((m,i)=>{const x=MX+i*mw; D.text(m[0],x,245,{size:7.5,bold:true,color:D.muted}); D.text(D.fit(m[1]||"-",mw-8,12,false),x,254,{size:12});});
    D.text(D.fit("Prepared with Rebal's Test Architectural Programmer - "+title,PW-2*MX,8),PW-MX,272,{size:8,color:D.muted,align:"right"});
  };

  sections.summary=async()=>{
    newPage("Project summary");
    D.text("Project summary",MX,34,{size:20,bold:true});
    const done=F.fits.filter(f=>f.st==="full").length;
    const hasPlot=plotM2()>0;
    const cards=[hasPlot&&[fmt(plotM2())+" m²","Plot area"],hasPlot&&[fmt(F.landIn.sum)+" m²","Land uses placed inside the plot ("+F.landIn.n+" pieces)"],
      [fmt(F.progArea)+" m²","Total programme floor area"],[fmt(F.footprint)+" m²","Built ground footprint"+(hasPlot?" ("+fmt(F.coverage)+" % site coverage)":"")],
      [String(F.onFloors.length),"Rooms in the buildings"],
      F.homes?[F.homes+(F.residents?" / "+F.residents:""),F.residents?"Homes / residents":"Homes"]:["-","Homes (none found)"],
      [String(F.floors.length),"Floor levels"],[String(F.overN),"Rooms overlapping"],[String(F.tray.length),"Rooms still in the tray"],
      [done+" of "+F.frames.length,"Frames filled exactly"]].filter(Boolean);
    const cw=(PW-2*MX-4*5)/5, chh=32;
    cards.forEach((c,i)=>{ const x=MX+(i%5)*(cw+5), y=42+Math.floor(i/5)*(chh+5);
      D.rect(x,y,cw,chh,{fill:mix(D.gridc,WHITE,.5),stroke:D.lineC,lw:0.2,r:2});
      D.text(D.fit(c[0],cw-8,19,true),x+5,y+13,{size:19,bold:true,color:D.accent}); D.para(c[1],x+5,y+19.5,cw-9,{size:8,color:D.muted,maxLines:3}); });
    let y=126;
    D.text("About this project",MX,y,{size:12,bold:true}); y+=6;
    const desc=(M.desc||"").trim()||"No description added. Write a few lines in the export dialog to see them here.";
    const ydesc=D.para(desc,MX,y,230,{size:10.5,color:M.desc?D.ink:D.muted,maxLines:12});
    // programme mix bar
    const pl=progList(F).map(p=>({...p,fa:p.items.filter(i=>i.level&&F.floors.some(l=>l.id===i.level)).reduce((s,i)=>s+i.area,0)})).filter(p=>p.fa>0);
    const tot=pl.reduce((s,p)=>s+p.fa,0);
    if(tot>0){
      const by=Math.max(ydesc+14,150); D.text("Programme mix in the buildings (share of floor area)",MX,by-4,{size:10,bold:true});
      let x=MX; const W=PW-2*MX;
      for(const p of pl){ const w=W*p.fa/tot; let c=hex(p.c); if(opt.grey) c=grey(c); D.rect(x,by,w,12,{fill:c,stroke:D.white,lw:0.3}); if(w>10) D.text(p.code,x+w/2,by+7.6,{size:8,bold:true,color:[30,30,30],align:"center"}); x+=w; }
      let lx=MX, ly=by+20;
      for(const p of pl){ const lab=p.name+"  "+fmt(p.fa)+" m² ("+Math.round(p.fa/tot*100)+" %)"; const tw=D.tw(lab,8)+11; if(lx+tw>PW-MX){lx=MX;ly+=6;} sw(lx,ly-3,6,3.8,p.code); D.text(lab,lx+8,ly,{size:8}); lx+=tw+4; }
    }
  };

  sections.legend=async()=>{
    newPage("Legend");
    D.text("Legend: programmes",MX,34,{size:20,bold:true});
    const pl=progList(F); const cols=3, cw=(PW-2*MX-2*8)/3, ch=26; let i=0;
    for(const p of pl){
      const x=MX+(i%cols)*(cw+8), y=44+Math.floor(i/cols)*(ch+6); i++;
      D.rect(x,y,cw,ch,{fill:mix(D.gridc,WHITE,.5),stroke:D.lineC,lw:0.2,r:2});
      let c=hex(p.c); if(opt.grey) c=grey(c);
      D.rect(x+4,y+4,18,18,{fill:c,stroke:mix(c,[0,0,0],.45),lw:0.2,r:1.5});
      D.text(p.code,x+13,y+15.5,{size:10,bold:true,color:[30,30,30],align:"center"});
      D.text(D.fit(p.name,cw-30,11,true),x+27,y+10,{size:11,bold:true});
      D.text(fmt(p.area)+" m²  -  "+p.items.length+(p.items.length===1?" room":" rooms"),x+27,y+18,{size:9,color:D.muted});
    }
    if(!pl.length) D.text("No programme items to show yet.",MX,50,{size:11,color:D.muted});
    const yb=44+Math.ceil(pl.length/cols)*(ch+6)+4;
    D.text("Areas are totals for every room of the programme, on all levels and in the tray.",MX,Math.min(yb+4,CB-4),{size:8.5,color:D.muted});
  };

  sections.site=async()=>{
    newPage("Site plan");
    if(!F.site){ D.text("There is no site level in this plan.",MX,40,{size:11,color:D.muted}); return; }
    const {r,png}=await planImage(F.site.id);
    const kx=PW-MX-108; // site data column
    const pl=placePlan(r,png,MX,CT,kx-MX-6,CB-CT-30);
    const by=pl.y+pl.h+9; const len=scaleBar(pl.x+2,by,pl.mmPerM);
    D.text("Scale approx. 1:"+nominal(pl.mmPerM)+" at "+opt.paper,pl.x+len+14,by+3,{size:8.5,color:D.muted});
    // legend: land-use programmes, then the line styles
    const codes=[...new Set(F.pieces.filter(p=>p.level===F.site.id).map(p=>p.prog))];
    let ly=legendStrip(MX,by+11,kx-MX-6,codes)+6, lx=MX;
    const S=L.SITE, bi=L.buildableInfo(), hasPlot=plotM2()>0;
    const keys=[hasPlot&&["Plot",[138,42,42],[2,1.2]],bi.poly&&["Buildable limit",[109,63,165],[2,1.2]],S.setback.streetEdges.length&&["Street edge",[184,101,27],null],L.siteFootprints().length&&["Tolerance zone",[138,106,20],[1.6,1.2]]].filter(Boolean);
    for(const [t,c,dash] of keys){ D.line(lx,ly-1,lx+9,ly-1,{color:c,lw:0.6,dash}); D.text(t,lx+11,ly,{size:7}); lx+=D.tw(t,7)+19; }
    // site data table
    const A=plotM2(), R=S.rules, fl=L.chargeableArea(), fp=L.footprintArea(), sb=S.setback;
    const rows=[];
    if(hasPlot){
      rows.push(["Plot area",fmt(A)+" m\u00b2"]);
      if(bi.poly) rows.push(["Buildable area",fmt(bi.area)+" m\u00b2"]);
      rows.push(["Setbacks","street "+fmt(sb.street)+" m, neighbours "+fmt(sb.neighbour)+" m"]);
    }
    rows.push(["Total floor area",fmt(fl)+" m\u00b2"],["Building footprint",fmt(fp)+" m\u00b2"]);
    if(hasPlot){
      rows.push(["TER now",(fl/A).toFixed(2)+(R.ter?" (limit "+R.ter+")":"")],["SER now",(fp/A).toFixed(2)+(R.ser?" (limit "+R.ser+")":"")]);
      if(R.ter) rows.push(["Floor area allowed",fmt(R.ter*A)+" m\u00b2"]);
      if(R.ser) rows.push(["Footprint allowed",fmt(R.ser*A)+" m\u00b2"]);
    }
    D.text("Site data",kx,CT+7,{size:11,bold:true});
    let y=CT+11; const rh=6;
    rows.forEach(([a,b],i)=>{ if(i%2) D.rect(kx,y,108,rh,{fill:D.zebra,stroke:D.zebra,lw:0.01});
      D.text(a,kx+1.5,y+rh*0.72,{size:8}); D.text(D.fit(b,66,8,true),kx+106,y+rh*0.72,{size:8,bold:true,align:"right"}); y+=rh; });
    D.line(kx,y,kx+108,y,{lw:0.25,color:D.muted});
    if(hasPlot) D.para("TER = floor area / plot area. SER = ground footprint / plot area. Check local regulations: these numbers do not replace them.",kx,y+5,108,{size:8,color:D.muted});
    if(bi.warn) D.para(bi.warn,kx,y+22,108,{size:8,color:D.muted,maxLines:3});
  };

  async function floorPage(lv){
    newPage("Floor plan: "+lv.name);
    D.text(lv.name,MX,33,{size:16,bold:true,color:D.accent});
    const {r,png}=await planImage(lv.id);
    const kx=PW-MX-108; // room key column
    const pl=placePlan(r,png,MX,CT+12,kx-MX-6,CB-CT-34);
    const by=pl.y+pl.h+9; const len=scaleBar(pl.x+2,by,pl.mmPerM);
    D.text("Scale approx. 1:"+nominal(pl.mmPerM)+" at "+opt.paper,pl.x+len+14,by+3,{size:8.5,color:D.muted});
    const rooms=F.pieces.filter(p=>L.spanLevels(p).includes(lv.id));
    const codes=[...new Set(rooms.map(p=>p.prog))];
    legendStrip(MX,CB-4,kx-MX-6,codes);
    // room key
    D.text("Room key",kx,CT+7,{size:11,bold:true});
    const order=Object.keys(L.PROG);
    rooms.sort((a,b)=>(order.indexOf(a.prog)-order.indexOf(b.prog))||String(a.name).localeCompare(String(b.name)));
    const avail=CB-(CT+14)-6; let rh=Math.min(4.8,avail/Math.max(1,rooms.length)); let shown=rooms.length;
    if(rh<3.3){rh=3.3; shown=Math.floor(avail/rh)-1;}
    const fs=Math.max(5.5,Math.min(7.5,rh*1.55)); const ht=CT+11;
    D.rect(kx,ht,108,rh+0.8,{fill:D.accent,stroke:D.accent,lw:0.01});
    D.text("Room",kx+9,ht+rh*0.78+0.3,{size:fs,bold:true,color:D.white}); D.text("m\u00b2 on this level",kx+106,ht+rh*0.78+0.3,{size:fs,bold:true,color:D.white,align:"right"});
    let y=ht+rh+0.8; let tot=0;
    rooms.slice(0,shown).forEach((p,i)=>{
      if(i%2) D.rect(kx,y,108,rh,{fill:D.zebra,stroke:D.zebra,lw:0.01});
      sw(kx+1,y+0.4,6,Math.max(1.8,rh-0.8),p.prog);
      D.text(D.fit(p.name,84,fs),kx+9,y+rh*0.72,{size:fs}); D.text(fmt(L.fpArea(p)),kx+106,y+rh*0.72,{size:fs,align:"right"}); y+=rh; });
    rooms.forEach(p=>tot+=L.fpArea(p));
    if(shown<rooms.length){D.text("+ "+(rooms.length-shown)+" more rooms: see the Area schedule",kx+1,y+rh*0.72,{size:fs,color:D.muted}); y+=rh;}
    D.line(kx,y,kx+108,y,{lw:0.25,color:D.muted});
    D.text("Total",kx+9,y+rh*0.9,{size:fs+0.5,bold:true}); D.text(fmt(tot)+" m²",kx+106,y+rh*0.9,{size:fs+0.5,bold:true,align:"right"});
  }

  sections.views3d=async()=>{
    newPage("3D views");
    D.text("3D views",MX,34,{size:20,bold:true});
    const w=175,h=w/1.6, y1=38, x2=PW-MX-15-w; const x1=MX+15;
    const shots=[[snapB(45),"Buildings, axonometric from the south-west side",x1,y1],[snapB(225),"Buildings, axonometric from the north-east side",x2,y1],[snapS(),"Site in 3D: land uses on the plot",x1,y1+h+12]];
    let missing=false;
    for(const [u,cap,x,y] of shots){
      if(u){D.img(u,x,y,w,h);} else {missing=true; D.rect(x,y,w,h,{fill:mix(D.gridc,WHITE,.5),stroke:D.lineC,lw:0.2}); D.text("3D view not available",x+w/2,y+h/2,{size:10,color:D.muted,align:"center"});}
      D.rect(x,y,w,h,{stroke:D.lineC,lw:0.3}); D.text(cap,x,y+h+5.5,{size:9,bold:true});
    }
    const lx=x2, ly=y1+h+12;
    D.text("Reading the views",lx,ly+4,{size:11,bold:true});
    D.para("Each building is drawn floor by floor, with the floors spread slightly apart so every level can be seen. The two building views look from opposite sides. The site view shows land uses on the plot; taller buildings rise above it.",lx,ly+10,w,{size:9.5,color:D.muted});
    legendStrip(lx,ly+46,w,progList(F).map(p=>p.code));
    if(missing) D.text("Some 3D views could not be made in this browser.",lx,ly+h-4,{size:8.5,color:D.muted});
  };

  sections.schedule=async()=>{
    if(F.landUses.length){
      newPage("Land use budget");
      D.text("Land use budget",MX,34,{size:20,bold:true});
      const lc=[{h:"Land use",w:130},{h:"Programme",w:100},{h:"Area m\u00b2",w:30,align:"r"},{h:"Inside plot",w:34,pad:4},{h:plotM2()?"% of "+fmt(plotM2())+" m\u00b2":"",w:36,align:"r"},{h:"Note",w:60}];
      const lr=[]; let tot=0, totIn=0;
      for(const p of F.landUses){ const ins=L.ptIn(p.x+p.w/2,p.y+p.h/2,L.SITE.outline); tot+=p.area; if(ins) totIn+=p.area;
        lr.push({cells:[p.name,(L.PROG[p.prog]||{name:p.prog}).name,fmt(p.area),ins?"Yes":"No",(plotM2()?(p.area/plotM2()*100).toFixed(1)+" %":""),p.note||""]}); }
      lr.push({t:"sub",cells:["Inside the plot","",fmt(totIn),"",(plotM2()?(totIn/plotM2()*100).toFixed(1)+" %":""),""]});
      lr.push({t:"total",cells:["All land uses",""+"",fmt(tot),"",(plotM2()?(tot/plotM2()*100).toFixed(1)+" %":""),F.landUses.length+" items"]});
      table(lc,lr,{section:"Land use budget",y:40});
    }
    newPage("Area schedule");
    D.text("Area schedule (rooms in buildings and the tray)",MX,34,{size:20,bold:true});
    const cols=[{h:"Room",w:92},{h:"Area m\u00b2",w:24,align:"r"},{h:"Floors",w:17,align:"r"},{h:"Per floor m\u00b2",w:26,align:"r"},{h:"Level",w:28,pad:4},{h:"Frame / building",w:84},{h:"Users / note",w:119}];
    const rows=[]; let grand=0;
    for(const p of progList(F,F.rooms)){
      rows.push({t:"group",code:p.code,label:p.name+"  ("+p.items.length+" rooms)"});
      for(const i of p.items){
        const fr=i.level?F.frames.find(f=>f.level===i.level&&L.inside(i,f)):null;
        const where=fr?fr.name:(String(i.group||"").trim()||"-");
        rows.push({cells:[i.name,fmt(i.area),String(L.FL(i)),fmt(L.fpArea(i)),i.level?nameOf(i.level):"Tray",where,i.note||""]});
      }
      rows.push({t:"sub",cells:["Subtotal "+p.code,fmt(p.area),"","","","",""]}); grand+=p.area;
    }
    rows.push({t:"total",cells:["Grand total",fmt(grand)+"","","","","",F.rooms.length+" rooms"]});
    table(cols,rows,{section:"Area schedule",y:40});
  };

  sections.fit=async()=>{
    newPage("Fit check");
    D.text("Fit check: does each frame hold its rooms?",MX,34,{size:20,bold:true});
    const cols=[{h:"Frame",w:120},{h:"Level",w:30},{h:"Target m²",w:28,align:"r"},{h:"Fitted m²",w:28,align:"r"},{h:"% full",w:20,align:"r"},{h:"Fill",w:84},{h:"Status",w:80}];
    const rows=F.fits.map(x=>{ const col=x.st==="full"?D.accent:x.st==="under"?[181,120,40]:[181,71,58];
      return {h:6.2,cells:[x.f.name,nameOf(x.f.level),fmt(x.f.area),fmt(x.sum),Math.round(x.pct)+" %",
        (bx,by,bw,bh)=>{ D.rect(bx+1.5,by+1.7,bw-3,2.8,{fill:D.gridc,stroke:D.gridc,lw:0.01}); D.rect(bx+1.5,by+1.7,(bw-3)*Math.min(1,x.pct/100),2.8,{fill:col,stroke:col,lw:0.01}); if(x.pct>100) D.rect(bx+bw-3.5,by+1.2,2,3.8,{fill:col,stroke:col,lw:0.01}); },
        (bx,by,bw,bh)=>{ D.text(x.st==="full"?"Full":x.st==="under"?"Under: "+fmt(x.f.area-x.sum)+" m² free":"Over by "+fmt(x.sum-x.f.area)+" m²",bx+1.5,by+bh*0.72,{size:8,bold:true,color:col}); }]}; });
    if(!rows.length){D.text("There are no frames in this plan.",MX,46,{size:11,color:D.muted}); return;}
    table(cols,rows,{section:"Fit check",y:40,rh:6.2});
  };

  sections.links=async()=>{
    newPage("Relationships");
    D.text("Relationships: what should sit close together",MX,34,{size:20,bold:true});
    const sid=F.site&&F.site.id; const big={};
    for(const p of F.pieces) if(p.level===sid&&(!big[p.prog]||p.area>big[p.prog].area)) big[p.prog]=p;
    const nm=c=>(L.PROG[c]||{name:c}).name;
    const cols=[{h:"Pair",w:150},{h:"Gap",w:30,align:"r"},{h:"Distance",w:100},{h:"Status",w:110}];
    const rows=L.LINKS.map(([a,c])=>{ const p=big[a],q=big[c];
      if(!p||!q) return {h:6.4,cells:[a+" / "+c+":  "+nm(a)+" and "+nm(c),"-","","Not placed on the site yet"],color:D.muted};
      const g=rectGap(p,q), st=g<0.1?"Touching":g<=20?"Near (within 20 m)":"Far (over 20 m)"; const col=g<0.1?D.accent:g<=20?[181,120,40]:[181,71,58];
      return {h:6.4,cells:[a+" - "+c+":  "+nm(a)+" and "+nm(c),g<0.1?"0 m":fmt(g)+" m",
        (bx,by,bw,bh)=>{D.rect(bx+1.5,by+1.8,bw-3,2.8,{fill:D.gridc,stroke:D.gridc,lw:0.01}); D.rect(bx+1.5,by+1.8,Math.max(0.6,(bw-3)*Math.min(1,g/100)),2.8,{fill:col,stroke:col,lw:0.01});},
        (bx,by,bw,bh)=>D.text(st,bx+1.5,by+bh*0.72,{size:8,bold:true,color:col})]}; });
    const y=table(cols,rows,{section:"Relationships",y:40,rh:6.4});
    D.para("Gap is the shortest distance in metres between the largest piece of each programme on the Site level (rectangle to rectangle). The bar runs to 100 m.",MX,y+7,260,{size:8.5,color:D.muted});
  };

  sections.issues=async()=>{
    newPage("Issues and checklist");
    D.text("Issues and checklist",MX,34,{size:20,bold:true});
    const ovLevels=F.lvls.filter(l=>F.over[l.id].size>0);
    const checks=[["Overlaps",F.overN,"rooms overlapping"],["Rooms in tray",F.tray.length,"not placed yet"],["Frames not full",F.notFull.length,"of "+F.frames.length],["Outside the plot",F.outside.length,"land uses"]];
    const cw=(PW-2*MX-3*6)/4;
    checks.forEach((c,i)=>{ const x=MX+i*(cw+6), ok=c[1]===0, col=ok?D.accent:[181,71,58];
      D.rect(x,40,cw,22,{fill:mix(D.gridc,WHITE,.5),stroke:col,lw:0.5,r:2}); D.text(ok?"OK":String(c[1]),x+5,53,{size:20,bold:true,color:col});
      D.text(c[0],x+cw-5,49,{size:9,bold:true,align:"right"}); D.text(c[2],x+cw-5,55,{size:7.5,color:D.muted,align:"right"}); });
    let y=74; const colW=(PW-2*MX-10)/2; let cx=MX; let colTop=y; let cur=0;
    const block=(head,lines,none,col)=>{
      if(col!==undefined&&col!==cur){cur=col; cx=MX+col*(colW+10); y=colTop;}
      D.text(head,cx,y,{size:11,bold:true}); y+=5.5;
      if(!lines.length){D.text(none,cx,y,{size:9,color:D.accent}); y+=7; return;}
      lines.slice(0,12).forEach(t=>{ D.text(D.fit("- "+t,colW,9),cx,y,{size:9}); y+=5; });
      if(lines.length>12){D.text("... and "+(lines.length-12)+" more",cx,y,{size:9,color:D.muted}); y+=5;} y+=4;
    };
    block("Overlaps by level",ovLevels.map(l=>{const names=F.items.filter(i=>F.over[l.id].has(i.id)).map(i=>i.name); return l.name+": "+names.length+" ("+names.slice(0,3).join(", ")+(names.length>3?", ...":"")+")";}),"OK - no rooms overlap",0);
    block("Rooms still in the tray",F.tray.map(p=>p.name+" ("+fmt(p.area)+" m²)"),"OK - every room is placed",0);
    block("Frames not full",F.notFull.map(x=>x.f.name+": "+(x.st==="under"?fmt(x.f.area-x.sum)+" m² free":"over by "+fmt(x.sum-x.f.area)+" m²")),"OK - every frame is full",1);
    block("Land uses outside the plot",F.outside.map(p=>p.name+" ("+fmt(p.area)+" m²)"),"OK - all land uses are inside the plot",1);
    // hooks from other modules
    const hooks=(L.hooks&&Array.isArray(L.hooks.pdfSections))?L.hooks.pdfSections:[];
    for(const fn of hooks){
      const ctx={doc,L,D,k,paper:opt.paper,meta:M,facts:F,tokens:tok,top:CT,bottom:CB,left:MX,right:PW-MX,width:PW,height:PH,grey:opt.grey,
        newPage:name=>newPage(wa(name||"More"))};
      try{ await fn(doc,ctx); }catch(e){ try{console.warn("pdfSections hook failed",e);}catch(_){} }
    }
  };

  sections.notes=async()=>{
    newPage("Notes");
    D.text("Notes",MX,34,{size:20,bold:true});
    for(let y=46;y<CB-2;y+=9) D.line(MX,y,PW-MX,y,{lw:0.15,color:D.lineC});
  };

  /* ----- run ----- */
  const steps=[];
  const add=(key,label,fn)=>steps.push({key,label,fn});
  if(opt.sel.has("cover")) add("cover","Drawing the cover",sections.cover);
  if(opt.sel.has("summary")) add("summary","Writing the project summary",sections.summary);
  if(opt.sel.has("legend")) add("legend","Drawing the legend",sections.legend);
  if(opt.sel.has("site")) add("site","Drawing the site plan",sections.site);
  if(opt.floors.length) add("floors","Drawing the floor plans",async()=>{ for(const id of opt.floors){const lv=F.floors.find(l=>l.id===id); if(lv){await tick(); await floorPage(lv);} } });
  if(opt.sel.has("views3d")) add("views3d","Taking the 3D views",sections.views3d);
  if(opt.sel.has("schedule")) add("schedule","Writing the area schedule",sections.schedule);
  if(opt.sel.has("fit")) add("fit","Checking how frames fit",sections.fit);
  if(opt.sel.has("links")) add("links","Measuring relationships",sections.links);
  if(opt.sel.has("issues")) add("issues","Listing issues",sections.issues);
  if(opt.sel.has("notes")) add("notes","Adding the notes page",sections.notes);
  if(!steps.length) throw new Error("nothing selected");
  for(let i=0;i<steps.length;i++){
    progress(steps[i].label+"… "+(i+1)+" of "+steps.length);
    await tick(); await steps[i].fn(); await tick();
  }
  // footers with page totals
  const N=pages.length;
  for(let i=1;i<=N;i++){
    doc.setPage(i);
    D.line(MX,PH-14,PW-MX,PH-14,{lw:0.2});
    D.text("Indicative design study — not for construction. Areas are planning figures.",MX,PH-9,{size:7.5,color:D.muted});
    D.text(D.fit("Rebal's Test Architectural Programmer - "+title+" - "+dateStr,125,7.5),PW/2+22,PH-9,{size:7.5,color:D.muted,align:"center"});
    D.text("page "+i+" / "+N,PW-MX,PH-9,{size:7.5,color:D.muted,align:"right"});
  }
  doc.setProperties({title:title,subject:wa(M.subtitle||""),author:wa(M.student||""),keywords:"architecture, programme",creator:"Rebal's Test Architectural Programmer"});
  return {blob:doc.output("blob"),pages:N};
}

/* ---------- dialog ---------- */
function injectStyle(){
  if(document.getElementById("pdfStyle")) return;
  const st=document.createElement("style"); st.id="pdfStyle";
  st.textContent=`
  dialog.pdfd{max-width:min(600px,94vw);width:600px}
  .pdf-body{max-height:62vh;overflow:auto;padding-right:4px}
  .pdf-body h4{font-family:var(--display);font-size:1rem;margin:12px 0 6px;color:var(--ink)}
  .pdf-body h4:first-child{margin-top:0}
  .pdf-row{display:grid;grid-template-columns:1fr 1fr;gap:8px}
  .pdf-body label.pdf-ck{flex-direction:row;align-items:flex-start;gap:8px;color:var(--ink);font-size:.86rem;padding:3px 0}
  .pdf-ck input{padding:0;width:auto;margin-top:3px;flex:none}
  .pdf-ck small{display:block;color:var(--muted);font-size:.74rem}
  .pdf-sub{margin-left:26px;display:grid;gap:0}
  .pdf-d textarea{min-height:0;height:4.8em;font-family:var(--body);font-size:.85rem}
  .pdf-tools{display:flex;gap:6px;margin:4px 0}
  .pdf-foot{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin-top:12px}
  .pdf-foot .pdf-n{flex:1;min-width:140px;font-family:var(--mono);font-size:.78rem;color:var(--muted)}
  .pdf-foot .btns{margin:0}
  @media (max-width:520px){.pdf-row{grid-template-columns:1fr}}
  `;
  document.head.appendChild(st);
}
let busy=false;
function openPdfDialog(){
  injectStyle();
  const dlgEl=document.getElementById("dlg"); if(dlgEl) dlgEl.classList.add("pdfd");
  const closeCls=()=>{ if(dlgEl) dlgEl.classList.remove("pdfd"); };
  if(!(window.jspdf&&window.jspdf.jsPDF)){
    L.openDlg(`<h3>Create a presentation PDF</h3><p class="empty">The PDF tool could not load. Check your internet connection and try again.</p><div class="btns"><button id="pdfNo" class="primary">Close</button></div>`,()=>{
      document.getElementById("pdfNo").onclick=()=>{L.closeDlg();}; });
    if(dlgEl) dlgEl.addEventListener("close",closeCls,{once:true});
    return;
  }
  const F=facts(), meta=loadMeta();
  const fl=F.floors;
  const secHtml=SECTIONS.map(([k,name,hint])=>{
    const on=k!=="notes";
    let h=`<label class="pdf-ck"><input type="checkbox" data-sec="${k}" ${on?"checked":""}><span>${esc(name)}<small>${esc(hint)}</small></span></label>`;
    if(k==="floors") h+=`<div class="pdf-sub">`+(fl.length?fl.map(l=>`<label class="pdf-ck"><input type="checkbox" data-lv="${esc(l.id)}" checked><span>${esc(l.name)}</span></label>`).join(""):`<small class="empty">No floor levels yet.</small>`)+`</div>`;
    return h;
  }).join("");
  const html=`<h3>Create a presentation PDF<button class="helpq" data-help="pdf" aria-label="Help: presentation PDF">?</button></h3>
  <div class="pdf-body pdf-d">
    <h4>Project details</h4>
    <div class="fgrid">
      <div class="pdf-row"><label>Project title<input id="pdfTitle" value="${esc(meta.title)}"></label><label>Subtitle<input id="pdfSub" value="${esc(meta.subtitle)}"></label></div>
      <div class="pdf-row"><label>Student name<input id="pdfStu" value="${esc(meta.student)}"></label><label>Studio / course<input id="pdfStudio" value="${esc(meta.studio)}"></label></div>
      <div class="pdf-row"><label>Tutor<input id="pdfTutor" value="${esc(meta.tutor)}"></label><label>Date<input id="pdfDate" value="${esc(meta.date)}"></label></div>
      <label>Short description<textarea id="pdfDesc" rows="3">${esc(meta.desc)}</textarea></label>
    </div>
    <h4>Paper</h4>
    <div class="pdf-row"><label>Paper size<select id="pdfPaper"><option value="A3">A3 landscape</option><option value="A4">A4 landscape</option><option value="A1">A1 landscape</option></select></label>
    <label>Colours<select id="pdfCol"><option value="c">Colour</option><option value="g">Greyscale-friendly (letters on the legend)</option></select></label></div>
    <h4>Include</h4>
    <div class="pdf-tools"><button type="button" id="pdfAll">Select all</button><button type="button" id="pdfNone">Clear</button></div>
    ${secHtml}
  </div>
  <div class="pdf-foot"><span class="pdf-n" id="pdfN" aria-live="polite"></span><div class="btns"><button id="pdfNo" type="button">Cancel</button><button id="pdfGo" type="button" class="primary">Create PDF</button></div></div>`;
  L.openDlg(html,()=>{
    const $=id=>document.getElementById(id);
    const secs=[...dlgEl.querySelectorAll("input[data-sec]")], lvs=[...dlgEl.querySelectorAll("input[data-lv]")];
    const selection=()=>{ const sel=new Set(secs.filter(c=>c.checked).map(c=>c.dataset.sec)); const floors=sel.has("floors")?lvs.filter(c=>c.checked).map(c=>c.dataset.lv):[]; if(sel.has("floors")&&!lvs.length) sel.delete("floors"); sel.floors=floors; return sel; };
    const upd=()=>{ const s=selection(); const n=estimatePages(F,s); $("pdfN").textContent=s.size?"About "+n+(n===1?" page":" pages"):"Nothing chosen yet"; $("pdfGo").disabled=!s.size||(!s.floors.length&&s.size===1&&s.has("floors")); };
    secs.forEach(c=>c.onchange=()=>{ if(c.dataset.sec==="floors") lvs.forEach(l=>l.checked=c.checked); upd(); });
    lvs.forEach(c=>c.onchange=()=>{ const f=secs.find(s=>s.dataset.sec==="floors"); if(f) f.checked=lvs.some(l=>l.checked); upd(); });
    $("pdfAll").onclick=()=>{secs.concat(lvs).forEach(c=>c.checked=true); upd();};
    $("pdfNone").onclick=()=>{secs.concat(lvs).forEach(c=>c.checked=false); upd();};
    $("pdfPaper").onchange=upd; upd();
    dlgEl.oncancel=e=>{ if(busy) e.preventDefault(); };
    dlgEl.addEventListener("close",()=>{closeCls(); dlgEl.oncancel=null;},{once:true});
    $("pdfNo").onclick=()=>{ if(!busy) L.closeDlg(); };
    $("pdfGo").onclick=async()=>{
      if(busy) return; const sel=selection(); if(!sel.size) return;
      const m={title:$("pdfTitle").value.trim()||(L.plan&&L.plan.name)||"Project",subtitle:$("pdfSub").value.trim(),student:$("pdfStu").value.trim(),studio:$("pdfStudio").value.trim(),tutor:$("pdfTutor").value.trim(),date:$("pdfDate").value.trim()||isoToday(),desc:$("pdfDesc").value.trim()};
      saveMeta(m);
      const opt={meta:m,paper:$("pdfPaper").value,grey:$("pdfCol").value==="g",sel,floors:sel.floors};
      busy=true; const btns=[...dlgEl.querySelectorAll("button,input,select,textarea")]; btns.forEach(b=>b.disabled=true);
      const n=$("pdfN"); n.textContent="Getting ready…";
      try{
        const res=await build(opt,t=>{n.textContent=t;});
        n.textContent="Saving…";
        const name=slug(m.title)+"-"+slug(m.date)+".pdf";
        const ok=await L.saveFile(name,res.blob,"application/pdf");
        L.setStatus(ok?"PDF created":"PDF ready (not saved)",ok?"ok":"");
        busy=false; L.closeDlg();
      }catch(e){
        try{console.error(e);}catch(_){}
        busy=false; btns.forEach(b=>b.disabled=false); upd();
        n.textContent="Something went wrong making the PDF. Try again, or clear some boxes."; L.setStatus("PDF failed","dirty");
      }
    };
  });
}

/* ---------- toolbar button ---------- */
function mount(){
  const bar=document.getElementById("pluginBar"); if(!bar||document.getElementById("pdfBtn")) return;
  const b=document.createElement("button"); b.id="pdfBtn"; b.type="button"; b.textContent="Export PDF"; b.title="Make a presentation PDF of your plan";
  b.onclick=openPdfDialog; bar.appendChild(b);
}
mount();
})();
