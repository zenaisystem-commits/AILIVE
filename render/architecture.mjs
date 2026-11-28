// Shared canvas architecture extracted from frontend/src/render/house2.js.
// The source React version remains unchanged; this copy is intentionally framework-free.
// Canonical layout painter: modern architectural top-down rendering derived ONLY from layout data
// (rooms, obstacles, doors, furniture footprints, windows). Pure presentation, no geometry of its own.
import {planDecor,drawDecor,overlaps} from "./world-decor.mjs";
import {drawDoorLeaves} from "./scene-motion.mjs";
import { daylight, rgba, shadowGrade } from "./lighting.mjs";
import { carveLampCones, drawSunShadows, drawWindowSunlight, glowLampCones } from "./lighting-fx.mjs";
import { finishFurniture } from "./surface-detail.mjs";
import { drawFurnitureSprite } from "./sprite-assets.mjs";
import {skinWallCaps,skinWindow} from "./architecture-skin.mjs";
import { drawMaterialFloor, drawExteriorMaterial } from "./materials.mjs";
import { drawOptionalFloorTexture } from "./material-textures.mjs";
import { furnitureArtBox } from "./furniture-art.mjs";

const T = 10;
export const ACCENT = { lea: "#6CCBFF", mia: "#FF86B6", tim: "#FFBC67", jonas: "#9C8CFA", sarah: "#78E3AE", nora: "#F2D56B" };
const INK = "#242522", INK2 = "#33332F";
// Floor materials per room type (design tokens: oak, terrazzo, micro-cement, tile, epoxy).
const FLOOR = {
  private: { base: "#b29069", line: "#8e6d50", gap: "rgba(110,80,50,.30)" },
  vacant: { base: "#AD9F8C", line: "#918574", gap: "rgba(120,105,90,.22)" },
  kitchen: { base: "#b99973", line: "#96795f" },
  living: { base: "#b59878", line: "#8f765e" },
  bath: { base: "#c5cfcf", line: "#a3b0b0" },
  wc: { base: "#B4C0BE", line: "#9CA9A7" },
  utility: { base: "#8C948A", line: "#6F786D" },
  workshop: { base: "#9b795f", line: "#7a5e49" },
  pantry: { base: "#9D9180", line: "#817563" },
  entrance: { base: "#ab957d", line: "#8a775f" },
  hall: { base: "#b39a7d", line: "#907962" },
};
const rnd = (seed) => { let s = seed * 9301 + 49297; return () => { s = (s * 9301 + 49297) % 233280; return s / 233280; }; };
function rr(ctx, x, y, w, h, r) { const k = Math.max(0, Math.min(r, w / 2, h / 2)); ctx.beginPath(); ctx.moveTo(x + k, y); ctx.arcTo(x + w, y, x + w, y + h, k); ctx.arcTo(x + w, y + h, x, y + h, k); ctx.arcTo(x, y + h, x, y, k); ctx.arcTo(x, y, x + w, y, k); ctx.closePath(); }
function box(ctx, x, y, w, h, fill, { r = 1.6, shadow = true, hi = true } = {}) {
  if (shadow) { ctx.fillStyle = "rgba(0,0,0,.2)"; rr(ctx, x + .6, y + .9, w, h, r); ctx.fill(); }
  ctx.fillStyle = fill; rr(ctx, x, y, w, h, r); ctx.fill();
  if (hi) { ctx.fillStyle = "rgba(255,255,255,.2)"; rr(ctx, x + .5, y + .5, w - 1, Math.min(1.4, h / 3), r * .6); ctx.fill(); }
}
const dot = (ctx, x, y, r, c) => { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); };

let grain = null;
function grainPattern(ctx) {
  if (grain) return grain;
  const c = document.createElement("canvas"); c.width = c.height = 64;
  const g = c.getContext("2d"), img = g.createImageData(64, 64), r = rnd(3);
  for (let i = 0; i < img.data.length; i += 4) { const v = 110 + r() * 145; img.data[i] = img.data[i + 1] = img.data[i + 2] = v; img.data[i + 3] = 255; }
  g.putImageData(img, 0, 0);
  grain = ctx.createPattern(c, "repeat");
  grain.setTransform?.(new DOMMatrix().scale(.4));
  return grain;
}

export function buildModel2(layout) {
  const wallSet = new Set(), walls = [], boundary = [];
  for (const o of layout.obstacles) { if (o.kind === "wall") { wallSet.add(`${o.x},${o.y}`); walls.push(o); } else if (o.kind === "boundary") boundary.push(o); }
  const doorSet = new Set(layout.doors.map((d) => `${d.x},${d.y}`));
  const rooms = [...layout.privateRooms, { ...layout.vacantRoom, kind: "vacant" }, ...layout.sharedRooms.filter((r) => r.kind !== "yard")];
  const roomById = Object.fromEntries(rooms.map((r) => [r.id, r]));
  const lamps = layout.furniture.filter(f=>['floorlamp','nightstand'].includes(f.kind)).map(f=>({room:f.room,x:f.x+f.w/2,y:f.y+f.h/2,radius:5}));
  const decor=planDecor(layout,rooms,wallSet);
  return { v2: true, decor, layout, walls, wallSet, boundary, doorSet, rooms, roomById, lamps:[...lamps,...decor.lamps], yard: layout.sharedRooms.find((r) => r.kind === "yard"), env: layout.envelope };
}

function drawGround(ctx, m) {
  // Decorative landscape treatment only; no new navigable objects or invented gameplay state.
  const width=m.layout.width*T,height=m.layout.height*T;
  const bg=ctx.createLinearGradient(0,0,0,height);bg.addColorStop(0,"#354f33");bg.addColorStop(.48,"#2f472f");bg.addColorStop(1,"#2a3f2c");
  ctx.fillStyle=bg; ctx.fillRect(0,0,width,height);
  // Existing boundary tiles, rendered as a darker perimeter strip rather than new geometry.
  for(const b of m.boundary){ctx.fillStyle="#223326";ctx.fillRect(b.x*T,b.y*T,T,T);ctx.fillStyle='rgba(255,255,255,.02)';ctx.fillRect(b.x*T,b.y*T,T,.9);}
  const E=m.env;
  ctx.fillStyle="rgba(0,0,0,.18)"; rr(ctx,E.x*T+3,E.y*T+5,E.w*T,E.h*T,4); ctx.fill();
  const yardGlow=ctx.createLinearGradient(0,E.y*T,0,(E.y+E.h)*T);yardGlow.addColorStop(0,'rgba(255,235,190,.03)');yardGlow.addColorStop(1,'rgba(0,0,0,0)');ctx.fillStyle=yardGlow;ctx.fillRect(0,E.y*T,width,E.h*T);
}

