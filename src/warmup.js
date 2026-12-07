// Getting a place ready before it is needed, a little at a time.
//
// The first time three.js draws a material it builds a shader for it, and the first time it draws a texture it
// sends it to the graphics card. Asked for all at once -- a memory place has some twenty materials, drawn twice
// over (into the portal's window, where the light stays linear, and onto the screen, tone mapped), and the couple
// in its light -- the graphics process is busy for a second or more and nothing reaches the screen: the freeze on
// the way between the castle and a memory. Here the same work is a queue of small steps, run for a few
// milliseconds a frame while she walks about the hall: building the place in slices (src/memory-worlds.js,
// WORLD_STEPS), then one texture a frame, then one new shader at a time, the next one asked for only once the
// last has finished (KHR_parallel_shader_compile tells without waiting; without it, a couple of frames apart).

/** A step that ends the frame's share of the work (after something that costs the graphics card, like a texture). */
export const FRAME = Symbol('frame');

/**
 * The lights (and fog, and environment) of `scene`, in a stand-in that three.js's compile can read as the scene a
 * material is built for, without walking the whole scene again for every material.
 */
export function lightsOf(scene) {
  const lights = [];
  scene.traverseVisible((o) => { if (o.isLight) lights.push(o); });
  return {
    isScene: true,
    fog: scene.fog,
    environment: scene.environment ?? null,
    traverseVisible(fn) { lights.forEach(fn); },
  };
}

/**
 * Every drawable thing under `root`, once for each different shader it can need: [object, material] pairs (the
 * material as it is now: an outfit worn for the moment of the listing is listed as worn).
 */
export function drawablesOf(root) {
  const out = [];
  const seen = new Set();
  root.traverse((o) => {
    if (!(o.isMesh || o.isPoints || o.isLine || o.isSprite) || !o.material) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    const color = o.geometry?.attributes?.color?.itemSize ?? 0;
    mats.forEach((m) => {
      const key = `${m.id}|${o.type}|${o.instanceColor ? 1 : 0}|${color}|${o.isSkinnedMesh ? 1 : 0}|${o.geometry?.morphAttributes?.position ? 1 : 0}`;
      if (seen.has(key)) return;
      seen.add(key);
      out.push([o, m]);
    });
  });
  return out;
}

/** The textures `pairs`' materials draw with (and the scene's background, when it is one). */
export function texturesOf(pairs, scene = null) {
  const out = new Set();
  pairs.forEach(([, m]) => {
    Object.keys(m).forEach((k) => {
      const v = m[k];
      if (v && v.isTexture) out.add(v);
    });
    if (m.uniforms) Object.values(m.uniforms).forEach((u) => { if (u?.value?.isTexture) out.add(u.value); });
  });
  if (scene?.background?.isTexture) out.add(scene.background);
  return [...out];
}

/**
 * The queue. `renderer`: three's WebGLRenderer. `camera`: any camera with the layers in use. Jobs are generators:
 * they yield after each small piece of work; `yield FRAME` ends the frame's share; `yield* compile(...)` builds
 * one shader and waits for it before the next. `now`: the clock (Date.now moves while the steps run, everywhere).
 */
export function createWarmup(renderer, camera, { now = Date.now } = {}) {
  const jobs = new Map(); // key -> { steps, done }
  const order = []; // keys, in the order they were asked for
  let pending = null; // the last new shaders, still being built: { programs, frames }
  let forcing = false; // finishing a job right now: no waiting
  const parallel = !!renderer.extensions?.has?.('KHR_parallel_shader_compile');

  /** Take shaders into use now (their checks and their uniforms), so that their first draw costs nothing. */
  function use(programs) {
    programs.forEach((p) => { try { p.getUniforms?.(); } catch { /* checked on its first draw instead */ } });
  }
  /** Have the last new shaders finished? Then take them into use. */
  function settled() {
    if (!pending) return true;
    pending.frames += 1;
    let ready = false;
    try { ready = parallel ? pending.programs.every((p) => p.isReady()) : pending.frames > 2; } catch { ready = true; }
    if (!ready && pending.frames < 240) return false;
    use(pending.programs);
    pending = null;
    return true;
  }

  /**
   * Build the shader `material` needs on `object` for `target` (null: the screen; a render target: drawn into
   * it) in the light of `lights` (lightsOf). A generator step: if it built a new shader, the queue waits for it.
   */
  function* compile(object, material, lights, target = null) {
    const before = renderer.info.programs?.length ?? 0;
    const was = renderer.getRenderTarget();
    const kids = object.children;
    const mat = object.material;
    let fresh = [];
    try {
      object.children = []; // just this one: compile walks everything under what it is given
      object.material = material;
      renderer.setRenderTarget(target);
      renderer.compile(object, camera, lights);
      // (more than one, sometimes: a see-through material showing both its sides is drawn twice, back then front)
      fresh = (renderer.info.programs ?? []).slice(before);
    } catch { /* built on its first draw instead */ } finally {
      object.children = kids;
      object.material = mat;
      renderer.setRenderTarget(was);
    }
    if (fresh.length && forcing) {
      // needed now: taken into use straight away, rather than on their first draw
      use(fresh);
      yield;
    } else if (fresh.length) {
      pending = { programs: fresh, frames: 0 };
      yield FRAME;
    } else yield;
  }

  /** Send a texture to the graphics card now (once its picture is there). */
  function* upload(texture) {
    const img = texture.image;
    // a cube's picture is its six faces (the car's sky to reflect): ready once they all are
    const one = (x) => !!x && (x.width > 0 || x.videoWidth > 0 || (x.data && x.data.length > 0));
    const ready = !img || (Array.isArray(img) ? img.length > 0 && img.every(one) : one(img));
    if (!ready) { yield; return; }
    try { renderer.initTexture(texture); } catch { /* sent on its first draw instead */ }
    yield FRAME;
  }

  function add(key, make) {
    if (jobs.has(key)) return jobs.get(key);
    const job = { key, steps: null, make, done: false, value: undefined };
    jobs.set(key, job);
    order.push(key);
    return job;
  }
  function stepJob(job) {
    if (!job.steps) job.steps = job.make();
    const r = job.steps.next();
    if (r.done) { job.done = true; job.value = r.value; return 'done'; }
    return r.value === FRAME ? 'frame' : 'more';
  }

  /**
   * The frame's share: `pick()` names the job to work on now (or nothing), `budgetMs` how long it may take.
   * Returns true while there is work going on.
   */
  function tick(pick, budgetMs = 3) {
    if (!settled()) return true;
    const t0 = now();
    for (let guard = 0; guard < 10000; guard += 1) {
      const key = pick();
      const job = key && jobs.get(key);
      if (!job || job.done) return false;
      const r = stepJob(job);
      if (r === 'frame' || pending) return true;
      if (now() - t0 >= budgetMs) return true;
    }
    return true;
  }

  /** Finish a job right now, all of it, without waiting (when it is needed this very frame). */
  function finish(key) {
    const job = jobs.get(key);
    if (!job) return undefined;
    forcing = true;
    try {
      while (!job.done) stepJob(job);
    } finally {
      forcing = false;
    }
    return job.value;
  }

  return {
    compile,
    upload,
    add,
    tick,
    finish,
    has: (key) => jobs.has(key),
    done: (key) => !!jobs.get(key)?.done,
    get waiting() { return !!pending; },
    get parallel() { return parallel; },
    keys: () => order.slice(),
  };
}

