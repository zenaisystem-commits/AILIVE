/**
 * DEV82: Zero-dependency procedural Web Audio API soundscape.
 * Muted by default! Starts AudioContext only after an explicit user click.
 * Reacts softly to world time of day (day/night) and active weather.
 */
export function createAmbientAudio() {
 let ctx = null;
 let enabled = false;
 let master = null;
 let noiseFilter = null;
 let noiseGain = null;
 let chimeTimer = null;
 let currentMood = { dark: 0, weather: 'CLEAR' };

 function init() {
  if (ctx) return true;
  const Ctor = globalThis.AudioContext || globalThis.webkitAudioContext;
  if (!Ctor) return false;
  ctx = new Ctor();
  master = ctx.createGain();
  master.gain.value = 0.0;
  master.connect(ctx.destination);

  // Soft filtered brown-like noise buffer for breeze / rain
  const len = ctx.sampleRate * 2;
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) {
   const white = Math.random() * 2 - 1;
   last = (last + 0.02 * white) / 1.02;
   data[i] = last * 2.5;
  }
  const src = ctx.createBufferSource();
  src.buffer = buf;
  src.loop = true;

  noiseFilter = ctx.createBiquadFilter();
  noiseFilter.type = 'bandpass';
  noiseFilter.frequency.value = 420;
  noiseFilter.Q.value = 0.7;

  noiseGain = ctx.createGain();
  noiseGain.gain.value = 0.08;

  src.connect(noiseFilter);
  noiseFilter.connect(noiseGain);
  noiseGain.connect(master);
  src.start();
  return true;
 }

 function triggerSoftTone() {
  if (!enabled || !ctx || ctx.state !== 'running') return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  // Night crickets slightly higher & softer, daytime warm marimba-like fifths
  const notes = currentMood.dark > 0.35 ? [880, 987.77, 1174.66] : [392, 440, 523.25, 587.33];
  osc.type = currentMood.dark > 0.35 ? 'sine' : 'triangle';
  osc.frequency.value = notes[Math.floor(Math.random() * notes.length)];
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(0.018, now + 0.04);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.38);
  osc.connect(gain);
  gain.connect(master);
  osc.start(now);
  osc.stop(now + 0.4);
 }

 return {
  isEnabled() { return enabled; },
  toggle() {
   if (!init()) return false;
   enabled = !enabled;
   if (enabled) {
    if (ctx.state === 'suspended') void ctx.resume();
    master.gain.setTargetAtTime(0.35, ctx.currentTime, 0.25);
    if (!chimeTimer) chimeTimer = setInterval(triggerSoftTone, 3200);
   } else {
    master.gain.setTargetAtTime(0.0, ctx.currentTime, 0.15);
    if (chimeTimer) { clearInterval(chimeTimer); chimeTimer = null; }
   }
   return enabled;
  },
  update({ dark = 0, weather = 'CLEAR' } = {}) {
   currentMood = { dark, weather };
   if (!ctx || !noiseFilter || !noiseGain) return;
   const rainy = weather === 'RAIN' || weather === 'STORM';
   noiseFilter.frequency.setTargetAtTime(rainy ? (weather === 'STORM' ? 900 : 680) : 340, ctx.currentTime, 0.5);
   noiseGain.gain.setTargetAtTime(rainy ? (weather === 'STORM' ? 0.24 : 0.16) : 0.06, ctx.currentTime, 0.5);
  }
 };
}
