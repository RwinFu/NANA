// Riding the motorbike: a real-scale model of a Benelli 180S and of how it moves.
//
// Everything here is in metres, seconds, kilograms and newtons, taken from the bike's own spec sheet, so the
// bike drives like a 175 cc single and not like a toy: it pulls hard in first, runs out of breath near its
// real top speed of about 110 km/h, cannot turn tightly at speed (a motorcycle turns by leaning, and the lean
// is limited), and it has no reverse -- at a standstill the rider paddles it backwards with his feet.
//
// The motion is the kinematic bicycle model: the rear wheel follows the frame, the front wheel is steered, and
// the frame turns at  v * tan(steer) / wheelbase.  The lean is the angle that balances that turn,
// atan(v^2 * curvature / g).  No THREE here, so the tests can drive it directly.

// Benelli 180S (2023-), from the manufacturer's sheet: 2030 x 780 x 1070 mm, wheelbase 1345 mm, seat 810 mm,
// ground clearance 170 mm, 147 kg, 175.3 cc single, 13.3 kW at 9500 rpm, 14 Nm at 7000 rpm, six speeds,
// 100/80-17 front and 130/70-17 rear, 260 mm discs, 110 km/h.
export const BENELLI_180S = {
  name: 'Benelli 180S',
  length: 2.03,
  width: 0.78,
  height: 1.07,
  wheelbase: 1.345,
  seatHeight: 0.81,
  groundClearance: 0.17,
  massKg: 147,
  // 17-inch rims (0.2159 m radius) with the sidewall of each tyre: 100/80 is 80 mm tall, 130/70 is 91 mm
  frontTyreR: 0.2159 + 0.08,
  rearTyreR: 0.2159 + 0.091,
  discR: 0.13,
  rake: (25 * Math.PI) / 180,
  // where the rider's hips are, measured back from the front axle: the origin of the model and of the physics
  frontAxleZ: 0.71,
  powerW: 13300,
  peakTorqueNm: 14,
  peakTorqueRpm: 7000,
  peakPowerRpm: 9500,
  idleRpm: 1500,
  redlineRpm: 10000,
  // a plausible six-speed box for a small single: primary x final x gear makes about 10:1 in top, so the
  // engine is near its peak power at its top speed
  primary: 3.04,
  final: 3.29,
  gears: [2.92, 1.94, 1.47, 1.21, 1.08, 1.0],
  topSpeedKmh: 110,
  maxSteer: 0.6, // the steering lock, about 34 degrees
  maxLean: (38 * Math.PI) / 180, // the lean that is drawn; two people on a small bike, a little short of the tyres' limit
  // the lean the steering is allowed to ask for. A real rider has more grip than they ever use -- this is the
  // tyres' own limit, so the bike turns as tight as a real one could, not as tight as a cautious one would.
  gripLean: (48 * Math.PI) / 180,
};

const G = 9.81;
const AIR = 1.2; // kg/m^3
const CDA = 0.6; // drag area of the bike with two people on it, m^2
const ROLL = 0.015; // rolling resistance coefficient
const DRIVELINE = 0.9; // efficiency from crank to rear wheel
const BRAKE_DECEL = 7.0; // both brakes, hard: about 0.7 g
const ENGINE_BRAKE = 0.6; // m/s^2 off the throttle
const PADDLE_SPEED = 1.4; // pushing it backwards with his feet, m/s
const SHIFT_UP_RPM = 9300;
const SHIFT_DOWN_RPM = 4200;
const CLUTCH_RPM = 3200; // below this the clutch slips, so first gear pulls away from a standstill

export const RIDERS_KG = 130; // the two of them

/** Engine torque at `rpm`, Nm: a broad curve for a small single, 14 Nm at 7000, 13.3 kW at 9500. */
export function engineTorque(rpm, spec = BENELLI_180S) {
  const r = Math.min(Math.max(rpm, spec.idleRpm), spec.redlineRpm);
  const x = (r - spec.peakTorqueRpm) / spec.peakTorqueRpm;
  const t = spec.peakTorqueNm * (1 - 0.5 * x * x);
  return r >= spec.redlineRpm ? 0 : Math.max(5, t);
}

/** Overall ratio (engine turns per rear-wheel turn) in `gear` (1-based). */
export function overallRatio(gear, spec = BENELLI_180S) {
  return spec.primary * spec.final * spec.gears[gear - 1];
}

/** Engine speed for a road speed in a gear, rpm. */
export function rpmAt(speed, gear, spec = BENELLI_180S) {
  const wheelRps = Math.abs(speed) / (2 * Math.PI * spec.rearTyreR);
  return wheelRps * 60 * overallRatio(gear, spec);
}

