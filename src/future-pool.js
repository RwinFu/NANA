import * as THREE from 'three';
import { firework } from './birthday-ending.js';

const ease=THREE.MathUtils.smoothstep;
export function firstExit(before,after,x,width,door) {
  return before!=null && before<=door && after>door && Math.abs(x)<width;
}

// A second view rendered to water only. The courtyard and its sky stay in the present.
export function futurePool({scene,camera,renderer,hero,controls,audio,finish}) {
  const shot=new THREE.Scene();
  const sky=document.createElement('canvas');
  sky.width=sky.height=512;
  const c=sky.getContext('2d'),texture=new THREE.CanvasTexture(sky);
  texture.colorSpace=THREE.SRGBColorSpace;
  shot.background=texture;
  const light=new THREE.DirectionalLight(0xffdfca,1.75);
  light.position.set(1,3,4);
  shot.add(light,new THREE.HemisphereLight(0xffebff,0xd1a0bd,1.45));
  const eye=new THREE.PerspectiveCamera(39,1,.05,12);
  eye.position.set(0,1.23,2.95);
  const target=new THREE.WebGLRenderTarget(512,512);
  const mat=new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,depthTest:false,
    uniforms:{image:{value:target.texture},t:{value:0}},
    vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`uniform float t;uniform sampler2D image;varying vec2 v;
      void main(){
        float d=distance(v,vec2(.5)), age=max(0.,t-9.75);
        float wave=sin(d*84.-age*19.)*exp(-abs(d-age*.38)*12.)*smoothstep(0.,.1,age);
        vec2 uv=v+vec2(.003*sin(v.y*95.+t*3.),.002*cos(t*4.+v.x*30.))+(v-.5)*wave*.32;
        float alpha=(1.-smoothstep(.38,.5,d))*smoothstep(3.,4.1,t)*(1.-smoothstep(9.8,11.3,t));
        gl_FragColor=vec4(texture2D(image,uv).rgb*vec3(.85,.96,1.18)+.115*abs(wave),alpha);
        #include <colorspace_fragment>
      }`
  });
  const pool=new THREE.Mesh(new THREE.PlaneGeometry(1.22,1.16),mat);
  pool.rotation.x=-Math.PI/2;
  pool.position.set(-14,.445,8.82);
  pool.renderOrder=12;
  const drop=new THREE.Mesh(new THREE.SphereGeometry(.017,12,8),new THREE.MeshBasicMaterial({color:0xc2ecff}));
  drop.renderOrder=13;
  scene.add(pool,drop);
  const start=camera.position.clone(),q=camera.quaternion.clone();
  const end=pool.position.clone().add(new THREE.Vector3(0,1.34/Math.min(1,camera.aspect),.28));
  const endQ=camera.clone(); endQ.position.copy(end);endQ.lookAt(pool.position);
  const held=hero.isHolding();
  controls.setFilmRunning(true);
  const skip=document.createElement('button');
  skip.id='pool-skip';skip.textContent='رد کردن  ›';document.body.append(skip);
  let t=0,done=false,hit=false;
  function stop(){
    if(done)return;
    done=true;
    skip.remove();window.removeEventListener('keydown',key,true);
    if(hero.isHolding()!==held)hero.toggleHolding();
    controls.setFilmRunning(false);
    camera.position.copy(start);camera.quaternion.copy(q);
    scene.remove(pool,drop);
    for(const obj of [pool.geometry,mat,drop.geometry,drop.material,target,texture])obj.dispose();
    finish();
  }
  function key(e){if(e.code==='Escape'){e.preventDefault();e.stopImmediatePropagation();stop();}}
  skip.onclick=stop;window.addEventListener('keydown',key,true);
  audio.echo();
  return {update(dt){
    if(done || document.hidden)return;
    t+=dt;
    if(t>=13.3){stop();return;}
    const k=ease(t,0,3.8)*(1-ease(t,10.9,13.3));
    camera.position.lerpVectors(start,end,k);
    camera.position.y+=Math.sin(Math.PI*k)*3.2;
    camera.quaternion.slerpQuaternions(q,endQ.quaternion,k);
    mat.uniforms.t.value=t;
    drop.visible=t>9.15 && t<9.75;
    drop.position.copy(pool.position);drop.position.y+=.8*(1-ease(t,9.15,9.75));
    if(t>=9.75&&!hit){hit=true;audio.chime(1046);}
    if(t>=4.5 && t<10.7 && !hero.isHolding())hero.toggleHolding();
    if(t>=10.7 && hero.isHolding()!==held)hero.toggleHolding();
    hero.animate(Math.min(.05,dt),t,false,false,true);
    if(t<3 || t>11.4)return;
    const bg=c.createLinearGradient(0,0,0,512);
    bg.addColorStop(0,'#100d29');bg.addColorStop(1,'#754378');
    c.fillStyle=bg;c.fillRect(0,0,512,512);
    for(let i=0;i<5;i++)firework(c,t-5.3-i*.87,i,512,512);
    texture.needsUpdate=true;
    const root=hero.root, parent=root.parent, original=root.position.clone(),rot=root.quaternion.clone();
    const previous=renderer.getRenderTarget();
    try {
      shot.add(root);
      root.position.set(hero.lead()==='boy'?-.475:.375,0,0);
      root.rotation.set(0,0,0);
      renderer.setRenderTarget(target);renderer.render(shot,eye);
    } finally {
      renderer.setRenderTarget(previous);parent.add(root);
      root.position.copy(original);root.quaternion.copy(rot);root.updateMatrixWorld(true);
    }
  }};
}
