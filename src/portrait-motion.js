import * as THREE from 'three';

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
      p.setX(i,p.getX(i)*(1-jaw*(mah?.047:.023)));
    }
    geo.computeVertexNormals();
    m.customProgramCacheKey = () => 'portrait-v2';
    m.onBeforeCompile = shader => {
      shader.uniforms.expression = {value:expression};
      shader.fragmentShader = 'uniform vec4 expression;\n'+shader.fragmentShader
        .replace('#include <map_fragment>',`
          vec2 sizePx=vec2(864.,1152.);
          vec2 p=vMapUv*sizePx;
          vec2 eye=vec2(abs(p.x-431.)-22.,p.y-expression.w);
          float oval=length(eye/vec2(14.,8.));
          float mask=1.-smoothstep(.52,1.15,oval);
          p.x-=expression.y*mask;
          p.y-=expression.x*mask*9.;
          vec2 lip=vec2(abs(p.x-431.)-14.,p.y-expression.w-46.);
          p.y+=expression.z*3.1*(1.-smoothstep(0.,13.,length(lip)));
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
          float lash=1.-smoothstep(.1,1.2,abs(eye.y-2.+.013*eye.x*eye.x));
          texel.rgb*=1.-.8*expression.x*mask*lash;
          diffuseColor*=texel;
        `).replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance *= texel.rgb;');
    };
  });
  let turn=0, smile=0;
  return (dt,t,look,happy,head) => {
    const k=1-Math.exp(-dt*5);
    turn+=((look?1:0)-turn)*k;
    smile+=((happy?1:0)-smile)*k;
    const phase=(t+(mah?1.3:.3))%(mah?4.7:3.85);
    const blink=1-THREE.MathUtils.smoothstep(Math.abs(phase-.11),.018,.107);
    const side=mah?1:-1;
    expression.set(blink,side*turn*2.15+.52*Math.sin(1.6*t),smile,mah?203:205);
    head.rotateY(side*turn*.43);
  };
}
