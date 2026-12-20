// Project a small line model on the handoff canvas while the castle renderer wakes up.
const edges=[], windows=[];
function tower(x,z,r,h,roof) {
  const peak=[x,h+roof,z];
  const ring=(i,y)=>[x+r*Math.cos(i*Math.PI/4),y,z+r*Math.sin(i*Math.PI/4)];
  for(let i=0;i<8;i++){
    for(const y of [0,.16,h-.18,h]) edges.push([ring(i,y),ring(i+1,y)]);
    edges.push([ring(i,0),ring(i,h)],[ring(i,h),peak]);
  }
  edges.push([peak,[x,h+roof+.28,z]]);
  for(let y=.6;y<h-.37;y+=.77){
    for(const u of [-.35,.35])windows.push([x+r*u,y,z+r*.86]);
  }
}
tower(0,-1.2,1.08,4.35,1.72);
for(const s of [-1,1]){
  tower(s*1.52,-.65,.61,3.54,1.51);
  tower(s*2.83,.24,.68,2.52,1.32);
  tower(s*.85,1.56,.42,2.72,1.13);
  for(const y of [0,1.77,1.94])edges.push([[s*.84,y,1.56],[s*2.83,y,.24]]);
  for(let j=0;j<5;j++)windows.push([s*(1.3+j*.26),1.08,1.4-j*.17]);
  edges.push([[s*.44,0,1.89],[s*.44,1.14,1.89]],[[s*.44,1.14,1.89],[0,1.65,1.89]]);
}
edges.push([[-.85,2.15,1.56],[.85,2.15,1.56]]);
const ease=x=>{const t=Math.min(1,Math.max(0,x));return t*t*(3-2*t);};
export function drawCastleSignal(c,w,h,t){
  if(t>3.45)return;
  c.save();
  const fade=1-ease((t-2.36)/1.09);
  const size=Math.min(w*.113,h*.11)*(1+.5*(1-fade));
  const angle=.56*(1-ease(t/2.95)), sn=Math.sin(angle),cs=Math.cos(angle);
  const project=([x,y,z])=>{
    const d=z*cs-x*sn, k=size*13/(13-d);
    return [w/2+(x*cs+z*sn)*k,h*.5+(2.83-y+d*.15)*k];
  };
  c.globalAlpha=fade;
  const sky=c.createRadialGradient(w/2,h*.46,0,w/2,h*.46,Math.max(w,h)*.74);
  sky.addColorStop(0,'#452961');sky.addColorStop(1,'#080b1b');
  c.fillStyle=sky;c.fillRect(0,0,w,h);
  c.fillStyle='#ffefcb';c.shadowColor='#ffd3a3';c.shadowBlur=23;
  c.globalAlpha=fade*ease((t-1.6)*2);
  c.beginPath();c.arc(w/2+size*2.48,h*.5-size*2.12,size*.57,0,Math.PI*2);c.fill();
  c.shadowBlur=0;c.font='10px monospace';
  const form=ease((t-.18)/1.45);
  c.lineWidth=1;c.strokeStyle='#e2c3ff';
  edges.forEach(([a,b],i)=>{
    const [x,y]=project(a),[u,v]=project(b);
    c.globalAlpha=fade*form*.58;
    c.beginPath();c.moveTo(x,y);c.lineTo(x+(u-x)*form,y+(v-y)*form);c.stroke();
    c.globalAlpha=fade*(.52+.42*Math.sin(i*17+t*4));
    c.fillStyle=i%3?'#ffe9ac':'#a0ffee';
    const px=x*form+(1-form)*(w*((i*.618)%1)+size*Math.sin(i+t*2));
    const py=y*form+(1-form)*(h*((i*.781)%1)+size*Math.cos(i+t*2));
    if(form<.46)c.fillText(i%2?'7A':'1C',px,py);
    else c.fillRect(px,py,2,2);
  });
  c.fillStyle='#ffcb71'; c.shadowColor='#ffad53';c.shadowBlur=9;
  windows.forEach((point,i)=>{
    const [x,y]=project(point);
    c.globalAlpha=fade*ease((t-1.24-i*.015)*3);
    c.fillRect(x-size*.045,y,size*.09,size*.21);
  });
  c.restore();
}
