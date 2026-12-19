import * as THREE from 'three';

const tau = Math.PI * 2;
const brass = '#edbd74';
const pale = '#ffe5ae';
const garnet = '#bc325c';

// Build the embossed ribbons as one indexed mesh per moving part.
function metalwork(parent, name, z, geo, mat) {
  const vertices = [], colors = [], indices = [];
  function stroke(points, width, tint = brass) {
    const color = new THREE.Color(tint);
    let offset = vertices.length / 3;
    for (let i = 0; i < points.length; i++) {
      const [x,y] = points[i];
      const a = points[Math.max(0,i-1)], b = points[Math.min(i+1,points.length-1)];
      const angle = Math.atan2(b[1]-a[1], b[0]-a[0]);
      for (const k of [-1,0,1]) {
        vertices.push(x - Math.sin(angle)*width*k, y + Math.cos(angle)*width*k, k ? 0 : width*0.36);
        color.toArray(colors, colors.length);
      }
      if (i) for (const j of [offset-3,offset-2]) indices.push(j,j+3,j+1,j+1,j+3,j+4);
      offset += 3;
    }
  }
  function curve(n, fn, width, tint) {
    stroke(Array.from({length:n+1},(_,i)=>fn(i/n)),width,tint);
  }
  function rose(x,y,r,n=8) {
    for (const [radius,thickness,color] of [[1,.041,brass],[.87,.023,pale],[.22,.11,garnet]]) {
      curve(40,t=>[x+r*radius*Math.cos(t*tau),y+r*radius*Math.sin(t*tau)],r*thickness,color);
    }
    curve(n*12,t=>{
      const a = tau*t, d = r*(.55+.28*Math.cos(n*a));
      return [x+d*Math.cos(a),y+d*Math.sin(a)];
    },r*.046,pale);
  }
  function finish() {
    const geometry = geo(new THREE.BufferGeometry());
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
    geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    const mesh = new THREE.Mesh(geometry,mat(new THREE.MeshStandardMaterial({
      vertexColors:true, side:THREE.DoubleSide, metalness:.36, roughness:.34, emissive:0x482008,
    })));
    mesh.position.z = z;
    mesh.name = name;
    parent.add(mesh);
    return mesh;
  }
  return {stroke,curve,rose,finish};
}

export function doorInlay(panel, track) {
  const art = metalwork(panel,'lancet-panel',.555,track,track);
  for (const sign of [-1,1]) {
    for (const r of [.41,.35]) {
      art.curve(28,t=>[sign*r*Math.sin(Math.PI*t)**.65,.46-.92*t],.009);
    }
    art.stroke([[sign*.44,-.45],[sign*.44,.45],[sign*.26,.45]],.008,pale);
    for (const end of [-1,1]) art.rose(sign*.31,end*.36,.075,4);
  }
  art.rose(0,0,.26);
  for (const sign of [-1,1]) art.stroke([[0,sign*.15],[0,sign*.41]],.009);
  // Compensate for the raised panel's shallow depth.
  const mesh = art.finish();
  mesh.scale.z = 8;
}

export function frameInlay(frame, track, index) {
  const art = metalwork(frame,'reliquary-frame',.052,track,track);
  for (const s of [-1,1]) {
    for (const d of [.472,.495]) {
      art.stroke([[-d,s*d],[d,s*d]],.004);
      art.stroke([[s*d,-d],[s*d,d]],.004);
    }
    for (const v of [-1,1]) {
      const x = s*.495, y = v*.495;
      art.rose(x,y,.056,6);
      art.stroke([[x-.07*s,y],[x,y+.12*v],[x+.07*s,y],[x,y-.07*v]],.006,pale);
      art.curve(26,t=>[x+s*.042*Math.sin(Math.PI*t),y-v*.32*t],.006);
    }
    art.curve(28,t=>[s*.46*t,.675-.18*Math.sin(t*Math.PI/2)],.008);
    art.curve(28,t=>[s*.39*t,.62-.12*Math.sin(t*Math.PI/2)],.004,pale);
    art.stroke([[s*.48,-.5],[0,-.565]],.006);
    art.rose(s*.28,.526,.034,5);
  }
  art.rose(0,.655,.058,6+index%3);
  art.rose(0,-.567,.043,5);
  return art.finish();
}

