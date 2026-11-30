// Browser playback using the Web Audio API.
// Each note is a small tone built from three partials with a plucked-style decay,
// which sounds closer to a xylophone or piano than a plain sine wave.
// Rests are skipped (no sound) but still take up their full time.
import { SOLFEGE_INFO } from './music.js';

let audioCtx = null;

export function getAudioContext() {
  if (!audioCtx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    audioCtx = new AC();
  }
  if (audioCtx.state === 'suspended') audioCtx.resume();
  return audioCtx;
}

function scheduleTone(ctx, freq, start, duration, destination) {
  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, start);
  env.gain.exponentialRampToValueAtTime(0.3, start + 0.012);
  env.gain.exponentialRampToValueAtTime(0.08, start + Math.min(0.3, duration * 0.6));
  env.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  env.connect(destination);

  const oscillators = [];
  const partials = [
    { mult: 1, amp: 1.0, type: 'triangle' },
    { mult: 2, amp: 0.3, type: 'sine' },
    { mult: 3, amp: 0.1, type: 'sine' },
  ];
  for (const p of partials) {
    const osc = ctx.createOscillator();
    osc.type = p.type;
    osc.frequency.value = freq * p.mult;
    const g = ctx.createGain();
    g.gain.value = p.amp;
    osc.connect(g);
    g.connect(env);
    osc.start(start);
    osc.stop(start + duration + 0.05);
    oscillators.push(osc);
  }
  return oscillators;
}

// events: output of melodyEvents(). bpm: quarter-note beats per minute.
// onIndex(i) is called as each event starts (-1 when finished or stopped).
// Returns { stop() }.
export function playMelody({ events, bpm, onIndex, onEnd }) {
  const ctx = getAudioContext();
  const halfBeat = 30 / bpm; // one half-beat (one eighth-note unit) in seconds
  const t0 = ctx.currentTime + 0.15;

  const master = ctx.createGain();
  master.gain.value = 1;
  master.connect(ctx.destination);

  const oscillators = [];
  const timers = [];
  let endUnit = 0;

  events.forEach((e, idx) => {
    const start = t0 + e.startUnit * halfBeat;
    const duration = e.units * halfBeat;
    endUnit = Math.max(endUnit, e.startUnit + e.units);
    const delayMs = Math.max(0, (start - ctx.currentTime) * 1000);
    timers.push(setTimeout(() => onIndex && onIndex(idx), delayMs));
    if (e.kind === 'note') {
      const freq = SOLFEGE_INFO[e.solfege].freq;
      // Play 92% of the written length so repeated notes stay distinct.
      oscillators.push(...scheduleTone(ctx, freq, start, duration * 0.92, master));
    }
  });

  const endMs = Math.max(0, (t0 + endUnit * halfBeat - ctx.currentTime) * 1000) + 50;
  timers.push(
    setTimeout(() => {
      onIndex && onIndex(-1);
      onEnd && onEnd();
    }, endMs)
  );

  let stopped = false;
  return {
    stop() {
      if (stopped) return;
      stopped = true;
      timers.forEach(clearTimeout);
      const now = ctx.currentTime;
      master.gain.cancelScheduledValues(now);
      master.gain.setValueAtTime(master.gain.value, now);
      master.gain.linearRampToValueAtTime(0, now + 0.05); // short fade avoids clicks
      oscillators.forEach((o) => {
        try {
          o.stop(now + 0.06);
        } catch (_) {
          /* already stopped */
        }
      });
      setTimeout(() => master.disconnect(), 200);
    },
  };
}
