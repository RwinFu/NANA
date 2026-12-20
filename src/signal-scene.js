// Local story graphics. Coordinates, node IDs and signal samples are synthetic.
import { sfx } from './sfx.js';

const tau = Math.PI * 2;
const events = [
  'Exchange clock held', 'Quote stream interrupted', 'Buffer replay started',
  'Order 7A · no signature', 'Second channel found', 'Signal split into two',
  'Route 1C · synchronized', 'Pattern 7A · 1C · 7A', 'Portrait pair matched',
  '14 shared memories', 'Nocturnal Castle located',
];

function surface(canvas, draw) {
  const w = canvas.clientWidth, h = canvas.clientHeight;
  if (!w || !h) return;
  const scale = Math.min(1.6, devicePixelRatio);
  if (canvas.width !== Math.round(w*scale) || canvas.height !== Math.round(h*scale)) {
    canvas.width = Math.round(w*scale);
    canvas.height = Math.round(h*scale);
  }
  const c = canvas.getContext('2d');
  c.setTransform(scale,0,0,scale,0,0);
  c.clearRect(0,0,w,h);
  draw(c,w,h);
}

function network(c,w,h,t,color) {
  const r = Math.min(w,h)*.39;
  c.translate(w/2,h/2);
  const glow = c.createRadialGradient(0,0,0,0,0,r*1.35);
  glow.addColorStop(0,color+'30'); glow.addColorStop(1,color+'00');
  c.fillStyle=glow; c.fillRect(-w/2,-h/2,w,h);
  c.strokeStyle=color+'55';
  for (const k of [1.12,1.19]) {
    c.beginPath(); c.arc(0,0,r*k,0,tau); c.stroke();
  }
  for (let i=0;i<120;i++) {
    c.rotate(tau/120); c.fillStyle=color+'99'; c.fillRect(r*1.12,0,r*(i%5?.016:.068),1);
  }
  const nodes=Array.from({length:110},(_,i)=>{
    const y=2*i/109-1, a=i*2.39996+t*.42, z=Math.sin(a)*Math.sqrt(1-y*y);
    return [r*Math.cos(a)*Math.sqrt(1-y*y),r*(y*.94-z*.34),r*(z*.94+y*.34)];
  });
  for (const [i,[x,y,z]] of nodes.entries()) {
    c.globalAlpha=.4+.55*(z/r+1)/2;
    for(const d of [5,8,13]) {
      const next=nodes[i+d];
      if(!next || Math.hypot(next[0]-x,next[1]-y,next[2]-z)>r*.61)continue;
      c.beginPath(); c.moveTo(x,y); c.lineTo(...next.slice(0,2)); c.stroke();
      if(i%6===0){
        const p=(t*1.36+i*.17)%1;
        c.fillStyle='#ffde9e'; c.fillRect(x+(next[0]-x)*p,y+(next[1]-y)*p,2.5,2.5);
      }
    }
    c.fillStyle=i%11===0?'#ff697e':color;
    c.beginPath(); c.arc(x,y,i%11===0?3.4:1.55,0,tau); c.fill();
  }
  c.globalAlpha=1;
  c.font='bold 11px monospace';
  for(const [i,label] of [[37,'7A'],[71,'1C'],[47,'??']]){
    const [x,y]=nodes[i];
    c.fillStyle='#0a1525'; c.fillRect(x-14,y-10,28,20);
    c.strokeStyle=color; c.strokeRect(x-14,y-10,28,20);
    c.fillStyle='#fff'; c.fillText(label,x-7,y+4);
  }
}

export function signalScene(root,players,face) {
  const screen=root.querySelector('.duel-incident-terminal');
  const globe=screen.querySelector('.signal-globe'), wave=screen.querySelector('.signal-wave');
  const status=screen.querySelector('.signal-status'), log=screen.querySelector('.signal-events');
  const ids=screen.querySelector('.signal-pair');
  ids.innerHTML=players.map(p=>`<div><img src="${face(p.id)}" alt=""><b>${p.name}</b></div>`).join('');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  let last=-1, step=-1, nextKey=1.2;
  return (elapsed)=>{
    const tick=Math.floor(elapsed*(reduced?4:24));
    if(last===tick)return;
    last=tick;
    const t=reduced?0:elapsed;
    const n=Math.floor(elapsed);
    if(n!==step){
      step=n;
      screen.style.setProperty('--beam',n>=7?'#d8aeff':'#55f9cb');
      screen.classList.toggle('matched',n>=7);
      status.textContent=n<3?'SIGNAL LOST':n<7?'TRACING  /  7A':'VERIFIED  /  02';
      log.textContent=events.slice(0,n+1).map((line,i)=>String(i).padStart(2,'0')+'  '+line).join('\n');
      log.scrollTop=log.scrollHeight;
      if(n===1)sfx.play('interference');
      if(n===7||n===8)sfx.play('pulse');
    }
    if(elapsed>=nextKey && n<7){sfx.play('key');nextKey=elapsed+.065+.13*Math.random();}
    screen.style.setProperty('--scan', Math.round(elapsed*10)+'%');
    const ink=n>=7?'#d8aeff':'#55f9cb';
    surface(globe,(c,w,h)=>network(c,w,h,t,ink));
    surface(wave,(c,w,h)=>{
      c.strokeStyle=ink;c.lineWidth=1.6;c.beginPath();
      for(let x=0;x<w;x++){
        const a=x/w*18+t*4, peak=Math.pow(Math.abs(Math.cos(a*.5)),18);
        c.lineTo(x,h*(.5+.09*Math.sin(a*3)+.36*peak*Math.sin(a*11)));
      }
      c.stroke();
    });
  };
}
