import { bedAt, hitsBed } from './bed-bounds.js';
import * as THREE from 'three';
import { isCastleSolid } from './castle.js';
import { LAYOUT } from './world.js';
import { deskLocation } from './bedroom-pc.js';
import { edition } from './memories.js';
import { FOUNTAIN, GARDEN_BENCH } from './decor.js';
import { inLane, inPlaza, STREET, PLAZA, TOWN_HOUSES, GATE, TOWN_WALL_Z, GATE_HALF_WIDTH, TOWN_WALL_HEIGHT } from './town-night.js';
import { behindCastleBlocked } from './walk-rules.js';
import { SHOP, stallCorners } from './flower-shop.js';
import { gardenWallSolid } from './garden-wall.js';

const birthday = edition.id === 'nocturnal-think';
const desks = birthday ? LAYOUT.privateRooms.map(deskLocation) : [];
const beds = birthday ? LAYOUT.privateRooms.map(bedAt) : [];
const PLAYER_RADIUS = 0.3;
// How quickly the *intended* walk direction follows the stick. The visible turning of the character is eased
// separately, in characters.js, so this only has to keep the walk itself responsive.
const TURN_EASE = 16;
// The boy walks beside the princess, so the hall walls keep this extra distance
const BOY_REACH = 1.5;
const WALK_SPEED = 3.6;
const RUN_SPEED = 6.0;
// Orbit sensitivity: a finger drags the camera faster than a mouse, so touch gets its own rates
const MOUSE_YAW = 0.0056;
// With the mouse captured (pointer lock: click the scene once, Esc to let go) the camera turns as the mouse moves,
// no button held -- radians per pixel of movement. The view eases after it (LOOK_EASE per second), so a
// flick of the wrist is a smooth turn and never a jump.
const LOCK_YAW = 0.0024;
const LOCK_PITCH = 0.0019;
const LOOK_EASE = 16;
const MOUSE_PITCH = 0.0037;
const TOUCH_YAW = 0.0085;
const TOUCH_PITCH = 0.0048;
// Portrait screens are narrow, so the camera sits a little farther back to fit the couple
function baseDistance() {
  return window.innerWidth / Math.max(1, window.innerHeight) < 0.8 ? 6.3 : 5.4;
}
// Jump: about 1 m high, about 0.8 s in the air
const JUMP_SPEED = 5.0;
const JUMP_GRAVITY = 12.5;
const JUMP_BUFFER = 0.12; // a press just before landing still jumps
const MOVE_KEYS = {
  KeyW: [0, 1], ArrowUp: [0, 1],
  KeyS: [0, -1], ArrowDown: [0, -1],
  KeyA: [-1, 0], ArrowLeft: [-1, 0],
  KeyD: [1, 0], ArrowRight: [1, 0],
};

// The motorbike, while it stands parked: { x, z, heading } or null (while it is being ridden, or in an edition
// without one). It is solid -- the couple walk round it, and so does the camera.
let parkedBike = null;
export function setParkedBike(p) {
  parkedBike = p ? { ...p } : null;
}
function inParkedBike(x, y, z, margin) {
  if (!parkedBike || y > 1.1) return false;
  const dx = x - parkedBike.x;
  const dz = z - parkedBike.z;
  const c = Math.cos(parkedBike.heading);
  const s = Math.sin(parkedBike.heading);
  const along = dx * s + dz * c; // forward is (sin h, cos h)
  const across = dx * c - dz * s;
  return Math.abs(along + 0.03) < 1.0 + margin && Math.abs(across) < 0.32 + margin;
}

// The motorbike track (src/moto-track.js), in an edition that has one: { walkable(x, z), solid(x, y, z, margin),
// rideable(x, z), offroad(x, z) }. Its field is open ground like the garden, its fence and fittings are solid, and
// the bike is only ever ridden inside it.
let track = null;
export function setTrack(t) {
  track = t;
}

// Where the bike may not go although the walk may: anywhere off the track, or (with no track) through the
// castle's front door. The hall is for walking.
export function bikeBlocked(x, z) {
  if (track) return !track.rideable(x, z);
  return Math.abs(x) < LAYOUT.doorHalfWidth + 0.6 && z < 1.3;
}
export function bikeOffroad(x, z) {
  return !!track && track.offroad(x, z);
}

// A memory she has walked into (src/memory-trips.js) is a world of its own, far from the castle, with its own
// ground and its own edges. While she is in one, its rule replaces the castle's: `fn(x, y, z, margin)`, or null.
let solidOverride = null;
export function setSolidOverride(fn) {
  solidOverride = typeof fn === 'function' ? fn : null;
}

