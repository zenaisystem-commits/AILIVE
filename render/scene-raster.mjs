/** A bounded world overview plus viewport-only source-detail tiles. All rectangles use world tiles. */
const TILE_PIXELS=1024, BLEED=2, MAX_TILES=12;
export function overviewDensity(layout,wanted=30){
  return Math.min(wanted,4096/layout.width,4096/layout.height,Math.sqrt(3_300_000/(layout.width*layout.height)));
}
export function rasterDensity(zoom,screenPixels){
  if(zoom>=2.5||screenPixels>=49)return 80;
  return zoom>=1.6||screenPixels>=32?50:30;
}
export function visibleTiles(layout,view,density){
  const x0=Math.max(0,Math.floor(view.x*density/TILE_PIXELS)),y0=Math.max(0,Math.floor(view.y*density/TILE_PIXELS));
  const x1=Math.min(Math.ceil(layout.width*density/TILE_PIXELS),Math.ceil((view.x+view.w)*density/TILE_PIXELS));
  const y1=Math.min(Math.ceil(layout.height*density/TILE_PIXELS),Math.ceil((view.y+view.h)*density/TILE_PIXELS));
  const cx=(view.x+view.w/2)*density/TILE_PIXELS,cy=(view.y+view.h/2)*density/TILE_PIXELS;
  const list=[];
  for(let row=y0;row<y1;row++)for(let col=x0;col<x1;col++){
    const x=col*TILE_PIXELS,y=row*TILE_PIXELS;
    list.push({key:`${density}/${col}/${row}`,density,x,y,w:Math.min(TILE_PIXELS,Math.ceil(layout.width*density)-x),
      h:Math.min(TILE_PIXELS,Math.ceil(layout.height*density)-y),distance:(col+.5-cx)**2+(row+.5-cy)**2});
  }
  return list.sort((a,b)=>a.distance-b.distance).slice(0,MAX_TILES);
}
export function createSceneRaster({makeCanvas,paint,schedule,cancel,onReady}){
  const cache=new Map();
  let desired=[],job=null,layout=null;
  function reset(next){
    if(job!==null)cancel(job);
    job=null;desired=[];layout=next;
    for(const tile of cache.values()){tile.width=1;tile.height=1;}
    cache.clear();
  }
  function queue(){
    if(job!==null||!desired.some(t=>!cache.has(t.key)))return;
    job=schedule(()=>{
      job=null;
      const tile=desired.find(t=>!cache.has(t.key));if(!tile)return;
      while(cache.size>=MAX_TILES){
        const key=[...cache.keys()].find(k=>!desired.some(t=>t.key===k));
        if(key===undefined)return;
        const old=cache.get(key);old.width=1;old.height=1;cache.delete(key);
      }
      const c=makeCanvas(),s=tile.density;
      c.width=tile.w+2*BLEED;c.height=tile.h+2*BLEED;
      const ctx=c.getContext('2d');ctx.setTransform(s/10,0,0,s/10,BLEED-tile.x,BLEED-tile.y);
      paint(ctx,{x:(tile.x-BLEED)/s,y:(tile.y-BLEED)/s,w:c.width/s,h:c.height/s});
      cache.set(tile.key,c);onReady();queue();
    });
  }
  function draw(ctx,{base,tx,ty,w,h,zoom,dpr}){
    const density=rasterDensity(zoom,base*dpr);
    desired=density<=30?[]:visibleTiles(layout,{x:-tx/base,y:-ty/base,w:w/base,h:h/base},density);
    for(const t of desired){
      const c=cache.get(t.key);if(!c)continue;
      cache.delete(t.key);cache.set(t.key,c);
      // Sample the bleed on both sides with a shared clip, preventing hairline seams at fractional zoom.
      const k=base/t.density,x=tx+t.x*k,y=ty+t.y*k;
      ctx.save();ctx.beginPath();ctx.rect(x,y,t.w*k,t.h*k);ctx.clip();
      ctx.drawImage(c,x-BLEED*k,y-BLEED*k,c.width*k,c.height*k);ctx.restore();
    }
    queue();
  }
  return {reset,draw,get size(){return cache.size;}};
}