function floor(ctx, kind, r, accent) {
  const F = FLOOR[kind] ?? FLOOR.hall, x=r.x*T,y=r.y*T,w=r.w*T,h=r.h*T;
  const isWood=['private','vacant','kitchen','living','hall','entrance'].includes(kind);
  const isTile=['bath','wc','utility'].includes(kind);
  ctx.save();ctx.beginPath();ctx.rect(x,y,w,h);ctx.clip();
  ctx.fillStyle=F.base;ctx.fillRect(x,y,w,h);
  if(isWood){
    // Narrow, individually toned timber planks, rather than the earlier oversized
    // micro-cement paint marks. No implied construction changes: material treatment only.
    const rndRoom=rnd(r.x*131+r.y*79+w);
    const boardH=kind==='hall'?3.35:kind==='kitchen'||kind==='living'?3.2:2.85;
    let j=0;
    for(let yy=y;yy<y+h;yy+=boardH,j++){
      const tone=(rndRoom()-.5)*25,alpha=Math.abs(tone)/260;
      ctx.fillStyle=tone>0?`rgba(255,237,206,${alpha+.025})`:`rgba(66,44,29,${alpha+.025})`;
      ctx.fillRect(x,yy,w,boardH-.3);
      ctx.strokeStyle='rgba(58,35,22,.28)';ctx.lineWidth=.33;
      ctx.beginPath();ctx.moveTo(x,yy+boardH-.32);ctx.lineTo(x+w,yy+boardH-.32);ctx.stroke();
      const segment=17+rndRoom()*13,shift=(j%3)*segment/3;
      for(let xx=x-shift;xx<x+w;xx+=segment){
        ctx.strokeStyle='rgba(68,40,23,.23)';ctx.beginPath();ctx.moveTo(xx,yy+1);ctx.lineTo(xx,yy+boardH-.4);ctx.stroke();
      }
      const grainY=yy+.75+rndRoom()*.65;
      ctx.strokeStyle='rgba(248,225,194,.21)';ctx.beginPath();ctx.moveTo(x,grainY);ctx.lineTo(x+w,grainY);ctx.stroke();
      ctx.strokeStyle='rgba(72,46,28,.11)';ctx.beginPath();ctx.moveTo(x,yy+1.75);ctx.lineTo(x+w,yy+1.75);ctx.stroke();
    }
  }else if(isTile){
    const cell=kind==='bath'||kind==='wc'?7:5;
    ctx.strokeStyle='rgba(84,102,104,.27)';ctx.lineWidth=.45;
    for(let yy=y;yy<y+h;yy+=cell){
      for(let xx=x;xx<x+w;xx+=cell){
        if(((Math.round(xx/cell)+Math.round(yy/cell))%3)===0){ctx.fillStyle='rgba(255,255,255,.09)';ctx.fillRect(xx+.5,yy+.5,cell-1,cell-1);}
      }
    }
    ctx.beginPath();for(let xx=x;xx<x+w;xx+=cell){ctx.moveTo(xx,y);ctx.lineTo(xx,y+h);}
    for(let yy=y;yy<y+h;yy+=cell){ctx.moveTo(x,yy);ctx.lineTo(x+w,yy);}ctx.stroke();
  }else{
    // Fine cement, restrained and believable.  No painted brush-strokes.
    const random=rnd(r.x*101+r.y*5);
    for(let i=0;i<Math.round(w*h/7);i++){
      ctx.fillStyle=i%2?'rgba(255,255,255,.055)':'rgba(32,28,25,.05)';
      ctx.fillRect(x+random()*w,y+random()*h,.3+random()*1,.3+random()*.8);
    }
  }
  ctx.globalAlpha=.04;ctx.fillStyle=grainPattern(ctx);ctx.fillRect(x,y,w,h);ctx.globalAlpha=1;
  // Soft material falloff and modest wall-adjacent ambient occlusion.
  const falloff=ctx.createLinearGradient(x,y,x,y+h);falloff.addColorStop(0,'rgba(255,248,231,.07)');falloff.addColorStop(.45,'rgba(255,248,231,.015)');falloff.addColorStop(1,'rgba(25,16,12,.1)');ctx.fillStyle=falloff;ctx.fillRect(x,y,w,h);
  ctx.strokeStyle='rgba(43,31,24,.16)';ctx.lineWidth=1.7;ctx.strokeRect(x+.8,y+.8,w-1.6,h-1.6);
  if(accent){ctx.fillStyle=accent;ctx.globalAlpha=.3;ctx.fillRect(x+T,y+T,w-2*T,.45);ctx.globalAlpha=1;}
  ctx.restore();
}

function drawWalls(ctx, m, lod) {
  const isW = (x, y) => m.wallSet.has(`${x},${y}`);
  const open = (x, y) => !isW(x, y) && !m.doorSet.has(`${x},${y}`);
  // solid architectural poché: exterior walls in ink, interior partitions in graphite
  const E = m.env;
  for (const w of m.walls) {
    const ext = w.x === E.x || w.x === E.x + E.w - 1 || w.y === E.y || w.y === E.y + E.h - 1;
    ctx.fillStyle = ext ? "#514333" : "#65503b"; ctx.fillRect(w.x * T - .05, w.y * T - .05, T + .1, T + .1);
    const x=w.x*T,y=w.y*T;
    ctx.fillStyle='#ac8a5e';
    if(!isW(w.x,w.y-1))ctx.fillRect(x,y+.3,T,.65);
    if(!isW(w.x-1,w.y))ctx.fillRect(x+.3,y,.65,T);
    ctx.fillStyle='#34291f';
    if(!isW(w.x,w.y+1))ctx.fillRect(x,y+T-1.4,T,1.4);
    if(!isW(w.x+1,w.y))ctx.fillRect(x+T-1.2,y,1.2,T);
  }
  ctx.globalAlpha = .06; ctx.fillStyle = grainPattern(ctx); for (const w of m.walls) ctx.fillRect(w.x * T, w.y * T, T, T); ctx.globalAlpha = 1;
  skinWallCaps(ctx,m);
  // crisp edge highlight on the lit (top / left) faces, dark edge on the shadow faces
  ctx.lineWidth = lod === "near" ? .32 : .45;
  ctx.strokeStyle = "rgba(255,233,196,.42)"; ctx.beginPath();
  for (const w of m.walls) { const x = w.x * T, y = w.y * T; if (open(w.x, w.y - 1)) { ctx.moveTo(x, y + .3); ctx.lineTo(x + T, y + .3); } if (open(w.x - 1, w.y)) { ctx.moveTo(x + .3, y); ctx.lineTo(x + .3, y + T); } }
  ctx.stroke();
  ctx.strokeStyle = "rgba(0,0,0,.44)"; ctx.beginPath();
  for (const w of m.walls) { const x = w.x * T, y = w.y * T; if (open(w.x, w.y + 1)) { ctx.moveTo(x, y + T - .3); ctx.lineTo(x + T, y + T - .3); } if (open(w.x + 1, w.y)) { ctx.moveTo(x + T - .3, y); ctx.lineTo(x + T - .3, y + T); } }
  ctx.stroke();
}