// A few small things standing in the castle's own grounds that an edition adds (the wish lantern's crate:
// src/garden-lantern.js): round footprints [{ x, z, r, h }], solid below their height `h`.
let props = [];
export function setGardenProps(list) {
  props = Array.isArray(list) ? list.filter((p) => p && Number.isFinite(p.x) && Number.isFinite(p.z)) : [];
}
// Extra solid footprints that an edition adds on its own (the birthday cake, the cake stand by the fountain).
// They are kept apart from `props`, so the wish lantern's crate and these never overwrite each other.
const extraProps = [];
export function addSolidProp(p) {
  if (p && Number.isFinite(p.x) && Number.isFinite(p.z)) extraProps.push(p);
}
function inProp(x, y, z, margin) {
  for (const p of extraProps) {
    if (y < (p.h ?? 1) && Math.hypot(x - p.x, z - p.z) < p.r + margin) return true;
  }
  for (const p of props) {
    if (y < (p.h ?? 1) && Math.hypot(x - p.x, z - p.z) < p.r + margin) return true;
  }
  return false;
}

// Solid geometry, shared by the player and the camera.
// Walls are thin boxes; the door is an opening in the facade.
export function isSolid(x, y, z, margin = PLAYER_RADIUS) {
  if (solidOverride) return solidOverride(x, y, z, margin);
  if (isCastleSolid(x, y, z, margin)) return true;
  if (inParkedBike(x, y, z, margin)) return true;
  if ((props.length || extraProps.length) && inProp(x, y, z, margin)) return true;
  if (track && track.solid(x, y, z, margin)) return true;
  const hall = LAYOUT.hallHalfWidth;
  const len = LAYOUT.hallLength;
  // House facade with a door opening at x in [-1.5, 1.5]
  if (Math.abs(z) < 0.5 + margin && Math.abs(x) > LAYOUT.doorHalfWidth - margin && Math.abs(x) < 10.5 && y < 8) {
    return true;
  }
  // Hall side walls and ceiling. The west wall has a doorway into the photo room.
  const R = LAYOUT.room;
  const throughPhotoDoor = R && x < 0 && z <= R.door.z1 - margin && z >= R.door.z0 + margin && y < R.door.top;
  const throughPrivateDoor = LAYOUT.privateRooms.some((room) => (room.side < 0 ? x < 0 : x > 0)
    && z <= room.door.z1 - margin && z >= room.door.z0 + margin && y < room.door.top);
  const throughDoor = throughPhotoDoor || throughPrivateDoor;
  // This band only applies inside the hall (|x| < hall); the photo room beyond the wall has its own walls below.
  const inHall = Math.abs(x) < hall + 0.3;
  if (inHall && z <= 0.2 && z > -len - margin && Math.abs(x) > hall - margin - BOY_REACH && !throughDoor && y < LAYOUT.hallSpring) return true;
  if (z <= 0.2 && z > -len && y >= LAYOUT.hallHeight) return true;
  // Hall end wall
  if (z <= -len + margin) return true;
  // The fountain in the garden: the couple walks around its basin
  if (Math.hypot(x - FOUNTAIN.x, z - FOUNTAIN.z) < FOUNTAIN.r + margin && y < 1.8) return true;
  // Keep the bench solid without changing the route along the central path.
  if (Math.abs(x - GARDEN_BENCH.x) < GARDEN_BENCH.halfWidth + margin &&
      Math.abs(z - GARDEN_BENCH.z) < GARDEN_BENCH.halfDepth + margin && y < 1.4) return true;
  // The flower shop's counter on the square: solid, so the couple buy from the front of it rather
  // than walking through it. Checked against the stall's own footprint, because it is turned to
  // face the walk rather than lined up with the axes.
  if (y < 2.6) {
    const corners = stallCorners();
    const hw = SHOP.halfWidth + 0.12 + margin;
    const dz = SHOP.counterDepth + 0.12 + margin;
    // to the stall's own frame: turn the point back by -rotY and compare with the counter box
    const dx = x - SHOP.x;
    const dzz = z - SHOP.z;
    const c = Math.cos(SHOP.rotY);
    const s = Math.sin(SHOP.rotY);
    const localX = dx * c - dzz * s;
    const localZ = dx * s + dzz * c;
    if (corners && Math.abs(localX) < hw && localZ > -dz && localZ < dz) return true;
  }
  // The big envelope at the end of the hall
  const env = LAYOUT.envelope;
  if (Math.abs(x) < env.w / 2 + margin && Math.abs(z - env.z) < 0.1 + margin && y < env.y + env.h + 0.3) {
    return true;
  }
  // The photo room: its walls, and the doorway in the hall's west wall
  const inBox = R && x >= R.ox0 - margin && x <= R.ox1 + margin && z >= R.oz0 - margin && z <= R.oz1 + margin;
  if (inBox && y < R.height) {
    const inside = x >= R.x0 + margin && x <= R.x1 - margin && z >= R.z0 + margin && z <= R.z1 - margin;
    const doorway = x >= R.x1 - margin && z >= R.door.z0 + margin && z <= R.door.z1 - margin;
    if (!inside && !doorway) return true;
  }
  // The room's ceiling: the camera must not rise above it and look in from the top
  if (inBox && y >= R.height - margin && y < R.height + 0.3) return true;
  for (const bed of beds) if (hitsBed(bed,x,y,z,margin)) return true;
  for (const desk of desks) {
    if (y < 1.15 && Math.abs(x - desk.x) < 1.63 + margin && Math.abs(z - desk.z) < 0.63 + margin) return true;
    if (y < 1.21 && Math.abs(x - desk.x) < 0.4 + margin && Math.abs(z - desk.z + 1.15) < 0.4 + margin) return true;
  }
  // Each private annex has a single open hall doorway; its other three sides stay solid.
  for (const room of LAYOUT.privateRooms) {
    const inRoomBox = x >= room.x0 - margin && x <= room.x1 + margin && z >= room.z0 - margin && z <= room.z1 + margin;
    if (inRoomBox && y < room.height) {
      const insideRoom = x >= room.x0 + margin && x <= room.x1 - margin && z >= room.z0 + margin && z <= room.z1 - margin;
      const atDoor = Math.abs(x - room.innerX) <= margin + 0.1
        && z >= room.door.z0 + margin && z <= room.door.z1 - margin;
      if (!insideRoom && !atDoor) return true;
    }
    if (inRoomBox && y >= room.height - margin && y < room.height + 0.3) return true;
  }
  // The lane to town and the square in front of its gate are outside the garden's own limits
  const onLane = inLane(x, z, margin) || inPlaza(x, z, margin);
  // the motorbike track's field and the grass between it and the garden: open ground, but not the lane (whose
  // walls and houses below are the lane's own)
  const onTrackGround = !!track && track.walkable(x, z);
  // The concrete-block wall round the garden's open sides (src/garden-wall.js), its opening onto the track path
  if (gardenWallSolid(x, y, z, margin)) return true;
  // Garden limits
  if (!onLane && !onTrackGround && Math.abs(x) > LAYOUT.gardenHalfWidth) return true;
  if (!onLane && !onTrackGround && z > LAYOUT.gardenDepth) return true;
  // Past the castle, only the lane and the square are open ground: the castle's own service yards
  // behind the facade are not. This has to stay *under* the roof (the wall's own top is 7 m, the
  // vault's crown 10.3 m): when it reached up to 12 m, the camera could not rise above the castle
  // to look at it, so its walls were only ever seen from the grass.
  //
  // It also has to leave the hall alone: the zone starts at z = -1, a step past the doorway, so an
  // exception for the hall is what keeps the front door usable. See src/walk-rules.js.
  const throughFrontDoor = Math.abs(x) < hall + (R ? 0.2 : 0.3) && z > -len - margin;
  const inPrivateRoom = LAYOUT.privateRooms.some((room) => x >= room.x0 - margin && x <= room.x1 + margin && z >= room.z0 - margin && z <= room.z1 + margin);
  if (behindCastleBlocked({ z, y, onLane: onLane || onTrackGround, inHall: throughFrontDoor, inRoom: inBox || inPrivateRoom })) return true;
  // A couple of metres either side of the lane are a soft shoulder, nothing more
  if (onLane && y < 2) {
    // ... and the houses that frame it are solid
    const inHouse = TOWN_HOUSES.some(
      (h) => Math.abs(x - h.x) < h.w / 2 + margin && Math.abs(z - h.z) < h.d / 2 + margin
    );
    if (inHouse) return true;
  }
  // The low garden wall that runs along the lane, so the couple stays on the stones
  if (onLane && y < 0.9) {
    const laneEdge = STREET.halfWidth - margin;
    if (Math.abs(Math.abs(x - STREET.x) - (STREET.halfWidth + 0.85)) < 0.2 + margin && z < 16 && z > -34) return true;
    if (Math.abs(x - STREET.x) > laneEdge + 0.7) return true;
  }
  // The town wall, apart from the gatehouse's own opening, and the gatehouse itself
  if (Math.abs(z - TOWN_WALL_Z) < 0.7 + margin && y < TOWN_WALL_HEIGHT && Math.abs(x - GATE.x) > GATE_HALF_WIDTH - margin) {
    return true;
  }
  // The gatehouse itself: 10 m wide, its face at GATE.z + 3, its back against the wall. The lane
  // ends at its steps.
  if (Math.abs(x - GATE.x) < 5 + margin && z < GATE.z + 3 + margin && z > GATE.z - 5 && y < 13) return true;
  return false;
}

