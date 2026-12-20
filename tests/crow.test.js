import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createCrow } from '../src/crow.js';

test('Saye follows Fatemeh, perches indoors and resets after the film',()=>{
  const scene=new THREE.Scene(), root=new THREE.Group(), model=new THREE.Group();
  scene.add(root); root.add(model);
  model.name='Fatemeh_GLTF';
  for(const name of ['Shoulder_L','Hand_L']){
    const bone=new THREE.Bone();
    bone.name=name; model.add(bone);
  }
  let calls=0;
  const crow=createCrow(scene,{root,celebrate(){}},{burstHearts(){}},{caw(){calls++;}},()=>{});
  const bird=scene.getObjectByName('Saye');
  root.position.z=12;
  for(let i=0;i<120;i++)crow.update(.05,i*.05,false,false);
  assert.equal(calls,1);
  assert.ok(bird.position.distanceTo(root.position)<.11);
  crow.update(.4,7,true,false);
  assert.ok(bird.position.y>.4);
  root.position.set(9,0,-8);
  for(let i=0;i<80;i++)crow.update(.05,8+i*.05,false,false);
  assert.ok(bird.position.distanceTo(new THREE.Vector3(11.45,1.58,-6.75))<.001);
  crow.ending(55,new THREE.PerspectiveCamera());
  assert.ok(bird.visible);
  crow.reset();
  assert.ok(!bird.visible);
  crow.update(.05,18,false,true);
  assert.ok(!bird.visible);
});
