import {pbrImage} from './pbr-skins.mjs';
const T=10,DURATION=180;
export const ambientTime=now=>Math.floor(now*28/1000)*1000/28;
export const lampIntensity=(time,motion)=>motion?1+.03*Math.sin(time*2*Math.PI/500):1;
function value(track,now){
  const t=Math.max(0,Math.min(1,(now-track.at)/DURATION));
  return track.from+(track.to-track.from)*t*t*(3-2*t);
}
export function doorFraction(tracks,id,open,now,motion){
  const to=open?1:0,prev=tracks.get(id);
  if(!prev||!motion){
    if(!prev||prev.from!==to||prev.to!==to)tracks.set(id,{from:to,to,at:now});
    return to;
  }
  if(prev.to!==to)tracks.set(id,{from:value(prev,now),to,at:now});
  return value(tracks.get(id),now);
}
export function drawDoorLeaves(ctx,m,state,tracks,now,motion,view){
  for(const d of m.layout.doors){
    const f=doorFraction(tracks,d.id,state?.[d.id]!==false,now,motion);
    if(view&&(d.x+2<view.x||d.y+2<view.y||d.x-1>view.x+view.w||d.y-1>view.y+view.h))continue;
    const h=[d.x-1,d.x+1].some(x=>m.wallSet.has(`${x},${d.y}`)||m.doorSet.has(`${x},${d.y}`));
    const x=d.x*T,y=d.y*T;
    const threshold=pbrImage(d.id==='front-door'?'door-threshold-open.png':h?'door-threshold-h.png':'door-threshold-v.png');
    if(threshold)ctx.drawImage(threshold,x,y,T,T);
    else{ctx.fillStyle='#aa9475';ctx.fillRect(x+(h?0:3),y+(h?3:0),h?T:4,h?4:T);}
    const front=d.id==='front-door',art=pbrImage(front?'door-entry-closed.png':'door-wood-h-closed.png');
    ctx.save();ctx.translate(x,y);
    if(!h)ctx.transform(0,1,1,0,0,0);
    if(art){
      // Split the authored 96 px plate at its jambs. Only the textured leaf rotates.
      const jamb=front?15:12,span=96-2*jamb,hinge=jamb*T/96;
      ctx.save();ctx.translate(hinge,T/2);ctx.rotate(f*Math.PI/2);
      ctx.drawImage(art,jamb,0,span,96,0,-T/2,span*T/96,T);ctx.restore();
      ctx.drawImage(art,0,0,jamb,96,0,0,hinge,T);
      ctx.drawImage(art,96-jamb,0,jamb,96,T-hinge,0,hinge,T);
    }else{
      ctx.translate(.8,5);ctx.rotate(f*Math.PI/2);
      ctx.fillStyle='rgba(54,39,26,.28)';ctx.fillRect(.45,-.55,8.7,2.6);
      ctx.fillStyle='#644936';ctx.fillRect(0,-1.05,8.9,1.95);
      ctx.fillStyle='#c79e6e';ctx.fillRect(.15,-1,8.6,.52);
      ctx.fillStyle='#d5b87b';ctx.fillRect(7,-1.38,1.05,.64);
    }
    ctx.restore();
  }
}
export function steamSource(world,actor){
  const pose=world.animation?.[actor.id]?.pose,care=world.house?.careOccupants?.[actor.id];
  const layout=world.localLayout, tile=actor.localTile;
  if(!tile||actor.localGoal||actor.transit)return null;
  let fixture;
  if(pose==='care'&&care?.phase==='IN_USE'&&care.kind==='SHOWER'){
    fixture=layout.furniture.find(f=>f.kind==='shower'&&f.room===care.roomId);
  }else if(pose==='cook'){
    const s=world.cookingProgress;
    if(s?.phase!=='COOK'||s.lastAt!==world.simMinute||s.actorId!==actor.id||s.workedMinutes<=0||s.tile?.x!==tile.x||s.tile?.y!==tile.y)return null;
    const room=layout.sharedRooms.find(r=>r.kind==='kitchen'&&tile.x>=r.x&&tile.x<r.x+r.w&&tile.y>=r.y&&tile.y<r.y+r.h);
    if(room)fixture=layout.furniture.find(f=>f.room===room.id&&['stove','counter'].includes(f.kind));
  }
  if(!fixture)return null;
  return {x:Math.min(Math.max(tile.x+.5,fixture.x+.35),fixture.x+fixture.w-.35),y:fixture.y+fixture.h*.45};
}
export function drawSteam(ctx,p,scene,time){
  const {base,tx,ty}=scene;
  const x=tx+p.x*base,y=ty+p.y*base;
  ctx.save();ctx.lineWidth=Math.max(.7,base*.075);ctx.lineCap='round';
  for(let i=0;i<3;i++){
    const t=(time/1800+i/3)%1,dy=base*t*.9,dx=base*(i-1)*.19;
    ctx.strokeStyle=`rgba(245,242,222,${Math.sin(t*Math.PI)*.40})`;ctx.beginPath();ctx.moveTo(x+dx,y-dy);
    ctx.bezierCurveTo(x+dx+base*.21,y-dy-base*.2,x+dx-base*.16,y-dy-base*.31,x+dx,y-dy-base*.49);ctx.stroke();
  }
  ctx.restore();
}
