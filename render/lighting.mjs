// Daylight model derived purely from simulation time. Presentation only.
const lerp = (a, b, t) => a + (b - a) * t;
const mix = (c1, c2, t) => c1.map((v, i) => Math.round(lerp(v, c2[i], t)));

const NIGHT = [14, 22, 48], DAWN = [255, 170, 90], DAY = [255, 250, 235], EVE = [255, 160, 70], DUSK = [60, 50, 110];

// Returns { dark 0..1, tint [r,g,b], tintAlpha, warm 0..1, sun {dx, dy, len}, lamps, phase }
export function daylight(simMinute) {
  const h = ((((simMinute ?? 720) % 1440) + 1440) % 1440) / 60;
  let dark, tint, tintAlpha, warm, phase;
  if (h < 5) { dark = .62; tint = NIGHT; tintAlpha = .55; warm = 0; phase = "night"; }
  else if (h < 7) { const t = (h - 5) / 2; dark = lerp(.62, 0, t); tint = mix(NIGHT, DAWN, t); tintAlpha = lerp(.55, .18, t); warm = t * .8; phase = "dawn"; }
  else if (h < 10) { const t = (h - 7) / 3; dark = 0; tint = mix(DAWN, DAY, t); tintAlpha = lerp(.16, .04, t); warm = lerp(.7, .1, t); phase = "morning"; }
  else if (h < 16) { dark = 0; tint = DAY; tintAlpha = .04; warm = .05; phase = "noon"; }
  else if (h < 19) { const t = (h - 16) / 3; dark = 0; tint = mix(DAY, EVE, t); tintAlpha = lerp(.05, .3, t); warm = lerp(.1, .85, t); phase = "evening"; }
  else if (h < 21) { const t = (h - 19) / 2; dark = lerp(0, .62, t); tint = mix(EVE, DUSK, t); tintAlpha = lerp(.2, .5, t); warm = lerp(.7, .1, t); phase = "dusk"; }
  else { dark = .62; tint = NIGHT; tintAlpha = .55; warm = 0; phase = "night"; }
  // Sun travels east → west; shadows are long at the edges of the day.
  const dayT = Math.min(1, Math.max(0, (h - 6) / 13));
  const ang = Math.PI * (1 - dayT);
  const elev = Math.sin(Math.PI * dayT);
  const len = dark >= .6 ? 0 : lerp(2.6, .6, elev);
  return { dark, tint, tintAlpha, warm, phase, lamps: dark > .15, sun: { dx: Math.cos(ang) * len, dy: lerp(1.4, .5, elev) * (len / 2.6) + .3, len } };
}

export function shadowGrade(dl){
  const night=Math.min(1,dl.dark/.62);
  const afternoon=[255,Math.round(253-15*dl.warm),Math.round(249-32*dl.warm)];
  return mix(afternoon,[98,118,161],night);
}

export const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
