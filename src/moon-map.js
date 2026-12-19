import {Vector3} from 'three';

export function moonMap(layout,release,track) {
  const box=document.createElement('div');
  box.id='moon-map';box.hidden=true;
  box.innerHTML=`<button aria-label="نقشه قلعه (M)"><canvas width="600" height="600"></canvas></button>
    <div dir="rtl">◆ مهشید　● فاطمه　✦ مقصد<br>◉ حوض　✿ گل‌فروشی　🏍 موتور　✉ نامه<br><button>پنهان کردن نقشه</button></div>`;
  document.body.append(box);
  const [toggle,hide]=box.querySelectorAll('button'),c=box.querySelector('canvas').getContext('2d');
  let large=false,hidden=false,last=-1,available=false;
  try {hidden=localStorage.getItem('nana-map')==='off';} catch { /* private browsing */ }
  const point=new Vector3();
  function show(value){
    large=value;
    box.classList.toggle('expanded',large);
    toggle.setAttribute('aria-expanded',String(large));
    if(large) release();
    last=-1;
  }
  function change(){
    hidden=!hidden;
    try {localStorage.setItem('nana-map',hidden?'off':'on');} catch { /* session only */ }
    show(false);
  }
  hide.onclick=change;
  toggle.onclick=()=>hidden?change():show(!large);
  window.addEventListener('keydown',e=>{
    if(!available || e.repeat || e.ctrlKey || e.metaKey || e.altKey || /INPUT|TEXTAREA/.test(e.target.tagName))return;
    if(e.code==='KeyM'){e.preventDefault(); if(hidden) change(); show(!large);}
    if(e.code==='Escape' && large)show(false);
  });
  const gold='#efce8d';
  function draw(t,ok,h,w,bike,cats){
    available=ok;
    box.hidden=!ok;
    if(!ok){if(large)show(false);return;}
    box.classList.toggle('folded',hidden);
    if(hidden || (last>=0 && t-last<.085))return;
    last=t;
    const p=h.root.position, inside=p.z<0 && Math.abs(p.x)<12.4;
    const scale=large?3.9:inside?17:10;
    const X=x=>300+(x-(large?29:p.x))*scale,Z=z=>300+(z-(large?1:p.z))*scale;
    const bg=c.createRadialGradient(300,300,18,300,300,310);
    bg.addColorStop(0,'#382842');bg.addColorStop(1,'#110e21');
    c.fillStyle=bg;c.fillRect(0,0,600,600);
    function rect(x,z,a,b,fill){
      c.fillStyle=fill;c.strokeStyle='#c09966';c.lineWidth=2;
      c.fillRect(X(x),Z(z),a*scale,b*scale);c.strokeRect(X(x),Z(z),a*scale,b*scale);
    }
    function glyph(x,z,s,color=gold,size=large?21:44){
      c.font='bold '+size+'px sans-serif';c.textAlign='center';c.textBaseline='middle';
      c.lineWidth=5;c.strokeStyle='#160b20';c.fillStyle=color;
      c.strokeText(s,X(x),Z(z));c.fillText(s,X(x),Z(z));
    }
    c.beginPath();
    for(const [x,z] of track.points)c.lineTo(X(x),Z(z));
    c.closePath();c.strokeStyle='#716279';c.lineJoin='round';c.lineWidth=7*scale;c.stroke();
    c.strokeStyle=gold;c.lineWidth=1;c.stroke();
    rect(-22,0,44,26,'#26393b');rect(-2,0,4,26,'#59455a');
    rect(-3.85,-40,7.7,40,'#654359');
    for(const room of layout.privateRooms){
      rect(room.x0,room.z0,room.x1-room.x0,room.z1-room.z0,'#443159');
      glyph(room.side*8,-9,large?(room.side>0?'ف':'م'):room.name.slice(5),'#ffe2cb',large?19:30);
    }
    c.strokeStyle='#ba9769';c.lineWidth=scale*1.6;
    c.beginPath();c.moveTo(X(-19),Z(-34));c.lineTo(X(-19),Z(8));c.lineTo(X(-2),Z(8));c.stroke();
    glyph(-14,8,'◉','#97e7fd');glyph(w.flowers.centre.x,w.flowers.centre.z,'✿','#ff97b0');
    glyph(0,-38.9,'✉');if(bike)glyph(bike.position.x,bike.position.z,'🏍');
    if(cats?.visible)for(const cat of cats.children.slice(0,2)){cat.getWorldPosition(point);glyph(point.x,point.z,'🐾',gold,large?14:27);}
    if(large){
      glyph(-20,-28,'گل‌فروشی',gold,14);
      glyph(-14,15,'حوض',gold,14);
      glyph(50,22,'پیست',gold,16);
      glyph(0,-32,'نامه',gold,14);
    }
    const goal=p.x>26?track.pit:inside?layout.envelope:{x:0,z:0};
    const dx=X(goal.x)-300,dz=Z(goal.z)-300,k=Math.min(1,241/Math.max(1,Math.hypot(dx,dz)));
    glyph((dx*k+300-X(0))/scale,(dz*k+300-Z(0))/scale,'✦','#ffdf81',large?20:37);
    for(const [name,sign,color] of [['Fatemeh_GLTF','●','#ffa2d0'],['Mahshid_Steampunk_GLTF','◆','#92eeff']]){
      const model=h.root.getObjectByName(name);
      if(model){model.getWorldPosition(point);glyph(point.x+(sign==='●'?1:-1)*Math.max(0,8/scale-.42),point.z,sign,color,large?13:18);}
    }
    c.save();c.translate(X(p.x),Z(p.z));c.rotate(-h.root.rotation.y);
    c.fillStyle='white';c.beginPath();c.moveTo(0,26);c.lineTo(-8,12);c.lineTo(8,12);c.fill();c.restore();
    for(const r of [274,287]){c.beginPath();c.arc(300,300,r,0,Math.PI*2);c.strokeStyle=gold;c.lineWidth=3;c.stroke();}
    c.fillStyle=gold;c.font='bold 27px serif';c.fillText('N',300,38);
  }
  return {draw,get expanded(){return large;}};
}
