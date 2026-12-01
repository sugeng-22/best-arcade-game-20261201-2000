// The screenshot scenes behind ?shot=start|play|action|end. Each one plays the real rules
// forward from a fresh world for a fixed number of steps, steered by a simple autopilot
// (chase the nearest enemy, dodge incoming bullets, fire constantly), so the frame is what
// a real game looks like and the same seed always gives the same frame.

import { FIELD, STEP } from './config.js';
import { EVENT_OVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 5;
const PLAY_SECONDS = 22;
const ACTION_SECONDS = 38;
const END_LIMIT_SECONDS = 600;
/**
 * How far ahead, in seconds, the autopilot checks for a bullet that will hit it: the play
 * and action pilots look well ahead and keep their lives; the end pilot barely looks, so
 * it is caught out once the waves speed up, as a hurried player is.
 */
const HORIZON_PLAY = 0.8;
const HORIZON_END = 0.2;
const SAMPLE = 1 / 30;

/** Seconds until staying put (or sliding `dx`) runs the ship into an enemy bullet. */
function bulletDanger(state, dx) {
  const player = state.player;
  for (let t = SAMPLE; t <= 0.8; t += SAMPLE) {
    const x = Math.min(FIELD.width - player.width, Math.max(0, player.x + dx * 560 * t));
    for (const bullet of state.enemyBullets) {
      if (!bullet.active) continue;
      const bx = bullet.x + bullet.vx * t;
      const by = bullet.y + bullet.vy * t;
      if (by + bullet.height > player.y && by < player.y + player.height && bx < x + player.width && bx + bullet.width > x) return t;
    }
    for (const enemy of state.enemies) {
      if (!enemy.active) continue;
      const ey = enemy.y + enemy.speed * t;
      if (ey + enemy.height > player.y && ey < player.y + player.height && enemy.x < x + player.width && enemy.x + enemy.width > x) return t;
    }
  }
  return Infinity;
}

/** Steer toward the nearest enemy, sliding away from anything about to hit the ship. */
function autopilot(state, horizon, careless) {
  const player = state.player;
  let target = null;
  let targetY = Infinity;
  for (const enemy of state.enemies) {
    if (enemy.active && enemy.y < targetY) {
      target = enemy;
      targetY = enemy.y;
    }
  }
  const centre = player.x + player.width / 2;
  const wanted = target === null ? FIELD.width / 2 : target.x + target.width / 2;
  let dx = wanted > centre + 10 ? 1 : wanted < centre - 10 ? -1 : 0;
  if (careless) return { x: dx, y: 0 };
  const danger = bulletDanger(state, dx);
  if (danger < horizon) {
    for (const option of [-1, 1, 0]) {
      if (bulletDanger(state, option) > danger) {
        dx = option;
        break;
      }
    }
  }
  return { x: dx, y: 0 };
}

/**
 * Set `world` to the named scene (start, play, action or end; any other name is start)
 * and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'action' && name !== 'end') {
    for (let index = 0; index < START_SECONDS / STEP; index += 1) world.step(STEP, { x: 0, y: 0 }, false, true);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  const seconds = name === 'action' ? ACTION_SECONDS : name === 'play' ? PLAY_SECONDS : END_LIMIT_SECONDS;
  const careless = name === 'end';
  const horizon = careless ? HORIZON_END : HORIZON_PLAY;
  for (let index = 0; index < seconds / STEP; index += 1) {
    const move = autopilot(world.state, horizon, careless);
    if (world.step(STEP, move, true, false) & EVENT_OVER) break;
  }
  const over = world.state.lives === 0;
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
}
