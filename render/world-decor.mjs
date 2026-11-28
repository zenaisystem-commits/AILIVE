import {DECOR} from './decor-catalog.mjs';
import {spriteImage} from './sprite-assets.mjs';

const T=10;
const contains=(r,x,y)=>x>=r.x&&x<r.x+r.w&&y>=r.y&&y<r.y+r.h;
export const overlaps=(a,b)=>!b||a.x<b.x+b.w&&a.x+a.w>b.x&&a.y<b.y+b.h&&a.y+a.h>b.y;
const bounds=(x,y,w,h)=>({x:x-w/2,y:y-h/2,w,h});

/** Cosmetic anchors are derived afresh from each actual floor plan (also older saves). */
export function planDecor(layout,rooms,wallSet){
  const floor=[],objects=[],lamps=[],blocked=new Set(wallSet);
  for(const d of layout.doors)blocked.add(`${d.x},${d.y}`);
  const free=(x,y)=>!blocked.has(`${Math.floor(x)},${Math.floor(y)}`)&&
    !layout.furniture.some(f=>contains(f,x,y))&&!(layout.structures??[]).some(s=>contains(s.footprint,x,y));
  const add=(list,sprite,x,y,w,h,more={})=>list.push({sprite,...bounds(x,y,w,h),...more});
  function fixture(sprite,room,x,y){
    const light=DECOR[sprite].light,exterior=light.outdoor;
    add(objects,sprite,x,y,exterior ? .82 : 1,exterior?1:1.4);
    lamps.push({x,y,room,...light});
    blocked.add(`${Math.floor(x)},${Math.floor(y)}`);
  }
  for(const r of rooms){
    if(!['private','living','entrance','kitchen'].includes(r.kind))continue;
    const x0=r.x+1.5,x1=r.x+r.w-1.5,y0=r.y+1.5,y1=r.y+r.h-1.5;
    const corners=[[x0,y0],[x1,y0],[x0,y1],[x1,y1],[x0+1,y0],[x1-1,y1]];
    // Place light at the first unused corner, away from door tiles and public furniture.
    const corner=corners.find(([x,y])=>free(x,y));
    if(corner)fixture('lamp-linen',r.id,...corner);
    if(r.kind==='entrance'){
      const center=[r.x+r.w/2,r.y+r.h/2];
      add(floor,'runner-indigo',...center,1.5,Math.min(4,r.h-3),{turn:true});
    }
    if(['entrance','living','kitchen'].includes(r.kind)){
      const spot=corners.toReversed().find(([x,y])=>free(x,y));
      if(spot)add(objects,'planter-fern',...spot,1.3,1.3);
    }
  }
  const hall=layout.points?.find(p=>p.id==='house-hall');
  if(hall){
    for(const dx of [-12,0,12]){
      const x=hall.x+.5+dx,y=hall.y+.5,r=bounds(x,y,4,1.5);
      if(!rooms.some(room=>overlaps(room,r))&&[x-1.8,x,x+1.8].every(px=>free(px,y)))add(floor,'runner-indigo',x,y,r.w,r.h);
    }
  }
  const front=layout.doors.find(d=>d.id==='front-door');
  if(front){
    for(const offset of [-1.9,1.9]){
      const x=front.x+.5+offset,y=front.y+1.8;
      if(y<layout.height-1&&free(x,y))fixture('lantern-copper','outside',x,y);
    }
  }
  for(const f of layout.furniture){
    const center=[f.x+f.w/2,f.y+f.h/2];
    if(f.kind==='rug'&&rooms.some(r=>r.kind==='living'&&r.id===f.room))add(floor,'rug-kilim',...center,f.w*.96,f.h*.96);
    if(f.kind==='gardenbed')add(objects,'raised-bed-rim',...center,f.w*.99,f.h*.99);
    if(f.kind==='tree')add(objects,'maple-crown',...center,Math.max(2.65,f.w),Math.max(2.65,f.h));
  }
  // Only existing adjacent boundary cells receive a fence. Openings survive expansion.
  const bottom=layout.height-1;
  const edge=new Set(layout.obstacles.filter(o=>o.kind==='boundary'&&o.y===bottom).map(o=>o.x));
  for(let x=1;x<layout.width-1;){
    if(!edge.has(x)){x++;continue;}
    const start=x;
    while(x<layout.width-1&&edge.has(x)&&x-start<4)x++;
    add(objects,'fence-oak',(start+x)/2,bottom+.42,x-start,.9);
  }
  return {floor,objects,lamps};
}
export function drawDecor(ctx,entries,view){
  for(const d of entries){
    if(!overlaps(d,view))continue;
    const image=spriteImage(d.sprite),x=d.x*T,y=d.y*T,w=d.w*T,h=d.h*T;
    if(image){
      if(d.turn){ctx.save();ctx.translate(x+w/2,y+h/2);ctx.rotate(Math.PI/2);ctx.drawImage(image,-h/2,-w/2,h,w);ctx.restore();}
      else ctx.drawImage(image,x,y,w,h);
    }else if(d.sprite==='lamp-linen'||d.sprite==='lantern-copper'){
      // A light still has a visible fixture while its PNG loads or if the file is missing.
      ctx.fillStyle='#795d40';ctx.fillRect(x+w*.43,y+h*.42,w*.14,h*.43);
      ctx.fillStyle='#d4b988';ctx.beginPath();ctx.ellipse(x+w*.5,y+h*.4,w*.38,h*.22,0,0,2*Math.PI);ctx.fill();
    }
  }
}