function drawWindows(ctx, m) {
  for (const w of m.layout.windows) {
    if(skinWindow(ctx,w))continue;
    const horiz = w.side === "n" || w.side === "s";
    const x = w.x * T, y = w.y * T, len = w.w * T;
    ctx.fillStyle = "#d7ddd8"; if (horiz) ctx.fillRect(x + .4, y + 2.6, len - .8, 4.8); else ctx.fillRect(x + 2.6, y + .4, 4.8, len - .8);
    ctx.fillStyle = "#b4d1e7"; ctx.globalAlpha = .9; if (horiz) ctx.fillRect(x + 1, y + 3.8, len - 2, 2.4); else ctx.fillRect(x + 3.8, y + 1, 2.4, len - 2); ctx.globalAlpha = 1;
    ctx.fillStyle = "rgba(255,255,255,.7)"; if (horiz) ctx.fillRect(x + 1.4, y + 4, len * .3, .6); else ctx.fillRect(x + 4, y + 1.4, .6, len * .3);
    ctx.fillStyle = "#C9D1DA"; for (let i = 1; i < w.w; i++) { if (horiz) ctx.fillRect(x + i * T - .3, y + 3.2, .6, 3.6); else ctx.fillRect(x + 3.2, y + i * T - .3, 3.6, .6); }
  }
}

const ownerAccent = (f) => ACCENT[f.owner] ?? null;
function wallSide(m, f) { const r = m.roomById[f.room]; return r && f.x - r.x <= 2 ? "w" : "e"; }

