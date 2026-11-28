/**
 * DEV82: Interactive chunk-aware Minimap overlay.
 * Shows full settlement bounds, 32x32 chunk grid boundaries, rooms, buildings,
 * active residents, and current camera viewport box. Click jumps camera cleanly.
 */
export const MINIMAP_CHUNK_SIZE = 32;

export function renderMinimap(canvas, { snapshot, selectedId = null, viewportBounds = null } = {}) {
 if (!canvas || !snapshot?.localLayout) return;
 const L = snapshot.localLayout;
 const mw = Math.max(1, L.width || 80), mh = Math.max(1, L.height || 45);
 const ctx = canvas.getContext('2d');
 const cw = canvas.width, ch = canvas.height;
 ctx.clearRect(0, 0, cw, ch);

 // Background plate
 ctx.fillStyle = '#141a15';
 ctx.fillRect(0, 0, cw, ch);

 const sx = cw / mw, sy = ch / mh;

 // Chunk 32x32 grid boundaries
 ctx.strokeStyle = 'rgba(130, 165, 132, 0.25)';
 ctx.lineWidth = 1;
 for (let cx = MINIMAP_CHUNK_SIZE; cx < mw; cx += MINIMAP_CHUNK_SIZE) {
  ctx.beginPath(); ctx.moveTo(cx * sx, 0); ctx.lineTo(cx * sx, ch); ctx.stroke();
 }
 for (let cy = MINIMAP_CHUNK_SIZE; cy < mh; cy += MINIMAP_CHUNK_SIZE) {
  ctx.beginPath(); ctx.moveTo(0, cy * sy); ctx.lineTo(cw, cy * sy); ctx.stroke();
 }

 // Rooms & buildings
 for (const room of L.floors ?? []) {
  ctx.fillStyle = room.access === 'RESIDENT_ONLY' ? 'rgba(110, 128, 108, 0.42)' : 'rgba(155, 145, 112, 0.34)';
  ctx.fillRect(room.x * sx, room.y * sy, Math.max(2, room.w * sx), Math.max(2, room.h * sy));
 }
 for (const st of L.structures ?? []) {
  const f = st.footprint;
  if (!f) continue;
  ctx.fillStyle = 'rgba(214, 152, 78, 0.58)';
  ctx.fillRect(f.x * sx, f.y * sy, Math.max(3, f.w * sx), Math.max(3, f.h * sy));
 }

 // Active residents
 for (const r of snapshot.residents ?? []) {
  if (!r.localTile) continue;
  const rx = (r.localTile.x + 0.5) * sx, ry = (r.localTile.y + 0.5) * sy;
  ctx.beginPath();
  ctx.arc(rx, ry, r.id === selectedId ? 4.2 : 2.8, 0, Math.PI * 2);
  ctx.fillStyle = r.id === selectedId ? '#f0c275' : '#8fd4a4';
  ctx.fill();
  ctx.lineWidth = 1;
  ctx.strokeStyle = '#0f120f';
  ctx.stroke();
 }

 // Camera viewport rect if provided (world tile coordinates)
 if (viewportBounds && Number.isFinite(viewportBounds.w) && viewportBounds.w > 0) {
  ctx.strokeStyle = 'rgba(240, 194, 117, 0.9)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(
   Math.max(1, viewportBounds.x * sx),
   Math.max(1, viewportBounds.y * sy),
   Math.min(cw - 2, viewportBounds.w * sx),
   Math.min(ch - 2, viewportBounds.h * sy)
  );
 }
}
