import {spriteImage} from './sprite-assets.mjs';

const PERIOD=16;
function cellHash(x,y,salt){
  let n=Math.imul(x+salt,374761393)+Math.imul(y,668265263);
  n=Math.imul(n^(n>>>13),1274126177);return ((n^(n>>>16))>>>0)/4294967296;
}
function noise(x,y,period,seed){
  const ix=Math.floor(x),iy=Math.floor(y);
  let u=x-ix,v=y-iy;u=u*u*(3-2*u);v=v*v*(3-2*v);
  const sample=(dx,dy)=>cellHash((ix+dx)%period,(iy+dy)%period,seed);
  return (sample(0,0)*(1-u)+sample(1,0)*u)*(1-v)+(sample(0,1)*(1-u)+sample(1,1)*u)*v;
}
let lawnTile;
function lawnPattern(ctx){
  if(!lawnTile){
    const side=384;
    lawnTile=document.createElement('canvas');lawnTile.width=lawnTile.height=side;
    const tile=lawnTile.getContext('2d'),pixels=tile.createImageData(side,side);
    for(let y=0;y<side;y++)for(let x=0;x<side;x++){
      const broad=noise(x*5/side,y*5/side,5,71)-.5,small=noise(x*54/side,y*54/side,54,123)-.5;
      const grain=cellHash(x,y,919)-.5;
      const tone=broad*31+small*15+grain*9,i=(y*side+x)*4;
      pixels.data[i]=73+tone*1.13;pixels.data[i+1]=89+tone;pixels.data[i+2]=52+tone*.54;pixels.data[i+3]=255;
    }
    tile.putImageData(pixels,0,0);
  }
  const pattern=ctx.createPattern(lawnTile,'repeat');
  pattern.setTransform(new DOMMatrix().scale(PERIOD*10/lawnTile.width));return pattern;
}
function pathToWell(ctx,m,front){
  const well=m.layout.furniture.find(f=>f.kind==='well');if(!well)return;
  const station=m.layout.waterStations?.well,start={x:(front.x+.5)*10,y:(front.y+2.2)*10};
  const wx=well.x+well.w/2,wy=well.y+well.h/2;
  const ax=(station?.x??well.x+well.w)+.5-wx,ay=(station?.y??well.y+well.h*.5)+.5-wy;
  const norm=Math.hypot(ax,ay)||1;
  const end={x:(wx+ax/norm*well.w*.42)*10,y:(wy+ay/norm*well.h*.42)*10};
  const span=Math.hypot(end.x-start.x,end.y-start.y);
  const point=t=>{
    const u=1-t;
    return {x:u*u*u*start.x+3*u*u*t*start.x+3*u*t*t*(start.x+end.x)*.50+t*t*t*end.x,
      y:u*u*u*start.y+3*u*u*t*(start.y+15)+3*u*t*t*(end.y+6)+t*t*t*end.y};
  };
  const cross=t=>{
    const a=point(Math.max(0,t-.004)),b=point(Math.min(1,t+.004)),norm=Math.hypot(b.x-a.x,b.y-a.y)||1;
    return {x:(a.y-b.y)/norm,y:(b.x-a.x)/norm};
  };
  const steps=Math.max(18,Math.ceil(span/2));
  const slices=Array.from({length:steps+1},(_,i)=>{
    const t=i/steps,p=point(t),n=cross(t),width=2.7+1.05*Math.sin(4*t+.3)+.8*(1-t);
    return {p,n,left:width*(.83+.36*cellHash(i,3,173)),right:width*(.83+.38*cellHash(i,8,83))};
  });
  ctx.save();
  for(const [scale,color] of [[1.67,'rgba(135,123,80,.21)'],[1.35,'rgba(155,135,94,.36)'],[1,'rgba(177,151,110,.64)']]){
    ctx.fillStyle=color;ctx.beginPath();
    slices.forEach(({p,n,left},i)=>{const x=p.x+n.x*left*scale,y=p.y+n.y*left*scale;if(i)ctx.lineTo(x,y);else ctx.moveTo(x,y);});
    for(const {p,n,right} of slices.toReversed())ctx.lineTo(p.x-n.x*right*scale,p.y-n.y*right*scale);
    ctx.closePath();ctx.fill();
  }
  const sand=['rgba(89,80,49,.35)','rgba(221,200,150,.41)','rgba(123,111,73,.45)'];
  for(let i=0;i<steps*12;i++){
    const t=cellHash(i,3,87),p=point(t),n=cross(t),s=slices[Math.floor(t*steps)],offset=(cellHash(i,17,79)*2-1)*s.left*1.5;
    ctx.fillStyle=sand[i%3];ctx.fillRect(p.x+n.x*offset,p.y+n.y*offset,.18+.55*cellHash(i,23,11),.17+.27*t);
  }
  ctx.restore();
}
export function drawExteriorMaterial(ctx,m,view){
  const {width,height}=m.layout,e=m.env;
  const left=Math.max(1,Math.floor(view?.x??0)),top=Math.max(1,Math.floor(view?.y??0));
  const right=Math.min(width-1,Math.ceil(view?view.x+view.w:width)),bottom=Math.min(height-1,Math.ceil(view?view.y+view.h:height));
  if(right<=left||bottom<=top||left>=e.x&&right<=e.x+e.w&&top>=e.y&&bottom<=e.y+e.h)return;
  ctx.save();ctx.beginPath();ctx.rect(10,10,(width-2)*10,(height-2)*10);ctx.rect(e.x*10,e.y*10,e.w*10,e.h*10);ctx.clip('evenodd');
  ctx.fillStyle=lawnPattern(ctx);ctx.fillRect(left*10,top*10,(right-left)*10,(bottom-top)*10);
  ctx.lineCap='round';
  const shades=['#788953','#718454','#536b42','#95a06c'];
  for(let y=top;y<bottom;y++)for(let x=left;x<right;x++){
    if(x>=e.x&&x<e.x+e.w&&y>=e.y&&y<e.y+e.h)continue;
    const density=cellHash(x,y,721);
    const count=density<.25?1:density>.78?5:2;
    for(let i=0;i<count;i++){
      const u=cellHash(x,y,233+i*53),v=cellHash(x,y,19+i*23),px=(x+.14+u*.72)*10,py=(y+.18+.74*v)*10;
      const length=.65+1.6*cellHash(x,y,317+i),lean=v-.35;
      ctx.strokeStyle=shades[Math.floor(u*4)];ctx.lineWidth=.24+.1*v;ctx.beginPath();
      for(const fan of [-1,0,1]){ctx.moveTo(px,py);ctx.quadraticCurveTo(px+fan*.3,py-length*.65,px+fan*.75+lean,py-length*(1-.3*Math.abs(fan)));}
      ctx.stroke();
      if(i===0&&u>.92){ctx.fillStyle=v>.5?'#c8b875':'#d0c8a1';ctx.fillRect(px-.12,py-length-.12,.43,.38);}
    }
  }
  const front=m.layout.doors.find(d=>d.id==='front-door');
  if(front){
    pathToWell(ctx,m,front);
    const center=(front.x+.5)*10,y=(front.y+1)*10,end=(height-1)*10;
    const paving=spriteImage('paving-stone');
    ctx.save();ctx.beginPath();ctx.rect(center-10,y,20,end-y);ctx.clip();
    ctx.fillStyle='#86785e';ctx.fillRect(center-10,y,20,end-y);
    for(let yy=y;yy<end;yy+=20){
      if(paving)ctx.drawImage(paving,center-10,yy,20,20);
      else{ctx.strokeStyle='#655e49';ctx.lineWidth=.5;ctx.strokeRect(center-10,yy,10,10);ctx.strokeRect(center,yy+10,10,10);}
    }
    ctx.restore();
  }
  ctx.restore();
}

