/* module: site — Site tools panel: site image + scale, plot tracing, street edges + setbacks (buildable limit), TER / SER check.
   No network, no AI. The numbers come from LIM.siteArea / buildableInfo / chargeableArea / footprintArea (core). */
(function(){
"use strict";
const LIM=window.LIM; if(!LIM||!LIM.hooks) return;
const esc=LIM.esc, fmt=LIM.fmt, ui=LIM.ui;
const svg=document.getElementById("plan");
if(!svg) return;

// ---------- styles (tokens in light + both dark blocks) ----------
const st=document.createElement("style");
st.textContent=`
:root{--st-street:#b8651b;--st-limit:#6d3fa5;--st-bar:#2f7d4f;--st-bar-bg:rgba(60,80,65,.14)}
@media (prefers-color-scheme:dark){:root:not([data-theme="light"]){--st-street:#f0a35e;--st-limit:#c4a1ee;--st-bar:#7cc495;--st-bar-bg:rgba(200,220,205,.16)}}
:root[data-theme="dark"]{--st-street:#f0a35e;--st-limit:#c4a1ee;--st-bar:#7cc495;--st-bar-bg:rgba(200,220,205,.16)}
.st-panel{display:flex;flex-direction:column;gap:8px;margin-bottom:6px}
.st-panel details{border:1px solid var(--line);border-radius:10px;background:var(--sheet)}
.st-panel summary{cursor:pointer;padding:7px 10px;font-weight:600;font-size:.88rem;list-style:none;display:flex;justify-content:space-between;gap:8px}
.st-panel summary::-webkit-details-marker{display:none}
.st-panel summary::after{content:"";width:7px;height:7px;border-right:2px solid var(--muted);border-bottom:2px solid var(--muted);transform:rotate(45deg);margin-top:5px;transition:transform .15s}
.st-panel details[open]>summary::after{transform:rotate(-135deg);margin-top:8px}
@media (prefers-reduced-motion:reduce){.st-panel summary::after{transition:none}}
.st-body{padding:2px 10px 10px;display:flex;flex-direction:column;gap:7px;font-size:.84rem;line-height:1.4}
.st-body p{margin:0;color:var(--muted)}
.st-row{display:flex;gap:6px;flex-wrap:wrap;align-items:center}
.st-row button,.st-btn{padding:5px 10px;font-size:.84rem}
.st-btn{display:inline-block;background:var(--panel);border:1px solid var(--line);border-radius:8px;cursor:pointer;color:var(--ink);text-transform:none;letter-spacing:0;font-weight:400}
.insp label.st-btn{flex-direction:row;font-size:.84rem;text-transform:none;letter-spacing:0;font-weight:400;color:var(--ink)}
.st-btn:hover{border-color:var(--accent)}
.st-btn:focus-within{outline:2px solid var(--sel);outline-offset:1px}
.st-two{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.st-big{font-family:var(--mono);font-size:.95rem;color:var(--ink)}
.st-bar{height:8px;border-radius:5px;background:var(--st-bar-bg);overflow:hidden}
.st-bar i{display:block;height:100%;background:var(--st-bar);border-radius:5px}
.st-bar.over i{background:var(--warn)}
.st-note{font-size:.76rem;color:var(--muted)}
.st-warn{color:var(--warn);font-weight:600}
.st-ok{color:var(--ok);font-weight:600}
.st-mode{border:1px dashed var(--accent);border-radius:8px;padding:6px 8px;color:var(--ink);background:var(--panel)}
.st-list{margin:0;padding-left:18px;color:var(--warn)}
.st-list button{padding:1px 7px;font-size:.76rem;margin-left:4px}
#plan.st-cross{cursor:crosshair}
.st-vh{cursor:grab}
`;
document.head.appendChild(st);

// ---------- state ----------
let mode=null;                 // null | "trace" | "street" | "scale" | "move"
let draft={}, lastFocus=null;  // text typed into panel boxes but not yet applied (kept across re-renders)
let pts=[];                    // points of the current mode (trace: plot corners; scale: two image points)
let cursor=null;               // last mouse position in metres (trace rubber band)
let lastAdd=null;              // {t,x,y} of the last traced point (double-click detection)
let msg="";                    // short feedback line in the panel
let opened={img:true,plot:true,sb:true,rules:true};
let fileBusy=false;

const isSiteLevel=()=>LIM.levelOf(ui.level)?.kind==="site";
const onSite=()=>ui.view==="plan"&&isSiteLevel()&&!ui.tour;
const site=()=>LIM.plan.site;
function setMode(m){ draft={}; mode=m; pts=[]; cursor=null; lastAdd=null; svg.classList.toggle("st-cross",!!m); LIM.schedule(); }
function world(e){ const r=svg.getBoundingClientRect(), v=svg.viewBox.baseVal, k=r.width/(v.width||1); return [v.x+(e.clientX-r.left)/k, v.y+(e.clientY-r.top)/k]; }
const ppmNow=()=>{ const r=svg.getBoundingClientRect(), v=svg.viewBox.baseVal; return r.width/(v.width||1); };
const r2=v=>Math.round(v*100)/100;

// ---------- site image ----------
const OK_TYPES={"image/png":1,"image/jpeg":1,"image/webp":1};
function readImage(file){
  return new Promise((res,rej)=>{
    const fr=new FileReader(); fr.onerror=()=>rej(new Error("read")); fr.onload=()=>{
      const im=new Image(); im.onerror=()=>rej(new Error("decode")); im.onload=()=>{
        let W=im.naturalWidth,H=im.naturalHeight; if(!W||!H) return rej(new Error("size"));
        const k=Math.min(1,2000/Math.max(W,H)); let w=Math.max(1,Math.round(W*k)), h=Math.max(1,Math.round(H*k)), q=0.8, out="";
        for(let tries=0;tries<6;tries++){
          const c=document.createElement("canvas"); c.width=w; c.height=h; const x=c.getContext("2d");
          x.fillStyle="#ffffff"; x.fillRect(0,0,w,h); x.drawImage(im,0,0,w,h);
          out=c.toDataURL("image/jpeg",q);
          if(out.length<1500000) break;
          q=Math.max(0.5,q-0.1); w=Math.round(w*0.8); h=Math.round(h*0.8);
        }
        if(!/^data:image\/jpeg;base64,/.test(out)||out.length>4000000) return rej(new Error("big"));
        res({src:out,aspect:W/H});
      }; im.src=String(fr.result);
    }; fr.readAsDataURL(file);
  });
}
async function addImage(file){
  if(!file||fileBusy) return;
  const okExt=/\.(png|jpe?g|webp)$/i.test(file.name||"");
  if(!OK_TYPES[file.type]&&!(file.type===""&&okExt)){ msg="Please choose a PNG, JPG or WebP picture."; LIM.schedule(); return; }
  if(file.size>40*1024*1024){ msg="That picture is too big. Try one under 40 MB."; LIM.schedule(); return; }
  fileBusy=true; msg="Loading picture..."; LIM.schedule();
  try{
    const r=await readImage(file); LIM.pushHist();
    const old=site().image; let w=old?old.w:120, h=w/r.aspect, cx,cy;
    if(old){cx=old.x+old.w/2;cy=old.y+old.h/2;} else { const v=svg.viewBox.baseVal; cx=v.x+v.width/2; cy=v.y+v.height/2; }
    site().image={src:r.src,x:r2(cx-w/2),y:r2(cy-h/2),w:r2(w),h:r2(h),opacity:old?old.opacity:0.6};
    delete ui.views[ui.level];
    msg="Picture added. Next, set its scale."; LIM.touched();
    setMode("scale");
  }catch(e){ msg="That picture could not be read. Try another file."; LIM.schedule(); }
  fileBusy=false;
}
function applyScale(real){
  const im=site().image; if(!im||pts.length<2) return;
  const d=Math.hypot(pts[1][0]-pts[0][0],pts[1][1]-pts[0][1]);
  if(!(real>0)||!(d>1e-6)){ msg="Type a distance above 0 metres."; LIM.schedule(); return; }
  const f=real/d; if(f>1000||f<0.001){ msg="That distance is far off the picture. Check the number."; LIM.schedule(); return; }
  LIM.pushHist(); const [px,py]=pts[0];
  im.x=r2(px+(im.x-px)*f); im.y=r2(py+(im.y-py)*f); im.w=r2(Math.min(20000,im.w*f)); im.h=r2(Math.min(20000,im.h*f));
  msg="Scale set. The picture now measures "+fmt(im.w)+" x "+fmt(im.h)+" m.";
  delete ui.views[ui.level]; draft={}; mode=null; pts=[]; svg.classList.remove("st-cross"); LIM.touched();
}

// ---------- plot ----------
function closeTrace(){
  if(pts.length<3){ msg="A plot needs at least 3 corners."; LIM.schedule(); return; }
  LIM.pushHist(); const s=site(); s.outline=pts.map(p=>[r2(p[0]),r2(p[1])]); s.setback.streetEdges=[];
  msg="Plot drawn."; mode=null; pts=[]; cursor=null; svg.classList.remove("st-cross"); LIM.touched();
}
function edgeAt(w){ // nearest plot edge within 10 screen px
  const o=site().outline, n=o.length, lim=10/ppmNow(); let best=-1,bd=lim;
  for(let i=0;i<n;i++){ const a=o[i],b=o[(i+1)%n],dx=b[0]-a[0],dy=b[1]-a[1],l=dx*dx+dy*dy; let t=l?((w[0]-a[0])*dx+(w[1]-a[1])*dy)/l:0; t=Math.max(0,Math.min(1,t));
    const d=Math.hypot(w[0]-a[0]-t*dx,w[1]-a[1]-t*dy); if(d<bd){bd=d;best=i;} }
  return best;
}
function toggleStreet(i){
  LIM.pushHist(); const se=site().setback.streetEdges, k=se.indexOf(i); if(k>=0) se.splice(k,1); else se.push(i);
  LIM.touched();
}
function modeClick(w){
  if(mode==="trace"){
    const now=Date.now();
    if(pts.length>=3&&Math.hypot(w[0]-pts[0][0],w[1]-pts[0][1])*ppmNow()<10) return closeTrace();
    if(lastAdd&&now-lastAdd.t<450&&Math.hypot(w[0]-lastAdd.x,w[1]-lastAdd.y)*ppmNow()<8) return closeTrace(); // double-click
    pts.push(w); lastAdd={t:now,x:w[0],y:w[1]}; LIM.schedule();
  } else if(mode==="street"){
    const i=edgeAt(w); if(i>=0) toggleStreet(i);
  } else if(mode==="scale"){
    if(!site().image) return;
    if(pts.length>=2) pts=[]; pts.push(w); LIM.schedule();
  }
}

// ---------- pointer handling (capture phase: runs before the app's own handlers) ----------
let md=null, vd=null;
svg.addEventListener("pointerdown",e=>{
  if(e.button!==0||!onSite()) return;
  const h=!mode&&e.target.closest&&e.target.closest("[data-sv]");
  if(h){ e.stopPropagation(); e.preventDefault(); svg.setPointerCapture(e.pointerId); vd={i:+h.getAttribute("data-sv"),moved:false}; return; }
  if(!mode) return;
  e.stopPropagation(); e.preventDefault(); svg.setPointerCapture(e.pointerId);
  const v=LIM.ui.views[ui.level]; const im=mode==='move'&&site().image; md={sx:e.clientX,sy:e.clientY,cx:v?v.cx:0,cy:v?v.cy:0,moved:false,im:im?{x:im.x,y:im.y}:null};
},true);
svg.addEventListener("pointermove",e=>{
  if(vd){ e.stopPropagation(); const o=site().outline; if(!o[vd.i]) return; const w=world(e);
    if(!vd.moved){ LIM.pushHist(); vd.moved=true; }
    o[vd.i]=[r2(w[0]),r2(w[1])]; LIM.schedule(); return; }
  if(md&&md.im){ e.stopPropagation(); const im=site().image; if(!im) return; const k=ppmNow(), dx=(e.clientX-md.sx)/k, dy=(e.clientY-md.sy)/k;
    if(!md.moved){ if(Math.abs(dx)+Math.abs(dy)<2/k) return; LIM.pushHist(); md.moved=true; }
    im.x=r2(md.im.x+dx); im.y=r2(md.im.y+dy); const el=svg.querySelector("image"); if(el){ el.setAttribute("x",im.x); el.setAttribute("y",im.y); } return; }
  if(md){ e.stopPropagation(); const dx=e.clientX-md.sx, dy=e.clientY-md.sy;
    if(md.moved||Math.abs(dx)+Math.abs(dy)>4){ md.moved=true; const v=ui.views[ui.level]; if(v){ v.cx=md.cx-dx/v.ppm; v.cy=md.cy-dy/v.ppm; LIM.schedule(); } } return; }
  if(mode==="trace"&&pts.length&&onSite()){ cursor=world(e); const l=document.getElementById("stRub"); if(l){ l.setAttribute("x2",cursor[0]); l.setAttribute("y2",cursor[1]); } }
},true);
function up(e){
  if(vd){ e.stopPropagation(); const m=vd.moved; vd=null; if(m) LIM.touched(); return; }
  if(md){ e.stopPropagation(); const m=md.moved, mv=!!md.im; md=null; if(mv){ if(m) LIM.touched(); } else if(!m) modeClick(world(e)); }
}
svg.addEventListener("pointerup",up,true);
svg.addEventListener("pointercancel",e=>{ if(vd||md){ e.stopPropagation(); vd=null; md=null; } },true);
window.addEventListener("keydown",e=>{
  if(e.key==="Escape"&&mode){ e.preventDefault(); e.stopPropagation(); msg=""; setMode(null); return; }
  if(mode&&/^(Delete|Backspace|\+|=)$/.test(e.key)&&!/^(INPUT|SELECT|TEXTAREA)$/.test((e.target&&e.target.tagName)||"")){ e.stopPropagation(); return; } // in a drawing or move mode, Delete and + do nothing to the plan
  if(mode==="move"&&site().image&&/^Arrow(Left|Right|Up|Down)$/.test(e.key)&&!/^(INPUT|SELECT|TEXTAREA)$/.test((e.target&&e.target.tagName)||"")){
    e.preventDefault(); e.stopPropagation(); const im=site().image, d=e.shiftKey?5:0.5; LIM.pushHist();
    if(e.key==="ArrowLeft") im.x=r2(im.x-d); else if(e.key==="ArrowRight") im.x=r2(im.x+d); else if(e.key==="ArrowUp") im.y=r2(im.y-d); else im.y=r2(im.y+d);
    LIM.touched(); return; }
},true);

// ---------- drawing on the plan ----------
LIM.hooks.overlay.push((lvl,b)=>{
  if(!lvl||lvl.kind!=="site"||ui.tour) return ""; // also drawn in print (street edges, buildable limit); editing aids are screen-only
  const PR=b.print, cs="var(--st-street,#b8651b)", cl="var(--st-limit,#6d3fa5)"; // fallbacks: print tokens come from the light :root only
  const p=1/b.ppm, S=site(), o=S.outline, n=o.length; let s="";
  const halo=`paint-order:stroke;stroke:var(--halo-sheet);stroke-width:${3*p}px;stroke-linejoin:round`;
  if(n>=3){
    const se=new Set(S.setback.streetEdges);
    for(let i=0;i<n;i++){ const a=o[i],c=o[(i+1)%n]; const isS=se.has(i);
      if(isS) s+=`<line x1="${a[0]}" y1="${a[1]}" x2="${c[0]}" y2="${c[1]}" stroke="${cs}" stroke-width="${5*p}" stroke-linecap="round" pointer-events="none"/>`;
      else if(mode==="street"&&!PR) s+=`<line x1="${a[0]}" y1="${a[1]}" x2="${c[0]}" y2="${c[1]}" stroke="var(--plot-line)" stroke-width="${3*p}" opacity=".45" pointer-events="none"/>`;
      if(isS){ const mx=(a[0]+c[0])/2,my=(a[1]+c[1])/2; s+=`<text x="${mx}" y="${my-8*p}" font-size="${11*p}" text-anchor="middle" style="fill:${cs};font-family:var(--body);font-weight:700;${halo}" pointer-events="none">Street</text>`; }
    }
    const bi=LIM.buildableInfo();
    if(bi.poly){
      s+=`<polygon points="${bi.poly.map(q=>q.join(",")).join(" ")}" fill="none" stroke="${cl}" stroke-width="${2*p}" stroke-dasharray="${8*p} ${5*p}" pointer-events="none"/>`;
      let top=bi.poly[0]; for(const q of bi.poly) if(q[1]<top[1]||(q[1]===top[1]&&q[0]<top[0])) top=q;
      s+=`<text x="${top[0]+6*p}" y="${top[1]+15*p}" font-size="${11*p}" style="fill:${cl};font-family:var(--body);font-weight:700;${halo}" pointer-events="none">Buildable limit</text>`;
    }
    if(!mode&&!PR) for(let i=0;i<n;i++) s+=`<circle class="st-vh" data-sv="${i}" cx="${o[i][0]}" cy="${o[i][1]}" r="${6*p}" fill="var(--sheet)" stroke="var(--plot-line)" stroke-width="${2*p}"/>`;
  }
  if(PR) return s;
  if(mode==="trace"&&pts.length){
    s+=`<polyline points="${pts.map(q=>q.join(",")).join(" ")}" fill="none" stroke="var(--plot-line)" stroke-width="${2*p}" pointer-events="none"/>`;
    const last=pts[pts.length-1], cu=cursor||last;
    s+=`<line id="stRub" x1="${last[0]}" y1="${last[1]}" x2="${cu[0]}" y2="${cu[1]}" stroke="var(--plot-line)" stroke-width="${1.5*p}" stroke-dasharray="${5*p} ${4*p}" pointer-events="none"/>`;
    pts.forEach((q,i)=>{ s+=`<circle cx="${q[0]}" cy="${q[1]}" r="${(i===0&&pts.length>=3?7:4)*p}" fill="${i===0?"var(--plot-line)":"var(--sheet)"}" stroke="var(--plot-line)" stroke-width="${1.5*p}" pointer-events="none"/>`; });
  }
  if(mode==="scale"){
    pts.forEach((q,i)=>{ s+=`<circle cx="${q[0]}" cy="${q[1]}" r="${5*p}" fill="var(--st-street)" stroke="var(--sheet)" stroke-width="${1.5*p}" pointer-events="none"/><text x="${q[0]+8*p}" y="${q[1]-8*p}" font-size="${12*p}" style="fill:var(--st-street);font-family:var(--body);font-weight:700;${halo}" pointer-events="none">${i+1}</text>`; });
    if(pts.length===2) s+=`<line x1="${pts[0][0]}" y1="${pts[0][1]}" x2="${pts[1][0]}" y2="${pts[1][1]}" stroke="${cs}" stroke-width="${2*p}" pointer-events="none"/>`;
  }
  return s;
});

// ---------- the Site tools panel (top of the inspector when nothing is selected) ----------
function segX(a,b,c,d){ const rx=b[0]-a[0],ry=b[1]-a[1],sx=d[0]-c[0],sy=d[1]-c[1],den=rx*sy-ry*sx; if(Math.abs(den)<1e-12) return false;
  const t=((c[0]-a[0])*sy-(c[1]-a[1])*sx)/den,u=((c[0]-a[0])*ry-(c[1]-a[1])*rx)/den; return t>1e-6&&t<1-1e-6&&u>1e-6&&u<1-1e-6; }
function nearEdge(q,poly){ for(let i=0;i<poly.length;i++){ const a=poly[i],b=poly[(i+1)%poly.length],dx=b[0]-a[0],dy=b[1]-a[1],l=dx*dx+dy*dy; let t=l?((q[0]-a[0])*dx+(q[1]-a[1])*dy)/l:0; t=Math.max(0,Math.min(1,t)); if(Math.hypot(q[0]-a[0]-t*dx,q[1]-a[1]-t*dy)<0.01) return true; } return false; }
function sticksOut(ring,poly){ // does a piece outline leave the buildable polygon?
  for(const q of ring) if(!LIM.ptIn(q[0],q[1],poly)&&!nearEdge(q,poly)) return true;
  for(let i=0;i<ring.length;i++) for(let j=0;j<poly.length;j++) if(segX(ring[i],ring[(i+1)%ring.length],poly[j],poly[(j+1)%poly.length])) return true;
  return false;
}
// only building footprints are checked (land uses may sit in the setback); the real outline is used, so L, U, round and rotated shapes work
function crossing(poly){
  if(!poly) return [];
  return LIM.siteFootprints().filter(i=>{ try{ return sticksOut(LIM.outline(i).outer,poly); }catch(e){ return false; } });
}
function section(key,title,body){ return `<details data-sec="${key}"${opened[key]?" open":""}><summary>${title}</summary><div class="st-body">${body}</div></details>`; }
const numVal=v=>v==null?"":String(Math.round(v*1000)/1000);
function bar(label,cur,allowed,unit,ratio){
  const over=allowed>0&&cur>allowed+0.005, pct=allowed>0?Math.min(100,cur/allowed*100):0;
  return `<div class="st-note">${label}: <b class="st-big">${fmt(cur)}</b> of ${fmt(allowed)} ${unit} (${ratio})</div><div class="st-bar${over?" over":""}"><i style="width:${pct.toFixed(1)}%"></i></div>`;
}
function build(el){
  const S=site(), A=LIM.siteArea(), n=S.outline.length, im=S.image;
  const fileBtn=(t)=>`<label class="st-btn"><span>${t}</span><input id="stFile" type="file" accept="image/png,image/jpeg,image/webp" hidden></label>`;
  // image
  let b=`<p>Put a map or aerial picture under the plot, then trace over it.</p>`;
  if(!im) b+=`<div class="st-row">${fileBtn("Add site image")}</div>`;
  else b+=`<label class="st-note">Picture strength <input id="stOp" type="range" min="0.1" max="1" step="0.05" value="${im.opacity}"></label>
    <div class="st-row"><button id="stScale"${mode==="scale"?` aria-pressed="true"`:""}>Set scale</button><button id="stMove"${mode==="move"?` aria-pressed="true"`:""}>${mode==="move"?"Done moving":"Move image"}</button>${fileBtn("Replace")}<button id="stImgDel" class="danger">Remove</button></div>
    <div class="st-note">Picture size: ${fmt(im.w)} x ${fmt(im.h)} m</div>`;
  if(mode==="scale"){
    if(pts.length<2) b+=`<div class="st-mode">${pts.length?"Now click the second point.":"Click the first point on the picture, then a second point you know the distance between."}</div>`;
    else b+=`<div class="st-mode"><label class="st-note">Real distance between the two points (m)<input id="stDist" type="number" min="0.1" step="any" placeholder="e.g. 50"></label><div class="st-row" style="margin-top:6px"><button id="stDistOk" class="primary">Apply scale</button><button id="stCancel">Cancel</button></div></div>`;
    if(pts.length<2) b+=`<div class="st-row"><button id="stCancel">Cancel</button></div>`;
  }
  if(mode==="move") b+=`<div class="st-mode">Drag the picture to line it up with your plot. Arrow keys nudge it 0.5 m (Shift: 5 m). Esc finishes.</div>`;
  let html=section("img","Site image",b);
  // plot
  b=n>=3?`<div>Plot area: <b class="st-big">${fmt(A)} m²</b></div><p>Drag the round handles to move a corner.</p>`:`<p>No plot yet. Click its corners on the plan.</p>`;
  if(mode==="trace") b+=`<div class="st-mode">Click each corner of the plot (${pts.length} so far). Double-click or click the first point to finish. Esc cancels.</div><div class="st-row"><button id="stClose"${pts.length<3?" disabled":""} class="primary">Finish plot</button><button id="stCancel">Cancel</button></div>`;
  else b+=`<div class="st-row"><button id="stTrace" class="primary">${n>=3?"Redraw plot":"Draw plot"}</button></div>${n>=3?`<div class="st-note">Redrawing clears the street edges you marked.</div>`:""}`;
  html+=section("plot","Plot",b);
  // setbacks
  if(n>=3){
    const bi=LIM.buildableInfo(), sb=S.setback, ns=sb.streetEdges.length;
    b=`<div class="st-two"><label class="st-note">Street side (m)<input id="stSbS" type="number" min="0" max="200" step="0.5" value="${numVal(sb.street)}"></label><label class="st-note">Neighbours (m)<input id="stSbN" type="number" min="0" max="200" step="0.5" value="${numVal(sb.neighbour)}"></label></div>
      <div class="st-row"><button id="stStreet"${mode==="street"?` aria-pressed="true"`:""}>${mode==="street"?"Done marking":"Mark street edges"}</button><span class="st-note">${ns?ns+" street edge"+(ns>1?"s":"")+" marked":"No street edge marked: every side uses the neighbour distance"}</span></div>`;
    if(mode==="street") b+=`<div class="st-mode">Click a plot edge to mark it as the street side. Click it again to unmark. Esc finishes.</div>`;
    if(bi.poly){ b+=`<div>Buildable area: <b class="st-big">${fmt(bi.area)} m²</b></div>`;
      const cr=crossing(bi.poly);
      if(cr.length) b+=`<div class="st-warn">Reaches into the setback:</div><ul class="st-list">${cr.slice(0,6).map(i=>`<li>${esc(i.name)} <button data-pick="${esc(i.id)}">Show</button></li>`).join("")}${cr.length>6?`<li>and ${cr.length-6} more</li>`:""}</ul>`;
    } else b+=`<div class="st-warn">${esc(bi.warn||"The buildable limit cannot be drawn.")}</div>`;
    html+=section("sb","Setbacks",b);
  }
  // rules
  if(n>=3){
    const R=S.rules, bi0=LIM.chargeableArea(), fp=LIM.footprintArea();
    b=`<p>TER is total floor area divided by plot area. SER is the ground footprint divided by plot area.</p>
      <div class="st-two"><label class="st-note">TER (floor area)<input id="stTer" type="number" min="0" max="100" step="0.05" placeholder="e.g. 2.0" value="${numVal(R.ter)}"></label><label class="st-note">SER (footprint)<input id="stSer" type="number" min="0" max="1" step="0.01" placeholder="e.g. 0.4" value="${numVal(R.ser)}"></label></div>
      <div class="st-note">Plot area ${fmt(A)} m². Floor area now ${fmt(bi0)} m² (TER ${(bi0/A).toFixed(2)}). Footprint now ${fmt(fp)} m² (SER ${(fp/A).toFixed(2)}).</div>`;
    if(R.ter!=null&&R.ter>0){ const al=R.ter*A, rem=al-bi0;
      b+=bar("Floor area",bi0,al,"m²","TER "+R.ter)+`<div class="${rem<-0.005?"st-warn":"st-ok"}">${rem<-0.005?`Over the TER limit by ${fmt(-rem)} m².`:rem<10?"You are right at the TER limit.":`You can still add about ${fmt(Math.round(rem/10)*10)} m² of floor area.`}</div>`; }
    if(R.ser!=null&&R.ser>0){ const al=R.ser*A, rem=al-fp;
      b+=bar("Footprint",fp,al,"m²","SER "+R.ser)+`<div class="${rem<-0.005?"st-warn":"st-ok"}">${rem<-0.005?`Over the SER limit by ${fmt(-rem)} m².`:rem<10?"You are right at the SER limit.":`You can still add about ${fmt(Math.round(rem/10)*10)} m² of footprint.`}</div>`; }
    b+=`<div class="st-note">Underground levels are not counted. Check your local regulations for the real limits.</div>`;
    html+=section("rules","Floor area (TER) and footprint (SER)",b);
  }
  const box=document.createElement("div"); box.className="st-panel"; box.id="stPanel";
  box.innerHTML=`<div class="st-row"><b>Site tools</b><button class="helpq" data-help="site" aria-label="Help: site tools">?</button></div><div class="st-note" role="status" aria-live="polite">${esc(msg)}</div>`+html;
  el.insertBefore(box,el.firstChild);
  wire(box);
}
function wire(box){
  const $=id=>box.querySelector("#"+id), on=(id,ev,fn)=>{const x=$(id); if(x) x.addEventListener(ev,fn);};
  for(const d of box.querySelectorAll("details[data-sec]")) d.addEventListener("toggle",()=>{opened[d.getAttribute("data-sec")]=d.open;});
  on("stFile","change",e=>{ const f=e.target.files&&e.target.files[0]; e.target.value=""; addImage(f); });
  let opDrag=false;
  on("stOp","input",e=>{ const im=site().image; if(!im) return; if(!opDrag){LIM.pushHist();opDrag=true;} im.opacity=Math.max(0.1,Math.min(1,+e.target.value||0.6)); const el=svg.querySelector("image"); if(el) el.setAttribute("opacity",im.opacity); });
  on("stOp","change",()=>{ opDrag=false; LIM.touched(); });
  on("stMove","click",()=>{ msg=""; setMode(mode==="move"?null:"move"); });
  on("stScale","click",()=>{ msg=""; setMode(mode==="scale"?null:"scale"); });
  on("stImgDel","click",()=>LIM.confirmBox("Remove the site image?","The plot and everything else stays. Undo brings the picture back.",()=>{ LIM.pushHist(); site().image=null; msg="Picture removed."; if(mode==="scale"){mode=null;pts=[];svg.classList.remove("st-cross");} LIM.touched(); }));
  on("stCancel","click",()=>{ msg=""; setMode(null); });
  on("stTrace","click",()=>{ msg=""; setMode("trace"); });
  on("stClose","click",closeTrace);
  on("stStreet","click",()=>{ msg=""; setMode(mode==="street"?null:"street"); });
  on("stDistOk","click",()=>applyScale(+($("stDist").value)));
  on("stDist","keydown",e=>{ if(e.key==="Enter"){e.preventDefault(); applyScale(+e.target.value);} });
  const num=(id,fn)=>on(id,"change",e=>{ delete draft[id]; const raw=e.target.value.trim(); LIM.pushHist(); fn(raw===""?null:Number(raw)); LIM.touched(); });
  num("stSbS",v=>{site().setback.street=v!=null&&isFinite(v)?Math.max(0,Math.min(200,v)):5;});
  num("stSbN",v=>{site().setback.neighbour=v!=null&&isFinite(v)?Math.max(0,Math.min(200,v)):3;});
  num("stTer",v=>{site().rules.ter=v!=null&&isFinite(v)&&v>0?Math.min(100,v):null;});
  num("stSer",v=>{ let q=v!=null&&isFinite(v)&&v>0?v:null; if(q!=null&&q>1) q=q/100; site().rules.ser=q!=null?Math.min(1,q):null; }); // 40 means 40%
  for(const x of box.querySelectorAll("input[type=number]")){
    x.addEventListener("input",()=>{ draft[x.id]=x.value; });
    x.addEventListener("focus",()=>{ lastFocus=x.id; });
    if(draft[x.id]!==undefined) x.value=draft[x.id];
  }
  if(lastFocus&&draft[lastFocus]!==undefined){ const f=$(lastFocus); if(f){ f.focus(); try{ const L=f.value.length; f.setSelectionRange(L,L); }catch(e){} } }
  for(const bt of box.querySelectorAll("[data-pick]")) bt.addEventListener("click",()=>{ ui.sel=bt.getAttribute("data-pick"); LIM.schedule(); });
}
LIM.hooks.inspector.push((sel,el)=>{ if(sel||!onSite()||ui.selSet.length>1) return; build(el); });

// ---------- toolbar button: jump to the panel ----------
const bar0=document.getElementById("pluginBar");
if(bar0){
  const btn=document.createElement("button"); btn.id="siteToolsBtn"; btn.textContent="Site tools"; btn.title="Site image, plot, setbacks and floor-area rules"; btn.hidden=true;
  btn.addEventListener("click",()=>{ if(ui.view!=="plan") LIM.setView("plan"); ui.sel=null; opened.img=opened.plot=opened.sb=opened.rules=true; LIM.schedule();
    setTimeout(()=>{ const p=document.getElementById("stPanel"); if(p) p.scrollIntoView({block:"start",behavior:"auto"}); },80); });
  bar0.appendChild(btn);
  LIM.hooks.afterRender.push(()=>{ btn.hidden=!(isSiteLevel()&&!ui.tour);
    if(mode&&!onSite()){ mode=null; pts=[]; svg.classList.remove("st-cross"); } });
}
})();
