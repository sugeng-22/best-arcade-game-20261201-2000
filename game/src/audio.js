// Tiny WebAudio sound effects, all oscillator-based: no audio files, no network.
// The context is created lazily on the first user gesture, so the title screen stays
// silent until the player starts. Every call is guarded: if audio is unavailable the
// game simply plays silently.

export function createAudio() {
  let context = null;

  function ensure() {
    if (context) return context;
    try {
      const Ctor = window.AudioContext || window.webkitAudioContext;
      if (!Ctor) return null;
      context = new Ctor();
    } catch {
      return null;
    }
    return context;
  }

  /** Unlock the context from a user gesture (Space, click). Safe to call any time. */
  function unlock() {
    const ctx = ensure();
    if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
  }

  function tone(freq, endFreq, duration, type, volume, delay = 0) {
    const ctx = ensure();
    if (!ctx) return;
    try {
      const start = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, start);
      if (endFreq !== freq) osc.frequency.exponentialRampToValueAtTime(Math.max(1, endFreq), start + duration);
      gain.gain.setValueAtTime(volume, start);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
      osc.connect(gain).connect(ctx.destination);
      osc.start(start);
      osc.stop(start + duration + 0.02);
    } catch {
      // Audio is a garnish: never let it break the game.
    }
  }

  function noise(duration, volume, lowpass) {
    const ctx = ensure();
    if (!ctx) return;
    try {
      const start = ctx.currentTime;
      const length = Math.max(1, Math.floor(ctx.sampleRate * duration));
      const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = lowpass;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(volume, start);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
      source.connect(filter).connect(gain).connect(ctx.destination);
      source.start(start);
    } catch {
      // See above.
    }
  }

  return {
    unlock,
    shoot() {
      tone(880, 320, 0.09, 'square', 0.05);
    },
    enemyShoot() {
      tone(320, 180, 0.12, 'sawtooth', 0.03);
    },
    explosion() {
      noise(0.35, 0.22, 900);
      tone(160, 40, 0.3, 'sine', 0.18);
    },
    hit() {
      noise(0.25, 0.28, 1400);
      tone(220, 60, 0.25, 'sawtooth', 0.16);
    },
    powerup() {
      tone(523, 523, 0.09, 'sine', 0.12);
      tone(659, 659, 0.09, 'sine', 0.12, 0.08);
      tone(784, 784, 0.14, 'sine', 0.12, 0.16);
    },
    waveClear() {
      tone(392, 392, 0.12, 'triangle', 0.14);
      tone(523, 523, 0.12, 'triangle', 0.14, 0.1);
      tone(659, 659, 0.2, 'triangle', 0.14, 0.2);
    },
    gameOver() {
      tone(392, 392, 0.22, 'triangle', 0.14);
      tone(311, 311, 0.22, 'triangle', 0.14, 0.2);
      tone(233, 110, 0.5, 'triangle', 0.16, 0.4);
    },
  };
}
