// Geometry of the Familya identity. Icon units: the approved icon is a 512 × 512 square.
const {C}=require('./color.cjs');
const n=v=>+(+v).toFixed(3);
const SHIELD='M256 76L404 128V254C404 346 342 408 256 440C170 408 108 346 108 254V128Z';
const ROOF='M164 244L256 166L348 244';
let uid=0; const id=p=>p+(uid++);
const stroke=(d,w,c)=>`<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const PEOPLE='<circle cx="228" cy="264" r="26"/><path d="M190 364v-28a38 38 0 0 1 76 0v28z"/><circle cx="300" cy="296" r="19"/><path d="M274 364v-12a26 26 0 0 1 52 0v12z"/>';
// the white drawing inside the icon
const glyph=(c='#FFFFFF')=>stroke(SHIELD,28,c)+stroke(ROOF,28,c)+`<g fill="${c}">${PEOPLE}</g>`;
// small-size version: solid shield, roof and two heads cut out
const miniCut=c=>stroke('M170 242L256 169L342 242',42,c)+`<g fill="${c}"><circle cx="228" cy="304" r="36"/><circle cx="305" cy="321" r="25"/></g>`;
const mini=(c,cut)=>`<path d="${SHIELD}" fill="${c}" stroke="${c}" stroke-width="28" stroke-linejoin="round"/>`+miniCut(cut);
const grad=(t,i)=>`<linearGradient id="${i}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${t.light}"/><stop offset="1" stop-color="${t.deep}"/></linearGradient>`;
// full icon placed at x,y (mm) with side s (mm)
function icon(x,y,s,t=C.or,o={}){const i=id('g');const bg=o.bg||`url(#${i})`;return `<svg x="${n(x)}" y="${n(y)}" width="${n(s)}" height="${n(s)}" viewBox="0 0 512 512">${o.bg?'':`<defs>${grad(t,i)}</defs>`}<rect width="512" height="512" rx="116" fill="${bg}"/>${o.mini?mini(o.fg||'#FFFFFF',o.cut||t.main):glyph(o.fg||'#FFFFFF')}</svg>`;}
// the drawing alone (no square); box = 94..418 × 61.4..454.9, h = height in mm
const MB={x:94,y:61.3,w:324,h:393.8};
function mark(x,y,h,c,o={}){const w=h*MB.w/MB.h;return `<svg x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" viewBox="${MB.x} ${MB.y} ${MB.w} ${MB.h}">${o.mini?mini(c,o.cut):glyph(c)}</svg>`;}
mark.ratio=MB.w/MB.h;

// family figure = circle + arch. cx, base in mm; k = mm per icon unit
const FIG={elder:{r:26,w:38,h:66,gap:8},kid:{r:19,w:26,h:38,gap:8}};
function fig(kind,cx,base,k,c,o={}){const f=FIG[kind],ex=o.extend||0;const top=base-f.h*k;return `<circle cx="${n(cx)}" cy="${n(top-(f.gap+f.r)*k)}" r="${n(f.r*k)}" fill="${o.head||c}"/><path d="M${n(cx-f.w*k)} ${n(base+ex)}V${n(top+f.w*k)}a${n(f.w*k)} ${n(f.w*k)} 0 0 1 ${n(2*f.w*k)} 0V${n(base+ex)}z" fill="${c}"/>`;}
// the same figure used as a time gauge: the body empties as time passes (level 0..1)
function figFill(kind,cx,base,k,full,empty,level,o={}){const f=FIG[kind],top=base-f.h*k,i=id('ff'),w=f.w*k,h=f.h*k;return `<circle cx="${n(cx)}" cy="${n(top-(f.gap+f.r)*k)}" r="${n(f.r*k)}" fill="${o.head||full}"/><clipPath id="${i}"><path d="M${n(cx-w)} ${n(base)}V${n(top+w)}a${n(w)} ${n(w)} 0 0 1 ${n(2*w)} 0V${n(base)}z"/></clipPath><g clip-path="url(#${i})"><rect x="${n(cx-w-1)}" y="${n(top-1)}" width="${n(2*w+2)}" height="${n(h+2)}" fill="${empty}"/>${level>0?`<rect x="${n(cx-w-1)}" y="${n(level>=1?top-1:base-h*level)}" width="${n(2*w+2)}" height="${n(h+2)}" fill="${full}"/>`:''}</g>`;}
fig.height=(kind,k)=>(FIG[kind].h+FIG[kind].gap+2*FIG[kind].r)*k;
const roof=(cx,apex,half,w,c,slope=78/92)=>`<path d="M${n(cx-half)} ${n(apex+half*slope)}L${n(cx)} ${n(apex)}L${n(cx+half)} ${n(apex+half*slope)}" fill="none" stroke="${c}" stroke-width="${n(w)}" stroke-linecap="round" stroke-linejoin="round"/>`;

// ---- the name. units: x-height = 100, one stroke = 24, dots = 31
const W=24,H2=W/2,BASE=100-H2,DOT=15.5;
const LATIN=(()=>{const rb=38,rm=27,ru=31,rt=29,y0=110,th=142*Math.PI/180;let p=[],x=H2,dots=[],mark={};
  p.push(`M${x+62} -38H${x}V${BASE}M${x} 26H${x+40}`);
  const a=L=>{const cx=L+50;p.push(`M${n(cx+rb)} 50A${rb} ${rb} 0 1 0 ${n(cx-rb)} 50A${rb} ${rb} 0 1 0 ${n(cx+rb)} 50M${n(cx+rb)} ${H2}V${BASE}`);return cx+50;};
  let R=a(72);mark.a=[72,R];
  x=R+25+H2;p.push(`M${n(x)} ${H2}V${BASE}M${n(x)} ${H2+rm}a${rm} ${rm} 0 0 1 ${2*rm} 0V${BASE}M${n(x+2*rm)} ${H2+rm}a${rm} ${rm} 0 0 1 ${2*rm} 0V${BASE}`);
  R=x+4*rm+H2;x=R+25+H2;p.push(`M${n(x)} ${H2}V${BASE}`);dots.push({x,y:-34.5,k:'top'});
  R=x+H2;x=R+25+H2;p.push(`M${n(x)} -38V${BASE}`);
  R=x+H2;x=R+25+H2;const cx=x+2*ru-rt;
  p.push(`M${n(x)} ${H2}V${BASE-ru}a${ru} ${ru} 0 0 0 ${2*ru} 0M${n(x+2*ru)} ${H2}V${y0}A${rt} ${rt} 0 0 1 ${n(cx+rt*Math.cos(th))} ${n(y0+rt*Math.sin(th))}`);
  R=a(x+2*ru+H2+18);return {d:p.join(''),dots,x0:0,x1:R,top:-50,bot:y0+rt+H2};})();
const ARABIC=(()=>{const rf=24,cyf=26,Rf=30,R=28,r=25,tooth=38,al=-38;let p=[],dots=[];
  let cx=-H2-rf,ax=cx-rf-H2-26-H2;
  p.push(`M${n(cx+rf)} ${cyf}A${rf} ${rf} 0 1 0 ${n(cx-rf)} ${cyf}A${rf} ${rf} 0 1 0 ${n(cx+rf)} ${cyf}V${BASE-Rf}a${Rf} ${Rf} 0 0 1 ${-Rf} ${Rf}H${n(ax+R)}a${R} ${R} 0 0 1 ${-R} ${-R}V${al}`);
  dots.push({x:cx,y:-34.5,k:'top'});
  cx=ax-H2-25-H2-r;const cy=BASE-r;p.push(`M${n(cx+r)} ${cy}A${r} ${r} 0 1 0 ${n(cx-r)} ${cy}A${r} ${r} 0 1 0 ${n(cx+r)} ${cy}`);
  const t1=cx-r-H2-24-H2,l=t1-53,t2=l-53,a2=t2-53;
  p.push(`M${n(cx)} ${BASE}H${n(a2+R)}a${R} ${R} 0 0 1 ${-R} ${-R}V${al}M${n(t1)} ${tooth}V${BASE}M${n(l)} ${al}V${BASE}M${n(t2)} ${tooth}V${BASE}`);
  for(const t of [t1,t2])dots.push({x:t+20,y:133,k:'boy'},{x:t-20,y:133,k:'girl'});
  return {d:p.join(''),dots,x0:a2-H2,x1:0,top:-50,bot:133+DOT};})();
for(const g of [LATIN,ARABIC]){g.w=g.x1-g.x0;g.h=g.bot-g.top;}
// place the name: x = left edge (mm), y = top edge (mm), k = mm per unit
const FULL={top:C.or.main,boy:C.bl.main,girl:C.pk.main};
function name(g,x,y,k,c=C.ink,dots=FULL){return `<g transform="translate(${n(x-g.x0*k)} ${n(y-g.top*k)}) scale(${n(k*1000)/1000})"><path d="${g.d}" fill="none" stroke="${c}" stroke-width="${W}" stroke-linecap="round" stroke-linejoin="round"/>${g.dots.map(d=>`<circle cx="${n(d.x)}" cy="${n(d.y)}" r="${DOT}" fill="${dots?dots[d.k]:c}"/>`).join('')}</g>`;}
const NH=ARABIC.h>LATIN.h?ARABIC.h:LATIN.h; // height used in lockups (201 units)
// ---- lockups. S = icon side (mm); 1 name unit = S/240; gap = S/6
const lk=S=>({k:S/240,gap:S/6,top:(S-NH*S/240)/2});
// o: {t: theme, c: letters colour, dots, mono: draw the bare mark instead of the square icon}
const emblem=(x,y,S,o)=>o.mono?mark(x+(S-S*.96*mark.ratio)/2,y+S*.02,S*.96,o.c):icon(x,y,S,o.t||C.or);
const lockW={ar:S=>S+S/6+ARABIC.w*S/240,en:S=>S+S/6+LATIN.w*S/240,bi:S=>S+S/3+(ARABIC.w+LATIN.w)*S/240};
function lockAr(x,y,S,o={}){const m=lk(S),w=ARABIC.w*m.k;return name(ARABIC,x,y+m.top,m.k,o.c||C.ink,o.dots===undefined?FULL:o.dots)+emblem(x+w+m.gap,y,S,o);}
function lockEn(x,y,S,o={}){const m=lk(S);return emblem(x,y,S,o)+name(LATIN,x+S+m.gap,y+m.top,m.k,o.c||C.ink,o.dots===undefined?FULL:o.dots);}
function lockBi(x,y,S,o={}){const m=lk(S),w=LATIN.w*m.k,d=o.dots===undefined?FULL:o.dots;return name(LATIN,x,y+m.top,m.k,o.c||C.ink,d)+emblem(x+w+m.gap,y,S,o)+name(ARABIC,x+w+S+2*m.gap,y+m.top,m.k,o.c||C.ink,d);}
// vertical: icon, Arabic name and Latin name share one width S
const lockVh=S=>S+S*.2+ARABIC.h*S/ARABIC.w+S*.13+LATIN.h*S/LATIN.w;
function lockV(x,y,S,o={}){const d=o.dots===undefined?FULL:o.dots,ka=S/ARABIC.w,kl=S/LATIN.w,y2=y+S*1.2,y3=y2+ARABIC.h*ka+S*.13;return emblem(x,y,S,o)+name(ARABIC,x,y2,ka,o.c||C.ink,d)+name(LATIN,x,y3,kl,o.c||C.ink,d);}
module.exports={lockAr,lockEn,lockBi,lockV,lockVh,lockW,lk,SHIELD,ROOF,PEOPLE,stroke,glyph,mini,miniCut,icon,mark,MB,fig,figFill,FIG,roof,LATIN,ARABIC,name,NH,W,DOT,n,id,grad,FULL};
if(require.main===module)console.log('latin',LATIN.w,LATIN.top,LATIN.bot,'arabic',ARABIC.w,ARABIC.top,ARABIC.bot);