export function createControls({ camera, canvas, player, playerModel, isBlocked, onTapFrame, mouseLook = false, onLockedClick, onLookLock }) {
  const keys = new Set();
  const joystick = { x: 0, y: 0, active: false };
  const pos = LAYOUT.spawn.clone();
  let heading = Math.PI; // facing the house
  let yaw = 0; // camera orbit angle around the player
  let pitch = 0.42;
  // where the mouse, the finger and the follow camera want the view; yaw and pitch ease after these
  let yawT = yaw;
  let pitchT = pitch;
  let distance = baseDistance();
  let targetDistance = distance;
  let camDist = distance; // the distance the camera is really at, after walls
  let spin = { yaw: 0, pitch: 0 }; // touch flick momentum, in radians per frame
  let lastDragAt = 0;
  let dragKind = 'mouse';
  const lookAt = pos.clone();
  let moving = false;
  let running = false;
  const pointers = new Map();
  let dragging = null;
  let pinchStart = 0;
  let pinchDistance = 0;
  let downAt = null;
  let benchSeated = false;
  let rising=0;
  // On the motorbike: the ride (src/ride.js) owns where they are and which way they face; the stick and the keys
  // become throttle, brake and steering, and the camera rides behind. null on foot.
  let ride = null;
  let onHorn = null;
  // While the gift film is running the player's movement is ignored: the film is framed against her throat
  // and her front, frame by frame, and a few seconds of walking in any direction would take her out of it.
  // The camera and the look controls stay live -- it is a cutscene, not a lockout of the whole game.
  let filmRunning = false;
  const benchSeat = new THREE.Vector3(GARDEN_BENCH.x - 0.43, 0, GARDEN_BENCH.z);
  // the garden bench's seat, facing the castle; a memory's own seat (a rock, a log) replaces it while she sits there
  const seatAt = benchSeat.clone();
  let seatHeading = Math.PI;
  let standAt = null;
  let jumpY = 0; // height above the ground
  let jumpVy = 0;
  let jumpBuf = 0;

  const forward = new THREE.Vector3();
  const right = new THREE.Vector3();
  const move = new THREE.Vector3();

  function onKeyDown(event) {
    if (isBlocked() || benchSeated || filmRunning) return;
    if (event.target instanceof HTMLElement && event.target.closest('input, textarea, select, [contenteditable]')) return;
    if (MOVE_KEYS[event.code]) {
      keys.add(event.code);
      if (event.code.startsWith('Arrow')) event.preventDefault();
    }
    if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') running = true;
    if (event.code === 'Space') {
      event.preventDefault();
      if (ride) { if (!event.repeat) onHorn?.(); }
      else if (!event.repeat) jumpBuf = JUMP_BUFFER;
    }
  }
  function onKeyUp(event) {
    keys.delete(event.code);
    if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') running = false;
  }
  function onBlur() {
    keys.clear();
    running = false;
    joystick.x = 0;
    joystick.y = 0;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);

  // Canvas: drag to orbit, wheel / pinch to zoom, tap a frame to open it
  // ---- mouse look: the pointer captured, the view turned by moving the mouse, no button held --------------
  const hasDocument = typeof document !== 'undefined';
  // only where the edition asks for it (edition.mouseLook), and only with a real mouse: touch keeps its drag
  const finePointer = mouseLook && typeof window !== 'undefined' && !!window.matchMedia?.('(pointer: fine)').matches;
  const locked = () => hasDocument && document.pointerLockElement === canvas;
  function lockLook() {
    if (!finePointer || !hasDocument || locked() || isBlocked() || !canvas.requestPointerLock) return;
    try {
      const r = canvas.requestPointerLock();
      if (r && typeof r.catch === 'function') r.catch(() => {});
    } catch { /* not allowed right now (no user gesture): the next click on the scene asks again */ }
  }
  function onMouseLook(event) {
    if (!locked()) return;
    // some browsers report one huge jump when the capture starts; a real hand never moves 300 px in a frame
    const mx = THREE.MathUtils.clamp(event.movementX || 0, -300, 300);
    const my = THREE.MathUtils.clamp(event.movementY || 0, -300, 300);
    yawT -= mx * LOCK_YAW;
    pitchT = THREE.MathUtils.clamp(pitchT + my * LOCK_PITCH, 0.12, 1.2);
    lastDragAt = performance.now();
  }
  function onLockChange() {
    onLookLock?.(locked());
  }
  if (hasDocument) {
    document.addEventListener('mousemove', onMouseLook);
    document.addEventListener('pointerlockchange', onLockChange);
  }

  function onPointerDown(event) {
    if (event.button !== undefined && event.button !== 0 && event.pointerType === 'mouse') return;
    if ((event.pointerType || 'mouse') === 'mouse' && finePointer) {
      // captured: a click is "do it" (the prompt's action, or the frame in the middle of the view)
      if (locked()) { onLockedClick?.(); return; }
      // not captured yet: a click on a frame still opens it; any other click captures the mouse
      if (!isBlocked()) {
        const rect = canvas.getBoundingClientRect();
        const ndc = new THREE.Vector2(
          ((event.clientX - rect.left) / rect.width) * 2 - 1,
          -((event.clientY - rect.top) / rect.height) * 2 + 1
        );
        if (onTapFrame && onTapFrame(ndc)) return;
        lockLook();
        return;
      }
    }
    canvas.setPointerCapture?.(event.pointerId);
    dragKind = event.pointerType || 'mouse';
    spin = { yaw: 0, pitch: 0 };
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    downAt = { x: event.clientX, y: event.clientY, time: performance.now(), id: event.pointerId };
    if (pointers.size === 1) {
      dragging = { x: event.clientX, y: event.clientY };
    } else if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      pinchDistance = Math.hypot(a.x - b.x, a.y - b.y);
      pinchStart = targetDistance;
      dragging = null;
    }
  }
  function onPointerMove(event) {
    if (!pointers.has(event.pointerId)) return;
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      if (pinchDistance > 0) targetDistance = clampDistance(pinchStart * (pinchDistance / Math.max(d, 1)));
      return;
    }
    if (dragging && pointers.size === 1) {
      const dx = event.clientX - dragging.x;
      const dy = event.clientY - dragging.y;
      dragging = { x: event.clientX, y: event.clientY };
      const touch = dragKind === 'touch' || dragKind === 'pen';
      const dYaw = -dx * (touch ? TOUCH_YAW : MOUSE_YAW);
      const dPitch = dy * (touch ? TOUCH_PITCH : MOUSE_PITCH);
      yawT += dYaw;
      pitchT = THREE.MathUtils.clamp(pitchT + dPitch, 0.12, 1.2);
      lastDragAt = performance.now();
      spin = touch ? { yaw: dYaw, pitch: dPitch } : { yaw: 0, pitch: 0 };
    }
  }
  function onPointerUp(event) {
    if (!pointers.has(event.pointerId)) return;
    pointers.delete(event.pointerId);
    if (downAt && downAt.id === event.pointerId && pointers.size === 0) {
      const moved = Math.hypot(event.clientX - downAt.x, event.clientY - downAt.y);
      const quick = performance.now() - downAt.time < 450;
      if (moved < 8 && quick && onTapFrame) {
        const rect = canvas.getBoundingClientRect();
        const ndc = new THREE.Vector2(
          ((event.clientX - rect.left) / rect.width) * 2 - 1,
          -((event.clientY - rect.top) / rect.height) * 2 + 1
        );
        onTapFrame(ndc);
      }
    }
    if (pointers.size === 0) {
      dragging = null;
      downAt = null;
      // A quick flick keeps the camera turning briefly, then it eases to a stop
      if (performance.now() - lastDragAt > 90) spin = { yaw: 0, pitch: 0 };
    }
    if (pointers.size === 1) {
      const [only] = pointers.values();
      dragging = { x: only.x, y: only.y };
    }
  }
  function onWheel(event) {
    if (isBlocked()) return;
    event.preventDefault();
    targetDistance = clampDistance(targetDistance + event.deltaY * 0.0045);
  }
  function clampDistance(d) {
    return THREE.MathUtils.clamp(d, 2.6, 10);
  }

  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('pointercancel', onPointerUp);
  canvas.addEventListener('wheel', onWheel, { passive: false });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  function computeMoveInput() {
    if (rising > 0) return [0, 0];
    let ix = joystick.x;
    let iy = joystick.y;
    keys.forEach((code) => {
      const [kx, ky] = MOVE_KEYS[code];
      ix += kx;
      iy += ky;
    });
    const len = Math.hypot(ix, iy);
    if (ride && birthday) {
      // Independent throttle and steering for diagonals. Dampen small stick movements near centre.
      const turn = Math.min(1, Math.max(0, (Math.abs(ix) - 0.055) / 0.945));
      return [Math.sign(ix) * turn * (0.65 + 0.35 * turn), THREE.MathUtils.clamp(iy, -1, 1)];
    }
    if (len > 1) {
      ix /= len;
      iy /= len;
    }
    return [ix, iy];
  }

  function tryMove(nx, nz) {
    // Axis-separated collision keeps you sliding along walls.
    if (!isSolid(nx, 0, pos.z)) pos.x = nx;
    if (!isSolid(pos.x, 0, nz)) pos.z = nz;
  }

  function jump() {
    if (ride) { onHorn?.(); return; } // on the bike the jump button is the horn
    if (isBlocked() || benchSeated || filmRunning) return;
    jumpBuf = JUMP_BUFFER;
  }

  function updateJump(dt) {
    if (jumpBuf > 0 && jumpY === 0) {
      jumpVy = JUMP_SPEED;
      jumpBuf = 0;
    }
    jumpBuf = Math.max(0, jumpBuf - dt);
    if (jumpY > 0 || jumpVy > 0) {
      jumpVy -= JUMP_GRAVITY * dt;
      jumpY += jumpVy * dt;
      if (jumpY <= 0) {
        jumpY = 0;
        jumpVy = 0;
      }
    }
  }

  // Riding: up/down are throttle and brake, left/right steer (relative to the bike, not to the camera, the way a
  // handlebar works). The ride integrates the bike; the couple's position and facing are copied from it.
  const rideCollision = (x, z) => isSolid(x, 0, z, 0.12) || bikeBlocked(x, z);
  function updateRide(dt, ix, iy) {
    const st = ride.state;
    const offroad = bikeOffroad(st.x, st.z);
    // Short physics steps keep a dropped frame from jumping a kerb or snapping the steering.
    const steps = birthday ? Math.max(1, Math.ceil(dt * 90)) : 1;
    const input = { throttle: Math.max(0, iy), brake: Math.max(0, -iy), steer: ix, offroad };
    for (let i = 0; i < steps; i++) ride.step(dt / steps, input, rideCollision);
    pos.set(st.x, 0, st.z);
    heading = st.heading;
    moving = false;
    // the camera comes round behind the bike once it is moving, unless the player has just turned it themselves
    if (Math.abs(st.speed) > 0.8 && performance.now() - lastDragAt > 1200 && !dragging) {
      const behind = st.heading + Math.PI;
      yawT = lerpAngle(yawT, behind, Math.min(1, dt * (1.4 + Math.abs(st.speed) * 0.14)));
      pitchT += (0.3 - pitchT) * Math.min(1, dt * 1.5);
    }
  }

  function update(dt) {
    const [ix, iy] = isBlocked() || benchSeated || filmRunning ? [0, 0] : computeMoveInput();
    if (ride) {
      updateRide(dt, ix, iy);
      player.position.set(pos.x, 0, pos.z);
      if (playerModel?.setFacing) playerModel.setFacing(heading);
      else if (playerModel) playerModel.rotation.y = heading;
      distance += (targetDistance - distance) * Math.min(1, dt * 8);
      lookAt.lerp(new THREE.Vector3(pos.x, 1.45, pos.z), Math.min(1, dt * 10));
      easeLook(dt);
      placeCamera(dt);
      return;
    }
    if (rising>0) {
      rising=Math.max(0,rising-dt);
      const k=1-THREE.MathUtils.smoothstep(rising,0,.54);
      pos.z=GARDEN_BENCH.z-.10-.95*k;
    }
    if (benchSeated) {
      pos.lerp(seatAt, 1 - Math.exp(-dt * 5));
      heading = lerpAngle(heading, seatHeading, 1 - Math.exp(-dt * 5));
    }
    updateJump(dt);

    // Camera-relative directions on the ground plane
    camera.getWorldDirection(forward);
    forward.y = 0;
    if (forward.lengthSq() < 1e-6) forward.set(0, 0, -1);
    forward.normalize();
    right.set(-forward.z, 0, forward.x);

    move.set(0, 0, 0).addScaledVector(right, ix).addScaledVector(forward, iy);
    moving = move.lengthSq() > 1e-4;
    if (moving) {
      const speed = (running ? RUN_SPEED : WALK_SPEED) * Math.min(1, move.length());
      move.normalize().multiplyScalar(speed * dt);
      tryMove(pos.x + move.x, pos.z + move.z);
      const targetHeading = Math.atan2(move.x, move.z);
      // `heading` is where she is really walking, and the game needs it exact. The *model* is not turned from
      // here any more: hero.setFacing() takes the heading and the model eases its own body round to it, with the
      // head leading and the skirt and hair trailing. Snapping body.rotation.y here was what made every change of
      // direction look like a turntable -- 18 degrees in the first frame at 60 fps, 36 at 30.
      heading = lerpAngle(heading, targetHeading, Math.min(1, dt * TURN_EASE));
    }

    player.position.set(pos.x, jumpY, pos.z);
    // The model owns how it is drawn, so it is handed the true heading and eases round to it. If a caller has
    // no model object (the walk controls are also used on their own in tests), fall back to turning the object
    // we were given, which is what this line used to do.
    if (playerModel?.setFacing) playerModel.setFacing(heading);
    else if (playerModel) playerModel.rotation.y = heading;

    // Touch flick momentum eases out; a new drag cancels it
    if (!dragging && (spin.yaw || spin.pitch)) {
      const k = dt * 60;
      yawT += spin.yaw * k;
      pitchT = THREE.MathUtils.clamp(pitchT + spin.pitch * k, 0.12, 1.2);
      const decay = Math.exp(-dt * 5);
      spin.yaw *= decay;
      spin.pitch *= decay;
      if (Math.abs(spin.yaw) < 1e-4) spin.yaw = 0;
      if (Math.abs(spin.pitch) < 1e-4) spin.pitch = 0;
    }

    // Camera follows smoothly and never passes through walls
    distance += (targetDistance - distance) * Math.min(1, dt * 8);
    lookAt.lerp(new THREE.Vector3(pos.x, 1.5 + jumpY * 0.35, pos.z), Math.min(1, dt * 10));
    easeLook(dt);
    placeCamera(dt);
  }

  const MIN_CAM_DISTANCE = 1.0;
  // The view eases after where it is wanted. A dialog opening lets the mouse go, so it can be used there.
  function easeLook(dt) {
    if (locked() && isBlocked()) document.exitPointerLock?.();
    const k = 1 - Math.exp(-dt * LOOK_EASE);
    yaw = lerpAngle(yaw, yawT, k);
    pitch += (pitchT - pitch) * k;
  }

  function placeCamera(dt = 0) {
    const cosP = Math.cos(pitch);
    const dirX = cosP * Math.sin(yaw);
    const dirY = Math.sin(pitch);
    const dirZ = cosP * Math.cos(yaw);
    const blocked = (d) => isSolid(lookAt.x + d * dirX, lookAt.y + d * dirY, lookAt.z + d * dirZ, 0.25);
    // The ray from the player out to the camera must be clear all the way, so the camera
    // never lands on the far side of a thin wall. Stop just before the first obstacle.
    let free = distance;
    for (let d = MIN_CAM_DISTANCE; d <= distance; d += 0.1) {
      if (blocked(d)) {
        free = Math.max(MIN_CAM_DISTANCE, d - 0.1);
        break;
      }
    }
    // Walls pull the camera in quickly and let it out slowly, so it never snaps around a corner
    const rate = free < camDist ? 12 : 6;
    camDist += (free - camDist) * Math.min(1, dt * rate);
    if (blocked(camDist)) camDist = free;
    camera.position.set(
      lookAt.x + camDist * dirX,
      Math.max(0.5, lookAt.y + camDist * dirY),
      lookAt.z + camDist * dirZ,
    );
    camera.lookAt(lookAt.x, lookAt.y + 0.2, lookAt.z);
  }

  function lerpAngle(a, b, t) {
    let diff = b - a;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    return a + diff * t;
  }

  function reset() {
    pos.copy(LAYOUT.spawn);
    heading = Math.PI;
    yaw = yawT = 0;
    pitchT = pitch;
    lookAt.set(pos.x, 1.5, pos.z);
    targetDistance = distance = baseDistance();
    spin = { yaw: 0, pitch: 0 };
    keys.clear();
    joystick.x = 0;
    joystick.y = 0;
    jumpY = 0;
    jumpVy = 0;
    jumpBuf = 0;
    camDist = distance;
    placeCamera(0);
  }

  function setJoystick(x, y, active) {
    // A stick held through the film is ignored, and stays ignored when the film ends, until it is released and
    // pushed again: the input the player gave was for a film they could not steer, so it is not replayed at them.
    if (filmRunning) { joystick.x = 0; joystick.y = 0; joystick.active = false; return; }
    joystick.x = x;
    joystick.y = y;
    joystick.active = active;
  }

  function dispose() {
    if (hasDocument) {
      document.removeEventListener('mousemove', onMouseLook);
      document.removeEventListener('pointerlockchange', onLockChange);
    }
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    window.removeEventListener('blur', onBlur);
  }

  reset();

  return {
    update,
    reset,
    jump,
    // The point the camera looks at, for smooth hand-offs from other camera views
    get focus() {
      return new THREE.Vector3(lookAt.x, lookAt.y + 0.2, lookAt.z);
    },
    setJoystick,
    setFilmRunning(value) {
      filmRunning = value;
      // whatever was held down when the film started must not survive it
      keys.clear();
      running = false;
      joystick.x = joystick.y = 0;
      jumpBuf = 0;
    },
    // ride: the object from createRide, or null to get off at `stepOff` ({ x, z }), facing the way the bike does
    setRide(value, stepOff = null) {
      ride = value;
      keys.clear();
      running = false;
      joystick.x = joystick.y = 0;
      jumpY = jumpVy = jumpBuf = 0;
      if (value) {
        targetDistance = Math.max(targetDistance, 6.4);
      } else if (stepOff) {
        pos.set(stepOff.x, 0, stepOff.z);
      }
    },
    get riding() {
      return !!ride;
    },
    lockLook,
    get lookLocked() {
      return locked();
    },
    get canLockLook() {
      return finePointer;
    },
    set onHorn(fn) {
      onHorn = fn;
    },
    // `seat`: { x, z, heading, stand: { x, z } } for a seat other than the garden bench (a memory's rock or log)
    setBenchSeated(value, seat = null) {
      benchSeated = value;
      keys.clear();
      running = false;
      joystick.x = joystick.y = 0;
      jumpY = jumpVy = jumpBuf = 0;
      if (value) {
        rising=0;
        if (seat) {
          seatAt.set(seat.x, 0, seat.z);
          seatHeading = seat.heading ?? Math.PI;
          standAt = seat.stand ?? null;
        } else {
          seatAt.copy(benchSeat);
          if(birthday){
            seatAt.x=GARDEN_BENCH.x+(playerModel?.lead?.()==='boy' ? .475 : -.475);
            seatAt.z-=.1;
          }
          seatHeading = Math.PI;
          standAt = null;
        }
      } else if (standAt) {
        pos.set(standAt.x, 0, standAt.z);
        standAt = null;
      } else {
        if(birthday){ rising=.54; return; }
        // Stand up in front of the seat, safely outside its collision box and the fountain.
        pos.set(GARDEN_BENCH.x - 0.43, 0, GARDEN_BENCH.z - 1.05);
      }
    },
    // Put them somewhere at once (into a memory and back out of it): where they stand, which way she faces, and
    // where the follow camera sits round them (`yaw`, `pitch`), with no easing from where they were.
    teleport(x, z, faceHeading, view = {}) {
      pos.set(x, 0, z);
      heading = faceHeading;
      jumpY = jumpVy = jumpBuf = 0;
      keys.clear();
      running = false;
      joystick.x = joystick.y = 0;
      spin = { yaw: 0, pitch: 0 };
      if (view.yaw != null) yaw = yawT = view.yaw;
      if (view.pitch != null) pitch = pitchT = view.pitch;
      if (view.distance != null) targetDistance = distance = clampDistance(view.distance);
      player.position.set(pos.x, 0, pos.z);
      if (playerModel?.setFacing) playerModel.setFacing(heading);
      lookAt.set(pos.x, 1.5, pos.z);
      camDist = distance;
      placeCamera(0);
    },
    get view() {
      return { yaw, pitch, distance };
    },
    get heading() {
      return heading;
    },
    dispose,
    get position() {
      return pos;
    },
    get moving() {
      return moving;
    },
    get airborne() {
      return jumpY > 0;
    },
    get jumpHeight() {
      return jumpY;
    },
    get running() {
      return running;
    },
    isNear(x, z, radius) {
      return Math.hypot(pos.x - x, pos.z - z) <= radius;
    },
    faceToward(x, z) {
      heading = Math.atan2(x - pos.x, z - pos.z);
    },
  };
}
