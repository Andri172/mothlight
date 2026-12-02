// The world: one night in the lantern garden. The keeper walks the hedge line with the
// last lantern; moths ride the dark down toward its flame. Shine the beam on a moth to
// pop it. The simulation is pure state and fixed steps — the renderer only reads it,
// and the same seed with the same controls always plays out the same way.
import { BEAM, BRINK_LINE, FIELD, KEEPER, MOTHS, MULT_MAX, STREAK_PER_STEP, WICKS } from './config.js';

export const EVENT_POP = 1;
export const EVENT_HIT = 2;
export const EVENT_OVER = 4;
export const EVENT_WAVE = 8;
export const EVENT_GRAZE = 16;

/** How a wave is made: counts per kind, how fast they fall, how often one is dealt. */
function wavePlan(wave) {
  return {
    pale: 6 + wave * 2,
    ember: wave >= 2 ? 1 + wave : 0,
    dusk: wave >= 3 ? wave : 0,
    gilded: wave >= 2 ? Math.floor(wave / 2) : 0,
    moon: wave >= 3 && wave % 2 === 1 ? 1 : 0,
    fall: 1 + (wave - 1) * 0.09,
    interval: Math.max(0.3, 0.68 - wave * 0.045),
    pattern: ['rain', 'columns', 'arc', 'pincer'][wave % 4],
  };
}

