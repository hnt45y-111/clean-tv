// Palette of the Familya identity + colour maths (OKLCH, WCAG contrast)
const h2r=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255);
const lin=c=>c<=.04045?c/12.92:((c+.055)/1.055)**2.4, gam=c=>c<=.0031308?12.92*c:1.055*c**(1/2.4)-.055;
const r2h=r=>'#'+r.map(c=>Math.round(Math.min(1,Math.max(0,c))*255).toString(16).padStart(2,'0')).join('').toUpperCase();
function fromLch(L,C,H){const conv=C=>{const a=C*Math.cos(H*Math.PI/180),b=C*Math.sin(H*Math.PI/180);const l=(L+.3963377774*a+.2158037573*b)**3,m=(L-.1055613458*a-.0638541728*b)**3,s=(L-.0894841775*a-1.291485548*b)**3;return [4.0767416621*l-3.3077115913*m+.2309699292*s,-1.2684380046*l+2.6097574011*m-.3413193965*s,-.0041960863*l-.7034186147*m+1.707614701*s]};let c=C,rgb=conv(c);while(rgb.some(v=>v<-.0005||v>1.0005)&&c>0){c-=.002;rgb=conv(c)}return r2h(rgb.map(v=>gam(Math.max(0,v))))}
const lum=h=>{const [r,g,b]=h2r(h).map(lin);return .2126*r+.7152*g+.0722*b};
const contrast=(a,b)=>{const x=lum(a),y=lum(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05)};
const mix=(a,b,t=.5)=>{const x=h2r(a),y=h2r(b);return r2h(x.map((v,i)=>v+(y[i]-v)*t))};
const rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));

const theme=(light,deep,tint,text)=>({tint,light,main:mix(light,deep),deep,text});
const C={
  or:theme('#FFA24C','#E8602C','#FFF2E8','#B84312'), // light + deep = the approved icon
  bl:theme('#6CB8FF','#2A6FEA','#EBF5FF','#1C55BF'),
  pk:theme('#FF97C4','#E6438A','#FFEFF6','#AE1F60'),
  ink:'#22203A', ink2:'#5D5B75', line:'#DAD9E4', soft:'#F5F5F9', white:'#FFFFFF',
  ok:'#12805A', wait:'#FFC629', stop:'#C8202E',
};
module.exports={C,contrast,mix,rgb,fromLch,lum,h2r};
if(require.main===module){const p=(n,h)=>console.log(n.padEnd(10),h,'rgb',rgb(h).join(','),'white',contrast(h,'#FFFFFF').toFixed(2),'ink',contrast(h,C.ink).toFixed(2));
 for(const t of ['or','bl','pk'])for(const s of Object.keys(C[t]))p(t+'.'+s,C[t][s]);for(const k of ['ink','ink2','line','soft','ok','wait','stop'])p(k,C[k]);
 for(const t of ['or','bl','pk'])console.log(t,'text on tint',contrast(C[t].text,C[t].tint).toFixed(2));}