function paint(ctx, m, f, lod, tankLevel) {
  const x = f.x * T, y = f.y * T, w = f.w * T, h = f.h * T, far = lod === "far";
  const acc = ownerAccent(f) ?? "#9FD3FF";
  switch (f.kind) {
    case "rug": ctx.fillStyle = "#EDE7DE"; rr(ctx, x + 1, y + 1, w - 2, h - 2, 2); ctx.fill(); ctx.strokeStyle = ownerAccent(f) ?? "#C9BFB2"; ctx.globalAlpha = .8; ctx.lineWidth = .8; rr(ctx, x + 2.4, y + 2.4, w - 4.8, h - 4.8, 1.4); ctx.stroke(); ctx.globalAlpha = 1; break;
    case "yogamat": ctx.fillStyle = "rgba(0,0,0,.12)"; rr(ctx, x + 2.6, y + 1.4, w - 4.4, h - 2, 1.4); ctx.fill(); ctx.fillStyle = acc; rr(ctx, x + 2.2, y + 1, w - 4.4, h - 2, 1.4); ctx.fill(); if (!far) { ctx.strokeStyle = "rgba(255,255,255,.45)"; ctx.lineWidth = .35; ctx.beginPath(); for (let j = y + 4; j < y + h - 2; j += 3) { ctx.moveTo(x + 3.2, j); ctx.lineTo(x + w - 3.2, j); } ctx.stroke(); ctx.fillStyle = "#2B333B"; rr(ctx, x + 3, y + h - 4, w - 6, 2.2, 1); ctx.fill(); } break;
    case "bed": {
      box(ctx, x + .6, y + .6, w - 1.2, h - 1.2, f.plain ? "#C2B8AD" : "#CBB7A3", { r: 2 });
      const headTop = f.head !== "s";
      ctx.fillStyle = "#F7F4EF"; rr(ctx, x + 1.6, y + 1.6, w - 3.2, h - 3.2, 1.6); ctx.fill();
      if (f.plain) { // vacant: bare mattress + folded neutral blanket, nothing personal
        ctx.strokeStyle = "rgba(150,140,130,.35)"; ctx.lineWidth = .35; ctx.beginPath(); for (let i = 1; i < 4; i++) { ctx.moveTo(x + 2, y + 1.6 + i * (h - 3.2) / 4); ctx.lineTo(x + w - 2, y + 1.6 + i * (h - 3.2) / 4); } ctx.stroke();
        ctx.fillStyle = "#D6CBBE"; rr(ctx, x + 1.6, headTop ? y + h - 7.5 : y + 2.4, w - 3.2, 4.6, 1); ctx.fill();
        break;
      }
      ctx.fillStyle = acc; ctx.globalAlpha = .85; rr(ctx, x + 1.6, headTop ? y + h * .4 : y + 1.6, w - 3.2, h * .6 - 1.6, 1.6); ctx.fill(); ctx.globalAlpha = 1;
      ctx.fillStyle = "rgba(255,255,255,.35)"; ctx.fillRect(x + 1.6, headTop ? y + h * .4 : y + h * .6 - 1, w - 3.2, .9);
      if (!far) { ctx.fillStyle = "#FFFFFF"; rr(ctx, x + 2.6, headTop ? y + 2.2 : y + h - 6.6, w - 5.2, 4.2, 1.8); ctx.fill(); ctx.fillStyle = "rgba(0,0,0,.06)"; rr(ctx, x + 2.6, headTop ? y + 5.4 : y + h - 6.6, w - 5.2, 1, .5); ctx.fill(); }
      break; }
    case "wardrobe": case "pantrycabinet": box(ctx, x + .3, y + .5, w - .6, h - 1, f.kind === "wardrobe" ? "#DCE1E6" : "#E7E3DD", { r: 1.2 }); if (!far) { ctx.fillStyle = "#C3CAD2"; ctx.fillRect(x + w / 2 - .2, y + 1.4, .4, h - 2.8); ctx.fillStyle = "rgba(27,35,43,.55)"; ctx.fillRect(x + w / 2 - 1.5, y + h / 2 - .8, .6, 1.6); ctx.fillRect(x + w / 2 + .9, y + h / 2 - .8, .6, 1.6); } if (ownerAccent(f)) { ctx.fillStyle = acc; ctx.fillRect(x + 1, y + h - 1.6, w - 2, .7); } break;
    case "nightstand": box(ctx, x + 1.4, y + 1.4, w - 2.8, h - 2.8, "#B98E63"); dot(ctx, x + w / 2, y + h / 2, 2, "rgba(255,226,168,.45)"); dot(ctx, x + w / 2, y + h / 2, 1.2, "#FFE2A8"); break;
    case "workbench": {
      box(ctx, x + .5, y + .5, w - 1, h - 1, "#6D4932", { r: 1.1 });
      if (!far) {
        ctx.fillStyle = "#B18A60"; ctx.fillRect(x + 2, y + 2, w - 4, 2);
        ctx.strokeStyle = "#B8B8A9"; ctx.lineWidth = 1.1;
        ctx.beginPath(); ctx.moveTo(x + w / 2 - 4, y + h / 2); ctx.lineTo(x + w / 2 + 2, y + h / 2); ctx.moveTo(x + w / 2, y + 3); ctx.lineTo(x + w / 2, y + h - 2); ctx.stroke();
        dot(ctx, x + w - 6, y + 5, 1.3, "#D6C09C");
      }
      break; }
    case "desk": case "photodesk": case "drawingtable": {
      box(ctx, x + .8, y + .5, w - 1.6, h - 1, f.kind === "drawingtable" ? "#E6E1D8" : "#D7C2A6", { r: 1 });
      if (far) break;
      const side = wallSide(m, f), sx = side === "e" ? x + w - 4.2 : x + 1.8;
      if (f.kind === "desk") { ctx.fillStyle = INK2; rr(ctx, sx, y + h / 2 - 3, 2.4, 6, .6); ctx.fill(); ctx.fillStyle = acc; ctx.globalAlpha = .8; ctx.fillRect(sx + .5, y + h / 2 - 2.4, 1.4, 4.8); ctx.globalAlpha = 1; dot(ctx, x + w / 2, y + 3, 1, "#FFE2A8"); }
      if (f.kind === "photodesk") { ctx.fillStyle = INK2; rr(ctx, x + 2.4, y + 3, 5, 3.4, .8); ctx.fill(); dot(ctx, x + 4.9, y + 4.7, 1.3, "#5A6B7A"); dot(ctx, x + 4.9, y + 4.7, .6, acc); for (let i = 0; i < 3; i++) { ctx.fillStyle = ["#DBCEBA", "#E9EEF3", "#FFF7E6"][i]; ctx.save(); ctx.translate(x + 3 + i * 1.6, y + h - 6 + i * .8); ctx.rotate(-.2 + i * .2); ctx.fillRect(0, 0, 3, 3.6); ctx.fillStyle = acc; ctx.globalAlpha = .6; ctx.fillRect(.4, .4, 2.2, 2.2); ctx.globalAlpha = 1; ctx.restore(); } }
      if (f.kind === "drawingtable") { ctx.fillStyle = "#FFFFFF"; ctx.fillRect(x + 2, y + 2.4, w - 4, h - 4.8); ctx.strokeStyle = acc; ctx.lineWidth = .4; ctx.beginPath(); ctx.moveTo(x + 2.8, y + 6); ctx.quadraticCurveTo(x + 5, y + 2, x + 7, y + 9); ctx.quadraticCurveTo(x + 4, y + 13, x + 6.5, y + 16); ctx.stroke(); }
      break; }
    case "deskl": {
      box(ctx, x + .5, y + .5, w - 1, h - 1, "#2E363F", { r: 1.2 });
      if (far) break;
      for (const k of [0, 1]) { ctx.fillStyle = "#0B1B2A"; rr(ctx, x + w - 3.4, y + 3 + k * 12, 2, 9, .6); ctx.fill(); ctx.fillStyle = acc; ctx.globalAlpha = .45; ctx.fillRect(x + w - 3.1, y + 3.6 + k * 12, 1.2, 7.8); ctx.globalAlpha = 1; }
      ctx.fillStyle = "#4A5560"; rr(ctx, x + 2, y + 10, 2.4, 9, .6); ctx.fill(); ctx.fillStyle = acc; ctx.globalAlpha = .35; ctx.fillRect(x + 1, y + 1, .6, h - 2); ctx.globalAlpha = 1;
      break; }
    case "chair": ctx.fillStyle = "#DDE3EA"; rr(ctx, x + 2.4, y + 2.4, w - 4.8, h - 4.8, 1.6); ctx.fill(); ctx.fillStyle = "rgba(27,35,43,.35)"; ctx.fillRect(x + 2.6, y + 2.4, w - 5.2, .6); break;
    case "stool": dot(ctx, x + 5.4, y + 5.6, 2.8, "rgba(0,0,0,.15)"); dot(ctx, x + 5, y + 5, 2.6, "#3A444E"); dot(ctx, x + 5, y + 5, 1.8, acc); break;
    case "gamingchair": dot(ctx, x + 5.4, y + 5.8, 3.6, "rgba(0,0,0,.18)"); ctx.fillStyle = INK2; rr(ctx, x + 1.4, y + 1.6, 7.2, 7, 2.4); ctx.fill(); ctx.fillStyle = acc; rr(ctx, x + 2.4, y + 2.6, 5.2, 5, 1.8); ctx.fill(); ctx.fillStyle = INK2; ctx.fillRect(x + 4.4, y + 2.6, 1.2, 5); break;
    case "beanbag": ctx.fillStyle = "rgba(0,0,0,.15)"; ctx.beginPath(); ctx.ellipse(x + 5.6, y + 5.8, 4.2, 3.8, 0, 0, 7); ctx.fill(); ctx.fillStyle = acc; ctx.beginPath(); ctx.ellipse(x + 5, y + 5, 4, 3.6, 0, 0, 7); ctx.fill(); ctx.fillStyle = "rgba(255,255,255,.3)"; ctx.beginPath(); ctx.ellipse(x + 4, y + 3.8, 1.6, 1, -.4, 0, 7); ctx.fill(); break;
    case "plant": case "monstera": {
      const big = f.kind === "monstera"; dot(ctx, x + 5.6, y + 6, big ? 4.6 : 3.8, "rgba(0,0,0,.2)"); dot(ctx, x + 5, y + 5, big ? 3.4 : 3, "#C9BFB2"); dot(ctx, x + 5, y + 5, big ? 2.6 : 2.2, "#6B5B4B");
      const n = big ? 7 : 6; for (let i = 0; i < n; i++) { ctx.fillStyle = i % 2 ? "#4FAE6E" : "#2F7D4A"; ctx.beginPath(); ctx.ellipse(x + 5 + Math.cos(i * 6.28 / n) * (big ? 3.2 : 2.4), y + 5 + Math.sin(i * 6.28 / n) * (big ? 3.2 : 2.4), big ? 3.2 : 2.4, big ? 1.8 : 1.2, i * 6.28 / n, 0, 7); ctx.fill(); }
      break; }
    case "bookshelf": case "shelf": case "musicshelf": case "figureshelf": case "vinylshelf": case "plantshelf": {
      box(ctx, x + .5, y + .5, w - 1, h - 1, f.kind === "shelf" ? "#818C88" : f.kind === "vinylshelf" ? "#3A444E" : "#B88F63", { r: 1 });
      if (far) break;
      const vert = h > w, n = Math.floor((vert ? h : w) / 1.8);
      const cols = f.kind === "vinylshelf" ? ["#1B232B", acc, "#5A6B7A", "#E9E2D8", "#1B232B"] : f.kind === "musicshelf" ? ["#DBCEBA", acc, "#2B333B", "#E9E2D8"] : ["#6CCBFF", "#FF86B6", "#FFBC67", "#9C8CFA", "#78E3AE", "#F2D56B"];
      if (f.kind === "plantshelf" || f.kind === "figureshelf") { for (let i = 0; i < (vert ? f.h : f.w) * 2; i++) { const cx = vert ? x + w / 2 : x + 2.6 + i * 4.8, cy = vert ? y + 2.6 + i * 4.8 : y + h / 2; if (f.kind === "plantshelf") { dot(ctx, cx, cy, 1.7, "#C9BFB2"); dot(ctx, cx - .6, cy - .5, 1.5, i % 2 ? "#4FAE6E" : "#2F7D4A"); dot(ctx, cx + .7, cy + .3, 1.2, "#58A86C"); } else { ctx.fillStyle = cols[(i + 1) % 6]; rr(ctx, cx - 1.1, cy - 1.4, 2.2, 2.8, .8); ctx.fill(); } } break; }
      for (let i = 0; i < n; i++) { ctx.fillStyle = cols[(i + f.x) % cols.length]; if (vert) ctx.fillRect(x + 2, y + 1.2 + i * 1.8, w - 4, 1.3); else ctx.fillRect(x + 1.2 + i * 1.8, y + 2, 1.3, h - 4); }
      break; }
    case "keyboard": { box(ctx, x + 1.6, y + .8, w - 3.2, h - 1.6, INK, { r: 1 }); if (far) break; const side = wallSide(m, f), kx = side === "e" ? x + 2.2 : x + w - 5.2; ctx.fillStyle = "#DBCEBA"; ctx.fillRect(kx, y + 1.6, 3, h - 3.2); ctx.fillStyle = INK; for (let j = y + 2.4; j < y + h - 2; j += 1.5) ctx.fillRect(kx, j, 1.8, .7); ctx.fillStyle = acc; ctx.fillRect(x + (side === "e" ? w - 3 : 2.2), y + 2, .8, h - 4); break; }
    case "guitar": { ctx.save(); ctx.translate(x + 5, y + 5); ctx.rotate(-.5); ctx.fillStyle = "rgba(0,0,0,.2)"; ctx.beginPath(); ctx.ellipse(.6, 2.2, 2.6, 3.4, 0, 0, 7); ctx.fill(); ctx.fillStyle = "#B8743E"; ctx.beginPath(); ctx.ellipse(0, 2.2, 2.6, 3.2, 0, 0, 7); ctx.fill(); ctx.beginPath(); ctx.ellipse(0, -.6, 1.9, 2.1, 0, 0, 7); ctx.fill(); dot(ctx, 0, 1, .8, INK); ctx.fillStyle = "#5A3A22"; ctx.fillRect(-.45, -6, .9, 5); ctx.restore(); break; }
    case "speaker": box(ctx, x + 2, y + 1.6, w - 4, h - 3.2, INK, { r: 1 }); if (!far) { dot(ctx, x + 5, y + 6, 1.8, "#4A5560"); dot(ctx, x + 5, y + 6, .8, acc); dot(ctx, x + 5, y + 3.2, .8, "#4A5560"); } break;
    case "easel": { ctx.strokeStyle = "#8A6A4A"; ctx.lineWidth = .8; ctx.beginPath(); ctx.moveTo(x + 2, y + 9); ctx.lineTo(x + 5, y + 1); ctx.lineTo(x + 8, y + 9); ctx.moveTo(x + 5, y + 1); ctx.lineTo(x + 5, y + 9.4); ctx.stroke(); box(ctx, x + 1.6, y + 2, 6.8, 5, "#FFFFFF", { r: .4 }); if (!far) { dot(ctx, x + 3.4, y + 4, 1.1, acc); dot(ctx, x + 5.6, y + 5, 1, "#78E3AE"); dot(ctx, x + 6.6, y + 3.4, .8, "#FFBC67"); } break; }
    case "artcart": box(ctx, x + 1.4, y + .8, w - 2.8, h - 1.6, "#E9EEF3", { r: 1.2 }); if (!far) ["#FF86B6", "#6CCBFF", "#FFBC67", "#78E3AE", "#9C8CFA"].forEach((c, i) => dot(ctx, x + 3.4 + (i % 2) * 3.2, y + 3 + i * 3, 1.3, c)); break;
    case "canvases": for (let i = 0; i < 3; i++) box(ctx, x + 1.2 + i * 1.2, y + 1 + i * 3.2, w - 3.6, h * .55, ["#DBCEBA", "#E9E2D8", "#FFFFFF"][i], { r: .4, shadow: i === 0 }); if (!far) { ctx.fillStyle = acc; ctx.globalAlpha = .7; ctx.fillRect(x + 4, y + 9, 3.4, 4); ctx.globalAlpha = 1; } break;
    case "pctower": box(ctx, x + 2.4, y + 1.4, w - 4.8, h - 2.8, INK, { r: .8 }); ctx.fillStyle = acc; ctx.fillRect(x + 3, y + 2, .7, h - 4); break;
    case "sideboard": box(ctx, x + 1, y + .5, w - 2, h - 1, "#B88F63", { r: 1 }); if (!far) { dot(ctx, x + 5, y + 5.6, 3.4, INK); dot(ctx, x + 5, y + 5.6, 1.1, acc); ctx.strokeStyle = "#818C88"; ctx.lineWidth = .5; ctx.beginPath(); ctx.moveTo(x + 8, y + 2.4); ctx.lineTo(x + 6, y + 5); ctx.stroke(); ctx.fillStyle = "#E9E2D8"; ctx.fillRect(x + 2.4, y + 12, 5.2, 5.2); ctx.fillStyle = acc; ctx.globalAlpha = .6; ctx.fillRect(x + 3.4, y + 13, 3.2, 3.2); ctx.globalAlpha = 1; } break;
    case "counter": box(ctx, x, y + .4, w, h - .8, "#E7E3DD", { r: 1 }); ctx.fillStyle = "#B9BDC2"; ctx.fillRect(x, y + .4, w, 2.2); if (!far) { ctx.fillStyle = "#818C88"; rr(ctx, x + Math.min(f.w-1,f.sinkAt ?? 3) * T + 1.5, y + 3, 7, 5, 1.4); ctx.fill(); ctx.fillStyle = INK2; rr(ctx, x + Math.min(f.w-1,f.stoveAt ?? 1) * T + .6, y + 1.8, 8.8, 7, 1); ctx.fill(); ctx.strokeStyle = "#5A6B7A"; ctx.lineWidth = .6; for (const [dx, dy] of [[2.8, 3.6], [7.2, 3.6], [2.8, 7.2], [7.2, 7.2]]) { ctx.beginPath(); ctx.arc(x + Math.min(f.w-1,f.stoveAt ?? 1) * T + dx, y + dy, 1.4, 0, 7); ctx.stroke(); } } break;
    case "fridge": box(ctx, x + .4, y + .4, w - .8, h - .8, "#E9EEF3"); ctx.fillStyle = "#C9D6E2"; ctx.fillRect(x + .8, y + h * .55, w - 1.6, .5); break;
    case "tank": { box(ctx, x + 1, y + 1, w - 2, h - 2, "#D7DEE6", { r: 4 }); if (Number.isFinite(tankLevel)) { const lvl=Math.max(0,Math.min(1,tankLevel)); ctx.fillStyle="#6CCBFF";ctx.globalAlpha=.75;ctx.fillRect(x+2.2,y+2.2+(h-4.4)*(1-lvl),w-4.4,(h-4.4)*lvl);ctx.globalAlpha=1; } break; }
    case "island": box(ctx, x + .3, y + 1.2, w - .6, h - 2.4, "#D7D2CB"); ctx.fillStyle = "#B9BDC2"; ctx.fillRect(x + .6, y + 1.6, w - 1.2, 1.4); if (!far) { dot(ctx, x + w * .3, y + 5.4, 1.4, "#FFBC67"); dot(ctx, x + w * .7, y + 5.4, 1.2, "#4FAE6E"); } break;
    case "stools": for (let i = 0; i < f.w; i++) { dot(ctx, x + i * T + 5.4, y + 4.6, 2.4, "rgba(0,0,0,.15)"); dot(ctx, x + i * T + 5, y + 4, 2.2, "#CBB7A3"); } break;
    case "diningtable": { ctx.fillStyle = "#E9EEF3"; for (let i = 0; i < f.w; i++) for (const yy of [y + .6, y + h - 3.4]) { rr(ctx, x + i * T + 2.6, yy, 4.8, 2.8, 1); ctx.fill(); } box(ctx, x + 1.2, y + 3.4, w - 2.4, h - 6.8, "#C9A57A", { r: 2.4 }); if (!far) { for (let i = 1; i < f.w; i++) dot(ctx, x + i * T, y + h / 2, 1.6, "#DBCEBA"); dot(ctx, x + w / 2, y + h / 2, 1.8, "#4FAE6E"); } break; }
    case "media": box(ctx, x + .5, y + 1, w - 1, h - 3.4, INK2); ctx.fillStyle = "#0B1B2A"; ctx.fillRect(x + w * .2, y + 1.6, w * .6, 1.6); ctx.fillStyle = "rgba(159,211,255,.35)"; ctx.fillRect(x + w * .2, y + 3.2, w * .6, .6); break;
    case "sofa": { box(ctx, x + .3, y + .3, w - .6, h - .6, "#C7D3DD", { r: 2.4 }); ctx.fillStyle = "#B2C3D4"; const n = Math.max(f.w, f.h); for (let i = 0; i < n; i++) { if (f.w >= f.h) rr(ctx, x + i * T + 1.2, y + 1.2, T - 2.4, h - 4, 1.4); else rr(ctx, x + 3, y + i * T + 1.2, w - 4, T - 2.4, 1.4); ctx.fill(); } if (!far) { dot(ctx, x + 4, y + 4, 1.6, "#FFBC67"); } break; }
    case "coffeetable": box(ctx, x + 1, y + 2, w - 2, h - 4, "#D7C2A6", { r: 2.2 }); if (!far) dot(ctx, x + w / 2, y + h / 2, 1.2, "#4FAE6E"); break;
    case "armchair": { const c = ownerAccent(f); box(ctx, x + .6, y + .6, w - 1.2, h - 1.2, c ? "#D6CBBE" : "#D6CBBE", { r: 2.6 }); ctx.fillStyle = c ?? "#B9B0A6"; ctx.globalAlpha = c ? .75 : 1; rr(ctx, x + 2.2, y + 2.2, w - 4.4, h - 4.4, 1.6); ctx.fill(); ctx.globalAlpha = 1; break; }
    case "piano": box(ctx, x + .5, y + .5, w - 1, h - 1.5, INK); if (!far) { ctx.fillStyle = "#DBCEBA"; ctx.fillRect(x + 1.5, y + h - 3.6, w - 3, 1.6); ctx.fillStyle = INK; for (let i = 2; i < w - 2; i += 1.6) ctx.fillRect(x + i, y + h - 3.6, .5, 1); } break;
    case "floorlamp": dot(ctx, x + 5, y + 5, 3.4, "rgba(255,226,168,.25)"); dot(ctx, x + 5, y + 5, 2.2, "#FFE2A8"); dot(ctx, x + 5, y + 5, .8, INK2); break;
    case "shower": ctx.fillStyle = "#E7EEF4"; rr(ctx, x + .6, y + .6, w - 1.2, h - 1.2, 1.4); ctx.fill(); ctx.strokeStyle = "rgba(159,211,255,.9)"; ctx.lineWidth = .8; rr(ctx, x + .6, y + .6, w - 1.2, h - 1.2, 1.4); ctx.stroke(); ctx.fillStyle = "rgba(159,211,255,.18)"; ctx.fillRect(x + .6, y + .6, .9, h - 1.2); dot(ctx, x + w / 2, y + h / 2, 1, "#818C88"); dot(ctx, x + w - 4, y + 4, 1.6, "#B9BDC2"); break;
    case "toilet": dot(ctx, x + 5.4, y + 5.8, 3.4, "rgba(0,0,0,.16)"); ctx.fillStyle = "#F3F7FB"; rr(ctx, x + 2.4, y + .8, 5.2, 2.2, .8); ctx.fill(); ctx.beginPath(); ctx.ellipse(x + 5, y + 5.4, 2.6, 3.2, 0, 0, 7); ctx.fill(); ctx.strokeStyle = "#C9D6E2"; ctx.lineWidth = .4; ctx.stroke(); break;
    case "vanity": case "basin": box(ctx, x + .4, y + .6, w - .8, h - 2, "#D7DDE3"); ctx.fillStyle = "#F3F7FB"; ctx.beginPath(); ctx.ellipse(x + w / 2, y + h / 2 - .4, Math.min(3.4, w / 2 - 1.5), 2.2, 0, 0, 7); ctx.fill(); dot(ctx, x + w / 2, y + 1.4, .6, "#818C88"); break;
    case "bathtub": box(ctx, x + .5, y + .5, w - 1, h - 1, "#F3F7FB", { r: 3 }); ctx.fillStyle = "#D7DBCF"; rr(ctx, x + 2.2, y + 2.2, w - 4.4, h - 4.4, 2.4); ctx.fill(); dot(ctx, x + w / 2, y + 3, .8, "#818C88"); break;
    case "washer": case "dryer": box(ctx, x + .6, y + .6, w - 1.2, h - 1.2, "#E9EEF3"); dot(ctx, x + 5, y + 5.4, 2.6, "rgba(11,27,42,.35)"); dot(ctx, x + 5, y + 5.4, 1.4, "rgba(159,211,255,.5)"); break;
    case "toolrack": box(ctx, x + .3, y + 2, w - .6, h - 4, "#C9A57A"); ctx.strokeStyle = "#818C88"; ctx.lineWidth = .8; for (let i = 3; i < w; i += 4) { ctx.beginPath(); ctx.moveTo(x + i, y + 2.6); ctx.lineTo(x + i, y + h - 2.6); ctx.stroke(); } break;
    case "coatrack": dot(ctx, x + 5, y + 5, 2, INK2); dot(ctx, x + 3.4, y + 4, 1.2, "#FFBC67"); dot(ctx, x + 6.4, y + 6, 1.1, "#6CCBFF"); break;
    case "bench": case "console": box(ctx, x + 1, y + 1.2, w - 2, h - 2.4, "#B88F63"); break;
    case "well": { const cx = x + w / 2, cy = y + h / 2; dot(ctx, cx + 1, cy + 1.5, 9.5, "rgba(0,0,0,.25)"); dot(ctx, cx, cy, 9, "#B9B4AA"); dot(ctx, cx, cy, 6.6, "#8B857A"); const g = ctx.createRadialGradient(cx - 1, cy - 1, .5, cx, cy, 6); g.addColorStop(0, "#3f8aa6"); g.addColorStop(1, "#143745"); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, 5.6, 0, 7); ctx.fill(); break; }
    case "tree": { const R = (f.r ?? 1.8) * T, cx = x + 5, cy = y + 5; dot(ctx, cx + 3, cy + 4, R, "rgba(0,0,0,.25)"); for (const [k, c] of [[1, "#2F6E42"], [.78, "#3F8F55"], [.5, "#58A86C"]]) dot(ctx, cx - (1 - k) * 3, cy - (1 - k) * 3, R * k, c); break; }
    case "gardenbed": box(ctx, x + .4, y + .4, w - .8, h - .8, "#8A6A4A", { r: 1.4 }); ctx.fillStyle = "#4A3A2A"; rr(ctx, x + 1.6, y + 1.6, w - 3.2, h - 3.2, 1); ctx.fill(); break;
    default: box(ctx, x + .5, y + .5, w - 1, h - 1, "#C9C3BA");
  }
}