export function illuminateLetter(root, flap, w, h, geo, mat) {
  const border = metalwork(root,'letter-gilt-border',.059,geo,mat);
  const lace = metalwork(flap,'hinged-filigree',.004,geo,mat);
  for (const s of [-1,1]) {
    const x = s*(w/2-.06);
    border.stroke([[0,.06],[x,.06],[x,h-.06]],.012);
    border.stroke([[0,.1],[x-.05*s,.1],[x-.05*s,h-.1]],.005,pale);
    border.rose(x-.15*s,.22,.123,6);
    border.curve(24,t=>[x-s*(.21+.53*t),.15+.09*Math.sin(t*Math.PI)],.009);
    lace.stroke([[0,-.055],[x*.92,-.055],[0,-h*.598]],.012);
    lace.stroke([[0,-.105],[x*.82,-.105],[0,-h*.551]],.006,pale);
    lace.curve(48,t=>[s*(.22+.78*t),-.27-.3*(1-t)+.115*Math.sin(t*tau)],.012);
    lace.rose(.56*s,-.31,.10,5);
    for (let i=0;i<5;i++) lace.rose(s*(.19+.19*i),-h*.52+.15*i,.032,4);
  }
  lace.rose(0,-.49,.304,10);
  border.finish();
  lace.finish();
}

// Painted leadwork shares the window's UVs. Correct for the tall physical opening.
export function stainedGlass(c,w,h,small=false) {
  c.save();
  c.scale(w/800,h/(small?1600:1040));
  const H = small?1600:1040;
  const g = c.createLinearGradient(0,0,0,H);
  g.addColorStop(0,'#1c1539');
  g.addColorStop(.4,'#58326a');
  g.addColorStop(1,'#111427');
  c.fillStyle=g;
  c.fillRect(0,0,800,H);
  c.lineWidth=7;
  c.strokeStyle='#171329';
  for(let x=0;x<=800;x+=100) {
    for(let y=0;y<H+120;y+=160) {
      c.beginPath();
      c.moveTo(x,y-80);c.lineTo(x+50,y);c.lineTo(x,y+80);c.lineTo(x-50,y);c.closePath();
      c.fillStyle=['#573465','#32376c','#652e59','#24455f'][(x/100+3*y/160)%4];
      c.fill();c.stroke();
    }
  }
  for(const x of [140,400,660]) {
    c.beginPath();c.moveTo(x-116,H);
    c.lineTo(x-116,685);c.quadraticCurveTo(x-116,570,x,487);
    c.quadraticCurveTo(x+116,570,x+116,685);c.lineTo(x+116,H);
    c.strokeStyle='#170f24';c.lineWidth=24;c.stroke();
    c.strokeStyle=brass;c.lineWidth=5;c.stroke();
  }
  function rose(x,y,r,n) {
    c.save();c.translate(x,y);c.scale(r/250,r/250);
    c.beginPath();c.arc(0,0,250,0,tau);
    c.fillStyle='#140d28';c.fill();c.lineWidth=7;c.strokeStyle=brass;c.stroke();
    for(let i=0;i<n;i++) {
      c.rotate(tau/n);
      c.beginPath();c.moveTo(0,-38);
      c.bezierCurveTo(-40,-99,-66,-175,0,-232);
      c.bezierCurveTo(66,-175,40,-99,0,-38);
      const petal=c.createLinearGradient(0,-40,0,-232);
      petal.addColorStop(0,'#fff0ae');petal.addColorStop(.45,i%2?'#ce487e':'#7973da');
      petal.addColorStop(1,i%2?'#5c1745':'#214080');
      c.fillStyle=petal;c.fill();c.lineWidth=3;c.stroke();
      c.beginPath();c.ellipse(0,-171,13,28,0,0,tau);c.fillStyle=pale;c.fill();
    }
    c.beginPath();c.arc(0,0,36,0,tau);c.fillStyle='#ffe2a1';c.fill();c.stroke();
    c.restore();
  }
  rose(400,295,231,12);
  for(const x of [140,400,660]) rose(x,659,82,8);
  c.restore();
}

export function lancetTexture(track) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  stainedGlass(canvas.getContext('2d'),256,512,true);
  const texture = track(new THREE.CanvasTexture(canvas));
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

export function crownInlay(face, side, radius, spring, track) {
  const art = metalwork(face, 'crescent-coronet', .116, track, track);
  for (const r of [.35,.405]) {
    art.curve(48,t=>[r*Math.cos(t*tau),r*Math.sin(t*tau)],.011);
  }
  for (let i=0;i<8;i++) {
    const a = i*tau/8;
    art.rose(.382*Math.cos(a),.382*Math.sin(a),.048,4);
  }
  for (const s of [-1,1]) {
    art.curve(20,t=>[s*(.53-.53*t*t),-.35+.97*t],.014,pale);
  }
  const mesh = art.finish();
  mesh.position.x = -side*radius*.5;
  mesh.position.y = spring+radius*.42;
}
