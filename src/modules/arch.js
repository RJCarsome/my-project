/* module: arch — site elements (parking, roads, landscape, utilities) + indicative "Brief check" rules of thumb.
   No AI, no network. All rules are built-in and clearly labelled as indicative. */
(function(){
"use strict";
const LIM=window.LIM; if(!LIM||!LIM.hooks) return;
const esc=LIM.esc, fmt=LIM.fmt;

// ---------- programme codes ----------
const NEWPROG={PK:{name:"Parking",c:"#b9bcc4"},RD:{name:"Roads + paths",c:"#d4d0c4"},LS:{name:"Landscape elements",c:"#9fc79a"},UT:{name:"Utilities + services",c:"#c8b8d8"}};
for(const k in NEWPROG) if(!LIM.PROG[k]) LIM.PROG[k]=NEWPROG[k];

// ---------- styles (tokens defined for light + both dark blocks) ----------
const st=document.createElement("style");
st.textContent=`
:root{--ar-need:#b5473a;--ar-rec:#8a6a1c;--ar-chk:#1c5fa8;--ar-needbg:rgba(181,71,58,.12);--ar-recbg:rgba(138,106,28,.14);--ar-chkbg:rgba(28,95,168,.12)}
@media (prefers-color-scheme:dark){:root:not([data-theme="light"]){--ar-need:#ee9488;--ar-rec:#e3c26d;--ar-chk:#8dbdf2;--ar-needbg:rgba(238,148,136,.15);--ar-recbg:rgba(227,194,109,.14);--ar-chkbg:rgba(141,189,242,.14)}}
:root[data-theme="dark"]{--ar-need:#ee9488;--ar-rec:#e3c26d;--ar-chk:#8dbdf2;--ar-needbg:rgba(238,148,136,.15);--ar-recbg:rgba(227,194,109,.14);--ar-chkbg:rgba(141,189,242,.14)}
.ar-wrap{width:min(740px,calc(94vw - 40px));max-height:min(74vh,720px);overflow:auto;padding-right:2px}
.ar-wrap:focus-visible{outline:1px solid var(--line);outline-offset:1px}
.ar-sub{color:var(--muted);font-size:.84rem;line-height:1.45;margin:0 0 10px}
.ar-gh{font-size:.72rem;text-transform:uppercase;letter-spacing:.06em;color:var(--muted);font-weight:600;margin:14px 0 6px;display:flex;gap:8px;align-items:center}
.ar-gh .sw{width:11px;height:11px;border-radius:3px;border:1px solid rgba(0,0,0,.25)}
.ar-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(205px,1fr));gap:8px}
.ar-card{border:1px solid var(--line);border-radius:10px;padding:8px;background:var(--sheet);display:flex;flex-direction:column;gap:3px;min-width:0}
.ar-card svg{width:100%;height:46px;display:block;background:var(--panel);border-radius:6px}
.ar-card b{font-size:.9rem}
.ar-card .sz{font-family:var(--mono);font-size:.74rem;color:var(--muted)}
.ar-card .ru{font-size:.76rem;color:var(--muted);line-height:1.35;flex:1}
.ar-card .pr{display:flex;gap:6px;align-items:center;margin-top:3px}
.ar-card .pr label{flex:1;min-width:0;font-size:.72rem;display:flex;flex-direction:row;align-items:center;gap:5px}
.ar-card .pr input,.ar-card .pr select{width:100%;min-width:0;padding:4px 6px}
.ar-card button{padding:4px 10px}
.ar-f{display:grid;grid-template-columns:auto 1fr auto;gap:4px 10px;align-items:start;border:1px solid var(--line);border-radius:10px;padding:8px 10px;margin-bottom:6px;background:var(--sheet)}
.ar-f .t{min-width:0;font-size:.9rem;line-height:1.4}
.ar-f .t small{display:block;color:var(--muted);font-size:.76rem;margin-top:2px;line-height:1.4}
.ar-f .a{display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end}
.ar-f .a button{padding:4px 9px;font-size:.82rem}
.ar-chip{justify-self:start;font-family:var(--mono);font-size:.68rem;padding:2px 7px;border-radius:999px;border:1px solid currentColor;white-space:nowrap;font-weight:600}
.ar-chip.need{color:var(--ar-need);background:var(--ar-needbg)}.ar-chip.rec{color:var(--ar-rec);background:var(--ar-recbg)}.ar-chip.chk{color:var(--ar-chk);background:var(--ar-chkbg)}
.ar-foot{color:var(--muted);font-size:.78rem;line-height:1.45;margin-top:10px;border-top:1px solid var(--line);padding-top:8px}
.ar-msg{background:var(--ar-recbg);border:1px solid var(--line);border-radius:8px;padding:5px 9px;font-size:.84rem;margin-bottom:8px}
.ar-ok{color:var(--ok);font-size:.9rem;padding:8px 0}
.ar-badge{display:inline-block;min-width:1.25em;margin-left:6px;padding:0 5px;border-radius:999px;background:var(--ar-need);color:var(--panel);font-size:.72rem;font-weight:700;line-height:1.5;text-align:center}
.ar-insp{border-top:1px solid var(--line);margin-top:10px;padding-top:8px;display:grid;gap:6px}
.ar-insp h4{margin:0;font-size:.72rem;text-transform:uppercase;letter-spacing:.06em;color:var(--muted)}
.ar-insp .ru{font-size:.82rem;line-height:1.4}
.ar-insp .ab{font-size:.75rem;color:var(--muted);line-height:1.4}
@media (max-width:560px){.ar-f{grid-template-columns:1fr}.ar-f .a{justify-content:flex-start}}
`;
document.head.appendChild(st);

// ---------- presets ----------
const R1=v=>Math.round(v*10)/10;
const INDIC=" Indicative: check local regulations.";
const L=(label,def,min,max)=>({label,def,min:min||2,max:max||300,step:1,read:(W)=>W});
const PRESETS=[
 // Parking
 {el:"bay",g:"Parking",prog:"PK",name:"Car bay",dim:()=>[2.5,5],rule:"Standard car bay 2.5 × 5.0 m."},
 {el:"accbay",g:"Parking",prog:"PK",name:"Accessible bay",dim:()=>[3.6,5],rule:"Accessible bay 3.6 × 5.0 m (2.4 m bay + 1.2 m transfer zone). Put it next to the entrance, on a level route."},
 {el:"row",g:"Parking",prog:"PK",name:"Parking row",dim:n=>[2.5*n,5],par:{label:"Bays",def:6,min:1,max:40,step:1,read:W=>Math.max(1,Math.round(W/2.5))},nameOf:n=>`Parking row (${n} bays)`,rule:"Row of car bays, each 2.5 m wide × 5.0 m deep."},
 {el:"ev",g:"Parking",prog:"PK",name:"EV charging bay",dim:()=>[2.5,5],rule:"EV charging bay 2.5 × 5.0 m plus a charger post. Many guides suggest about 1 in 10 bays, with ducting ready for more."},
 {el:"moto",g:"Parking",prog:"PK",name:"Motorcycle bay",dim:()=>[1,2.2],rule:"Motorcycle bay 1.0 × 2.2 m."},
 {el:"bike",g:"Parking",prog:"PK",name:"Bike rack",dim:n=>[0.6*n,2],par:{label:"Bikes",def:10,min:1,max:60,step:1,read:W=>Math.max(1,Math.round(W/0.6))},nameOf:n=>`Bike rack (${n} bikes)`,rule:"About 0.6 m per bike, 2.0 m deep. Put it near the entrance, in view and under cover if you can."},
 {el:"dropoff",g:"Parking",prog:"PK",name:"Drop-off / van bay",dim:()=>[3.5,8],rule:"Drop-off or van loading bay 3.5 × 8.0 m, close to the door."},
 {el:"loading",g:"Parking",prog:"PK",name:"Lorry loading bay",dim:()=>[4,12],rule:"Lorry loading bay 4.0 × 12.0 m. Check the turning space for the vehicle you expect."},
 {el:"aisle",g:"Parking",prog:"PK",name:"Parking aisle",dim:l=>[l,6],par:L("Length m",30),nameOf:l=>`Parking aisle (${l} m)`,rule:"Aisle 6.0 m wide to reach 90-degree bays on one or both sides."},
 // Roads & paths
 {el:"road2",g:"Roads and paths",prog:"RD",name:"Two-way road",dim:l=>[l,6],par:L("Length m",30),nameOf:l=>`Two-way access road (${l} m)`,rule:"Two-way access road, 6.0 m wide (two 3.0 m lanes). Add a footpath beside it."},
 {el:"road1",g:"Roads and paths",prog:"RD",name:"One-way road",dim:l=>[l,3.5],par:L("Length m",30),nameOf:l=>`One-way road (${l} m)`,rule:"One-way road 3.5 m wide."},
 {el:"fire",g:"Roads and paths",prog:"RD",name:"Fire-engine lane",dim:l=>[l,3.7],par:L("Length m",30),nameOf:l=>`Fire-engine access lane (${l} m)`,rule:"Fire-engine lane, at least 3.7 m clear width. Keep it free of parked cars, trees and bollards. Fire services often want it within 45 m of building entrances."},
 {el:"shared",g:"Roads and paths",prog:"RD",name:"Shared surface",dim:l=>[l,4.8],par:L("Length m",30),nameOf:l=>`Shared surface (${l} m)`,rule:"Shared surface 4.8 m wide, for people, bikes and slow cars together."},
 {el:"foot",g:"Roads and paths",prog:"RD",name:"Footpath",dim:l=>[l,1.8],par:L("Length m",30),nameOf:l=>`Footpath (${l} m)`,rule:"Footpath 1.8 m wide (two people, or a wheelchair and a walker, can pass)."},
 {el:"ramp",g:"Roads and paths",prog:"RD",name:"Accessible ramp",dim:l=>[l,1.5],par:L("Length m",12),nameOf:l=>`Accessible ramp (${l} m)`,rule:"Ramp 1.5 m wide, no steeper than 1:12 (a 1 m rise needs 12 m). Flat landings top and bottom, and handrails."},
 {el:"turn",g:"Roads and paths",prog:"RD",name:"Turning head",dim:()=>[12,12],rule:"Hammerhead turning space 12 × 12 m, so a fire engine or bin lorry can turn without reversing far."},
 {el:"gate",g:"Roads and paths",prog:"RD",name:"Site entrance / gate",dim:()=>[6,1],rule:"Entrance 6.0 m wide for two-way traffic. A gate for fire engines needs at least 3.7 m clear."},
 // Landscape
 {el:"tree",g:"Landscape",prog:"LS",name:"Tree",circle:true,dim:d=>[d,d],par:{label:"Crown Ø m",opts:[4,6,8],def:6,read:W=>W},nameOf:d=>`Tree (crown Ø ${d} m)`,rule:"Tree drawn at its mature crown. Keep big trunks about 5 m or more from buildings, and clear of the fire lane."},
 {el:"hedge",g:"Landscape",prog:"LS",name:"Hedge",dim:l=>[l,1],par:L("Length m",20),nameOf:l=>`Hedge (${l} m)`,rule:"Hedge about 1.0 m wide. Good for wind shelter, boundaries and wildlife."},
 {el:"pond",g:"Landscape",prog:"LS",name:"Pond",circle:true,dim:d=>[d,d],par:{label:"Ø m",def:8,min:2,max:60,step:1,read:W=>W},nameOf:d=>`Pond (Ø ${d} m)`,rule:"Pond with shallow, gently sloping edges. Plan a safe edge or a fence if children use the site."},
 {el:"swale",g:"Landscape",prog:"LS",name:"Rain garden / swale",dim:l=>[l,2],par:L("Length m",15),nameOf:l=>`Rain garden / swale (${l} m)`,rule:"Rain garden or swale about 2.0 m wide, shallow, with gentle sides. Keep it about 5 m from foundations."},
 {el:"compost",g:"Landscape",prog:"LS",name:"Compost bays",dim:()=>[4.5,1.5],rule:"Three compost bays, each 1.5 m wide, 4.5 × 1.5 m in all."},
 {el:"solar",g:"Landscape",prog:"LS",name:"Solar array row",dim:l=>[l,2],par:L("Length m",20),nameOf:l=>`Solar array row (${l} m)`,rule:"Solar panel row about 2.0 m deep. Leave space between rows so they do not shade each other."},
 // Utilities
 {el:"waste",g:"Utilities and services",prog:"UT",name:"Waste + recycling enclosure",dim:()=>[4,3],rule:"Waste and recycling enclosure 4.0 × 3.0 m. The bin lorry needs a level, hard route close by."},
 {el:"subst",g:"Utilities and services",prog:"UT",name:"Electricity substation",dim:()=>[4,3],rule:"Electricity substation about 4.0 × 3.0 m. The network company needs clear access at all times."},
 {el:"hydrant",g:"Utilities and services",prog:"UT",name:"Fire hydrant",dim:()=>[1,1],rule:"Fire hydrant, keep 1 × 1 m clear. Fire services often like one within about 90 m of a building."},
 {el:"rwtank",g:"Utilities and services",prog:"UT",name:"Rainwater tank",circle:true,dim:()=>[2.5,2.5],rule:"Rainwater tank, Ø 2.5 m. Put it near a roof downpipe and the irrigation point."},
 {el:"pump",g:"Utilities and services",prog:"UT",name:"Irrigation pump house",dim:()=>[3,3],rule:"Pump house 3 × 3 m, close to the water source and the field supply."},
 {el:"bikeshelter",g:"Utilities and services",prog:"UT",name:"Bike shelter",dim:()=>[2,5],rule:"Covered bike shelter 2.0 × 5.0 m (about 8–10 bikes)."},
 {el:"bus",g:"Utilities and services",prog:"UT",name:"Bus stop / shelter",dim:()=>[3,1.5],rule:"Bus shelter 3.0 × 1.5 m, with a level, hard waiting area."},
 {el:"septic",g:"Utilities and services",prog:"UT",name:"Septic / treatment unit",dim:()=>[3,4],rule:"Treatment unit about 3 × 4 m. Keep it clear of watercourses and wells, and leave room for the emptying lorry."},
 {el:"firetank",g:"Utilities and services",prog:"UT",name:"Firewater reserve tank",circle:true,dim:()=>[4,4],rule:"Fire water reserve tank, Ø 4 m. Fire services need an access point and a hard standing next to it."}
];
const PBY={}; PRESETS.forEach(p=>{PBY[p.el]=p; if(!p.nameOf) p.nameOf=()=>p.name; if(p.par&&!p.par.opts&&p.par.min==null){p.par.min=2;p.par.max=300;p.par.step=1;}});
const ABOUT="Site element from the built-in guide. Sizes are common rules of thumb, not a legal standard.";

// ---------- helpers ----------
function siteLevelId(){const l=LIM.levels().find(x=>x.kind==="site"); return l?l.id:LIM.ui.level;}
function viewCentre(lv){
  const v=LIM.ui.views&&LIM.ui.views[lv]; if(v) return [v.cx,v.cy];
  const b=LIM.levelBounds(lv); return [b.x+b.w/2,b.y+b.h/2];
}
function dimsOf(P,p){return P.dim(p==null&&P.par?P.par.def:p);}
function sizeTxt(P,p){const [w,h]=dimsOf(P,p); return P.circle?`Ø ${R1(w)} m`:`${R1(w)} × ${R1(h)} m`;}
function makeEl(P,p,x,y){
  const [w,h]=dimsOf(P,p); const area=P.circle?Math.PI/4*w*h:w*h;
  const it={id:LIM.nid(),kind:"piece",el:P.el,prog:P.prog,name:P.nameOf(p==null&&P.par?P.par.def:p),area,w,h,x:x-w/2,y:y-h/2,level:null,note:P.rule+INDIC};
  if(P.circle) it.shape="circle";
  return it;
}
function placeEl(P,p,at){
  const lv=siteLevelId(); let [cx,cy]=at||viewCentre(lv);
  const its=LIM.items();
  for(let k=0;k<30&&its.some(o=>o.level===lv&&o.el&&Math.abs(o.x+o.w/2-cx)<0.5&&Math.abs(o.y+o.h/2-cy)<0.5);k++){cx+=2;cy+=2;}
  LIM.pushHist();
  const it=makeEl(P,p,cx,cy); it.level=lv; LIM.plan.items.push(it);
  LIM.ui.level=lv; LIM.ui.sel=it.id; if(LIM.ui.view!=="plan") LIM.setView("plan");
  LIM.touched(); return it;
}

// ---------- plan symbols (natural orientation, mapped like the core's rotation) ----------
function decor(i,ppm,force){
  const P0=PBY[i.el]; if(!P0) return "";
  const odd=(i.rot||0)%2===1, W=odd?i.h:i.w, H=odd?i.w:i.h, r=(i.rot||0)%4;
  const f=n=>Math.round(n*100)/100;
  const map=(a,b)=>r===0?[a,b]:r===1?[H-b,a]:r===2?[W-a,H-b]:[b,W-a];
  const P=(a,b)=>{const q=map(a,b);return [i.x+q[0],i.y+q[1]];};
  let d="",x="";
  const M=(a,b)=>{const p=P(a,b);d+=`M${f(p[0])} ${f(p[1])}`;};
  const Ln=(a,b)=>{const p=P(a,b);d+=`L${f(p[0])} ${f(p[1])}`;};
  const seg=(a1,b1,a2,b2)=>{M(a1,b1);Ln(a2,b2);};
  const poly=(pts,close)=>{pts.forEach((q,k)=>k?Ln(q[0],q[1]):M(q[0],q[1]));if(close)d+="Z";};
  const circ=(a,b,rad,fill,dash)=>{const p=P(a,b);x+=`<circle cx="${f(p[0])}" cy="${f(p[1])}" r="${f(rad)}"${fill?` fill="var(--ink)" fill-opacity=".6" stroke="none"`:""}${dash?` stroke-dasharray="${f(4/ppm)} ${f(3/ppm)}"`:""}/>`;};
  const txt=(a,b,s,sz)=>{if(sz*ppm<6)return;const p=P(a,b);x+=`<text x="${f(p[0])}" y="${f(p[1])}" font-size="${f(sz)}" text-anchor="middle" dominant-baseline="central" fill="var(--ink)" fill-opacity=".6" stroke="none" transform="rotate(${r*90} ${f(p[0])} ${f(p[1])})" style="font-family:var(--mono);font-weight:600">${s}</text>`;};
  const wave=(a1,a2,b,amp,n)=>{const pts=[];for(let k=0;k<=n;k++){const t=k/n;pts.push([a1+(a2-a1)*t,b+amp*Math.sin(t*Math.PI*4)]);}poly(pts);};
  const car=(a,b,len,wid)=>{poly([[a-wid/2,b-len/2],[a+wid/2,b-len/2],[a+wid/2,b+len/2],[a-wid/2,b+len/2]],true);seg(a-wid*.38,b-len*.2,a+wid*.38,b-len*.2);seg(a-wid*.38,b+len*.24,a+wid*.38,b+len*.24);};
  const bolt=(a,b,s)=>poly([[a+.25*s,b-s],[a-.4*s,b+.1*s],[a,b+.1*s],[a-.25*s,b+s],[a+.4*s,b-.1*s],[a,b-.1*s]],true);
  const dash=(n1,n2)=>`stroke-dasharray="${f(n1/ppm)} ${f(n2/ppm)}"`;
  let extraAttr="";
  const bays=(n,cw)=>{ // n bay cells along the first axis
    for(let k=1;k<n;k++) seg(k*cw,0,k*cw,H);
    if(cw*ppm>=25||force) for(let k=0;k<n;k++) car((k+.5)*cw,H/2,Math.min(4.4,H*.86),Math.min(1.8,cw*.72));
  };
  const hatch=(a0,a1,b0,b1,step)=>{for(let b=b0-(a1-a0);b<b1;b+=step){const s0=Math.max(b0,b),s1=Math.min(b1,b+(a1-a0)); if(s1<=s0)continue; seg(a0+(s0-b),s0,a0+(s1-b),s1);}};
  switch(i.el){
   case "bay": bays(1,W); break;
   case "ev": bays(1,W); bolt(W/2,H/2,Math.min(.9,W*.32)); break;
   case "row": bays(Math.max(1,Math.round(W/2.5)),W/Math.max(1,Math.round(W/2.5))); break;
   case "accbay":{const a=W*2.4/3.6; seg(a,0,a,H); hatch(a,W,0,H,Math.max(.7,H/7));
     const c=a/2,s=Math.min(1,a*.4); circ(c,H/2-.75*s,.2*s); poly([[c,H/2-.5*s],[c,H/2+.1*s],[c+.4*s,H/2+.1*s],[c+.65*s,H/2+.75*s]]); seg(c,H/2-.3*s,c+.35*s,H/2-.3*s); circ(c-.05*s,H/2+.35*s,.5*s); break;}
   case "moto": circ(W/2,.5,.22); circ(W/2,H-.5,.22); seg(W/2,.7,W/2,H-.7); seg(W/2-.3,.9,W/2+.3,.9); break;
   case "bike":{const n=Math.max(1,Math.round(W/.6)); for(let k=0;k<n;k++){const a=(k+.5)*W/n; seg(a,.3,a,H-.3);} seg(0,.3,W,.3); break;}
   case "dropoff": case "loading":{hatch(0,W,H*.82,H,.9); poly([[.4,.4],[W-.4,.4],[W-.4,H*.8],[.4,H*.8]],true); txt(W/2,H*.4,i.el==="loading"?"LOAD":"DROP",Math.min(W*.26,H*.2)); break;}
   case "aisle": extraAttr=dash(8,8); seg(.6,H/2,W-.6,H/2); break;
   case "road2": seg(0,.25,W,.25); seg(0,H-.25,W,H-.25); extraAttr=dash(7,8); seg(.5,H/2,W-.5,H/2); break;
   case "road1":{seg(0,.25,W,.25); seg(0,H-.25,W,H-.25); const n=Math.max(1,Math.min(6,Math.floor(W/12)));
     for(let k=0;k<n;k++){const a=W*(k+.5)/n; seg(a-1.4,H/2,a+1.4,H/2); poly([[a+.7,H/2-.6],[a+1.4,H/2],[a+.7,H/2+.6]]);} break;}
   case "fire": extraAttr=dash(8,5); seg(0,.3,W,.3); seg(0,H-.3,W,H-.3); txt(W/2,H/2,"FIRE",Math.min(H*.5,W/7)); break;
   case "shared": extraAttr=dash(2,6); seg(.3,H*.33,W-.3,H*.33); seg(.3,H*.67,W-.3,H*.67); break;
   case "foot": extraAttr=`stroke-dasharray="${f(.5/ppm)} ${f(4/ppm)}" stroke-width="${f(2/ppm)}"`; seg(.4,H/2,W-.4,H/2); break;
   case "ramp":{const st=Math.max(1.2,W/18); for(let a=st;a<W-.2;a+=st){poly([[a-.35,.25],[a+.1,H/2],[a-.35,H-.25]]);} break;}
   case "turn": poly([[0,0],[W,0],[W,H*.33],[W*.67,H*.33],[W*.67,H],[W*.33,H],[W*.33,H*.33],[0,H*.33]],true); break;
   case "gate": circ(.4,H/2,Math.min(.3,H*.3)); circ(W-.4,H/2,Math.min(.3,H*.3)); extraAttr=dash(5,4); seg(.8,H/2,W-.8,H/2); break;
   case "tree":{const R=W/2; circ(R,R,R*.7,false,true); circ(R,R,Math.max(.25,W*.045),true); break;}
   case "hedge":{const s=Math.max(H*.9,W/24); const rr=H*.45; for(let a=rr;a<W-rr+.01;a+=s) circ(a,H/2,rr); break;}
   case "pond": wave(W*.25,W*.75,H*.36,H*.04,10); wave(W*.3,W*.7,H*.5,H*.04,10); wave(W*.25,W*.75,H*.64,H*.04,10); break;
   case "swale": wave(.6,W-.6,H/2,H*.18,Math.min(36,Math.max(8,Math.round(W*1.5)))); break;
   case "compost": seg(W/3,0,W/3,H); seg(W*2/3,0,W*2/3,H); break;
   case "solar":{const s=Math.max(1,W/20); for(let a=s;a<W-.01;a+=s) seg(a,.15,a,H-.15); seg(0,H/2,W,H/2); break;}
   case "waste":{const bin=(a,b)=>{poly([[a-.45,b-.35],[a+.45,b-.35],[a+.4,b+.45],[a-.4,b+.45]],true); seg(a-.55,b-.35,a+.55,b-.35);}; bin(W/2-1.1,H/2); bin(W/2+1.1,H/2); break;}
   case "subst": poly([[.3,.3],[W-.3,.3],[W-.3,H-.3],[.3,H-.3]],true); bolt(W/2,H/2,Math.min(W,H)*.32); break;
   case "hydrant": circ(W/2,H/2,.38); txt(W/2,H/2,"H",Math.max(.55,7/ppm)); break;
   case "rwtank": case "firetank":{const R=W/2; circ(R,R,R*.72); wave(R*.55,R*1.45,R,R*.07,8); if(i.el==="firetank") txt(R,R*.55,"FW",Math.min(R*.3,2)); break;}
   case "pump": poly([[.3,.3],[W-.3,.3],[W-.3,H-.3],[.3,H-.3]],true); txt(W/2,H/2,"P",Math.min(W,H)*.5); break;
   case "bikeshelter": extraAttr=dash(5,3); poly([[.2,.2],[W-.2,.2],[W-.2,H-.2],[.2,H-.2]],true); d+=""; for(let b=.6;b<H-.3;b+=Math.max(.8,H/6)) seg(.5,b,W-.5,b); break;
   case "bus": extraAttr=dash(5,3); poly([[.15,.15],[W-.15,.15],[W-.15,H-.15],[.15,H-.15]],true); seg(.6,H*.7,W-.6,H*.7); txt(W/2,H*.4,"BUS",Math.min(.5,H*.3)); break;
   case "septic": circ(W/2,H*.3,Math.min(W,H)*.22); circ(W/2,H*.7,Math.min(W,H)*.22); seg(W/2,H*.3+Math.min(W,H)*.22,W/2,H*.7-Math.min(W,H)*.22); break;
   default: return "";
  }
  const sw=f(1/ppm);
  return `<g fill="none" stroke="var(--ink)" stroke-opacity=".6" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" pointer-events="none">${d?`<path d="${d}" ${extraAttr}/>`:""}${x}</g>`;
}
LIM.hooks.pieceDecor.push((i,ppm,o)=>{
  if(!i||!i.el||o.ghost) return "";
  return decor(i,ppm,false);
});
function iconSVG(P,p){
  const [w,h]=dimsOf(P,p); const pad=Math.max(w,h)*0.04+.3;
  const ppm=Math.min(185/(w+2*pad),46/(h+2*pad));
  const it={el:P.el,x:0,y:0,w,h,rot:0}; const c=LIM.PROG[P.prog].c;
  const body=P.circle?`<ellipse cx="${w/2}" cy="${h/2}" rx="${w/2}" ry="${h/2}" fill="${c}" stroke="var(--ink)" stroke-opacity=".5" stroke-width="${1/ppm}"/>`:`<rect x="0" y="0" width="${w}" height="${h}" fill="${c}" stroke="var(--ink)" stroke-opacity=".5" stroke-width="${1/ppm}"/>`;
  return `<svg viewBox="${-pad} ${-pad} ${w+2*pad} ${h+2*pad}" preserveAspectRatio="xMidYMid meet" aria-hidden="true">${body}${decor(it,ppm,true)}</svg>`;
}

// ---------- palette dialog ----------
function wideDlg(){const d=document.getElementById("dlg"); if(!d) return; d.style.maxWidth="min(780px,94vw)"; d.addEventListener("close",()=>{d.style.maxWidth="";},{once:true});}
function openPalette(){
  const site=LIM.levels().find(l=>l.kind==="site"); const cur=LIM.levels().find(l=>l.id===LIM.ui.level);
  const where=site?(cur&&cur.kind!=="site"?`You are on ${esc(cur.name)}. Site elements always go on the ${esc(site.name)} level, so the view will switch there.`:`Elements go on the ${esc(site.name)} level, at the centre of your view.`):`Elements go on the current level, at the centre of your view.`;
  let s=`<h3>Add a site element<button class="helpq" data-help="elem" aria-label="Help: site elements">?</button></h3><div class="ar-wrap"><p class="ar-sub">${where} Pick one, set its size if it has one, and press Add. Sizes are indicative; check local regulations.</p>`;
  let g=""; 
  PRESETS.forEach((P,idx)=>{
    if(P.g!==g){ if(g) s+=`</div>`; g=P.g; s+=`<div class="ar-gh"><span class="sw" style="background:${LIM.PROG[P.prog].c}"></span>${esc(g)}</div><div class="ar-grid">`; }
    const pr=P.par?(P.par.opts?`<label>${esc(P.par.label)}<select data-p>${P.par.opts.map(o=>`<option value="${o}"${o===P.par.def?" selected":""}>${o}</option>`).join("")}</select></label>`:`<label>${esc(P.par.label)}<input data-p type="number" min="${P.par.min}" max="${P.par.max}" step="${P.par.step}" value="${P.par.def}"></label>`):"";
    s+=`<div class="ar-card" data-i="${idx}">${iconSVG(P,null)}<b>${esc(P.name)}</b><span class="sz">${sizeTxt(P,null)}</span><span class="ru">${esc(P.rule)}</span><div class="pr">${pr}<button class="primary" data-add>Add</button></div></div>`;
  });
  s+=`</div><p class="ar-foot">${esc(ABOUT)} Always check the local building regulations.</p></div><div class="btns"><button id="arClose">Close</button></div>`;
  LIM.openDlg(s,()=>{
    wideDlg();
    const dlg=document.getElementById("dlg");
    dlg.querySelector("#arClose").onclick=()=>LIM.closeDlg();
    const val=(card,P)=>{const inp=card.querySelector("[data-p]"); if(!inp) return null; let v=+inp.value; if(!isFinite(v)) v=P.par.def; if(!P.par.opts) v=Math.max(P.par.min,Math.min(P.par.max,Math.round(v*10)/10)); return v;};
    dlg.querySelectorAll(".ar-card").forEach(card=>{
      const P=PRESETS[+card.dataset.i]; const inp=card.querySelector("[data-p]");
      const upd=()=>{card.querySelector(".sz").textContent=sizeTxt(P,val(card,P));};
      const go=()=>{const v=val(card,P); LIM.closeDlg(); placeEl(P,v);};
      if(inp){inp.addEventListener("input",upd); inp.addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();go();}});}
      card.querySelector("[data-add]").onclick=go;
    });
  });
}