/** Offset wall silhouettes only shade indoor floors. Doors remain breaks in the mask. */
function drawFloorDepth(ctx,m,furniture){
  const e=m.env;
  ctx.save();ctx.beginPath();ctx.rect(e.x*T,e.y*T,e.w*T,e.h*T);
  for(const s of m.layout.structures??[]){
    const f=s.footprint;if(!publicSpaceArtKind(s.blueprintId))ctx.rect(f.x*T,f.y*T,f.w*T,f.h*T);
  }
  ctx.clip();ctx.beginPath();ctx.rect(0,0,m.layout.width*T,m.layout.height*T);
  for(const d of m.layout.doors)ctx.rect(d.x*T,d.y*T,T,T);
  ctx.clip('evenodd');ctx.globalCompositeOperation='multiply';
  // Contact occlusion extends around exposed wall faces, separately from the offset cast.
  for(const [spread,alpha] of [[4.4,.035],[2.4,.065],[1,.11]]){
    ctx.fillStyle=`rgba(52,46,43,${alpha})`;ctx.beginPath();
    for(const wall of m.walls)ctx.rect(wall.x*T-spread,wall.y*T-spread,T+2*spread,T+2*spread);
    ctx.fill();
  }
  for(const [dx,dy,alpha] of [[4.6,7.1,.055],[3.8,5.6,.07],[2.95,4.2,.095],[1.9,2.8,.12],[.85,1.3,.14]]){
    ctx.fillStyle=`rgba(67,55,50,${alpha})`;ctx.beginPath();
    for(const wall of m.walls)ctx.rect(wall.x*T+dx,wall.y*T+dy,T,T);
    ctx.fill();
  }
  for(const f of furniture){
    if(!f.solid||f.kind==='tree'||f.kind==='gardenbed')continue;
    const b=furnitureArtBox(f,T);
    const depth=Math.min(2.7,b.h*.36);
    const g=ctx.createLinearGradient(0,b.y+b.h-.4,0,b.y+b.h+depth);
    g.addColorStop(0,'rgba(44,37,31,.30)');g.addColorStop(1,'rgba(44,37,31,0)');
    ctx.fillStyle=g;ctx.fillRect(b.x+.4,b.y+b.h-.4,b.w,depth+.4);
  }
  ctx.restore();
}

