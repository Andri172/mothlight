// The screenshot scenes behind ?shot=start|play|frenzy|end. Each one plays the real
// rules forward from a seeded world, steered by the pilot, so the frame is what a
// short game really looks like — and the same seed always gives the same frame.
import { STEP } from './config.js';
import { createPilot, EVENT_OVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

function playFor(world, pilot, seconds, demo) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    const events = world.step(STEP, pilot(world.state, world.flame()), demo);
    if (events & EVENT_OVER) return true;
  }
  return world.state.over;
}

/**
 * Play until the field is genuinely busy — at least `minSeconds` in, then stop at
 * the first frame with `moths` or more moths out and the beam lit — so the action
 * scenes never land on the empty moment between two spawns. Still deterministic:
 * the seeded world reaches the same busy frame every time.
 */
function playUntilBusy(world, pilot, minSeconds, maxSeconds, moths, demo) {
  let elapsed = 0;
  while (elapsed < maxSeconds) {
    const events = world.step(STEP, pilot(world.state, world.flame()), demo);
    elapsed += STEP;
    if (events & EVENT_OVER) return;
    if (elapsed >= minSeconds && world.state.moths.length >= moths && world.state.beam.lit) return;
  }
}

/**
 * A brink-playing keeper for the frenzy scene: it shadows the lowest moth but
 * holds its light until the moth is well down the field — the way a score-hungry
 * player actually plays, since a brink pop pays double. The moths above pile up
 * meanwhile, which is exactly the busy frame the scene wants.
 */
function brinkPilot(state, flame) {
  let target = null;
  for (const moth of state.moths) {
    if (moth.kind === 'moon') continue;
    if (target === null || moth.y > target.y) target = moth;
  }
  if (target === null) return { move: 0, beam: false, targetX: flame.x };
  const overhead = Math.abs(target.x - flame.x) < 130 && target.y > 330 && target.y < flame.y;
  return { move: 0, beam: overhead, targetX: target.x };
}

/**
 * Set `world` to the named scene and return the screen to draw over it and the
 * best score to show. Any name other than play, frenzy or end is the title.
 */
export function stageShot(name, world) {
  if (name === 'play') {
    // Honest play into the later waves, stopped on a busy frame: moths out, beam lit.
    world.reset();
    playUntilBusy(world, createPilot(false), 16, 60, 4, true);
    return { screen: SCREEN_PLAY, best: world.state.score };
  }
  if (name === 'frenzy') {
    // Wave 4, staged directly, played for the brink: the field fills while the
    // keeper waits, then the beam lights with a crowd in it.
    world.startAtWave(4);
    playUntilBusy(world, brinkPilot, 3, 45, 5, true);
    return { screen: SCREEN_PLAY, best: world.state.score };
  }
  if (name === 'end') {
    // A real game, played well for a while, then abandoned to the dark: the
    // careless keeper never lights the beam and the flame goes out on its own.
    world.reset();
    playFor(world, createPilot(false), 18, false);
    playFor(world, createPilot(true), 240, false);
    return { screen: SCREEN_OVER, best: world.state.score };
  }
  // start: the title over a living garden, the attract mode doing its rounds.
  world.reset();
  playFor(world, createPilot(false), 4, true);
  return { screen: SCREEN_TITLE, best: 0 };
}
