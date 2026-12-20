import * as THREE from 'three';

const smooth=THREE.MathUtils.smoothstep;
export function createCrow(scene,hero,world,audio,toast) {
  const bird=new THREE.Group(), head=new THREE.Group(), feather=new THREE.Group();
  bird.name='Saye'; scene.add(bird,feather);
  const ball=new THREE.SphereGeometry(1,12,8);
  const plumage=new THREE.MeshPhysicalMaterial({color:0x15152a,roughness:.37,metalness:.24,
    sheen:.85,sheenColor:0x6856bf,iridescence:.44,emissive:0x080619});
  const black=new THREE.MeshStandardMaterial({color:0x090810,roughness:.33});
  const glint=new THREE.MeshBasicMaterial({color:0xffe6a2});
  function oval(parent,mat,x,y,z,w,h,d){
    const o=new THREE.Mesh(ball,mat);
    o.position.set(x,y,z); o.scale.set(w,h,d); parent.add(o); return o;
  }
  oval(bird,plumage,0,.112,0,.079,.084,.144).rotation.x=-.31;
  oval(bird,black,0,.079,-.162,.053,.015,.109).rotation.x=-.19;
  head.position.set(0,.196,.091); bird.add(head);
  oval(head,plumage,0,0,0,.063,.065,.069);
  const beak=new THREE.Mesh(new THREE.ConeGeometry(.026,.104,10),black);
  beak.rotation.x=1.69; beak.position.set(0,-.008,.094); head.add(beak);
  const wings=[];
  for(const s of [-1,1]){
    oval(head,black,s*.053,.009,.031,.011,.012,.013);
    oval(head,glint,s*.061,.012,.037,.0035,.0035,.0035);
    oval(bird,black,s*.032,.029,0,.007,.034,.007);
    oval(bird,black,s*.032,.005,.012,.009,.006,.03);
    const wing=new THREE.Group(); bird.add(wing); wings.push(wing);
    wing.position.set(s*.054,.14,.045);
    oval(wing,plumage,s*.085,0,0,.117,.032,.07);
    for(let i=0;i<6;i++) {
      const o=oval(wing,i%2?plumage:black,s*(.201-.018*i),0,.032-.023*i,.147-.009*i,.011,.022);
      o.rotation.y=s*(.11+i*.09);
    }
  }
  oval(feather,plumage,0,.054,0,.023,.067,.006);
  oval(feather,glint,0,.04,.006,.0017,.064,.002);
  const pos=bird.position, target=new THREE.Vector3(), tmp=new THREE.Vector3(), q=new THREE.Quaternion();
  const perch=new THREE.Vector3(11.45,1.58,-6.75);
  let age=0,flight=0,petTime=0,gift=150,landing=false,model,shoulder,hand;
  function reset(){bird.visible=feather.visible=false;feather.scale.setScalar(1);}
  reset();
  function pose(t,k){
    wings.forEach((wing,i)=>{
      const s=i?1:-1;
      wing.rotation.set(.15,s*(1-k)*1.32,s*((1-k)*-.22+k*Math.sin(t*18)*.88),'ZYX');
      wing.scale.set(.69+.31*k,1,1);
    });
    head.rotation.z=petTime>0?.48:.12*Math.sin(2*t);
    head.rotation.y=.36*Math.sin(1.7*t);
  }
  function delight(){
    hero.celebrate(); world.burstHearts(pos.clone().add(new THREE.Vector3(0,.45,0)),2); audio.caw();
  }
  function update(dt,t,moving,hidden,cats){
    if(hidden){reset();return;}
    if(!model || !model.parent){
      model=hero.root.getObjectByName('Fatemeh_GLTF');
      shoulder=model?.getObjectByName('Shoulder_L');
      hand=model?.getObjectByName('Hand_L');
    }
    if(!shoulder)return;
    const wasVisible=bird.visible;
    bird.visible=true; feather.visible=false;
    age+=dt; petTime=Math.max(0,petTime-dt);
    shoulder.getWorldPosition(target); model.getWorldQuaternion(q);
    const inside=target.x>4.6 && target.x<12 && target.z>-13.2 && target.z< -4.8;
    const outdoor=target.z>1;
    const flying=moving && outdoor;
    flight=THREE.MathUtils.damp(flight,flying?1:0,5,dt);
    target.add(tmp.set(.089+flight*.39,.002+flight*(.64+.1*Math.sin(t*4)),.02+flight*.26).applyQuaternion(q));
    if(inside)target.copy(perch);
    if(age<5 && outdoor){
      const a=age*3;
      pos.set(5+3*Math.sin(a),11+Math.cos(a),3+2*Math.cos(a)).lerp(target,smooth(age,1,5));
      pos.x+=2*Math.sin(Math.PI*smooth(age,2,5));
      bird.lookAt(target);
    }else{
      if(!landing){landing=true; delight();toast('فاطمه، سایه پیدات کرد! یه بار لمسش کن 🖤',3100);}
      if(!wasVisible || pos.distanceToSquared(target)>25 || (!inside && flight<.01 && pos.distanceToSquared(target)<.01))pos.copy(target);
      else pos.lerp(target,1-Math.exp(-dt*(inside?4:20)));
      bird.quaternion.copy(q);
      if(inside)bird.rotation.y=-1.52;
      if(cats?.visible && !moving && outdoor && !petTime){
        const cat=cats.children.find(c=>c.visible && c.getWorldPosition(tmp).distanceToSquared(pos)<6);
        if(cat)bird.rotation.y=Math.atan2(tmp.x-pos.x,tmp.z-pos.z);
      }
      if(outdoor && (gift-=dt)<=0 && !moving){
        gift=150; delight();petTime=2;
        toast('سایه یه پر براق برات آورد، فاطمه 🪶',2600);
      }
      if(petTime>0 && hand){
        hand.getWorldPosition(feather.position); feather.visible=true;
        feather.rotation.z=.45; feather.rotation.y=t;
      }
    }
    pose(t,Math.max(flight,smooth(pos.distanceTo(target),.04,.45)));
  }
  function pet(ray){
    if(!bird.visible || !ray.intersectObject(bird,true).length)return false;
    petTime=2;delight();return true;
  }
  function ending(t,camera){
    reset();
    if(t<39 || t>69 || !hand)return;
    hand.getWorldPosition(target);
    if(t<58){
      bird.visible=true;
      const k=smooth(t,39,43);
      // Cross the moon's sightline before sweeping back over the terrace.
      pos.copy(camera.position).lerp(tmp.set(-40,62,-90),.075);
      pos.x+=(k-.5)*8;
      pos.lerp(tmp.copy(target).add(new THREE.Vector3((t-54)*.64,1.55,-.55)),smooth(t,42,49));
      bird.rotation.set(0,Math.PI/2,0);pose(t/2,1);
    }
    if(t>=54){
      const k=1-smooth(t,54,62);
      feather.visible=true;feather.position.copy(target);
      feather.position.y+=1.55*k;feather.position.x+=.29*k*Math.sin(t*2);
      feather.position.z-=.55*k;feather.rotation.set(0,t*.7,.6+k*Math.sin(t));
      feather.scale.setScalar(1-smooth(t,67,69));
    }
  }
  return {update,pet,ending,reset};
}