const CIVIC_ART=Object.freeze({
 'neighborhood-seating-v1':'SEATING',
 'neighborhood-pergola-v1':'PERGOLA'
});
export const publicSpaceArtKind=(blueprintId)=>CIVIC_ART[blueprintId]??null;
function drawPublicSpace(ctx,structure,{details=true}={}){
 const style=publicSpaceArtKind(structure.blueprintId);
 if(!style)return;
 const {x,y,w,h}=structure.footprint,px=x*T,py=y*T;
 ctx.save();
 if(style==='SEATING'){
  ctx.fillStyle='#7f9464';rr(ctx,px+1,py+1,w*T-2,h*T-2,7);ctx.fill();
  ctx.fillStyle='#b8ad8d';rr(ctx,px+T*.8,py+T*1.15,(w-1.6)*T,(h-1.65)*T,5);ctx.fill();
  ctx.strokeStyle='rgba(80,72,50,.28)';ctx.lineWidth=.75;
  if(details)for(let ix=px+T;ix<px+(w-1)*T;ix+=T){ctx.beginPath();ctx.moveTo(ix,py+T*1.25);ctx.lineTo(ix,py+(h-.5)*T);ctx.stroke();}
  for(const tile of structure.wallTiles??[]){
   const sx=tile.x*T,sy=tile.y*T;
   box(ctx,sx+.8,sy+1,T-1.6,T*.65,'#8e6745',{r:1.5,shadow:true});
   ctx.fillStyle='#d0a979';ctx.fillRect(sx+1.5,sy+1.7,T-3,1.3);
   ctx.fillStyle='#65452e';ctx.fillRect(sx+2,sy+7.7,1.3,1.5);ctx.fillRect(sx+T-3.2,sy+7.7,1.3,1.5);
  }
 }else{
  // A timber pergola: light gravel underfoot, wooden roof slats in a
  // semi-transparent top-down projection. Only the four recorded posts
  // obstruct movement, never the drawn shade or floor covering.
  ctx.fillStyle='#839774';rr(ctx,px+1,py+1,w*T-2,h*T-2,5);ctx.fill();
  ctx.fillStyle='#c1b69b';rr(ctx,px+T*.5,py+T*.5,(w-1)*T,(h-1)*T,3);ctx.fill();
  ctx.strokeStyle='rgba(100,85,65,.22)';ctx.lineWidth=.55;
  if(details)for(let i=px+T;i<px+(w-1)*T;i+=T){
   ctx.beginPath();ctx.moveTo(i,py+T*.55);ctx.lineTo(i,py+(h-.55)*T);ctx.stroke();
  }
  // Shade is visual only: it has no collision tiles or artificial trees.
  ctx.fillStyle='rgba(89,58,29,.18)';
  for(let i=1;i<w-1;i++){const sx=px+(i+.15)*T;ctx.fillRect(sx,py+T*.75,T*.24,(h-1.5)*T);}
  ctx.strokeStyle='#96724c';ctx.lineWidth=2.7;
  ctx.strokeRect(px+T*1.5,py+T*.5,(w-3)*T,(h-2)*T);
  for(const tile of structure.wallTiles??[]){
   box(ctx,tile.x*T+2.2,tile.y*T+2.2,T-4.4,T-4.4,'#765232',{r:1.2,shadow:true});
   ctx.fillStyle='#d4ae7d';ctx.fillRect(tile.x*T+3.2,tile.y*T+3.2,T-6.4,1.1);
  }
 }
 // Green appears ONLY after the domain has journalled a real planting.
 // We never invent trees, decorative flowers or navigation obstacles here.
 const bed=structure.greenBed;
 if(bed&&bed.stage!=='WITHERED'){
  const xx=bed.x*T+T/2,yy=bed.y*T+T/2;
  ctx.save();
  ctx.fillStyle='#554a37';ctx.beginPath();ctx.ellipse(xx,yy+1,T*.39,T*.31,0,0,Math.PI*2);ctx.fill();
  const stage=bed.stage;
  const leaves=stage==='SEEDLING'?2:stage==='GROWING'?4:stage==='NEEDS_CARE'?3:6;
  const radius=stage==='SEEDLING'?2.2:stage==='GROWING'?3.2:stage==='NEEDS_CARE'?2.7:4;
  for(let i=0;i<leaves;i++){
   const angle=(i/leaves)*Math.PI*2,rx=xx+Math.cos(angle)*radius*.53,ry=yy+Math.sin(angle)*radius*.53;
   ctx.fillStyle=stage==='NEEDS_CARE'?(i%2?'#728b44':'#87935d'):(i%2?'#447b43':'#75a85c');
   ctx.beginPath();ctx.ellipse(rx,ry,radius*.55,radius*.3,angle,0,Math.PI*2);ctx.fill();
  }
  ctx.fillStyle='#96b875';ctx.beginPath();ctx.arc(xx,yy,.65,0,Math.PI*2);ctx.fill();
  ctx.restore();
 }else if(bed?.stage==='WITHERED'){
  const xx=bed.x*T+T/2,yy=bed.y*T+T/2;
  ctx.strokeStyle='#8f7954';ctx.lineWidth=1.1;
  ctx.beginPath();ctx.moveTo(xx-2,yy+3);ctx.lineTo(xx,yy-2);ctx.lineTo(xx+2,yy+2);ctx.stroke();
 }
 // Shared storage exists in the actual ledger; it is not a fictional kiosk.
 const chest=structure.storageTile;
 if(chest){box(ctx,chest.x*T+2,chest.y*T+2,6,5,'#716044',{r:1,shadow:true});
  ctx.fillStyle='#d7be8e';ctx.fillRect(chest.x*T+3,chest.y*T+3,4,1);}
 ctx.restore();
}