/** The tightest steering angle that keeps the lean within the bike's limit at this speed. */
export function steerLimit(speed, spec = BENELLI_180S) {
  const v2 = speed * speed;
  if (v2 < 1e-6) return spec.maxSteer;
  // lateral acceleration v^2 * tan(steer) / L must stay under g * tan(maxLean), with a little margin
  return Math.min(spec.maxSteer, Math.atan((G * Math.tan(spec.gripLean ?? spec.maxLean) * spec.wheelbase) / v2));
}

/**
 * A ride. `start` is { x, z, heading } (heading as in the walk controls: forward is (sin h, cos h)).
 * step(dt, input, blocked) advances it; input is { throttle 0..1, brake 0..1, steer -1..1 (positive = right),
 * offroad (on grass: it bogs down), assist (default on: rolls off into a corner the bike is going too fast for) };
 * blocked(x, z) says whether a point on the ground is solid. Returns events: { bump } when it hits something.
 */
export function createRide(start, spec = BENELLI_180S) {
  const mass = spec.massKg + RIDERS_KG;
  const lr = spec.wheelbase - spec.frontAxleZ; // origin to rear axle
  const state = {
    x: start.x,
    z: start.z,
    heading: start.heading ?? 0,
    speed: 0, // m/s along the frame, negative while paddling backwards
    steer: 0, // radians, positive = right
    lean: 0, // radians, positive = leaning to the right
    gear: 1,
    rpm: spec.idleRpm,
    throttle: 0,
    frontSpin: 0, // wheel angles, radians
    rearSpin: 0,
    odometer: 0,
  };
  let stillBrakeT = 0;

  function contactPoints(x, z, heading) {
    const fx = Math.sin(heading);
    const fz = Math.cos(heading);
    // the front tyre, the rear tyre and the middle; the bars stick out sideways, so a fourth point each side
    const rx = -fz;
    const rz = fx;
    return [
      [x + fx * (spec.frontAxleZ + spec.frontTyreR * 0.6), z + fz * (spec.frontAxleZ + spec.frontTyreR * 0.6)],
      [x - fx * (lr + spec.rearTyreR * 0.6), z - fz * (lr + spec.rearTyreR * 0.6)],
      [x, z],
      [x + fx * 0.35 + rx * spec.width * 0.45, z + fz * 0.35 + rz * spec.width * 0.45],
      [x + fx * 0.35 - rx * spec.width * 0.45, z + fz * 0.35 - rz * spec.width * 0.45],
    ];
  }

  function step(dt, input = {}, blocked = () => false) {
    const events = {};
    const throttle = Math.min(1, Math.max(0, input.throttle ?? 0));
    const brake = Math.min(1, Math.max(0, input.brake ?? 0));
    const steerIn = Math.min(1, Math.max(-1, input.steer ?? 0));
    state.throttle += (throttle - state.throttle) * Math.min(1, dt * 8);
    let v = state.speed;

    // --- longitudinal ---------------------------------------------------------------------------------
    if (v >= -0.01) {
      // engine: the gear's rpm, held up by the slipping clutch at walking pace
      const rpmRoad = rpmAt(v, state.gear, spec);
      const rpmEngine = Math.max(rpmRoad, spec.idleRpm + (CLUTCH_RPM - spec.idleRpm) * state.throttle);
      const torque = engineTorque(Math.max(rpmRoad, CLUTCH_RPM), spec) * state.throttle;
      const drive = rpmRoad >= spec.redlineRpm ? 0 : (torque * overallRatio(state.gear, spec) * DRIVELINE) / spec.rearTyreR;
      const drag = 0.5 * AIR * CDA * v * v + (v > 0.05 ? ROLL * mass * G : 0);
      let a = (drive - drag) / mass;
      if (state.throttle < 0.05 && v > 0.05) a -= ENGINE_BRAKE;
      // traction: the rear tyre will not put down more than about 0.8 g
      a = Math.min(a, 0.8 * G);
      if (brake > 0 && v > 0.01) a -= BRAKE_DECEL * brake;
      // grass: the tyres sink and spin; past a jogging pace it holds the bike back hard
      if (input.offroad && v > 4) a -= (v - 4) * 0.45;
      // the corner assist, the way a rider rolls off and trails the brake into a bend: holding the bars over at
      // a speed too high for a tight line eases the bike down to one it can turn at (about 30 km/h at full lock)
      if (input.assist !== false) {
        const hard = Math.abs(steerIn);
        const vTurn = 8.5 + (1 - hard) * 14;
        if (hard > 0.35 && v > vTurn) a -= (v - vTurn) * 1.6 * hard;
      }
      v += a * dt;
      if (v < 0 && brake > 0) v = 0;
      if (v < 0 && throttle === 0) v = 0;
      // auto gearbox: up near the top of the rev range, down when it bogs
      const r = rpmAt(v, state.gear, spec);
      if (r > SHIFT_UP_RPM && state.gear < spec.gears.length) { state.gear += 1; events.shift = state.gear; }
      else if (r < SHIFT_DOWN_RPM && state.gear > 1) { state.gear -= 1; events.shift = state.gear; }
      state.rpm += (Math.min(spec.redlineRpm, rpmEngine) - state.rpm) * Math.min(1, dt * 10);
    }
    // standing still and holding the brake: after a moment he paddles it backwards
    if (Math.abs(v) < 0.05 && brake > 0 && throttle === 0) stillBrakeT += dt;
    else if (brake === 0) stillBrakeT = 0;
    if (stillBrakeT > 0.25 && v <= 0.05) {
      v += (-PADDLE_SPEED * brake - v) * Math.min(1, dt * 3);
      state.gear = 1;
      state.rpm += (spec.idleRpm - state.rpm) * Math.min(1, dt * 6);
    } else if (v < 0) {
      v += -v * Math.min(1, dt * 6); // let go: it rolls to a stop
      if (v > -0.02) v = 0;
    }

    // --- steering and lean ------------------------------------------------------------------------------
    const limit = steerLimit(v, spec);
    const want = steerIn * limit;
    // the bars ease toward where they are pushed: quickly, but never in a jerk
    state.steer += (want - state.steer) * Math.min(1, dt * 9);
    state.steer = Math.max(-limit, Math.min(limit, state.steer));
    const tanD = Math.tan(state.steer);
    const leanWant = Math.max(-spec.maxLean, Math.min(spec.maxLean, Math.atan((v * v * tanD) / (spec.wheelbase * G))));
    state.lean += (leanWant - state.lean) * Math.min(1, dt * 6);

    // --- motion: kinematic bicycle about the origin -------------------------------------------------
    const beta = Math.atan((lr * tanD) / spec.wheelbase); // slip of the origin's path
    const yawRate = (v * Math.cos(beta) * tanD) / spec.wheelbase;
    const heading = state.heading - yawRate * dt; // positive steer turns right, which lowers the heading
    const dirH = heading - beta;
    const nx = state.x + Math.sin(dirH) * v * dt;
    const nz = state.z + Math.cos(dirH) * v * dt;
    const clear = (x, z, h) => !contactPoints(x, z, h).some(([px, pz]) => blocked(px, pz));
    const hit = !clear(nx, nz, heading);
    // glancing off a wall: slide along it, the way the walk does, scrubbing some speed
    // (only at a glancing angle: head-on, there is nothing to slide along)
    const slideX = hit && Math.abs(Math.sin(dirH)) > 0.3 && clear(nx, state.z, heading);
    const slideZ = hit && !slideX && Math.abs(Math.cos(dirH)) > 0.3 && clear(state.x, nz, heading);
    if (slideX || slideZ) {
      const along = slideX ? Math.abs(Math.sin(dirH)) : Math.abs(Math.cos(dirH));
      if (Math.abs(v) * (1 - along) > 3) events.bump = Math.abs(v) * (1 - along);
      if (slideX) state.x = nx;
      else state.z = nz;
      state.heading = heading;
      v *= 1 - (1 - along) * Math.min(1, dt * 6); // scraping along it costs speed, the more head-on the more
      state.odometer += Math.abs(v * dt);
    } else if (hit) {
      // stopped by whatever it ran into, with a small bounce back
      if (Math.abs(v) > 1.5) events.bump = Math.abs(v);
      v = -v * 0.15;
      if (Math.abs(v) < 0.2) v = 0;
    } else {
      state.x = nx;
      state.z = nz;
      state.heading = heading;
      state.odometer += Math.abs(v * dt);
    }
    state.speed = v;
    state.rearSpin += (v * dt) / spec.rearTyreR;
    state.frontSpin += (v * dt) / spec.frontTyreR;
    return events;
  }

  return {
    state,
    step,
    spec,
    get kmh() {
      return Math.abs(state.speed) * 3.6;
    },
    /** Put it somewhere, at rest (a parked bike being picked up again). */
    place(x, z, heading) {
      Object.assign(state, { x, z, heading, speed: 0, steer: 0, lean: 0, gear: 1, rpm: spec.idleRpm, throttle: 0 });
    },
  };
}
