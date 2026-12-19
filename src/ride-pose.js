import * as THREE from 'three';

// Both imported rigs face +Z. Their limb axes are diagonal in the bind pose.
// Solve in the joint parent's space so heading, lean and model scale cancel.
export function createRidePose() {
  const v = () => new THREE.Vector3();
  const target = v(), pole = v(), delta = v(), axis = v(), bend = v(), joint = v();
  const first = new THREE.Quaternion(), second = new THREE.Quaternion();
  const inv = new THREE.Quaternion(), level = new THREE.Quaternion();
  const pitchAxis = new THREE.Vector3(1, 0, 0);

  function solve(upper, lower, end, weight, levelFoot) {
    const parent = upper.parent;
    parent.worldToLocal(target);
    delta.subVectors(target, upper.position);
    const a = lower.position.length(), b = end.position.length();
    const d = THREE.MathUtils.clamp(delta.length(), Math.abs(a - b) + 0.001, a + b - 0.001);
    if (delta.lengthSq() < 1e-8 || !a || !b) return;
    delta.normalize();
    const along = (a * a + d * d - b * b) / (2 * d);
    bend.copy(pole).addScaledVector(delta, -pole.dot(delta)).normalize();
    joint.copy(delta).multiplyScalar(along).addScaledVector(bend, Math.sqrt(Math.max(0, a * a - along * along)));
    delta.multiplyScalar(d).sub(joint).normalize();
    first.setFromUnitVectors(axis.copy(lower.position).normalize(), joint.normalize());
    inv.copy(first).invert();
    second.setFromUnitVectors(axis.copy(end.position).normalize(), delta.applyQuaternion(inv));
    upper.quaternion.slerp(first, weight);
    lower.quaternion.slerp(second, weight);
    if (levelFoot) {
      // Cancel shin rotation at the ankle. Keep the sole parallel to the bike, even in a bend.
      level.copy(first).multiply(second).invert().multiply(inv.setFromAxisAngle(pitchAxis, 0.09 - levelFoot));
      end.quaternion.slerp(level, weight);
    }
  }

  function seat(rig, bike, driver, weight, tuck) {
    if (!rig) return;
    const mount = rig.root.parent;
    const pitch = driver ? 0.54 + 0.24 * tuck : 0.29 + 0.15 * tuck;
    mount.rotation.x = pitch * weight;
    mount.rotation.z *= 1 - weight;
    // Use the animated pelvis as the pivot. The procedural characters' hip heights differ from the GLBs.
    target.copy(driver ? bike.seats.rider : bike.seats.pillion);
    target.y += driver ? 0.125 : 0.12;
    if (!driver) target.z -= 0.035;
    bike.group.localToWorld(target);
    mount.worldToLocal(target);
    rig.bones.get('Hips').getWorldPosition(delta);
    mount.worldToLocal(delta);
    rig.root.position.addScaledVector(target.sub(delta), weight);
    rig.headBone.quaternion.slerp(first.setFromAxisAngle(pitchAxis, -pitch * 0.92), weight);
    rig.ridePitch = pitch;
  }

  function legs(rig, pegs, bike, weight) {
    if (!rig) return;
    for (let i = 0; i < 2; i++) {
      const side = i ? 'L' : 'R', sign = i ? 1 : -1;
      pegs[i].getWorldPosition(target);
      bike.group.worldToLocal(target);
      target.x += sign * 0.042;
      target.z -= 0.045;
      target.y += 0.103;
      bike.group.localToWorld(target);
      pole.set(sign * 0.58, 0, 1);
      solve(rig.bones.get('UpperLeg_' + side), rig.bones.get('LowerLeg_' + side), rig.bones.get('Foot_' + side), weight, rig.ridePitch);
    }
  }

  function hands(rig, bike, driver, weight) {
    if (!rig) return;
    for (let i = 0; i < 2; i++) {
      const side = i ? 'L' : 'R', sign = i ? 1 : -1;
      if (driver) {
        bike.grips[i].getWorldPosition(target);
        bike.group.worldToLocal(target);
        target.y += 0.035;
        target.z -= 0.045;
      } else {
        // The passenger braces against either side of the rider's waist.
        target.set(sign * 0.185, bike.seats.rider.y + 0.255, bike.seats.rider.z - 0.015);
      }
      bike.group.localToWorld(target);
      pole.set(sign * 0.72, -0.5, -1);
      solve(rig.bones.get('UpperArm_' + side), rig.bones.get('ForeArm_' + side), rig.bones.get('Hand_' + side), weight, 0);
    }
  }
  return { seat, legs, hands };
}