const Z = { rug: 0, yogamat: 0, tree: 3 };
export function drawStatic2(ctx,model,{doors,lod,tankLevel,view=null,includeDoors=true}={}){
  // A small render margin retains casters immediately outside a detail tile.
  const margin=view?{x:view.x-2,y:view.y-2,w:view.w+4,h:view.h+4}:null;
  const near=r=>overlaps(r,margin),cell=r=>near({x:r.x,y:r.y,w:1,h:1});
  const m=view?{...model,walls:model.walls.filter(cell),boundary:model.boundary.filter(cell)}:model;
  const floorAt=(kind,r)=>{if(near(r)){drawMaterialFloor(ctx,kind,r,view);drawOptionalFloorTexture(ctx,kind,r);}};
  drawGround(ctx,m);drawExteriorMaterial(ctx,m,view);
  floorAt('hall',m.env);
  for(const r of m.rooms)floorAt(r.kind,r);
  for(const s of m.layout.structures??[])if(!publicSpaceArtKind(s.blueprintId))floorAt('workshop',s.footprint);
  const furn=m.layout.furniture.filter(near);
  const paintFurniture=f=>{
    if(drawFurnitureSprite(ctx,f))return;
    const box=furnitureArtBox(f,T),sx=box.w/(f.w*T),sy=box.h/(f.h*T);
    ctx.save();ctx.translate(box.x-f.x*T*sx,box.y-f.y*T*sy);ctx.scale(sx,sy);
    paint(ctx,m,f,lod,tankLevel);finishFurniture(ctx,f,{lod});ctx.restore();
  };
  for(const f of furn)if(Z[f.kind]===0)paintFurniture(f);
  drawDecor(ctx,m.decor.floor,view);
  drawFloorDepth(ctx,m,furn);
  drawWalls(ctx,m,lod);drawWindows(ctx,m);
  if(includeDoors)drawDoorLeaves(ctx,m,doors,new Map(),0,false,view);
  for(const s of m.layout.structures??[])if(near(s.footprint)&&publicSpaceArtKind(s.blueprintId))drawPublicSpace(ctx,s);
  for(const f of furn)if(Z[f.kind]===undefined)paintFurniture(f);
  for(const f of furn)if(Z[f.kind]===3)paintFurniture(f);
  drawDecor(ctx,m.decor.objects,view);
}