export function createWorld(random) {
  const state = {
    time: 0,
    keeper: { x: FIELD.width / 2, facing: 1 },
    beam: { lit: false, oil: 1, locked: false },
    moths: [],
    sparks: [],
    floaters: [],
    score: 0,
    wicks: WICKS,
    wave: 0,
    streak: 0,
    mult: 1,
    pops: 0,
    invuln: 0,
    shake: 0,
    banner: '',
    bannerT: 0,
    phase: 'announce', // announce -> active -> clear -> announce ...
    phaseT: 0,
    queue: [],
    spawnT: 0,
    over: false,
  };

  function flame() {
    return { x: state.keeper.x, y: FIELD.height - KEEPER.flameLift };
  }

  function dealQueue(plan) {
    const queue = [];
    for (const kind of Object.keys(MOTHS)) {
      for (let i = 0; i < (plan[kind] ?? 0); i += 1) queue.push(kind);
    }
    // Shuffle so kinds interleave, then deal gilded moths no earlier than a third in.
    for (let i = queue.length - 1; i > 0; i -= 1) {
      const j = Math.floor(random.next() * (i + 1));
      [queue[i], queue[j]] = [queue[j], queue[i]];
    }
    return queue;
  }

  function spawnX(plan, index) {
    const margin = 60;
    if (plan.pattern === 'columns') {
      const lane = index % 6;
      return margin + (lane + 0.5) * ((FIELD.width - margin * 2) / 6) + random.range(-24, 24);
    }
    if (plan.pattern === 'arc') {
      const t = (index % 9) / 8;
      return margin + t * (FIELD.width - margin * 2);
    }
    if (plan.pattern === 'pincer') {
      return index % 2 === 0 ? random.range(margin, 240) : random.range(FIELD.width - 240, FIELD.width - margin);
    }
    return random.range(margin, FIELD.width - margin);
  }

  function spawn(kind, plan, index) {
    const spec = MOTHS[kind];
    const moth = {
      kind,
      r: spec.radius,
      x: 0,
      y: -40,
      vx: 0,
      vy: 0,
      phase: random.range(0, Math.PI * 2),
      age: 0,
      exposure: 0,
      grazed: false,
      side: 1,
    };
    const fall = plan.fall;
    if (kind === 'moon') {
      moth.side = random.chance(0.5) ? 1 : -1;
      moth.x = moth.side > 0 ? -50 : FIELD.width + 50;
      moth.y = random.range(110, 240);
      moth.vx = moth.side * (165 + state.wave * 7);
    } else if (kind === 'ember') {
      moth.x = spawnX(plan, index);
      moth.vy = 46 * fall;
    } else if (kind === 'gilded') {
      moth.x = spawnX(plan, index);
      moth.vy = 44 * fall;
    } else if (kind === 'dusk') {
      moth.x = spawnX(plan, index);
      moth.vy = 88 * fall;
    } else {
      moth.x = spawnX(plan, index);
      moth.vy = (60 + random.range(0, 16)) * fall;
    }
    state.moths.push(moth);
  }

  function burst(x, y, colour, count, speed) {
    for (let i = 0; i < count; i += 1) {
      const angle = random.range(0, Math.PI * 2);
      const v = random.range(speed * 0.3, speed);
      state.sparks.push({
        x, y,
        vx: Math.cos(angle) * v,
        vy: Math.sin(angle) * v - 40,
        life: random.range(0.3, 0.7),
        age: 0,
        colour,
      });
    }
  }

  function floater(x, y, text, colour) {
    state.floaters.push({ x, y, text, colour, age: 0, life: 0.9 });
  }

  function refreshMult() {
    state.mult = Math.min(MULT_MAX, 1 + Math.floor(state.streak / STREAK_PER_STEP));
  }

  function popMoth(moth) {
    const spec = MOTHS[moth.kind];
    let gained = spec.score * state.mult;
    let label = `+${gained}`;
    if (moth.y >= FIELD.height * BRINK_LINE) {
      gained *= 2;
      label = `BRINK +${gained}`;
    }
    state.score += gained;
    state.streak += 1;
    state.pops += 1;
    refreshMult();
    burst(moth.x, moth.y, spec.colour, moth.kind === 'gilded' ? 22 : 12, 260);
    floater(moth.x, moth.y - 10, label, spec.colour);
  }

  function beginWave(wave) {
    state.wave = wave;
    const plan = wavePlan(wave);
    state.plan = plan;
    state.queue = dealQueue(plan);
    state.spawned = 0;
    state.spawnT = 0.4;
    state.phase = 'announce';
    state.phaseT = 1.5;
    state.banner = `WAVE ${wave}`;
    state.bannerT = 1.5;
    return EVENT_WAVE;
  }

  function reset() {
    state.time = 0;
    state.keeper.x = FIELD.width / 2;
    state.keeper.facing = 1;
    state.beam.lit = false;
    state.beam.oil = 1;
    state.beam.locked = false;
    state.moths = [];
    state.sparks = [];
    state.floaters = [];
    state.score = 0;
    state.wicks = WICKS;
    state.streak = 0;
    state.mult = 1;
    state.pops = 0;
    state.invuln = 0;
    state.shake = 0;
    state.over = false;
    beginWave(1);
  }

  /** Jump straight to a wave with a clean field (used to stage the later screenshots). */
  function startAtWave(wave) {
    reset();
    state.score = (wave - 1) * 1450;
    state.streak = 6;
    refreshMult();
    beginWave(wave);
    state.phase = 'active';
    state.phaseT = 0;
    state.bannerT = 0;
  }

  /**
   * Advance one fixed step. `control` is { move, beam, targetX }: move steers, targetX
   * (when not null) walks the keeper toward a point, beam asks for the light. In demo
   * mode a moth reaching the flame pops harmlessly instead of costing a wick.
   */
  function step(dt, control, demo) {
    let events = 0;
    state.time += dt;
    if (state.bannerT > 0) state.bannerT -= dt;
    if (state.invuln > 0) state.invuln -= dt;
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 2.2);

    // --- the keeper ---
    const keeper = state.keeper;
    if (control.targetX !== null && control.targetX !== undefined) {
      const dx = control.targetX - keeper.x;
      const stepMax = KEEPER.speed * dt;
      keeper.x += Math.max(-stepMax, Math.min(stepMax, dx));
      if (Math.abs(dx) > 4) keeper.facing = dx > 0 ? 1 : -1;
    } else if (control.move !== 0) {
      keeper.x += control.move * KEEPER.speed * dt;
      keeper.facing = control.move;
    }
    keeper.x = Math.max(40, Math.min(FIELD.width - 40, keeper.x));

    // --- the beam and its oil ---
    const beam = state.beam;
    const wantLit = Boolean(control.beam) && !beam.locked;
    beam.lit = wantLit && beam.oil > 0;
    if (beam.lit) {
      beam.oil -= BEAM.drain * dt;
      if (beam.oil <= 0) {
        beam.oil = 0;
        beam.locked = true;
        beam.lit = false;
      }
    } else {
      beam.oil = Math.min(1, beam.oil + BEAM.regen * dt);
      if (beam.locked && beam.oil >= BEAM.relight) beam.locked = false;
    }

    // --- waves ---
    if (state.phase === 'announce') {
      state.phaseT -= dt;
      if (state.phaseT <= 0) state.phase = 'active';
    } else if (state.phase === 'active') {
      if (state.queue.length > 0) {
        state.spawnT -= dt;
        const maxOut = 9 + Math.ceil(state.wave * 1.5);
        if (state.spawnT <= 0 && state.moths.length < maxOut) {
          spawn(state.queue.shift(), state.plan, state.spawned);
          state.spawned += 1;
          state.spawnT = state.plan.interval * random.range(0.7, 1.3);
        }
      } else if (state.moths.length === 0) {
        state.phase = 'clear';
        state.phaseT = 1.4;
        state.score += 100 * state.wave;
        state.banner = `WAVE ${state.wave} CLEAR  +${100 * state.wave}`;
        state.bannerT = 1.4;
      }
    } else if (state.phase === 'clear') {
      state.phaseT -= dt;
      if (state.phaseT <= 0) events |= beginWave(state.wave + 1);
    }

    // --- moths ---
    const f = flame();
    const survivors = [];
    for (const moth of state.moths) {
      moth.age += dt;
      if (moth.kind === 'moon') {
        moth.x += moth.vx * dt;
        moth.y += Math.sin(moth.age * 3 + moth.phase) * 26 * dt;
        if ((moth.side > 0 && moth.x > FIELD.width + 60) || (moth.side < 0 && moth.x < -60)) {
          state.streak = 0;
          refreshMult();
          continue;
        }
      } else if (moth.kind === 'ember') {
        const dx = f.x - moth.x;
        const dy = f.y - moth.y;
        const dist = Math.max(1, Math.hypot(dx, dy));
        const speed = (128 + state.wave * 9) * state.plan.fall;
        moth.vx += ((dx / dist) * speed - moth.vx) * Math.min(1, dt * 2.4);
        moth.vy += ((dy / dist) * speed - moth.vy) * Math.min(1, dt * 2.4);
        moth.x += moth.vx * dt;
        moth.y += moth.vy * dt;
      } else if (moth.kind === 'dusk') {
        moth.x += Math.sin(moth.age * 5.1 + moth.phase) * 175 * dt;
        moth.y += moth.vy * dt;
      } else {
        moth.x += Math.sin(moth.age * 2.1 + moth.phase) * 34 * dt;
        moth.y += moth.vy * dt;
        // Falling moths are kept over the garden; the moon moth is not — it has to
        // be free to leave by the side it came from, or its wave would never end.
        moth.x = Math.max(16, Math.min(FIELD.width - 16, moth.x));
      }

      // In the beam? The cone rises from the flame; exposure builds until the moth pops.
      let inBeam = false;
      if (beam.lit) {
        const dx = moth.x - f.x;
        const dy = f.y - moth.y;
        const dist = Math.hypot(dx, dy);
        if (dy > 0 && dist < BEAM.length && Math.abs(Math.atan2(dx, dy)) < BEAM.halfAngle) inBeam = true;
      }
      if (inBeam) {
        moth.exposure += dt;
        if (moth.exposure >= MOTHS[moth.kind].exposure) {
          popMoth(moth);
          events |= EVENT_POP;
          continue;
        }
      } else {
        moth.exposure = Math.max(0, moth.exposure - dt * 0.6);
      }

      // Reached the flame?
      const distFlame = Math.hypot(moth.x - f.x, moth.y - f.y);
      if (distFlame < moth.r + KEEPER.flameRadius) {
        burst(moth.x, moth.y, '#ff5d47', 18, 300);
        if (demo) {
          floater(moth.x, moth.y, '·', '#ff5d47');
        } else if (state.invuln <= 0) {
          state.wicks -= 1;
          state.streak = 0;
          refreshMult();
          state.invuln = 1.6;
          state.shake = 1;
          events |= EVENT_HIT;
          if (state.wicks <= 0) {
            state.over = true;
            events |= EVENT_OVER;
          }
        }
        continue;
      }
      // A near pass feeds the streak: risk is the whole game.
      if (!moth.grazed && distFlame < KEEPER.grazeRange + moth.r && distFlame >= moth.r + KEEPER.flameRadius) {
        moth.grazed = true;
        state.streak += 1;
        refreshMult();
        floater(f.x, f.y - 34, 'GRAZE', '#2fd8c8');
        events |= EVENT_GRAZE;
      }
      // Out the bottom: gone, and the streak goes with it.
      if (moth.y > FIELD.height + 40) {
        state.streak = 0;
        refreshMult();
        continue;
      }
      survivors.push(moth);
    }
    state.moths = survivors;

    // --- sparks and floaters ---
    for (const spark of state.sparks) {
      spark.age += dt;
      spark.x += spark.vx * dt;
      spark.y += spark.vy * dt;
      spark.vy += 340 * dt;
    }
    state.sparks = state.sparks.filter((s) => s.age < s.life);
    for (const fl of state.floaters) {
      fl.age += dt;
      fl.y -= 44 * dt;
    }
    state.floaters = state.floaters.filter((fl) => fl.age < fl.life);

    return events;
  }

  return { state, reset, startAtWave, step, flame };
}

/**
 * A simple keeper for the title screen's attract mode and the staged screenshots:
 * stand under the lowest moth, light the beam when one is overhead, and never
 * deliberately die. In `careless` mode it wanders and never lights the beam —
 * the flame goes out, which is how the game-over scene is staged honestly.
 */
export function createPilot(careless = false) {
  return function pilot(state, flame) {
    if (careless) {
      return { move: 0, beam: false, targetX: FIELD.width / 2 + Math.sin(state.time * 0.35) * 180 };
    }
    let target = null;
    for (const moth of state.moths) {
      if (moth.kind === 'moon') continue;
      if (target === null || moth.y > target.y) target = moth;
    }
    if (target === null) return { move: 0, beam: false, targetX: FIELD.width / 2 };
    const overhead = Math.abs(target.x - flame.x) < 120 && target.y < flame.y;
    return { move: 0, beam: overhead, targetX: target.x };
  };
}
