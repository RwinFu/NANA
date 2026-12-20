import * as THREE from 'three';

import { assetUrl } from './guest.js';

function spectacles(head) {
  const rim = new THREE.MeshStandardMaterial({color:0x151219,roughness:.36});
  const wire = (points,r,loop=false) => {
    const curve=new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p)),loop);
    const piece=new THREE.Mesh(new THREE.TubeGeometry(curve,loop?40:12,r,6,loop),rim);
    piece.position.set(0,-.015,.004);
    head.add(piece);
  };
  for (const s of [-1,1]) {
    const points=Array.from({length:24},(_,i)=>{
      const a=i*Math.PI/12,x=Math.cos(a),y=Math.sin(a);
      return [s*(.038+.029*x+.003*y),.096+.0165*Math.sign(y)*Math.abs(y)**.78+.002*x,.099-.009*x-.004*x*x];
    });
    wire(points,.00165,true);
    wire([[s*.067,.103,.086],[s*.078,.104,.060],[s*.081,.096,.008],[s*.078,.08,-.012]],.0018);
  }
  wire([[-.011,.101,.103],[0,.105,.106],[.011,.101,.103]],.002);
}

// Landmarks in pixels on the two authored 864 × 1152 portrait maps.
export function portraitMotion(model, mah) {
  const expression = new THREE.Vector4();
  model.traverse(mesh => {
    if (!mesh.isMesh) return;
    const m = mesh.material;
    if (/hair|strands|Raven|Chestnut|Honey|Dark brown/i.test(m.name)) {
      m.roughness = .56;
      m.envMapIntensity = .36;
      m.color.multiplyScalar(1.09);
    }
    if (/^(Skin|Warm skin|Ear)$/.test(m.name)){
      m.color.multiplyScalar(.62);
      m.envMapIntensity=.22;
    }
    if (!m.map || !/portrait|face/i.test(m.name)) return;
    m.color.setScalar(mah ? .48 : .51);
    m.emissiveMap = m.map;
    m.emissive.setRGB(.29,.265,.255);
    m.envMapIntensity = .18;
    m.roughness = .87;
    const geo = mesh.geometry, p = geo.attributes.position;
    for (let i=0;i<p.count;i++) {
      const jaw = 1 - THREE.MathUtils.smoothstep(p.getY(i),mah?1.49:1.45,mah?1.61:1.56);
      p.setX(i,p.getX(i)*(1-jaw*(mah?.047:.049)));
    }

    geo.computeVertexNormals();
    // Keep the embedded GLB portrait visible until its higher-resolution map is ready.
    const ready = {value:0};
    const path = mah ? 'models/mahshid-face.jpg' : 'models/fatemeh-face.jpg';
    const face = new THREE.TextureLoader().load(assetUrl(path), () => { ready.value=1; });
    face.flipY=false;
    face.colorSpace=THREE.SRGBColorSpace;
    m.customProgramCacheKey = () => mah ? 'mahshid-v4' : 'fatemeh-v4';
    m.onBeforeCompile = shader => {
      shader.uniforms.newFace={value:face};
      shader.uniforms.faceReady=ready;
      shader.fragmentShader='uniform sampler2D newFace; uniform float faceReady;\n'+shader.fragmentShader;
      shader.uniforms.expression = {value:expression};
      shader.fragmentShader = 'uniform vec4 expression;\n'+shader.fragmentShader
        .replace('#include <map_fragment>',`
          vec2 sizePx=vec2(864.,1152.);
          vec2 p=vMapUv*sizePx;
          vec2 eye=vec2(abs(p.x-${mah ? "431." : "432."})-22.,p.y-expression.w);
          ${mah ? `
          float oval=length(eye/vec2(14.,8.));
          float mask=1.-smoothstep(.52,1.15,oval);
          p.x-=expression.y*mask;
          p.y-=expression.x*mask*9.;
          vec2 lip=vec2(abs(p.x-431.)-14.,p.y-expression.w-46.);
          p.y+=expression.z*3.1*(1.-smoothstep(0.,13.,length(lip)));
          ` : `
          float mask=1.-smoothstep(.48,1.,length(eye/vec2(10.,4.7)));
          float lids=1.-smoothstep(8.,13.5,abs(eye.x));
          float arch=2.8-.014*eye.x*eye.x-.105*eye.x;
          float blink=expression.x;
          float rim=arch-6.7*(1.-blink);
          p.x-=expression.y*mask*(1.-blink);
          `}
          vec2 uvFace=p/sizePx;
          vec4 texel=texture2D(map,uvFace);
          float detail=1.-smoothstep(1.7,4.2,length(vViewPosition));
          if(detail>0.){
            vec2 d=1.35/sizePx;
            vec3 blur=.25*(texture2D(map,uvFace+d.xy).rgb+texture2D(map,uvFace-d.xy).rgb+
              texture2D(map,uvFace+vec2(d.x,-d.y)).rgb+texture2D(map,uvFace+vec2(-d.x,d.y)).rgb);
            texel.rgb=max(vec3(0.),texel.rgb+(texel.rgb-blur)*.48*detail);
            float brow=1.-smoothstep(0.,8.,abs(eye.y+13.));
            texel.rgb*=1.-.14*detail*max(brow,mask);
          }
          ${mah ? `
            vec2 q=vec2(254.+(p.x-431.)*3.23,229.+(p.y-203.)*3.42);
            float blend=(1.-smoothstep(33.,46.,abs(p.x-431.)))*smoothstep(158.,173.,p.y)*(1.-smoothstep(269.,277.,p.y));
            texel.rgb=mix(texel.rgb,texture2D(newFace,q/512.).rgb*1.24,blend*faceReady);
          ` : `
            vec2 q=vec2(256.+(p.x-432.)*3.42,210.+(p.y-205.)*3.74);
            float blend=(1.-smoothstep(35.,44.,abs(p.x-432.))*(1.-smoothstep(211.,237.,p.y)))*smoothstep(155.,174.,p.y)*(1.-smoothstep(266.,276.,p.y));
            texel.rgb=mix(texel.rgb,texture2D(newFace,q/512.).rgb*1.24,blend*faceReady);
          `}
          ${mah ? `
          float lash=1.-smoothstep(.1,1.2,abs(eye.y-2.+.013*eye.x*eye.x));
          texel.rgb*=1.-.8*expression.x*mask*lash;
          ` : `
          float shut=smoothstep(.03,.38,blink)*(1.-smoothstep(9.8,13.2,abs(eye.x)))*(1.-smoothstep(4.5,7.8,abs(eye.y)))*(1.-smoothstep(rim-.6,rim+1.3,eye.y));
          vec3 lidSkin=texture2D(newFace,vec2(256.+(q.x-256.)*.81,115.+eye.y*1.9)/512.).rgb*vec3(.99,.88,.84)*(.68+.32*smoothstep(-6.,1.,eye.y));
          texel.rgb=mix(texel.rgb,lidSkin,shut*faceReady);
          float lashes=1.-smoothstep(.38,1.42,abs(eye.y-rim));
          texel.rgb*=1.-.94*smoothstep(.03,.38,blink)*lids*lashes;
          `}
          diffuseColor*=texel;
        `).replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance *= texel.rgb;');
    };
  });
  const headBone=model.getObjectByName('Head');
  if(mah && headBone) spectacles(headBone);
  let turn=0, smile=0, gaze=0;
  return (dt,t,look,happy,head) => {
    const k=1-Math.exp(-dt*5);
    turn+=((look?1:0)-turn)*k;

    if(!mah){
      const smooth=THREE.MathUtils.smoothstep;
      const cycle=t%9.8;
      const close=x=>smooth(x,0,.085)*(1-smooth(x,.108,.26));
      const blink=close(cycle-1.23)+close(cycle-4.14)+close(cycle-8.37);
      gaze+=((look?-2.65:0)-gaze)*(1-Math.exp(-dt*14));
      const micro=.29*Math.sin(t*1.8)+.18*Math.tanh(5*Math.sin(t*2.7));
      expression.set(blink,gaze+micro,0,205);
      head.rotateY(-.43*turn+.014*Math.sin(t*1.36));
      head.rotateX(.014*Math.sin(t*1.84)+.015*blink);
      head.rotateZ(-.023*turn);
      return;
    }
    smile+=((happy?1:0)-smile)*k;
    const phase=(t+1.3)%4.7;
    const blink=1-THREE.MathUtils.smoothstep(Math.abs(phase-.11),.018,.107);
    expression.set(blink,turn*2.15+.52*Math.sin(1.6*t),smile,203);
    head.rotateY(turn*.43);
  };
}