export function roomOf2(m, tx, ty) {
  for (const r of m.rooms) if (tx >= r.x && tx < r.x + r.w && ty >= r.y && ty < r.y + r.h) return r.id;
  const E = m.env; if (tx >= E.x && tx < E.x + E.w && ty >= E.y && ty < E.y + E.h) return "hall";
  return "outside";
}

/** Multiply this transparent shadow mask over the actual scene, including actors. */
export function drawLightMask(ctx,m,dl,litRooms,fx=true,overlay=false){
  const w=m.layout.width*T,h=m.layout.height*T;
  ctx.fillStyle=overlay?rgba(dl.dark>0?[34,48,83]:dl.tint,dl.dark+.14*dl.warm):rgba(shadowGrade(dl),1);ctx.fillRect(0,0,w,h);
  if(fx)drawSunShadows(ctx,m,dl);
  if(dl.dark<=0)return;
  ctx.globalCompositeOperation='destination-out';
  for(const r of m.rooms)if(litRooms.has(r.id)){
    ctx.fillStyle=`rgba(0,0,0,${dl.dark*.42})`;ctx.fillRect((r.x+1)*T,(r.y+1)*T,(r.w-2)*T,(r.h-2)*T);
  }
  if(fx&&dl.lamps)carveLampCones(ctx,m,litRooms,dl);
  ctx.globalCompositeOperation='source-over';
}
/** Add this transparent surface after the grade. Sources come from the same placed fixtures. */
export function drawLightSources(ctx,m,dl,litRooms){
  if(dl.sun.len>0)drawWindowSunlight(ctx,m,dl);
  if(dl.lamps){
    glowLampCones(ctx,m,litRooms,dl);
    for(const w of m.layout.windows)if(litRooms.has(w.room)){
      const h=w.side==='n'||w.side==='s';ctx.fillStyle=rgba([255,194,112],dl.dark*.49);
      ctx.fillRect(w.x*T+(h?1:3.8),w.y*T+(h?3.8:1),h?w.w*T-2:2.4,h?2.4:w.w*T-2);
    }
  }
}
// Compatibility for callers that composite a single transparent light layer themselves.
export function drawLighting2(ctx,m,{simMinute,litRooms=new Set(),fx=true}){
  const dl=daylight(simMinute);
  drawLightMask(ctx,m,dl,litRooms,fx,true);
  if(fx)drawLightSources(ctx,m,dl,litRooms);
  return dl;
}
