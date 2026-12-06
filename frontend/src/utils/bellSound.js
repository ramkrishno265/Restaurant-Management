/**
 * Admin notification bell — Web Audio API diye banano, kono mp3 file lagbe na.
 *
 * Browser rule: user page-e ekbar click/key press na korle sound bajte dey na.
 * Tai niche pointerdown/keydown e audio "unlock" kora hoy.
 */

const STORAGE_KEY = 'admin_bell_enabled';

let ctx = null;

const getCtx = () => {
  if (typeof window === 'undefined') return null;
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  return ctx;
};

export const unlockAudio = () => {
  const c = getCtx();
  if (c && c.state === 'suspended') {
    c.resume().catch(() => {});
  }
};

export const isAudioReady = () => !!ctx && ctx.state === 'running';

export const isBellEnabled = () => {
  try {
    return localStorage.getItem(STORAGE_KEY) !== 'false'; // default: chalu
  } catch {
    return true;
  }
};

export const setBellEnabled = (value) => {
  try {
    localStorage.setItem(STORAGE_KEY, value ? 'true' : 'false');
  } catch {
    // ignore storage errors
  }
};

// প্রথম click / key press এ অডিও আনলক
if (typeof window !== 'undefined') {
  const unlock = () => {
    unlockAudio();
    window.removeEventListener('pointerdown', unlock);
    window.removeEventListener('keydown', unlock);
  };
  window.addEventListener('pointerdown', unlock);
  window.addEventListener('keydown', unlock);
}

/** "ting-ting" bell sound bajay */
export const playBell = ({ force = false } = {}) => {
  if (!force && !isBellEnabled()) return;

  const c = getCtx();
  if (!c) return;
  if (c.state === 'suspended') c.resume().catch(() => {});

  // একটা bell আঘাত: কয়েকটা harmonic মিলিয়ে ধাতব ঘণ্টার আওয়াজ
  const strike = (offset) => {
    const t0 = c.currentTime + offset;

    const master = c.createGain();
    master.gain.setValueAtTime(0.0001, t0);
    master.gain.exponentialRampToValueAtTime(0.3, t0 + 0.01);
    master.gain.exponentialRampToValueAtTime(0.0001, t0 + 1.2);
    master.connect(c.destination);

    [
      [880, 1],
      [1760, 0.5],
      [2349, 0.25],
      [3520, 0.12],
    ].forEach(([freq, gain]) => {
      const osc = c.createOscillator();
      const g = c.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t0);
      g.gain.value = gain;
      osc.connect(g);
      g.connect(master);
      osc.start(t0);
      osc.stop(t0 + 1.3);
    });
  };

  strike(0);
  strike(0.38);
};