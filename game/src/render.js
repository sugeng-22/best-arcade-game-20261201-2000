// Drawing only: the world's state and the current screen in, pixels out. The 1280x720
// playfield is scaled to fit the window and centred, the margin filled with the backdrop
// colour. Glow is pre-rendered once into offscreen sprites — a frame is drawImage calls,
// canvas text for the HUD and the panels — so the game holds 60 fps with a full screen
// of enemies, bullets and particles.

import { FIELD, FONT, LIVES, PALETTE, POWERUP } from './config.js';
import { KIND_ASTEROID, KIND_DRIFTER, KIND_SHOOTER, KIND_WEAVER } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const PANEL = { width: 640, top: 150, line: 32, bottom: 78 };

function cachedLabel(prefix) {
  let value = -1;
  let text = '';
  return function label(next) {
    if (next !== value) {
      value = next;
      text = prefix + next;
    }
    return text;
  };
}

/** Render `draw` once onto an offscreen canvas with a neon glow, for cheap reuse. */
function makeSprite(size, color, draw) {
  const pad = size * 0.6;
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(size + pad * 2);
  canvas.height = Math.ceil(size + pad * 2);
  const ctx = canvas.getContext('2d');
  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.shadowColor = color;
  ctx.shadowBlur = size * 0.45;
  draw(ctx, size);
  return { canvas, pad };
}

function shipPath(ctx, w, h) {
  ctx.beginPath();
  ctx.moveTo(0, -h / 2);
  ctx.lineTo(w * 0.32, h * 0.28);
  ctx.lineTo(w * 0.5, h * 0.1);
  ctx.lineTo(w * 0.22, h / 2);
  ctx.lineTo(0, h * 0.3);
  ctx.lineTo(-w * 0.22, h / 2);
  ctx.lineTo(-w * 0.5, h * 0.1);
  ctx.lineTo(-w * 0.32, h * 0.28);
  ctx.closePath();
}

function diamondPath(ctx, s) {
  ctx.beginPath();
  ctx.moveTo(0, -s / 2);
  ctx.lineTo(s / 2, 0);
  ctx.lineTo(0, s / 2);
  ctx.lineTo(-s / 2, 0);
  ctx.closePath();
}

function trianglePath(ctx, s) {
  ctx.beginPath();
  ctx.moveTo(0, s / 2);
  ctx.lineTo(s / 2, -s / 2);
  ctx.lineTo(-s / 2, -s / 2);
  ctx.closePath();
}

