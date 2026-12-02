// Sound, synthesised with WebAudio: no audio files, nothing loaded. The context is
// created lazily on the first user gesture (browsers refuse it earlier), every call
// is guarded, and M toggles a mute the keeper can reach mid-game.

export function createAudio() {
  let context = null;
  let master = null;
  let muted = false;

  function ensure() {
    if (context !== null) {
      if (context.state === 'suspended') context.resume().catch(() => {});
      return true;
    }
    try {
      const Ctor = window.AudioContext || window.webkitAudioContext;
      if (!Ctor) return false;
      context = new Ctor();
      master = context.createGain();
      master.gain.value = 0.16;
      master.connect(context.destination);
      return true;
    } catch {
      return false;
    }
  }

  /** One short tone: frequency glides from `from` to `to` over `seconds`. */
  function tone(from, to, seconds, type, volume) {
    if (muted || !ensure()) return;
    try {
      const now = context.currentTime;
      const osc = context.createOscillator();
      const gain = context.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(from, now);
      osc.frequency.exponentialRampToValueAtTime(Math.max(30, to), now + seconds);
      gain.gain.setValueAtTime(volume, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + seconds);
      osc.connect(gain).connect(master);
      osc.start(now);
      osc.stop(now + seconds + 0.02);
    } catch {
      // A failed blip must never break the game.
    }
  }

  return {
    unlock() {
      ensure();
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    isMuted() {
      return muted;
    },
    /** A moth pops: the pitch climbs with the streak, so a hot run sounds hotter. */
    pop(streak) {
      const base = 520 + Math.min(streak, 30) * 22;
      tone(base, base * 1.8, 0.09, 'triangle', 0.5);
    },
    graze() {
      tone(1180, 1500, 0.05, 'sine', 0.18);
    },
    hit() {
      tone(210, 55, 0.32, 'sawtooth', 0.6);
    },
    wave() {
      tone(392, 392, 0.09, 'square', 0.22);
      setTimeout(() => tone(587, 587, 0.12, 'square', 0.22), 90);
    },
    over() {
      tone(440, 82, 0.8, 'sawtooth', 0.4);
    },
    relight() {
      tone(300, 660, 0.08, 'sine', 0.25);
    },
  };
}