// ---------- inspector section ----------
LIM.hooks.inspector.push((it,el)=>{
  if(!it||!it.el||!PBY[it.el]||!el) return;
  const P=PBY[it.el];
  const odd=(it.rot||0)%2===1, W=odd?it.h:it.w;
  const box=document.createElement("div"); box.className="ar-insp";
  let h=`<h4>Element</h4>`;
  if(P.par){
    const v=P.par.opts?(P.par.opts.includes(Math.round(W))?Math.round(W):P.par.def):Math.round(P.par.read(W)*10)/10;
    h+=P.par.opts?`<label>${esc(P.par.label)}<select id="arPar">${P.par.opts.map(o=>`<option value="${o}"${o===v?" selected":""}>${o}</option>`).join("")}</select></label>`
      :`<label>${esc(P.par.label)}<input id="arPar" type="number" min="${P.par.min}" max="${P.par.max}" step="${P.par.step}" value="${v}"></label>`;
  }
  h+=`<div class="ru">${esc(P.rule)}</div><div class="ab">${esc(ABOUT)} Check local regulations.</div>`;
  box.innerHTML=h; el.appendChild(box);
  const inp=box.querySelector("#arPar");
  if(inp) inp.addEventListener("change",()=>{
    let v=+inp.value; if(!isFinite(v)) return;
    if(!P.par.opts) v=Math.max(P.par.min,Math.min(P.par.max,Math.round(v*10)/10));
    const oldW=odd?it.h:it.w; const oldP=P.par.opts?Math.round(oldW):Math.round(P.par.read(oldW)*10)/10;
    LIM.pushHist();
    const cx=it.x+it.w/2, cy=it.y+it.h/2; let [w,h2]=P.dim(v);
    if(odd) [w,h2]=[h2,w];
    if(it.name===P.nameOf(oldP)) it.name=P.nameOf(v);
    it.w=w; it.h=h2; it.x=cx-w/2; it.y=cy-h2/2;
    it.area=P.circle?Math.PI/4*w*h2:w*h2;
    LIM.touched();
  });
});