function hexagonPath(ctx, s) {
  ctx.beginPath();
  for (let i = 0; i < 6; i += 1) {
    const a = (Math.PI / 3) * i - Math.PI / 2;
    const x = Math.cos(a) * s / 2;
    const y = Math.sin(a) * s / 2;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

function rockPath(ctx, s, seed) {
  ctx.beginPath();
  const points = 9;
  for (let i = 0; i < points; i += 1) {
    const a = (Math.PI * 2 * i) / points;
    const r = (s / 2) * (0.72 + 0.28 * Math.abs(Math.sin(seed * 7 + i * 2.3)));
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const scoreLabel = cachedLabel('SCORE ');
  const waveLabel = cachedLabel('WAVE ');
  const finalLabel = cachedLabel('FINAL SCORE ');
  const bestLabel = cachedLabel('BEST ');
  const comboLabel = cachedLabel('COMBO x');

  // Pre-rendered sprites.
  const shipSprite = makeSprite(52, PALETTE.player, (ctx) => {
    shipPath(ctx, 52, 40);
    ctx.fillStyle = PALETTE.player;
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#eafcff';
    shipPath(ctx, 26, 20);
    ctx.fill();
  });
  const shipIcon = makeSprite(26, PALETTE.player, (ctx) => {
    shipPath(ctx, 26, 20);
    ctx.fillStyle = PALETTE.player;
    ctx.fill();
  });
  const enemySprites = {
    [KIND_DRIFTER]: makeSprite(40, PALETTE.drifter, (ctx) => {
      diamondPath(ctx, 40);
      ctx.fillStyle = PALETTE.drifter;
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#ffd7e4';
      diamondPath(ctx, 16);
      ctx.fill();
    }),
    [KIND_WEAVER]: makeSprite(44, PALETTE.weaver, (ctx) => {
      trianglePath(ctx, 44);
      ctx.fillStyle = PALETTE.weaver;
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#f0dcff';
      trianglePath(ctx, 18);
      ctx.fill();
    }),
    [KIND_SHOOTER]: makeSprite(48, PALETTE.shooter, (ctx) => {
      hexagonPath(ctx, 48);
      ctx.fillStyle = PALETTE.shooter;
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#ffe9c9';
      ctx.beginPath();
      ctx.arc(0, 0, 8, 0, Math.PI * 2);
      ctx.fill();
    }),
    [KIND_ASTEROID]: makeSprite(52, PALETTE.asteroid, (ctx) => {
      rockPath(ctx, 52, 3);
      ctx.fillStyle = PALETTE.asteroid;
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = '#d8d8ec';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }),
  };
  const bulletSprite = makeSprite(10, PALETTE.playerBullet, (ctx) => {
    ctx.fillStyle = PALETTE.playerBullet;
    ctx.beginPath();
    ctx.ellipse(0, 0, 3.5, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(0, 0, 1.6, 6, 0, 0, Math.PI * 2);
    ctx.fill();
  });
  const enemyBulletSprite = makeSprite(12, PALETTE.enemyBullet, (ctx) => {
    ctx.fillStyle = PALETTE.enemyBullet;
    ctx.beginPath();
    ctx.arc(0, 0, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#ffd7de';
    ctx.beginPath();
    ctx.arc(0, 0, 2.5, 0, Math.PI * 2);
    ctx.fill();
  });
  const dotSprite = makeSprite(8, '#ffffff', (ctx) => {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, 0, 4, 0, Math.PI * 2);
    ctx.fill();
  });
  const powerupSprites = {};
  const powerupLetters = { spread: 'S', rapid: 'R', shield: 'O', life: '+' };
  const powerupColors = { spread: '#3dff8e', rapid: '#ffd166', shield: '#39d5ff', life: '#ff5d8f' };
  for (const kind of Object.keys(powerupLetters)) {
    powerupSprites[kind] = makeSprite(POWERUP.size, powerupColors[kind], (ctx) => {
      ctx.fillStyle = '#06121f';
      ctx.strokeStyle = powerupColors[kind];
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, POWERUP.size / 2 - 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.fillStyle = powerupColors[kind];
      ctx.font = `bold ${POWERUP.size * 0.6}px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(powerupLetters[kind], 0, 1);
    });
  }

  // Nebula backdrop, rendered once.
  const nebula = document.createElement('canvas');
  nebula.width = FIELD.width;
  nebula.height = FIELD.height;
  {
    const nctx = nebula.getContext('2d');
    const gradient = nctx.createLinearGradient(0, 0, 0, FIELD.height);
    gradient.addColorStop(0, PALETTE.skyTop);
    gradient.addColorStop(1, PALETTE.skyBottom);
    nctx.fillStyle = gradient;
    nctx.fillRect(0, 0, FIELD.width, FIELD.height);
    const blobs = [
      [300, 160, 260, PALETTE.nebulaA], [1020, 300, 300, PALETTE.nebulaB],
      [760, 560, 240, PALETTE.nebulaA], [120, 560, 180, PALETTE.nebulaB],
    ];
    for (const [x, y, r, color] of blobs) {
      const g = nctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, color);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      nctx.fillStyle = g;
      nctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
  }

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align, glow) {
    if (!fonts.has(size)) fonts.set(size, `700 ${size}px ${FONT}`);
    context.font = fonts.get(size);
    if (glow) {
      context.shadowColor = color;
      context.shadowBlur = size * 0.5;
    } else {
      context.shadowBlur = 0;
    }
    context.fillStyle = color;
    context.textAlign = align;
    context.fillText(value, x, y);
    context.shadowBlur = 0;
  }

  function drawImage(sprite, x, y) {
    context.drawImage(sprite.canvas, x - sprite.pad, y - sprite.pad);
  }

  function drawBackground(state) {
    context.drawImage(nebula, 0, 0);
    for (const star of state.stars) {
      const alpha = 0.35 + 0.65 * Math.abs(Math.sin(star.twinkle));
      context.globalAlpha = alpha * (0.4 + star.layer * 0.2);
      context.fillStyle = '#cfe8ff';
      context.fillRect(star.x, star.y, star.size, star.size);
    }
    context.globalAlpha = 1;
  }

  function drawField(state) {
    for (const powerup of state.powerups) {
      if (!powerup.active) continue;
      drawImage(powerupSprites[powerup.kind], powerup.x + powerup.width / 2, powerup.y + powerup.height / 2);
    }
    for (const enemy of state.enemies) {
      if (!enemy.active) continue;
      const cx = enemy.x + enemy.width / 2;
      const cy = enemy.y + enemy.height / 2;
      if (enemy.kind === KIND_ASTEROID) {
        context.save();
        context.translate(cx, cy);
        context.rotate(enemy.angle);
        context.drawImage(enemySprites[KIND_ASTEROID].canvas, -enemySprites[KIND_ASTEROID].canvas.width / 2, -enemySprites[KIND_ASTEROID].canvas.height / 2);
        context.restore();
      } else {
        drawImage(enemySprites[enemy.kind], cx, cy);
      }
      if (enemy.hp > 1) {
        context.fillStyle = 'rgba(255,255,255,0.25)';
        context.fillRect(cx - 16, cy - enemy.height / 2 - 10, 32, 4);
        context.fillStyle = PALETTE.gold;
        context.fillRect(cx - 16, cy - enemy.height / 2 - 10, 32 * (enemy.hp / (enemy.kind === KIND_SHOOTER || enemy.kind === KIND_WEAVER ? 2 : 3)), 4);
      }
    }
    for (const bullet of state.enemyBullets) {
      if (!bullet.active) continue;
      drawImage(enemyBulletSprite, bullet.x + bullet.width / 2, bullet.y + bullet.height / 2);
    }
    for (const bullet of state.bullets) {
      if (!bullet.active) continue;
      drawImage(bulletSprite, bullet.x + 3, bullet.y + 9);
    }
    for (const p of state.particles) {
      if (!p.active) continue;
      context.globalAlpha = Math.max(0, p.life / p.maxLife);
      context.globalCompositeOperation = 'lighter';
      const s = dotSprite.canvas.width * (p.size / 8);
      context.drawImage(dotSprite.canvas, p.x - s / 2, p.y - s / 2, s, s);
      context.globalCompositeOperation = 'source-over';
    }
    context.globalAlpha = 1;

    const player = state.player;
    // Blink while invulnerable after a hit: hidden on every other tenth of a second.
    if (player.invulnerable === 0 || Math.floor(player.invulnerable * 10) % 2 === 1) {
      const cx = player.x + player.width / 2;
      const cy = player.y + player.height / 2;
      // Engine flame.
      const flame = 10 + Math.sin(state.elapsed * 30) * 4;
      context.globalCompositeOperation = 'lighter';
      const flameGrad = context.createLinearGradient(0, player.y + player.height - 4, 0, player.y + player.height + flame + 8);
      flameGrad.addColorStop(0, 'rgba(255,209,102,0.9)');
      flameGrad.addColorStop(1, 'rgba(255,77,109,0)');
      context.fillStyle = flameGrad;
      context.beginPath();
      context.moveTo(cx - 7, player.y + player.height - 2);
      context.lineTo(cx + 7, player.y + player.height - 2);
      context.lineTo(cx, player.y + player.height + flame);
      context.closePath();
      context.fill();
      context.globalCompositeOperation = 'source-over';
      drawImage(shipSprite, cx, cy);
      if (player.shield > 0) {
        context.strokeStyle = 'rgba(61,255,142,0.8)';
        context.lineWidth = 2;
        context.beginPath();
        context.arc(cx, cy, 42 + Math.sin(state.elapsed * 5) * 2, 0, Math.PI * 2);
        context.stroke();
      }
    }
  }

  function drawHud(state, best) {
    context.textBaseline = 'top';
    // Score, centred at the top.
    text(scoreLabel(state.score), FIELD.width / 2, 14, 34, PALETTE.text, 'center', true);
    text(bestLabel(best), FIELD.width / 2, 52, 16, PALETTE.muted, 'center', false);
    if (state.multiplier > 1) {
      text(comboLabel(state.multiplier), FIELD.width / 2, 76, 20, PALETTE.gold, 'center', true);
    }
    // Wave, top left, with the enemies still to come in this wave.
    text(waveLabel(state.wave), 24, 16, 24, PALETTE.player, 'left', false);
    let remaining = state.toSpawn;
    for (const enemy of state.enemies) if (enemy.active) remaining += 1;
    text(state.waveState === 'clear' ? 'WAVE CLEAR!' : `ENEMIES ${remaining}`, 24, 48, 14, PALETTE.muted, 'left', false);
    // Lives (credits), top right, as ship icons.
    const label = 'LIVES';
    context.font = `700 20px ${FONT}`;
    const labelWidth = context.measureText(label).width;
    const iconSize = 26;
    const gap = 6;
    const total = labelWidth + 10 + state.lives * (iconSize + gap);
    let x = FIELD.width - 24 - total;
    text(label, x, 18, 20, PALETTE.text, 'left', false);
    x += labelWidth + 10;
    for (let life = 0; life < Math.max(state.lives, LIVES); life += 1) {
      if (life < state.lives) {
        context.drawImage(shipIcon.canvas, x, 14, iconSize, iconSize);
      } else {
        context.globalAlpha = 0.25;
        context.drawImage(shipIcon.canvas, x, 14, iconSize, iconSize);
        context.globalAlpha = 1;
      }
      x += iconSize + gap;
    }
    // Weapon / shield status, bottom left.
    let status = '';
    if (state.player.weapon >= 2) status += `WEAPON x${state.player.weapon}  `;
    if (state.player.rapid > 0) status += 'RAPID FIRE  ';
    if (state.player.shield > 0) status += `SHIELD ${Math.ceil(state.player.shield)}s`;
    if (status) text(status, 24, FIELD.height - 30, 16, PALETTE.powerup, 'left', false);
  }

  function drawPanel(title, lines, prompt, accent) {
    const height = PANEL.top + lines.length * PANEL.line + PANEL.bottom;
    const x = (FIELD.width - PANEL.width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = 'rgba(4,6,20,0.82)';
    context.fillRect(x, y, PANEL.width, height);
    context.strokeStyle = accent;
    context.lineWidth = 2;
    context.strokeRect(x, y, PANEL.width, height);
    context.textBaseline = 'alphabetic';
    text(title, FIELD.width / 2, y + 84, 52, accent, 'center', true);
    for (let index = 0; index < lines.length; index += 1) {
      text(lines[index], FIELD.width / 2, y + PANEL.top + index * PANEL.line, 21, PALETTE.muted, 'center', false);
    }
    text(prompt, FIELD.width / 2, y + height - 42, 23, PALETTE.gold, 'center', false);
  }

  const TITLE_LINES = [
    'Blast the void. Chain kills for combo multipliers.',
    'Arrows / WASD to fly  •  Space or mouse to fire',
    'P to pause  •  Grab S R O + power-ups  •  Survive the waves',
    '',
  ];
  const PAUSED_LINES = ['The void waits for you.'];
  const OVER_LINES = ['', '', ''];

  /** Paint one frame: the field, then the HUD or a panel for the screen the game is on. */
  function draw(state, screen, best) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    const shakeX = state.shake > 0 ? (Math.random() - 0.5) * state.shake : 0;
    const shakeY = state.shake > 0 ? (Math.random() - 0.5) * state.shake : 0;
    context.setTransform(view.scale, 0, 0, view.scale, view.x + shakeX * view.scale, view.y + shakeY * view.scale);
    drawBackground(state);
    drawField(state);
    if (screen === SCREEN_TITLE) {
      TITLE_LINES[3] = bestLabel(best);
      drawPanel('NEON VOID', TITLE_LINES, 'Press Space or click to launch', PALETTE.player);
      return;
    }
    drawHud(state, best);
    if (screen === SCREEN_PAUSED) drawPanel('PAUSED', PAUSED_LINES, 'Press P to resume', PALETTE.gold);
    else if (screen === SCREEN_OVER) {
      OVER_LINES[0] = finalLabel(state.score);
      OVER_LINES[1] = bestLabel(best);
      OVER_LINES[2] = waveLabel(state.wave);
      drawPanel('GAME OVER', OVER_LINES, 'Press R or Space to fly again', PALETTE.enemyBullet);
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
