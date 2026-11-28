// Gemeinsame Canvas-Effekte: dynamische Schatten & Lichtkegel (reine Präsentation, keine Simulationslogik).
// Alles wird aus dem vorhandenen Layout-Modell (m = buildModel2) und daylight() abgeleitet.
import { rgba } from "./lighting.mjs";

const T = 10;               // Pixel pro Kachel (wie in house2.js)
const K = 0.45;             // Schattenlänge pro Höheneinheit (Stilisierung, nicht physikalisch)
const WALL_H = 2.4;         // Hausschatten
const HEDGE_H = 1.0;
const FLAT = new Set(["rug", "yogamat"]);
const HEIGHT = {
  wardrobe: 1.7, fridge: 1.7, cabinet: 1.4, tank: 1.4, tree: 3, bookshelf: 1.6, shelf: 1.4,
  table: 0.65, desk: 0.65, sofa: 0.7, couch: 0.7, bed: 0.4, chair: 0.45, plant: 0.9, well: 0.5,
};
const heightOf = (f) => (FLAT.has(f.kind) ? 0 : HEIGHT[f.kind] ?? 0.5);

// Konvexe Hülle (Monotone Chain, einheitliche Orientierung → Union per nonzero-Fill).
function hull(pts) {
  pts = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo = [], up = [];
  for (const p of pts) { while (lo.length > 1 && cross(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); }
  for (let i = pts.length - 1; i >= 0; i--) { const p = pts[i]; while (up.length > 1 && cross(up[up.length - 2], up[up.length - 1], p) <= 0) up.pop(); up.push(p); }
  return lo.slice(0, -1).concat(up.slice(0, -1));
}
// Rechteck (Kacheln) entlang Vektor (vx,vy) (Kacheln) „gezogen“ → Schattenpolygon.
function sweep(x, y, w, h, vx, vy) {
  return hull([[x, y], [x + w, y], [x + w, y + h], [x, y + h], [x + vx, y + vy], [x + w + vx, y + vy], [x + w + vx, y + h + vy], [x + vx, y + h + vy]]);
}
function addPoly(ctx, poly) { ctx.moveTo(poly[0][0] * T, poly[0][1] * T); for (let i = 1; i < poly.length; i++) ctx.lineTo(poly[i][0] * T, poly[i][1] * T); ctx.closePath(); }

// Zwei Durchgänge = weicher Halbschatten (nah dunkler, Spitze heller), ohne ctx.filter (Safari-sicher).
const PASSES = [[1, 0.5], [0.62, 0.5]];
const INK = [16, 18, 32];

export function drawSunShadows(ctx, m, dl) {
  if (!(dl.sun?.len > 0)) return;
  const fade = Math.max(0, 1 - dl.dark / 0.6);             // zum Abend ausblenden
  if (fade <= 0) return;
  const E = m.env, inEnv = (cx, cy) => cx >= E.x && cx <= E.x + E.w && cy >= E.y && cy <= E.y + E.h;
  const furn = (m.layout.furniture ?? []).filter((f) => heightOf(f) > 0);

  // Außen: Haus, Hecke, Außenmöbel/Bäume – ein Pfad pro Durchgang (keine Doppelabdunklung).
  ctx.save();
  ctx.beginPath(); ctx.rect(-2000, -2000, 5000, 5000); ctx.rect(E.x * T, E.y * T, E.w * T, E.h * T); ctx.clip("evenodd");
  for (const [s, share] of PASSES) {
    ctx.fillStyle = rgba(INK, 0.24 * fade * share);
    ctx.beginPath();
    const v = (h) => [dl.sun.dx * K * h * s, dl.sun.dy * K * h * s];
    addPoly(ctx, sweep(E.x, E.y, E.w, E.h, ...v(WALL_H)));
    for (const b of m.boundary ?? []) addPoly(ctx, sweep(b.x, b.y, 1, 1, ...v(HEDGE_H)));
    for (const f of furn) if (f.kind!=="tree" && f.kind!=="well" && !inEnv(f.x + f.w / 2, f.y + f.h / 2)) addPoly(ctx, sweep(f.x, f.y, f.w, f.h, ...v(heightOf(f))));
    ctx.fill();
  }
  for(const f of furn.filter(f=>f.kind==='well')){
    const cx=(f.x+f.w/2+dl.sun.dx*.13)*T,cy=(f.y+f.h/2+dl.sun.dy*.13)*T;
    ctx.fillStyle=rgba(INK,.16*fade);ctx.beginPath();ctx.ellipse(cx,cy,f.w*T*.47,f.h*T*.45,0,0,Math.PI*2);ctx.fill();
  }
  for(const f of furn.filter(f=>f.kind==='tree')){
    const r=Math.max(1.15,Math.max(f.w,f.h)*.5)*T;
    const x=(f.x+f.w/2+dl.sun.dx*.85)*T,y=(f.y+f.h/2+dl.sun.dy*.85)*T;
    ctx.save();ctx.translate(x,y);ctx.scale(1.2,.8);
    const g=ctx.createRadialGradient(0,0,r*.18,0,0,r*1.44);
    g.addColorStop(0,rgba(INK,.40*fade));g.addColorStop(.67,rgba(INK,.27*fade));g.addColorStop(1,rgba(INK,0));
    ctx.fillStyle=g;ctx.fillRect(-r*1.45,-r*1.45,r*2.9,r*2.9);ctx.restore();
  }
  ctx.restore();

  // Innen: Möbelschatten, pro Raum geklippt (kein Durchscheinen durch Wände), bewusst dezent.
  for (const f of furn) {
    if (!inEnv(f.x + f.w / 2, f.y + f.h / 2)) continue;
    const r = m.roomById[f.room] ?? { x: E.x, y: E.y, w: E.w, h: E.h };
    ctx.save();
    ctx.beginPath(); ctx.rect((r.x + 1) * T, (r.y + 1) * T, (r.w - 2) * T, (r.h - 2) * T); ctx.clip();
    for (const [s, share] of PASSES) {
      ctx.fillStyle = rgba(INK, 0.13 * fade * share);
      ctx.beginPath(); addPoly(ctx, sweep(f.x, f.y, f.w, f.h, dl.sun.dx * K * heightOf(f) * s, dl.sun.dy * K * heightOf(f) * s)); ctx.fill();
    }
    ctx.restore();
  }
}

// Sonnenlicht-Flecken: Fenster werfen ein Parallelogramm in den Raum (nur wenn die Sonne „hineinscheint“).
export function drawWindowSunlight(ctx, m, dl) {
  if (!(dl.sun?.len > 0)) return;
  const fade = Math.max(0, 1 - dl.dark / 0.6); if (fade <= 0) return;
  const L = Math.hypot(dl.sun.dx, dl.sun.dy) || 1, ux = dl.sun.dx / L, uy = dl.sun.dy / L;
  const INWARD = { n: [0, 1], s: [0, -1], w: [1, 0], e: [-1, 0] };
  for (const w of m.layout.windows ?? []) {
    const inw = INWARD[w.side]; if (!inw) continue;
    const dot = ux * inw[0] + uy * inw[1]; if (dot <= 0.15) continue;
    const r = m.roomById[w.room]; if (!r) continue;
    const horiz = w.side === "n" || w.side === "s", depth = 1.8 + 1.2 * dl.sun.len, sx = ux * depth / dot, sy = uy * depth / dot;
    const a = horiz ? [w.x + 0.1, w.y + 0.5] : [w.x + 0.5, w.y + 0.1], b = horiz ? [w.x + w.w - 0.1, w.y + 0.5] : [w.x + 0.5, w.y + w.w - 0.1];
    ctx.save();
    ctx.beginPath(); ctx.rect((r.x + 1) * T, (r.y + 1) * T, (r.w - 2) * T, (r.h - 2) * T); ctx.clip();
    const g = ctx.createLinearGradient(a[0] * T, a[1] * T, (a[0] + sx) * T, (a[1] + sy) * T);
    g.addColorStop(0, `rgba(255,242,202,${0.40 * fade})`); g.addColorStop(.65, `rgba(255,239,188,${0.17*fade})`); g.addColorStop(1, "rgba(255,238,196,0)");
    ctx.fillStyle = g; ctx.beginPath(); addPoly(ctx, [a, b, [b[0] + sx, b[1] + sy], [a[0] + sx, a[1] + sy]]); ctx.fill();
    ctx.restore();
  }
}

// ---- Lampen: Sichtfeld-Polygon per Raymarching gegen Wände + hohe Möbel (einmal pro Modell gecacht) ----
const cache = new WeakMap();
const closedDoors = new WeakMap();
export function setLampDoors(m,state){
  const closed=m.layout.doors.filter(d=>state?.[d.id]===false);
  const key=closed.map(d=>d.id).join('|');
  if((closedDoors.get(m)?.key??'')===key)return;
  closedDoors.set(m,{key,closed});cache.delete(m);
}
function lightData(m) {
  let c = cache.get(m); if (c) return c;
  const blockers = new Set(m.wallSet);
  for(const d of closedDoors.get(m)?.closed??[])blockers.add(`${d.x},${d.y}`);
  for (const f of m.layout.furniture ?? []) if (heightOf(f) >= 1.2) for (let x = Math.floor(f.x); x < f.x + f.w; x++) for (let y = Math.floor(f.y); y < f.y + f.h; y++) blockers.add(`${x},${y}`);
  cache.set(m, c = { blockers, polys: new Map() }); return c;
}
export function lampPolygon(m, l, rays = 160, step = 0.25) {
  const c = lightData(m),key=[l.x,l.y,l.radius,rays,step].join(',');
  if(c.polys.has(key))return c.polys.get(key);
  const poly = [];
  for (let i = 0; i < rays; i++) {
    const a = (i / rays) * Math.PI * 2, dx = Math.cos(a), dy = Math.sin(a); let d = 0;
    const hit = (t) => t > 0.9 && c.blockers.has(`${Math.floor(l.x + dx * t)},${Math.floor(l.y + dy * t)}`);
    while (d < l.radius) {
      d += step;
      if (hit(d)) { let lo = d - step, hi = d; for (let k = 0; k < 5; k++) { const mid = (lo + hi) / 2; if (hit(mid)) hi = mid; else lo = mid; } d = hi; break; } // Kante exakt finden → saubere Ränder
    }
    d = Math.min(d, l.radius); poly.push([l.x + dx * d, l.y + dy * d]);
  }
  c.polys.set(key, poly); return poly;
}
function conePath(ctx, m, l) { const p = lampPolygon(m, l); ctx.beginPath(); addPoly(ctx, p); }

// Im Modus „destination-out“ aufrufen: gibt die Dunkelheit nur dort frei, wo die Lampe hinkommt.
const lampPower=dl=>Math.min(1,Math.max(0,(dl.dark-.15)/.32));
export function carveLampCones(ctx, m, litRooms, dl) {
  const intensity=lampPower(dl);
  for (const l of m.lamps) {
    if (!l.outdoor && !litRooms.has(l.room)) continue;
    const cx = l.x * T, cy = l.y * T, R = l.radius * T, g = ctx.createRadialGradient(cx, cy, T * 0.5, cx, cy, R);
    g.addColorStop(0,rgba([0,0,0],.55*intensity));g.addColorStop(.55,rgba([0,0,0],.32*intensity)); g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g; conePath(ctx, m, l); ctx.fill();
  }
}
// Im Modus „source-over“: warmer Schein + heller Kern.
export function glowLampCones(ctx, m, litRooms, dl) {
  const intensity=lampPower(dl);
  for (const l of m.lamps) {
    if (!l.outdoor && !litRooms.has(l.room)) continue;
    const cx = l.x * T, cy = l.y * T, R = l.radius * T, g = ctx.createRadialGradient(cx, cy, 1, cx, cy, R);
    const color=l.color??[255,217,168];
    g.addColorStop(0,rgba(color,.39*intensity));g.addColorStop(.48,rgba(color,.135*intensity));g.addColorStop(1,rgba(color,0));
    ctx.fillStyle = g; conePath(ctx, m, l); ctx.fill();
    const k = ctx.createRadialGradient(cx, cy, 0, cx, cy, T * 1.3); k.addColorStop(0,rgba([255,228,187],.48*intensity)); k.addColorStop(1, "rgba(255,236,200,0)");
    ctx.fillStyle=k;conePath(ctx,m,l);ctx.fill();
  }
}

/** Sample the same occluded cone as the floor light, in world tile coordinates. */
export function figureRim(m,dl,litRooms,x,y){
  let strongest=0,rim=null;
  if(dl.lamps)for(const l of m.lamps){
    if(!l.outdoor&&!litRooms.has(l.room))continue;
    const dx=x-l.x,dy=y-l.y,dist=Math.hypot(dx,dy);
    if(dist>=l.radius)continue;
    const poly=lampPolygon(m,l),angle=(Math.atan2(dy,dx)+2*Math.PI)%(2*Math.PI);
    const [px,py]=poly[Math.round(angle*poly.length/(2*Math.PI))%poly.length];
    if(dist>Math.hypot(px-l.x,py-l.y))continue;
    const power=(1-dist/l.radius)*lampPower(dl);
    if(power>strongest){strongest=power;rim={color:l.color??[255,217,168],alpha:.25+power*.48,side:dx>0?-1:1};}
  }
  if(rim)return rim;
  return dl.sun.len>0?{color:[255,232,189],alpha:.16+dl.warm*.18,side:dl.sun.dx>0?-1:1}:null;
}
