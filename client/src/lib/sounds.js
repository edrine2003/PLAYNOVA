/**
 * Sound effects using the Web Audio API.
 * No external files needed — all sounds are synthesised programmatically.
 * Respects a user mute preference stored in localStorage.
 */

let ctx = null;

function getCtx() {
  if (!ctx) {
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch {}
  }
  return ctx;
}

function isMuted() {
  return localStorage.getItem('pz_muted') === 'true';
}

export function toggleMute() {
  const next = !isMuted();
  localStorage.setItem('pz_muted', String(next));
  return next;
}

export function isSoundMuted() { return isMuted(); }

/** Play a simple tone burst */
function tone(frequency, duration, type = 'sine', gain = 0.3) {
  if (isMuted()) return;
  const ac = getCtx();
  if (!ac) return;
  if (ac.state === 'suspended') ac.resume().catch(() => {});
  const osc = ac.createOscillator();
  const vol = ac.createGain();
  osc.connect(vol);
  vol.connect(ac.destination);
  osc.type = type;
  osc.frequency.setValueAtTime(frequency, ac.currentTime);
  vol.gain.setValueAtTime(gain, ac.currentTime);
  vol.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + duration);
  osc.start(ac.currentTime);
  osc.stop(ac.currentTime + duration);
}

/** Short chord */
function chord(freqs, duration = 0.3, gain = 0.2) {
  if (isMuted()) return;
  freqs.forEach(f => tone(f, duration, 'sine', gain));
}

// ── Game sound effects ────────────────────────────────────────────────────────

export const sounds = {
  /** Card played — short swoosh */
  cardPlay() {
    tone(600, 0.08, 'triangle', 0.25);
    setTimeout(() => tone(800, 0.06, 'triangle', 0.15), 40);
  },

  /** Card drawn — dull thud */
  cardDraw() {
    tone(220, 0.12, 'sawtooth', 0.2);
  },

  /** Special card (8, J, K, Q, A) — magical chime */
  specialCard() {
    tone(880, 0.1, 'sine', 0.3);
    setTimeout(() => tone(1100, 0.1, 'sine', 0.25), 80);
    setTimeout(() => tone(1320, 0.15, 'sine', 0.2), 160);
  },

  /** Dice roll — rattling */
  diceRoll() {
    if (isMuted()) return;
    const ac = getCtx();
    if (!ac) return;
    // White noise burst
    const buffer = ac.createBuffer(1, ac.sampleRate * 0.15, ac.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const src = ac.createBufferSource();
    const vol = ac.createGain();
    src.buffer = buffer;
    src.connect(vol);
    vol.connect(ac.destination);
    vol.gain.setValueAtTime(0.3, ac.currentTime);
    vol.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + 0.15);
    src.start(ac.currentTime);
  },

  /** Dice land — click */
  diceLand() {
    tone(300, 0.05, 'square', 0.3);
  },

  /** Piece moves — soft pop */
  pieceMove() {
    tone(440, 0.08, 'triangle', 0.2);
  },

  /** Capture — sharp hit */
  capture() {
    tone(180, 0.1, 'sawtooth', 0.35);
    setTimeout(() => tone(140, 0.12, 'sawtooth', 0.25), 60);
  },

  /** Chess move */
  chessMove() {
    tone(500, 0.06, 'triangle', 0.2);
  },

  /** Chess capture */
  chessCapture() {
    tone(300, 0.08, 'sawtooth', 0.3);
    setTimeout(() => tone(200, 0.1, 'sawtooth', 0.2), 50);
  },

  /** Check */
  check() {
    tone(660, 0.08, 'sine', 0.3);
    setTimeout(() => tone(880, 0.12, 'sine', 0.25), 80);
  },

  /** Win fanfare */
  win() {
    const melody = [523, 659, 784, 1047];
    melody.forEach((f, i) => setTimeout(() => tone(f, 0.3, 'sine', 0.3), i * 150));
    setTimeout(() => chord([523, 659, 784], 0.5, 0.25), 700);
  },

  /** Loss */
  lose() {
    tone(400, 0.2, 'sawtooth', 0.2);
    setTimeout(() => tone(320, 0.2, 'sawtooth', 0.15), 200);
    setTimeout(() => tone(260, 0.4, 'sawtooth', 0.1), 400);
  },

  /** Button click */
  click() {
    tone(800, 0.04, 'triangle', 0.15);
  },

  /** Notification */
  notify() {
    tone(880, 0.08, 'sine', 0.2);
    setTimeout(() => tone(1100, 0.1, 'sine', 0.15), 100);
  },

  /** Achievement unlock */
  achievement() {
    const melody = [659, 784, 988, 1319];
    melody.forEach((f, i) => setTimeout(() => tone(f, 0.15, 'sine', 0.25), i * 100));
  },

  /** Match start countdown beep */
  countdown() {
    tone(440, 0.1, 'square', 0.2);
  },
};
