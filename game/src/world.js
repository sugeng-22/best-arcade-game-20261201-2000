// NEON VOID's rules and state, with no drawing and no browser in it: the player's ship,
// bullet and enemy pools, waves, power-ups, particles, combo scoring, lives and screen
// shake. step() advances one fixed step and returns what happened as bit flags, so the
// caller can play sounds and react without the world knowing about screens or audio.
// Nothing here allocates after createWorld returns.

import {
  COMBO, ENEMY, ENEMY_BULLET_SPEED, FIELD, LIVES, PLAYER, POOLS, POWERUP, WAVE,
} from './config.js';

export const KIND_DRIFTER = 'drifter';
export const KIND_WEAVER = 'weaver';
export const KIND_SHOOTER = 'shooter';
export const KIND_ASTEROID = 'asteroid';

export const EVENT_SHOOT = 1;
export const EVENT_ENEMY_SHOOT = 2;
export const EVENT_KILL = 4;
export const EVENT_HIT = 8;
export const EVENT_POWERUP = 16;
export const EVENT_WAVE_CLEAR = 32;
export const EVENT_OVER = 64;

const POWERUP_KINDS = ['spread', 'rapid', 'shield', 'life'];

function overlaps(a, b) {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

export function createWorld(random) {
  const player = {
    x: 0, y: 0, width: PLAYER.width, height: PLAYER.height,
    invulnerable: 0, shield: 0, fireTimer: 0, weapon: 1, rapid: 0,
  };
  const bullets = [];
  for (let i = 0; i < POOLS.bullets; i += 1) bullets.push({ active: false, x: 0, y: 0, width: 6, height: 18, vx: 0, vy: 0 });
  const enemyBullets = [];
  for (let i = 0; i < POOLS.enemyBullets; i += 1) enemyBullets.push({ active: false, x: 0, y: 0, width: 10, height: 10, vx: 0, vy: 0 });
  const enemies = [];
  for (let i = 0; i < POOLS.enemies; i += 1) {
    enemies.push({
      active: false, kind: KIND_DRIFTER, x: 0, y: 0, width: 0, height: 0,
      hp: 1, speed: 0, t: 0, phase: 0, fireTimer: 0, score: 0, spin: 0, angle: 0,
    });
  }
  const particles = [];
  for (let i = 0; i < POOLS.particles; i += 1) {
    particles.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 1, size: 3, color: '#ffffff' });
  }
  const powerups = [];
  for (let i = 0; i < POOLS.powerups; i += 1) {
    powerups.push({ active: false, kind: 'spread', x: 0, y: 0, width: POWERUP.size, height: POWERUP.size, t: 0 });
  }
  const stars = [];
  for (let i = 0; i < POOLS.stars; i += 1) {
    stars.push({ x: 0, y: 0, layer: 1, size: 1, twinkle: 0 });
  }

  const state = {
    player, bullets, enemyBullets, enemies, particles, powerups, stars,
    score: 0, lives: LIVES, wave: 1, combo: 0, comboTimer: 0, multiplier: 1,
    elapsed: 0, shake: 0, waveState: 'spawning', spawnTimer: 0, toSpawn: 0,
    kills: 0, shotsFired: 0,
  };

  function burst(x, y, color, count, speed) {
    let made = 0;
    for (let i = 0; i < particles.length && made < count; i += 1) {
      const p = particles[i];
      if (p.active) continue;
      p.active = true;
      p.x = x;
      p.y = y;
      const angle = random() * Math.PI * 2;
      const v = speed * (0.3 + random() * 0.7);
      p.vx = Math.cos(angle) * v;
      p.vy = Math.sin(angle) * v;
      p.maxLife = 0.4 + random() * 0.5;
      p.life = p.maxLife;
      p.size = 2 + random() * 4;
      p.color = color;
      made += 1;
    }
  }

  function free(list) {
    for (let i = 0; i < list.length; i += 1) if (!list[i].active) return list[i];
    return null;
  }

  function availableKinds(wave) {
    const kinds = [];
    for (const [kind, at] of Object.entries(WAVE.unlock)) if (wave >= at) kinds.push(kind);
    return kinds;
  }

  function spawnEnemy() {
    const enemy = free(enemies);
    if (!enemy) return;
    const kinds = availableKinds(state.wave);
    const kind = kinds[Math.floor(random() * kinds.length)];
    const spec = ENEMY[kind];
    enemy.active = true;
    enemy.kind = kind;
    enemy.width = spec.size;
    enemy.height = spec.size;
    enemy.x = 40 + random() * (FIELD.width - 80 - spec.size);
    enemy.y = -spec.size - random() * 60;
    enemy.hp = spec.hp + (kind === KIND_ASTEROID && state.wave >= 5 ? 1 : 0);
    enemy.speed = spec.speed * (1 + 0.06 * (state.wave - 1)) * (0.85 + random() * 0.3);
    enemy.t = 0;
    enemy.phase = random() * Math.PI * 2;
    enemy.fireTimer = 1.2 + random() * 1.4;
    enemy.score = spec.score;
    enemy.spin = (random() - 0.5) * 2.4;
    enemy.angle = random() * Math.PI * 2;
  }

  function spawnPowerup(x, y) {
    const powerup = free(powerups);
    if (!powerup) return;
    let kind = POWERUP_KINDS[Math.floor(random() * 3)];
    if (random() < 0.06 && state.lives < LIVES) kind = 'life';
    powerup.active = true;
    powerup.kind = kind;
    powerup.x = Math.max(10, Math.min(FIELD.width - POWERUP.size - 10, x));
    powerup.y = y;
    powerup.t = 0;
  }

  function fireBullet(x, y, vx, vy) {
    const bullet = free(bullets);
    if (!bullet) return;
    bullet.active = true;
    bullet.x = x - 3;
    bullet.y = y;
    bullet.vx = vx;
    bullet.vy = vy;
  }

  function fireEnemyBullet(x, y, vx, vy) {
    const bullet = free(enemyBullets);
    if (!bullet) return;
    bullet.active = true;
    bullet.x = x - 5;
    bullet.y = y - 5;
    bullet.vx = vx;
    bullet.vy = vy;
  }

  function killEnemy(enemy, events) {
    enemy.active = false;
    state.kills += 1;
    state.combo += 1;
    state.comboTimer = COMBO.window;
    state.multiplier = Math.min(COMBO.maxMultiplier, 1 + Math.floor(state.combo / COMBO.perStep));
    state.score += enemy.score * state.multiplier;
    const cx = enemy.x + enemy.width / 2;
    const cy = enemy.y + enemy.height / 2;
    const color = enemy.kind === KIND_DRIFTER ? '#ff5d8f' : enemy.kind === KIND_WEAVER ? '#c77dff' : enemy.kind === KIND_SHOOTER ? '#ff9f1c' : '#9c9cbf';
    burst(cx, cy, color, 18, 260);
    burst(cx, cy, '#ffffff', 6, 160);
    if (random() < POWERUP.dropChance) spawnPowerup(cx - POWERUP.size / 2, cy);
    return events | EVENT_KILL;
  }

  function startWave(wave) {
    state.wave = wave;
    state.toSpawn = WAVE.baseCount + WAVE.perWave * (wave - 1);
    state.spawnTimer = 0.4;
    state.waveState = 'spawning';
  }

  function reset() {
    player.x = (FIELD.width - PLAYER.width) / 2;
    player.y = FIELD.height - 110;
    player.invulnerable = 0;
    player.shield = 0;
    player.fireTimer = 0;
    player.weapon = 1;
    player.rapid = 0;
    for (const list of [bullets, enemyBullets, enemies, particles, powerups]) {
      for (const item of list) item.active = false;
    }
    for (const star of stars) {
      star.x = random() * FIELD.width;
      star.y = random() * FIELD.height;
      star.layer = 1 + Math.floor(random() * 3);
      star.size = 1 + random() * 1.8;
      star.twinkle = random() * Math.PI * 2;
    }
    state.score = 0;
    state.lives = LIVES;
    state.combo = 0;
    state.comboTimer = 0;
    state.multiplier = 1;
    state.elapsed = 0;
    state.shake = 0;
    state.kills = 0;
    state.shotsFired = 0;
    startWave(1);
  }

  /**
   * One fixed step. `move` is {x, y} each -1..1, `firing` is true while the fire
   * button is held. With `harmless` set (the title screen's backdrop) enemies drift
   * and the ship hovers, but nothing collides and nothing scores.
   */
  function step(dt, move, firing, harmless) {
    let events = 0;
    state.elapsed += dt;
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 26);
    if (state.comboTimer > 0) {
      state.comboTimer -= dt;
      if (state.comboTimer <= 0) {
        state.combo = 0;
        state.multiplier = 1;
      }
    }

    // Player movement: keyboard vector, or eased toward the mouse when it is held still.
    const px = player.x + player.width / 2;
    const py = player.y + player.height / 2;
    player.x = Math.min(FIELD.width - player.width, Math.max(0, player.x + move.x * PLAYER.speed * dt));
    player.y = Math.min(FIELD.height - 60, Math.max(90, player.y + move.y * PLAYER.speed * dt));
    if (player.invulnerable > 0) player.invulnerable = Math.max(0, player.invulnerable - dt);
    if (player.shield > 0) player.shield = Math.max(0, player.shield - dt);
    if (player.rapid > 0) player.rapid = Math.max(0, player.rapid - dt);

    // Title-screen hover: the ship bobs gently with no input.
    if (harmless) {
      player.y = FIELD.height - 110 + Math.sin(state.elapsed * 1.6) * 8;
    }

    // Firing.
    player.fireTimer -= dt;
    if (firing && !harmless && player.fireTimer <= 0) {
      const interval = player.rapid > 0 ? PLAYER.rapidInterval : PLAYER.fireInterval;
      player.fireTimer = interval;
      state.shotsFired += 1;
      const noseY = player.y - 6;
      const cx = player.x + player.width / 2;
      fireBullet(cx, noseY, 0, -PLAYER.bulletSpeed);
      if (player.weapon >= 2) {
        fireBullet(cx - 16, noseY + 8, -90, -PLAYER.bulletSpeed * 0.96);
        fireBullet(cx + 16, noseY + 8, 90, -PLAYER.bulletSpeed * 0.96);
      }
      if (player.weapon >= 3) {
        fireBullet(cx - 28, noseY + 14, -190, -PLAYER.bulletSpeed * 0.9);
        fireBullet(cx + 28, noseY + 14, 190, -PLAYER.bulletSpeed * 0.9);
      }
      events |= EVENT_SHOOT;
    }

    // Wave flow: spawn the wave, then wait until every enemy is gone.
    if (state.waveState === 'spawning') {
      state.spawnTimer -= dt;
      if (state.spawnTimer <= 0 && state.toSpawn > 0) {
        spawnEnemy();
        state.toSpawn -= 1;
        state.spawnTimer = Math.max(WAVE.minInterval, WAVE.spawnInterval - 0.03 * (state.wave - 1));
      }
      if (state.toSpawn === 0) state.waveState = 'fighting';
    } else if (state.waveState === 'fighting') {
      let alive = false;
      for (const enemy of enemies) if (enemy.active) { alive = true; break; }
      if (!alive) {
        state.waveState = 'clear';
        state.spawnTimer = 1.6;
        if (!harmless) {
          state.score += WAVE.clearBonus * state.wave;
          events |= EVENT_WAVE_CLEAR;
        }
      }
    } else if (state.waveState === 'clear') {
      state.spawnTimer -= dt;
      if (state.spawnTimer <= 0) startWave(state.wave + 1);
    }

    // Enemies: drift down, weave, shoot, spin.
    for (const enemy of enemies) {
      if (!enemy.active) continue;
      enemy.t += dt;
      const baseY = enemy.y + enemy.speed * dt;
      if (enemy.kind === KIND_WEAVER) {
        enemy.x += Math.sin(enemy.t * 3.2 + enemy.phase) * 190 * dt;
        enemy.y = baseY;
      } else if (enemy.kind === KIND_ASTEROID) {
        enemy.angle += enemy.spin * dt;
        enemy.y = baseY;
        enemy.x += Math.sin(enemy.t * 1.4 + enemy.phase) * 30 * dt;
      } else {
        enemy.y = baseY;
      }
      enemy.x = Math.max(0, Math.min(FIELD.width - enemy.width, enemy.x));
      if (enemy.y > FIELD.height + 20) {
        enemy.active = false;
        continue;
      }
      if (enemy.kind === KIND_SHOOTER && !harmless) {
        enemy.fireTimer -= dt;
        if (enemy.fireTimer <= 0 && enemy.y > 0 && enemy.y < FIELD.height * 0.6) {
          enemy.fireTimer = 1.7 + random() * 0.9;
          const ex = enemy.x + enemy.width / 2;
          const ey = enemy.y + enemy.height;
          const dx = px - ex;
          const dy = py - ey;
          const len = Math.hypot(dx, dy) || 1;
          fireEnemyBullet(ex, ey, (dx / len) * ENEMY_BULLET_SPEED, (dy / len) * ENEMY_BULLET_SPEED);
          events |= EVENT_ENEMY_SHOOT;
        }
      }
    }

    // Player bullets.
    for (const bullet of bullets) {
      if (!bullet.active) continue;
      bullet.x += bullet.vx * dt;
      bullet.y += bullet.vy * dt;
      if (bullet.y < -30 || bullet.x < -20 || bullet.x > FIELD.width + 20) {
        bullet.active = false;
        continue;
      }
      if (harmless) continue;
      for (const enemy of enemies) {
        if (!enemy.active || !overlaps(bullet, enemy)) continue;
        bullet.active = false;
        enemy.hp -= 1;
        burst(bullet.x + 3, bullet.y, '#7df9ff', 3, 120);
        if (enemy.hp <= 0) events = killEnemy(enemy, events);
        break;
      }
    }

    // Enemy bullets.
    for (const bullet of enemyBullets) {
      if (!bullet.active) continue;
      bullet.x += bullet.vx * dt;
      bullet.y += bullet.vy * dt;
      if (bullet.y > FIELD.height + 20 || bullet.y < -20 || bullet.x < -20 || bullet.x > FIELD.width + 20) {
        bullet.active = false;
        continue;
      }
      if (harmless || player.invulnerable > 0) continue;
      if (overlaps(bullet, player)) {
        bullet.active = false;
        events = hitPlayer(events);
        if (state.lives === 0) return events | EVENT_OVER;
      }
    }

    // Enemies touching the player.
    if (!harmless && player.invulnerable === 0) {
      for (const enemy of enemies) {
        if (!enemy.active || !overlaps(enemy, player)) continue;
        events = killEnemy(enemy, events);
        events = hitPlayer(events);
        if (state.lives === 0) return events | EVENT_OVER;
        break;
      }
    }

    // Power-ups drift down and are collected on touch.
    for (const powerup of powerups) {
      if (!powerup.active) continue;
      powerup.t += dt;
      powerup.y += POWERUP.fallSpeed * dt;
      powerup.x += Math.sin(powerup.t * 2.4) * 24 * dt;
      if (powerup.y > FIELD.height + 20) {
        powerup.active = false;
        continue;
      }
      if (harmless || !overlaps(powerup, player)) continue;
      powerup.active = false;
      if (powerup.kind === 'spread') player.weapon = Math.min(3, player.weapon + 1);
      else if (powerup.kind === 'rapid') player.rapid = 8;
      else if (powerup.kind === 'shield') player.shield = PLAYER.shieldTime;
      else if (powerup.kind === 'life') state.lives = Math.min(5, state.lives + 1);
      events |= EVENT_POWERUP;
    }

    // Particles fade and drift.
    for (const p of particles) {
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.98;
      p.vy *= 0.98;
    }

    // Stars scroll slowly downward, twinkling.
    for (const star of stars) {
      star.y += star.layer * 14 * dt;
      star.twinkle += dt * 2;
      if (star.y > FIELD.height + 2) {
        star.y = -2;
        star.x = random() * FIELD.width;
      }
    }

    return events;
  }

  function hitPlayer(events) {
    if (player.shield > 0) {
      player.shield = 0;
      state.shake = 10;
      burst(player.x + player.width / 2, player.y, '#3dff8e', 16, 240);
      return events | EVENT_HIT;
    }
    state.lives -= 1;
    state.combo = 0;
    state.multiplier = 1;
    player.invulnerable = PLAYER.invulnerable;
    player.weapon = Math.max(1, player.weapon - 1);
    state.shake = 16;
    burst(player.x + player.width / 2, player.y + player.height / 2, '#39d5ff', 26, 320);
    burst(player.x + player.width / 2, player.y + player.height / 2, '#ff4d6d', 14, 220);
    return events | EVENT_HIT;
  }

  reset();
  return { state, reset, step, startWave };
}