// ---------- design checker ----------
const WCRE=/\bwc\b|toilet|restroom|lavator/i;
const ACCRE=/accessible|disabled|wheelchair/i;
const PLANTRE=/plant|mechanical|boiler|hvac|technical|services/i;
const ELECRE=/electric|meter|switch ?room|distribution|\bdb\b/i;
const CLEANRE=/clean|janitor|mop|housekeep/i;
const WASTERE=/waste|refuse|recycl|bin store/i;
const CIRCRE=/circulation|passage|corridor|stair|landing|entrance|route|aisle/i;
const STAFFRE=/staff|changing|locker|break room|canteen|welfare/i;
const AIDRE=/first.?aid/i;
const OCC=/(\d+(?:\.\d+)?)(?:\s*[–-]\s*(\d+))?\s*(learner|reader|vendor|visitor|worker|staff|maker|resident|researcher|cook|tutor|child|children|pupil|student|customer|people|person|user|seated)s?\b/gi;
function occ(note,only){
  let m=0; if(!note) return 0; OCC.lastIndex=0; let x;
  while((x=OCC.exec(note))){ if(only&&!only.test(x[3])) continue; m=Math.max(m,+(x[2]||x[1])); }
  return m;
}
const BUILDINGS=[
  {k:"mk",name:"Markets (A + B)",progs:["A","B"],add:"B",pub:true},
  {k:"D",name:"Nursery (D)",progs:["D"],add:"D",pub:true},
  {k:"E",name:"Workshop (E)",progs:["E"],add:"E",pub:true},
  {k:"G",name:"Study centre (G)",progs:["G"],add:"G",pub:true}
];
const gap=(a,b)=>Math.hypot(Math.max(0,a.x-(b.x+b.w),b.x-(a.x+a.w)),Math.max(0,a.y-(b.y+b.h),b.y-(a.y+a.h)));
const roomF=(name,prog,area)=>({type:"room",name,prog,area});
function analyse(){
  const plan=LIM.plan, out=[];
  const lvs=plan.levels, lvMap={}; lvs.forEach(l=>lvMap[l.id]=l);
  const floors=lvs.filter(l=>l.kind!=="site"), floorIdx={}; floors.forEach((l,k)=>floorIdx[l.id]=k);
  const pieces=plan.items.filter(i=>i.kind==="piece");
  const els=pieces.filter(i=>i.el&&lvMap[i.level]&&lvMap[i.level].kind==="site");
  const rooms=pieces.filter(i=>!i.el&&(!i.level||(lvMap[i.level]&&lvMap[i.level].kind!=="site")));
  const siteFoot=pieces.filter(i=>!i.el&&i.level&&lvMap[i.level]&&lvMap[i.level].kind==="site");
  const add=(group,key,sev,text,rule,act,label)=>out.push({group,key,sev,text,rule,act,label});
  const ofProg=ps=>rooms.filter(r=>ps.includes(r.prog));
  const peaks={};
  let pubPeak=0;
  for(const b of BUILDINGS){
    const rs=ofProg(b.progs); if(!rs.length) continue;
    const area=rs.reduce((s,r)=>s+r.area,0), peak=rs.reduce((s,r)=>s+occ(r.note),0); peaks[b.k]=peak; pubPeak+=peak;
    const has=re=>rs.some(r=>re.test(r.name));
    const accWC=rs.some(r=>WCRE.test(r.name)&&(ACCRE.test(r.name)||ACCRE.test(r.note||"")));
    const nm=b.name;
    if(!accWC) add(nm,"acc:"+b.k,"need",`${nm} has no accessible toilet.`,"Rule of thumb: every public building needs at least one accessible WC (about 1.5 × 2.2 m or more; see your local accessibility standard).",roomF("Accessible WC",b.add,5),"Add accessible WC (5 m²)");
    const wcs=rs.filter(r=>WCRE.test(r.name)).length+(accWC?0:1);
    const need=Math.max(1,Math.ceil(peak/25));
    if(wcs<need) add(nm,"wc:"+b.k,"rec",`${nm}: about ${need} toilets suggested for around ${peak} people at peak; the plan has ${Math.max(0,wcs-(accWC?0:1))}.`,"Rule of thumb: about 1 WC per 25 people at peak, minimum 1.",roomF("WC",b.add,3),"Add WC (3 m²)");
    if(!has(PLANTRE)){const a=Math.max(4,Math.round(area*0.03*2)/2);
      add(nm,"plant:"+b.k,(b.k==="G"||b.k==="E")?"need":"rec",`${nm} has no plant or technical room.`,`Rule of thumb: about 3 % of the floor area (min 4 m²) for heating, ventilation, water and the main electrics. For ${fmt(area)} m² that is about ${fmt(a)} m².`,roomF("Plant / technical room",b.add,a),`Add plant room (${fmt(a)} m²)`);}
    if(!has(ELECRE)) add(nm,"elec:"+b.k,"rec",`${nm} has no electrical or meter cupboard.`,"Rule of thumb: a cupboard of about 2 m² for the meter and main board.",roomF("Electrical / meter cupboard",b.add,2),"Add cupboard (2 m²)");
    if(!has(CLEANRE)) add(nm,"clean:"+b.k,"rec",`${nm} has no cleaner's cupboard.`,"Rule of thumb: about 2 m² with a sink for cleaning equipment.",roomF("Cleaner's cupboard",b.add,2),"Add cupboard (2 m²)");
    // floors
    const perLv={}; let multi=false;
    for(const r of rs){const sp=LIM.spanLevels(r); if(LIM.FL(r)>1||sp.length>1) multi=true; for(const l of sp){perLv[l]=(perLv[l]||0)+LIM.fpArea(r); if(floorIdx[l]>0) multi=true;}}
    const nFl=Math.max(2,Object.keys(perLv).filter(l=>lvMap[l]&&lvMap[l].kind!=="site").length);
    if(multi&&!has(/lift/i)) add(nm,"lift:"+b.k,"need",`${nm} has more than one floor but no lift.`,`Rule of thumb: a lift shaft of about 2.0 × 2.0 m on every floor, so upper floors are reachable by everyone.`,roomF("Lift",b.add,4*nFl),`Add lift (${4*nFl} m²)`);
    for(const l in perLv){ if(floorIdx[l]>0&&perLv[l]>280) add(nm,"stair2:"+b.k+":"+l,"chk",`${nm}: the ${lvMap[l].name} floor is about ${fmt(perLv[l])} m².`,"Rule of thumb: upper floors over about 280 m² often need a second escape stair. Ask about fire escape routes.",null); }
    const circ=rs.filter(r=>CIRCRE.test(r.name)).reduce((s,r)=>s+r.area,0);
    if(circ/area<0.10) add(nm,"circ:"+b.k,"chk",`${nm}: paths and stairs are about ${Math.round(circ/area*100)} % of the floor area.`,"Rule of thumb: circulation (corridors, stairs, entrances) is usually at least 10 % of the floor area. Check there is enough room to move around.",null);
    if((b.k==="E"||b.k==="D")&&!has(STAFFRE)) add(nm,"staff:"+b.k,"rec",`${nm} has no staff room or changing space.`,"Rule of thumb: a small staff room or changing space, about 6 m², for breaks and storing personal things.",roomF("Staff room / changing",b.add,6),"Add staff room (6 m²)");
    if((b.k==="G"||b.k==="mk")&&!has(AIDRE)) add(nm,"aid:"+b.k,"rec",`${nm} has no first-aid point.`,"Rule of thumb: a first-aid point of about 4 m² with a sink or water nearby.",roomF("First-aid point",b.add,4),"Add first-aid point (4 m²)");
  }
  // housing, per home
  const hset={};
  for(const r of ofProg(["C"])){const m=/^\s*home\s*(\d+)/i.exec(r.group||""); if(!m) continue; (hset["home "+m[1]]=hset["home "+m[1]]||[]).push(r);}
  const homeKeys=Object.keys(hset).sort((a,b)=>a.localeCompare(b,undefined,{numeric:true}));
  for(const hk of homeKeys){
    const rs=hset[hk], nm=hk.replace(/^./,c=>c.toUpperCase()), has=re=>rs.some(r=>re.test(r.name));
    if(!has(/kitchen/i)) add(nm,"hk:"+hk,"need",`${nm} has no kitchen.`,"Rule of thumb: every home needs a kitchen of about 7 m² or more.",roomF("Kitchen","C",7),"Add kitchen (7 m²)");
    if(!has(/bath|shower/i)) add(nm,"hb:"+hk,"need",`${nm} has no bathroom or shower.`,"Rule of thumb: every home needs a bathroom or a WC with a shower, about 3.5 m².",roomF("Bathroom","C",3.5),"Add bathroom (3.5 m²)");
    if(!has(/stor|cupboard|larder|laundry/i)) add(nm,"hs:"+hk,"rec",`${nm} has no storage space.`,"Rule of thumb: about 2–3 m² of storage per home.",roomF("Storage","C",3),"Add storage (3 m²)");
    for(const r of rs){ if(!/bedroom/i.test(r.name)) continue; const dbl=/double|bedroom 1\b/i.test(r.name), lim=dbl?11.5:7.5;
      if(r.area<lim) add(nm,"hbed:"+r.id,"chk",`${nm}: “${r.name}” is ${fmt(r.area)} m².`,`Rule of thumb: ${dbl?"a double":"a single"} bedroom is usually at least ${lim} m².`,null); }
  }
  // ---- site ----
  const S="Site";
  const cnt=t=>els.filter(e=>t.includes(e.el)).length;
  const bayN=els.reduce((s,e)=>s+(e.el==="row"?Math.max(1,Math.round(((e.rot||0)%2?e.h:e.w)/2.5)):(["bay","accbay","ev"].includes(e.el)?1:0)),0);
  const accN=cnt(["accbay"]);
  const hasWaste=cnt(["waste"])>0||rooms.some(r=>WASTERE.test(r.name));
  if(!hasWaste) add(S,"site:waste","need","There is no waste store or waste enclosure.","Rule of thumb: a waste and recycling enclosure of about 4 × 3 m, with a level route for the bin lorry.",{type:"el",el:"waste"},"Add waste enclosure");
  const nHomes=homeKeys.length, vend=ofProg(["A"]).reduce((s,r)=>s+occ(r.note,/vendor/i),0);
  const staff=ofProg(["G"]).reduce((s,r)=>s+occ(r.note,/staff|worker|researcher|tutor/i),0);
  const want=Math.ceil(nHomes*1.2)+Math.ceil(vend/2)+staff;
  if(want>0&&bayN<want){const n=Math.min(20,want-bayN);
    add(S,"site:park","rec",`Parking: about ${want} bays suggested (${[nHomes?`${Math.ceil(nHomes*1.2)} for homes`:"",vend?`${Math.ceil(vend/2)} for market stalls`:"",staff?`${staff} for study-centre staff`:""].filter(Boolean).join(", ")}); the plan has ${bayN}.`,"Rule of thumb: 1 bay per home plus 0.2 for visitors, 1 per 2 outdoor market stalls, and 1 per study-centre staff member.",{type:"el",el:"row",p:n},`Add parking row (${n} bays)`);}
  const needAcc=Math.max(1,Math.ceil(Math.max(bayN,want)/20));
  if(want>0&&accN<needAcc) add(S,"site:acc","rec",`Parking: ${needAcc} accessible bay${needAcc>1?"s":""} suggested; the plan has ${accN}.`,"Rule of thumb: at least 1 accessible bay per 20 bays (minimum 1), close to the entrance.",{type:"el",el:"accbay"},"Add accessible bay");
  const resid=ofProg(["C"]).reduce((s,r)=>s+occ(r.note,/resident/i),0);
  const bikeNeed=Math.ceil(resid/2+pubPeak/5);
  const bikeHave=els.reduce((s,e)=>s+(e.el==="bike"?Math.max(1,Math.round(((e.rot||0)%2?e.h:e.w)/0.6)):e.el==="bikeshelter"?8:0),0);
  if(bikeNeed>0&&bikeHave<bikeNeed){const n=Math.min(60,bikeNeed-bikeHave);
    add(S,"site:bike","rec",`Bike parking: about ${bikeNeed} spaces suggested; the plan has ${bikeHave}.`,"Rule of thumb: 1 space per 2 residents plus 1 per 5 peak visitors or learners.",{type:"el",el:"bike",p:n},`Add bike rack (${n} bikes)`);}
  if(!cnt(["road2","road1","shared"])) add(S,"site:road","need","There is no access road on the site.","Rule of thumb: every site needs a vehicle route in, 6 m wide for two-way traffic (3.5 m one-way).",{type:"el",el:"road2"},"Add access road");
  if(!cnt(["fire"])) add(S,"site:fire","chk","There is no fire-engine lane.","Rule of thumb: a fire engine should reach within about 45 m of every building entrance, on a lane at least 3.7 m wide. Ask the fire service.",{type:"el",el:"fire"},"Add fire lane");
  const foot=(progs)=>siteFoot.filter(p=>progs.includes(p.prog));
  const loadAdd=(key,label,fps)=>{
    if(!fps.length) return; const near=els.some(e=>(e.el==="loading"||e.el==="dropoff")&&fps.some(f=>gap(f,e)<=30));
    if(!near){const f=fps[0]; add(S,"site:load:"+key,"rec",`No loading or drop-off bay within 30 m of the ${label}.`,"Rule of thumb: a van or lorry bay close to where goods go in and out, within about 30 m.",{type:"el",el:"loading",at:[f.x+f.w+8,f.y+f.h/2]},"Add loading bay");}
  };
  loadAdd("E","workshop",foot(["E"])); loadAdd("mk","markets",foot(["A","B"]));
  if(!cnt(["firetank","rwtank"])) add(S,"site:water","chk","There is no fire water reserve or rainwater storage.","Rule of thumb: plan a fire water reserve and rainwater storage for irrigation. The A1 panels mention a fire reserve.",{type:"el",el:"firetank"},"Add fire water tank");
  const court=foot(["A"]);
  if(court.length&&!els.some(e=>e.el==="tree"&&court.some(c=>gap(c,e)<=20))) add(S,"site:shade","chk","No trees or shade near the outdoor market court.","Rule of thumb: shade trees within about 20 m of the market court make summer trading comfortable.",{type:"el",el:"tree",p:8,at:[court[0].x+court[0].w+6,court[0].y+court[0].h/2]},"Add tree");
  return out;
}
const SEVN={need:"Needed",rec:"Recommended",chk:"Check"}, SEVO={need:0,rec:1,chk:2};
function openCheck(msg,keepScroll){
  const prev=keepScroll&&document.querySelector("#dlg .ar-wrap"); const sc=prev?prev.scrollTop:0;
  const dis=new Set(LIM.plan.dismissed||[]); const all=analyse(); const list=all.filter(f=>!dis.has(f.key));
  const groups=[]; const seen={}; for(const f of list){ if(!seen[f.group]){seen[f.group]=[];groups.push([f.group,seen[f.group]]);} seen[f.group].push(f); }
  groups.sort((a,b)=>(a[0]==="Site")-(b[0]==="Site")); groups.forEach(g=>g[1].sort((a,b)=>SEVO[a.sev]-SEVO[b.sev]));
  let s=`<h3>Brief check<button class="helpq" data-help="check" aria-label="Help: Brief check">?</button></h3><div class="ar-wrap">`;
  if(msg) s+=`<div class="ar-msg">${esc(msg)}</div>`;
  s+=`<p class="ar-sub">Things an architect would normally remember. Add puts a suggested room in the tray, or a site element on the Site level. Dismiss hides one you have already thought about.</p>`;
  if(!list.length) s+=`<p class="ar-ok">Nothing left to flag. Everything on the list is covered or dismissed.</p>`;
  for(const [g,fs] of groups){
    s+=`<div class="ar-gh">${esc(g)} <span>(${fs.length})</span></div>`;
    for(const f of fs) s+=`<div class="ar-f" data-k="${esc(f.key)}"><span class="ar-chip ${f.sev}">${SEVN[f.sev]}</span><div class="t">${esc(f.text)}<small>${esc(f.rule)}</small></div><div class="a">${f.act?`<button class="primary" data-add>${esc(f.label||"Add")}</button>`:""}<button data-dis>Dismiss</button></div></div>`;
  }
  s+=`<p class="ar-foot">These are indicative rules of thumb to help you remember things. Always check the local building regulations and accessibility standards.${dis.size?` <button id="arRestore" style="padding:2px 8px;font-size:.78rem">Show ${dis.size} dismissed again</button>`:""}</p></div><div class="btns"><button id="arClose">Close</button></div>`;
  LIM.openDlg(s,()=>{
    wideDlg();
    const dlg=document.getElementById("dlg"), wrap=dlg.querySelector(".ar-wrap"); wrap.scrollTop=sc;
    dlg.querySelector("#arClose").onclick=()=>LIM.closeDlg();
    const rs=dlg.querySelector("#arRestore"); if(rs) rs.onclick=()=>{LIM.pushHist();LIM.plan.dismissed=[];LIM.touched();openCheck("Dismissed items are back.",true);};
    wrap.querySelectorAll(".ar-f").forEach(row=>{
      const key=row.dataset.k;
      const a=row.querySelector("[data-add]"); if(a) a.onclick=()=>{
        const f=analyse().find(x=>x.key===key); if(!f||!f.act) return; let m;
        if(f.act.type==="room"){
          const area=f.act.area, w=Math.max(1,Math.round(Math.sqrt(area)*2)/2);
          LIM.pushHist(); const it={id:LIM.nid(),kind:"piece",name:f.act.name,prog:f.act.prog,area,w,h:area/w,x:0,y:0,level:null,note:"Suggested by Brief check. Indicative, check local regulations."};
          LIM.plan.items.push(it); LIM.ui.sel=it.id; LIM.touched(); m=`Added “${it.name}” (${fmt(area)} m²) to the tray. Place it on a floor when you are ready.`;
        } else { const P=PBY[f.act.el]; const it=placeEl(P,f.act.p,f.act.at); m=`Added “${it.name}” to the Site level.`; }
        openCheck(m,true);
      };
      row.querySelector("[data-dis]").onclick=()=>{LIM.pushHist(); const p=LIM.plan; if(!Array.isArray(p.dismissed)) p.dismissed=[]; if(!p.dismissed.includes(key)) p.dismissed.push(key); LIM.touched(); openCheck(null,true);};
    });
  });
}