/** Deterministic material-only surfaces; no obstacles, items or simulated facts. */
const T=10;
const ramps={private:[174,131,86],vacant:[157,132,98],kitchen:[182,142,96],living:[157,116,77],workshop:[130,98,69],hall:[165,127,86],entrance:[171,162,143],pantry:[151,142,117],bath:[181,192,178],wc:[171,184,169],utility:[151,163,149]};
const random=seed=>()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
const tint=(c,t)=>`rgb(${c.map(v=>Math.max(0,Math.min(255,Math.round(v+t)))).join(',')})`;
export function drawMaterialFloor(ctx,kind,r,view=null){
 const x=r.x*T,y=r.y*T,w=r.w*T,h=r.h*T,c=ramps[kind]??ramps.hall;
 const seed=r.x*773+r.y*337+kind.length*43;
 const left=view?view.x*T:-Infinity,right=view?(view.x+view.w)*T:Infinity;
 const top=view?view.y*T:-Infinity,bottom=view?(view.y+view.h)*T:Infinity;
 ctx.save();ctx.beginPath();ctx.rect(x,y,w,h);ctx.clip();ctx.fillStyle=tint(c,-21);ctx.fillRect(x,y,w,h);
 const tile=['bath','wc','utility','entrance','pantry'].includes(kind);
 if(tile){
  const s=kind==='entrance'?12:kind==='pantry'?10:6.5;
  for(let row=0,yy=y;yy<y+h;yy+=s,row++)for(let xx=x-(row%2&&kind==='entrance'?s/2:0);xx<x+w;xx+=s){
   if(yy+s<top||yy>bottom||xx+s<left||xx>right)continue;
   const rnd=random(seed+row*191+Math.round(xx*32));
   ctx.fillStyle=tint(c,(rnd()-.5)*16);ctx.fillRect(xx+.25,yy+.25,s-.5,s-.5);
   ctx.fillStyle='rgba(249,242,218,.21)';ctx.fillRect(xx+.4,yy+.4,s-.8,.3);
   ctx.fillStyle='rgba(48,59,47,.1)';ctx.fillRect(xx+s-.6,yy+.6,.3,s-.9);
   for(let k=0;k<4;k++){ctx.fillStyle=k%2?'rgba(240,236,208,.09)':'rgba(55,65,48,.055)';ctx.fillRect(xx+rnd()*s,yy+rnd()*s,.3+rnd()*1.2,.25);}
  }
 }else{
  const bh=kind==='workshop'?5.6:4.5;
  for(let row=0,yy=y;yy<y+h;yy+=bh,row++){
   if(yy+bh<top||yy>bottom)continue;
   const length=25+Math.floor(cellHash(row,1,seed)*12),shift=(row%3)*length/3;
   for(let xx=x-shift;xx<x+w;xx+=length){
    if(xx+length<left||xx>right)continue;
    const rnd=random(seed+row*197+Math.round(xx*32));
    ctx.fillStyle=tint(c,(rnd()-.5)*24);ctx.fillRect(xx+.18,yy+.18,length-.36,bh-.36);
    const glow=ctx.createLinearGradient(0,yy,0,yy+bh);glow.addColorStop(0,'rgba(249,225,176,.18)');glow.addColorStop(.45,'rgba(201,150,94,0)');glow.addColorStop(1,'rgba(59,35,20,.13)');ctx.fillStyle=glow;ctx.fillRect(xx+.2,yy+.2,length-.4,bh-.4);
    for(let k=0;k<4;k++){
     const gy=yy+.8+k*.83;ctx.strokeStyle=k%2?'rgba(75,44,24,.13)':'rgba(235,203,150,.17)';ctx.lineWidth=.18;
     ctx.beginPath();ctx.moveTo(xx+.5,gy);ctx.bezierCurveTo(xx+length*.35,gy-.4,xx+length*.7,gy+.6,xx+length-.5,gy);ctx.stroke();
    }
    if(rnd()>.82){ctx.strokeStyle='rgba(71,43,27,.15)';ctx.lineWidth=.22;ctx.beginPath();ctx.ellipse(xx+length*.6,yy+bh*.5,2.1,.48,0,0,Math.PI*2);ctx.stroke();}
   }
  }
 }
 const fall=ctx.createLinearGradient(x,y,x+w*.4,y+h);fall.addColorStop(0,'rgba(255,240,207,.085)');fall.addColorStop(.6,'rgba(76,46,26,0)');fall.addColorStop(1,'rgba(44,33,21,.12)');ctx.fillStyle=fall;ctx.fillRect(x,y,w,h);
 ctx.restore();
}
