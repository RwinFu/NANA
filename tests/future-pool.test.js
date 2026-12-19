import test from 'node:test';
import assert from 'node:assert/strict';
import { firstExit } from '../src/future-pool.js';
import { portraitMotion } from '../src/portrait-motion.js';
import { Group, Bone } from 'three';

test('only an outward crossing through the hall opening starts the vision', () => {
  const exit = (a,b,x=0) => firstExit(a,b,x,1.5,.12);
  assert.equal(exit(null,19),false);
  assert.equal(exit(1,-1),false);
  assert.equal(exit(-1,1,1.6),false);
  assert.equal(exit(-1,.12),false);
  assert.equal(exit(.12,.2),true);
  assert.equal(exit(.2,.3),false);
});

test('both portrait rigs glance inward and relax back to the authored pose', () => {
  for (const mah of [false,true]) {
    const update = portraitMotion(new Group(),mah);
    const head = new Bone();
    update(1,1,true,true,head);
    assert.ok(mah ? head.rotation.y > .4 : head.rotation.y < -.4);
    head.quaternion.identity();
    update(1,2,false,false,head);
    assert.ok(Math.abs(head.rotation.y)<.01);
  }
});

test('skipping the pool scene restores controls, camera and the previous hand pose', async t => {
  const {futurePool} = await import('../src/future-pool.js');
  const {Scene,PerspectiveCamera} = await import('three');
  let button, locked=false, holding=false, closed=0;
  globalThis.document={
    createElement(tag){
      if(tag==='canvas')return {getContext:()=>({})};
      return {remove(){}};
    },
    body:{append(el){button=el;}},
  };
  globalThis.window={addEventListener(){},removeEventListener(){}};
  t.after(()=>{delete globalThis.document;delete globalThis.window;});
  const camera=new PerspectiveCamera(),scene=new Scene();
  const shot=futurePool({
    scene,camera,hero:{isHolding:()=>holding,toggleHolding(){holding=!holding;},animate(){}},
    controls:{setFilmRunning(v){locked=v;}},audio:{echo(){}},finish(){closed++;},
  });
  assert.equal(locked,true);
  shot.update(.45);
  holding=true;
  button.onclick();
  button.onclick();
  assert.equal(closed,1);
  assert.equal(holding,false);
  assert.equal(locked,false);
  assert.equal(camera.position.length(),0);
  assert.equal(scene.children.length,0);
});