// ---------- toolbar ----------
const bar=document.getElementById("pluginBar");
if(bar){
  const eb=document.createElement("button"); eb.id="elemBtn"; eb.textContent="+ Site element"; eb.title="Add parking, roads, trees and other site elements"; eb.onclick=openPalette;
  const cb=document.createElement("button"); cb.id="checkBtn"; cb.title="Check the brief against common rules of thumb"; cb.innerHTML=`Brief check<span class="ar-badge" hidden></span>`; cb.onclick=()=>openCheck();
  bar.appendChild(eb); bar.appendChild(cb);
  const badge=cb.querySelector(".ar-badge"); const cache={p:null,n:-1,u:-1,d:-1,v:0};
  LIM.hooks.afterRender.push(()=>{
    if(LIM.ui.tour){badge.hidden=true;return;}
    const p=LIM.plan, dl=(p.dismissed||[]).length;
    if(cache.p!==p||cache.n!==p.items.length||cache.u!==p.updatedAt||cache.d!==dl||cache.l!==p.levels.length){
      const dis=new Set(p.dismissed||[]); let n=0; try{n=analyse().filter(f=>f.sev==="need"&&!dis.has(f.key)).length;}catch(e){}
      Object.assign(cache,{p,n:p.items.length,u:p.updatedAt,d:dl,l:p.levels.length,v:n});
    }
    badge.textContent=cache.v; badge.hidden=!cache.v; cb.title=cache.v?`${cache.v} needed item${cache.v>1?"s":""} in the brief check`:"Check the brief against common rules of thumb";
  });
}
})();
