/** Presentation-only atmosphere, feedback and readability layer for the world view. */
export const ACTIVITY_COLORS=Object.freeze({WAIT:'#9aa08a',TRAVEL:'#6fa8c9',ACTION:'#e0a84a',WORK:'#c9803f',REST:'#8f86c4',LEISURE:'#7fb46a',PROJECT:'#c4a26a'});
export const CATEGORY_COLORS=Object.freeze({BUILD:'#c9803f',SUPPLY:'#6fa8c9',MARKET:'#e0a84a',SOCIAL:'#d98a9a',ACTIVITY:'#7fb46a',OTHER:'#c9c4b0'});
export const activityColor=activity=>ACTIVITY_COLORS[activity]??'#b9b7a6';

function mulberry(seed){return()=>{seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}

let flora=null,floraKey='';
function ensureFlora(layout){
 const key=`${layout.width}x${layout.height}`;
 if(floraKey===key)return flora;
 const random=mulberry(layout.width*977+layout.height*131),W=layout.width,H=layout.height,M=26;
 flora={trees:[],tufts:[]};
 for(let i=0;i<240;i++){
  const x=-M+random()*(W+2*M),y=-M+random()*(H+2*M);
  const outside=Math.max(-x,x-W,-y,y-H);
  const size=1.5+random()*2.4+(outside>10?1.2:0);
  if(outside<size+.8)continue;
  flora.trees.push({x,y,size,hue:random(),phase:random()*6.28,pine:random()<.28});
 }
 flora.trees.sort((a,b)=>a.y-b.y);
 for(let i=0;i<420;i++){
  const x=-M+random()*(W+2*M),y=-M+random()*(H+2*M);
  if(x>-.5&&x<W+.5&&y>-.5&&y<H+.5)continue;
  flora.tufts.push({x,y,r:.25+random()*.9,tone:random()});
 }
 floraKey=key;return flora;
}

let grain=null;
function grainPattern(ctx){
 if(grain)return grain;
 const tile=document.createElement('canvas');tile.width=tile.height=160;
 const g=tile.getContext('2d'),image=g.createImageData(160,160),random=mulberry(99);
 for(let i=0;i<image.data.length;i+=4){const v=128+(random()-.5)*110;image.data[i]=image.data[i+1]=image.data[i+2]=v;image.data[i+3]=255;}
 g.putImageData(image,0,0);grain=ctx.createPattern(tile,'repeat');return grain;
}

const SEASON_SKY=Object.freeze({
 SPRING:['#28462c','#1f3824','#172b1c'],
 SUMMER:['#27402b','#1f3524','#182a1d'],
 AUTUMN:['#353c26','#2b311e','#202518'],
 WINTER:['#283738','#1f2d2e','#172224']
});
const SEASON_GROUND=Object.freeze({SPRING:'#2e4f33',SUMMER:'#2c4a31',AUTUMN:'#3d472c',WINTER:'#334443'});

/** Terrain, meadow detail and woodland around the playable map so it never floats in a void. */
export function drawBackdrop(ctx,{w,h,base,tx,ty,layout,now,daylight,motion,weather}){
 const season=weather?.season??'SUMMER';
 const stops=SEASON_SKY[season]??SEASON_SKY.SUMMER;
 const sky=ctx.createLinearGradient(0,0,w,h);
 sky.addColorStop(0,stops[0]);sky.addColorStop(.55,stops[1]);sky.addColorStop(1,stops[2]);
 ctx.fillStyle=sky;ctx.fillRect(0,0,w,h);
 const f=ensureFlora(layout);
 for(const t of f.tufts){
  const x=tx+t.x*base,y=ty+t.y*base;
  if(x<-40||y<-40||x>w+40||y>h+40)continue;
  ctx.fillStyle=season==='WINTER'?(t.tone<.6?'rgba(182,202,208,.18)':'rgba(90,114,112,.26)'):
   season==='AUTUMN'?(t.tone<.5?'rgba(154,132,74,.22)':t.tone<.85?'rgba(98,86,50,.30)':'rgba(204,142,72,.20)'):
   (t.tone<.5?'rgba(96,138,84,.20)':t.tone<.85?'rgba(52,84,52,.34)':'rgba(190,170,96,.16)');
  ctx.beginPath();ctx.ellipse(x,y,t.r*base*1.7,t.r*base,0,0,6.283);ctx.fill();
 }
 const sun=daylight?.sun??{dx:.8,dy:.6};
 const pad=base*8;
 for(const t of f.trees){
  const x=tx+t.x*base,y=ty+t.y*base;
  if(x<-pad||y<-pad||x>w+pad||y>h+pad)continue;
  const r=t.size*base,sway=motion?Math.sin(now/1900+t.phase)*base*.07:0;
  ctx.fillStyle='rgba(8,16,10,.30)';
  ctx.beginPath();ctx.ellipse(x+sun.dx*r*.42,y+sun.dy*r*.42+r*.2,r*1.02,r*.84,0,0,6.283);ctx.fill();
  const a=t.pine?[30,66,48]:
   season==='AUTUMN'?[118+t.hue*48,82+t.hue*28,36+t.hue*14]:
   season==='WINTER'?[58+t.hue*18,78+t.hue*18,74+t.hue*16]:
   season==='SPRING'?[46+t.hue*24,96+t.hue*28,54+t.hue*16]:
   [40+t.hue*22,84+t.hue*26,48+t.hue*12];
  const tone=(k,o=1)=>`rgba(${Math.round(a[0]*k)},${Math.round(a[1]*k)},${Math.round(a[2]*k)},${o})`;
  const lobes=t.pine?5:7;
  ctx.fillStyle=tone(.5);ctx.beginPath();
  for(let i=0;i<lobes;i++){const ang=t.phase+i*6.283/lobes,lx=x+Math.cos(ang)*r*.5+sway*.3,ly=y+Math.sin(ang)*r*.5;ctx.moveTo(lx+r*.62,ly);ctx.arc(lx,ly,r*.62,0,6.283);}
  ctx.fill();
  ctx.fillStyle=tone(.74);ctx.beginPath();
  for(let i=0;i<lobes;i++){const ang=t.phase+.4+i*6.283/lobes,lx=x-r*.08+Math.cos(ang)*r*.36+sway*.7,ly=y-r*.1+Math.sin(ang)*r*.36;ctx.moveTo(lx+r*.46,ly);ctx.arc(lx,ly,r*.46,0,6.283);}
  ctx.fill();
  ctx.fillStyle=tone(1.0);ctx.beginPath();
  for(let i=0;i<4;i++){const ang=t.phase+1.1+i*1.571,lx=x-r*.2+Math.cos(ang)*r*.2+sway,ly=y-r*.22+Math.sin(ang)*r*.2;ctx.moveTo(lx+r*.3,ly);ctx.arc(lx,ly,r*.3,0,6.283);}
  ctx.fill();
  ctx.fillStyle=tone(1.3,.55);ctx.beginPath();ctx.arc(x-r*.34+sway*1.3,y-r*.38,r*.17,0,6.283);ctx.fill();
 }
}

/** Soft drop shadow below the map plate and a feathered meadow edge. */
export function drawMapGround(ctx,{base,tx,ty,mapWidth,mapHeight,weather}){
 const season=weather?.season??'SUMMER';
 ctx.save();
 ctx.shadowColor='rgba(4,10,6,.55)';ctx.shadowBlur=Math.max(18,base*2.4);ctx.shadowOffsetY=base*.5;
 ctx.fillStyle=SEASON_GROUND[season]??'#2c4a31';ctx.fillRect(tx,ty,mapWidth,mapHeight);
 ctx.restore();
}
export function drawMapEdge(ctx,{base,tx,ty,mapWidth,mapHeight}){
 const e=base*1.6,c0='rgba(31,53,36,.92)',c1='rgba(31,53,36,0)';
 const strip=(x0,y0,x1,y1,rx,ry,rw,rh)=>{const g=ctx.createLinearGradient(x0,y0,x1,y1);g.addColorStop(0,c0);g.addColorStop(1,c1);ctx.fillStyle=g;ctx.fillRect(rx,ry,rw,rh);};
 strip(tx,0,tx+e,0,tx-1,ty-1,e+1,mapHeight+2);
 strip(tx+mapWidth,0,tx+mapWidth-e,0,tx+mapWidth-e,ty-1,e+1,mapHeight+2);
 strip(0,ty,0,ty+e,tx-1,ty-1,mapWidth+2,e+1);
 strip(0,ty+mapHeight,0,ty+mapHeight-e,tx-1,ty+mapHeight-e,mapWidth+2,e+1);
}

/** Drifting cloud shadows, warm sun wash and vignette. */
export function drawAtmosphere(ctx,{w,h,now,daylight,motion}){
 const dark=daylight?.dark??0;
 if(dark<.3){
  ctx.save();ctx.globalAlpha=(.3-dark)/.3;
  const drift=motion?now/1000:0;
  for(let i=0;i<4;i++){
   const span=w+900,x=((drift*(9+i*3)+i*span/4)%span)-450,y=h*(.16+.24*i)+Math.sin(drift/9+i)*24,r=260+i*70;
   const g=ctx.createRadialGradient(x,y,r*.15,x,y,r);
   g.addColorStop(0,'rgba(10,22,18,.13)');g.addColorStop(1,'rgba(10,22,18,0)');
   ctx.fillStyle=g;ctx.beginPath();ctx.ellipse(x,y,r*1.5,r*.72,0,0,6.283);ctx.fill();
  }
  const warm=.05+(daylight?.warm??0)*.11;
  const sx=(daylight?.sun?.dx??.5)>0?0:w,g=ctx.createRadialGradient(sx,0,0,sx,0,Math.hypot(w,h)*.95);
  g.addColorStop(0,`rgba(255,214,150,${warm})`);g.addColorStop(1,'rgba(255,214,150,0)');
  ctx.globalCompositeOperation='screen';ctx.fillStyle=g;ctx.fillRect(0,0,w,h);
  ctx.restore();
 }
 ctx.save();ctx.globalAlpha=.07;ctx.globalCompositeOperation='overlay';ctx.fillStyle=grainPattern(ctx);ctx.fillRect(0,0,w,h);ctx.restore();
 const v=ctx.createRadialGradient(w/2,h/2,Math.min(w,h)*.42,w/2,h/2,Math.hypot(w,h)*.62);
 v.addColorStop(0,'rgba(6,10,7,0)');v.addColorStop(1,`rgba(6,10,7,${.46+dark*.25})`);
 ctx.fillStyle=v;ctx.fillRect(0,0,w,h);
}

export function drawContactShadow(ctx,cx,cy,base,daylight){
 const sun=daylight.sun,length=Math.min(2.4,sun.len),foot=cy+base*.24;
 ctx.save();ctx.translate(cx+sun.dx*base*.16,foot+sun.dy*base*.08);
 ctx.rotate(Math.atan2(sun.dy,sun.dx));ctx.scale(base*(.58+.20*length),base*.32);
 const penumbra=ctx.createRadialGradient(0,0,.04,0,0,1);
 penumbra.addColorStop(0,'rgba(25,26,31,.42)');penumbra.addColorStop(.52,'rgba(23,25,31,.22)');penumbra.addColorStop(1,'rgba(23,25,31,0)');
 ctx.fillStyle=penumbra;ctx.fillRect(-1,-1,2,2);ctx.restore();
}
export function drawPersonDot(ctx,cx,cy,base,color){
 ctx.save();ctx.beginPath();ctx.arc(cx,cy+base*.69,2.15,0,Math.PI*2);
 ctx.fillStyle=color;ctx.fill();ctx.lineWidth=1;ctx.strokeStyle='#28251f';ctx.stroke();ctx.restore();
}

/** Animated ground ring: amber for the selection, pale for hover, blue for followed. */
export function drawGroundRing(ctx,cx,cy,base,{now,kind='selected',motion=true}){
 const color=kind==='hover'?'rgba(240,236,220,.75)':kind==='follow'?'#8fc3dc':'#f0c275';
 const pulse=motion&&kind!=='hover'?(Math.sin(now/420)+1)/2:0.5;
 const rx=base*(.66+pulse*.07),ry=rx*.46,y=cy+base*.26;
 ctx.save();
 if(kind!=='hover'){
  const g=ctx.createRadialGradient(cx,y,0,cx,y,rx*1.9);
  g.addColorStop(0,'rgba(240,194,117,.30)');g.addColorStop(1,'rgba(240,194,117,0)');
  ctx.fillStyle=g;ctx.beginPath();ctx.ellipse(cx,y,rx*1.9,ry*1.9,0,0,6.283);ctx.fill();
 }
 ctx.lineWidth=Math.max(1.5,base*.09);ctx.strokeStyle=color;
 if(kind==='selected'){ctx.setLineDash([base*.34,base*.2]);ctx.lineDashOffset=motion?-now/60:0;}
 ctx.beginPath();ctx.ellipse(cx,y,rx,ry,0,0,6.283);ctx.stroke();
 ctx.restore();
}

/** Name plate with an activity-coloured state dot. Returns nothing; purely visual. */
export function drawNamePlate(ctx,{cx,cy,base,name,activity,selected,hovered,guest=false,placed=null}){
 const size=Math.max(10.5,Math.min(14,base*.55+4)),label=String(name??'').split(' ')[0];
 ctx.save();
 ctx.font=`600 ${size}px "Instrument Sans",system-ui,sans-serif`;
 const textW=ctx.measureText(label).width,dot=size*.34,w=textW+dot*2+size*1.25,h=size+7;
 const x=cx-w/2;let y=cy+base*.62;
 if(placed){for(let guard=0;guard<6;guard++){const hit=placed.find(r=>x<r.x+r.w+2&&x+w+2>r.x&&y<r.y+r.h+1&&y+h+1>r.y);if(!hit)break;y=hit.y+hit.h+2;}placed.push({x,y,w,h});}
 ctx.shadowColor='rgba(0,0,0,.4)';ctx.shadowBlur=8;ctx.shadowOffsetY=2;
 ctx.fillStyle=selected?'rgba(46,36,20,.94)':'rgba(17,21,17,.84)';
 ctx.beginPath();ctx.roundRect(x,y,w,h,h/2);ctx.fill();
 ctx.shadowColor='transparent';
 ctx.lineWidth=1;ctx.strokeStyle=selected?'#f0c275':hovered?'rgba(240,236,220,.6)':'rgba(240,236,220,.16)';ctx.stroke();
 ctx.fillStyle=guest?'#e5ba78':activityColor(activity);
 ctx.beginPath();ctx.arc(x+size*.55+dot*.3,y+h/2,dot,0,6.283);ctx.fill();
 ctx.fillStyle=selected?'#ffe9c2':'#f1eee1';ctx.textBaseline='middle';ctx.textAlign='left';
 ctx.fillText(label,x+size*.55+dot*2,y+h/2+.5);
 ctx.restore();
}

/** Small activity glyph floating above the head. */
export function drawActivityGlyph(ctx,{cx,cy,base,activity,now,motion}){
 if(base<9)return;
 const y=cy-base*2.25,t=motion?now/1000:0;
 ctx.save();ctx.fillStyle=activityColor(activity);ctx.strokeStyle=activityColor(activity);ctx.lineWidth=Math.max(1.2,base*.07);ctx.lineCap='round';
 if(activity==='REST'){
  ctx.font=`700 ${Math.max(9,base*.5)}px "JetBrains Mono",monospace`;ctx.textAlign='center';
  for(let i=0;i<2;i++){const p=(t*.5+i*.5)%1;ctx.globalAlpha=1-p;ctx.fillText('z',cx+base*(.25+p*.4),y-p*base*.7);}
 }else if(activity==='WORK'||activity==='PROJECT'||activity==='ACTION'){
  const s=base*.2;ctx.translate(cx,y);ctx.rotate(t*1.6);
  for(let i=0;i<4;i++){ctx.rotate(Math.PI/2);ctx.beginPath();ctx.moveTo(s*.7,0);ctx.lineTo(s*1.5,0);ctx.stroke();}
  ctx.beginPath();ctx.arc(0,0,s*.55,0,6.283);ctx.stroke();
 }else if(activity==='LEISURE'){
  const s=base*.16,b=Math.sin(t*3)*base*.05;ctx.beginPath();ctx.arc(cx-s*.7,y+b,s*.7,0,6.283);ctx.arc(cx+s*.7,y-b,s*.7,0,6.283);ctx.fill();
 }
 ctx.restore();
}

/** Dashed route hint from the selected resident to the journaled local goal. */
export function drawRouteHint(ctx,{from,goal,base,tx,ty,now,motion}){
 if(!goal||!from)return;
 const gx=tx+(goal.x+.5)*base,gy=ty+(goal.y+.5)*base;
 if(Math.hypot(gx-from.cx,gy-from.cy)<base*.9)return;
 ctx.save();
 ctx.strokeStyle='rgba(240,194,117,.7)';ctx.lineWidth=Math.max(1.4,base*.08);ctx.setLineDash([base*.3,base*.3]);ctx.lineDashOffset=motion?-now/45:0;
 ctx.beginPath();ctx.moveTo(from.cx,from.cy+base*.2);ctx.lineTo(gx,gy);ctx.stroke();
 ctx.setLineDash([]);
 const p=motion?(now/900)%1:.5;
 ctx.globalAlpha=1-p;ctx.beginPath();ctx.arc(gx,gy,base*(.25+p*.5),0,6.283);ctx.stroke();
 ctx.globalAlpha=1;ctx.fillStyle='#f0c275';ctx.beginPath();ctx.arc(gx,gy,Math.max(2.5,base*.16),0,6.283);ctx.fill();
 ctx.restore();
}

/** Outline for selected or hovered rooms, furniture and buildings. */
export function drawAreaHighlight(ctx,rect,{base,tx,ty,now,kind='selected',motion=true}){
 const x=tx+rect.x*base,y=ty+rect.y*base,w=rect.w*base,h=rect.h*base,r=Math.min(6,base*.3);
 ctx.save();
 if(kind==='selected'){
  ctx.fillStyle='rgba(240,194,117,.10)';ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fill();
  ctx.strokeStyle='#f0c275';ctx.lineWidth=2;ctx.setLineDash([7,5]);ctx.lineDashOffset=motion?-now/50:0;
  ctx.shadowColor='rgba(240,194,117,.55)';ctx.shadowBlur=12;
 }else{ctx.strokeStyle='rgba(240,236,220,.55)';ctx.lineWidth=1.25;}
 ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.stroke();
 ctx.restore();
}

/** Transient event feedback: expanding ripple plus a floating caption. */
const pulses=[];
export function addPulse({personId=null,tile=null,category='OTHER',text=''}){
 if(personId){const old=pulses.findIndex(p=>p.personId===personId);if(old>=0)pulses.splice(old,1);}
 pulses.push({personId,tile,category,text,at:performance.now()});
 if(pulses.length>24)pulses.shift();
}
export function drawPulses(ctx,{base,tx,ty,now,locate}){
 const life=2600;let alive=false;
 for(let i=pulses.length-1;i>=0;i--){
  const p=pulses[i],age=now-p.at;
  if(age>life){pulses.splice(i,1);continue;}
  const spot=p.personId?locate(p.personId):p.tile?{cx:tx+(p.tile.x+.5)*base,cy:ty+(p.tile.y+.5)*base}:null;
  if(!spot)continue;
  alive=true;
  const t=age/life,color=CATEGORY_COLORS[p.category]??CATEGORY_COLORS.OTHER;
  ctx.save();
  for(let ring=0;ring<2;ring++){
   const rt=Math.min(1,Math.max(0,t*1.7-ring*.28));if(rt<=0||rt>=1)continue;
   ctx.globalAlpha=(1-rt)*.8;ctx.strokeStyle=color;ctx.lineWidth=Math.max(1.5,base*.1);
   ctx.beginPath();ctx.ellipse(spot.cx,spot.cy+base*.26,base*(.5+rt*1.9),base*(.23+rt*.87),0,0,6.283);ctx.stroke();
  }
  if(p.text&&base>=7){
   const size=Math.max(10,Math.min(12.5,base*.5+3));
   ctx.font=`600 ${size}px "Instrument Sans",system-ui,sans-serif`;
   const label=p.text.length>46?p.text.slice(0,45)+'…':p.text,w=ctx.measureText(label).width+16,h=size+8;
   const fade=t<.12?t/.12:t>.7?(1-t)/.3:1,y=spot.cy-base*2.7-t*base*1.1;
   ctx.globalAlpha=Math.max(0,fade);
   ctx.fillStyle='rgba(17,21,17,.9)';ctx.beginPath();ctx.roundRect(spot.cx-w/2,y-h/2,w,h,h/2);ctx.fill();
   ctx.strokeStyle=color;ctx.lineWidth=1;ctx.stroke();
   ctx.fillStyle='#f1eee1';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(label,spot.cx,y+.5);
  }
  ctx.restore();
 }
 return alive;
}

/** Slow pollen / firefly motes for a living atmosphere. */
const motes=Array.from({length:26},(_,i)=>({x:(i*97.3)%1,y:(i*61.7)%1,s:.4+((i*37)%10)/10,p:i*1.7}));
export function drawMotes(ctx,{w,h,now,daylight}){
 const dark=daylight?.dark??0,t=now/1000;
 ctx.save();ctx.globalCompositeOperation='lighter';
 for(const m of motes){
  const x=((m.x*w+t*(6+m.s*9)+Math.sin(t*.4+m.p)*30)%(w+40))-20,y=((m.y*h-t*(2+m.s*4)+Math.cos(t*.3+m.p)*22)%(h+40)+h+40)%(h+40)-20;
  const tw=(Math.sin(t*(dark>.3?2.2:.8)+m.p)+1)/2;
  ctx.fillStyle=dark>.3?`rgba(206,226,128,${tw*tw*.42})`:`rgba(255,244,214,${.03+tw*.09})`;
  ctx.beginPath();ctx.arc(x,y,.7+m.s*.7,0,6.283);ctx.fill();
 }
 ctx.restore();
}

/** Build visuals reflect confirmed labour, not elapsed wall time or predicted completion.
 * The component fractions are presentation only; the canonical project is still atomic. */
const progressPart=(p,a,b)=>Math.max(0,Math.min(1,(p-a)/(b-a)));
const STAGE_NAMES={waiting:'Material unterwegs',materials:'Material bereit',foundation:'Fundament',floor:'Boden',frame:'Tragwerk',walls:'Wände / Aufbau',finishing:'Ausbau',handover:'Abschluss'};
export function constructionVisual(project){
 const s=project?.site;
 if(!s||![s.x,s.y,s.w,s.h].every(Number.isSafeInteger)||s.w<=0||s.h<=0||!['ORDERED','MATERIALS_READY','ASSIGNED','WORKING','PAUSED'].includes(project.status))return null;
 const required=project.requiredWorkMinutes,worked=project.workMinutes;
 const p=Number.isFinite(required)&&required>0&&Number.isFinite(worked)?Math.max(0,Math.min(1,worked/required)):0;
 const delivered=project.deliveredAt!=null;
 const progress=delivered?p:0;
 const kind=project.blueprintId==='neighborhood-seating-v1'?'seating':project.blueprintId==='neighborhood-pergola-v1'?'pergola':project.blueprintId==='courtyard-market-stall-v1'?'market':'enclosed';
 const stage=!delivered?'waiting':progress===0?'materials':progress<.14?'foundation':progress<.30?'floor':progress<.55?'frame':progress<.79?'walls':progress<1?'finishing':'handover';
 const parts={foundation:progressPart(progress,0,.14),floor:progressPart(progress,.14,.30),frame:progressPart(progress,.30,.55),walls:progressPart(progress,.55,.79),finish:progressPart(progress,.79,1)};
 return {site:s,progress,delivered,stage,label:STAGE_NAMES[stage],kind,parts,working:project.status==='WORKING'};
}
export function buildingWorker(project,resident,moving){
 const work=project?.site?.workTile,tile=resident?.localTile;
 return !moving&&project?.status==='WORKING'&&project.workerId===resident?.id&&!!work&&!!tile&&work.x===tile.x&&work.y===tile.y&&!resident.localGoal&&!resident.transit;
}
const tileFraction=(fraction,i,n)=>Math.min(1,Math.max(0,fraction*n-i));
function plank(ctx,x,y,w,h,color='#b68b5b'){
 if(w<=0||h<=0)return;
 ctx.fillStyle='#795938';ctx.fillRect(x,y,w,h);ctx.fillStyle=color;ctx.fillRect(x+.025,y+.025,Math.max(0,w-.05),Math.max(0,h-.05));
 ctx.fillStyle='rgba(255,239,192,.35)';ctx.fillRect(x+.03,y+.035,Math.max(0,w-.06),Math.min(.045,h));
}
function drawBuildComponents(ctx,v){
 const {site:s,parts:f,progress:p,kind}=v;
 const width=Math.max(0,s.w-.20),height=Math.max(0,s.h-.20);
 ctx.fillStyle='rgba(110,88,61,.22)';ctx.fillRect(.10,.10,width,height);
 // The base and each plank grow only into their confirmed fractional stage.
 if(f.foundation>0){
  ctx.fillStyle='#867b65';ctx.fillRect(.10,.10,width*f.foundation,height);
  ctx.fillStyle='#b8aa8d';ctx.fillRect(.15,.15,Math.max(0,width*f.foundation-.1),Math.max(0,height-.1));
  ctx.strokeStyle='#9a8b71';ctx.lineWidth=.035;
  for(let x=1;x<width*f.foundation;x++){ctx.beginPath();ctx.moveTo(x,.15);ctx.lineTo(x,s.h-.15);ctx.stroke();}
 }
 if(f.floor>0){
  const n=Math.max(1,Math.ceil(height/.24));
  for(let i=0;i<n;i++){const a=tileFraction(f.floor,i,n);if(a<=0)break;const publicGround=kind==='seating'||kind==='pergola';plank(ctx,.12,.12+i*height/n,Math.max(0,(width-.04)*a),Math.max(.02,height/n-.025),publicGround?(i%3===0?'#c7bda2':'#b4ab92'):(i%3===0?'#c4a276':'#ad865d'));}
 }
 const walls=(s.wallTiles??[]).filter(t=>Number.isSafeInteger(t.x)&&Number.isSafeInteger(t.y)&&t.x>=s.x&&t.x<s.x+s.w&&t.y>=s.y&&t.y<s.y+s.h);
 for(let i=0;i<walls.length;i++){
  const t=walls[i],x=t.x-s.x,y=t.y-s.y,a=tileFraction(f.frame,i,walls.length),b=tileFraction(f.walls,i,walls.length);
  if(a<=0)continue;
  if(kind==='seating'){
   plank(ctx,x+.08,y+.34,.84*a,.14,'#815a3b');
   if(b>0){plank(ctx,x+.08,y+.16,.84*b,.40,'#bc9665');plank(ctx,x+.10,y+.09,.80*b,.12,'#d5ad78');}
  }else if(kind==='pergola'){
   plank(ctx,x+.33,y+.28,.34*a,.46,'#bd925c');
   if(b>0)plank(ctx,x+.29,y+.25,.42*b,.50,'#c7a16c');
  }else{
   plank(ctx,x+.06,y+.40,.88*a,.14,'#956a42');
   plank(ctx,x+.13,y+.12,.12*a,.67,'#dab17b');
   if(a>.5)plank(ctx,x+.73,y+.12,.12,.67,'#d0aa74');
   if(b>0){ctx.fillStyle='rgba(44,33,22,.23)';ctx.fillRect(x+.13,y+.27,.84*b,.71);plank(ctx,x+.10,y+.16,.80*b,.68,'#987248');for(let j=1;j<4;j++){ctx.fillStyle='#6f5137';ctx.fillRect(x+.10,y+.16+j*.16,.80*b,.025);}ctx.fillStyle='#d8b98c';ctx.fillRect(x+.10,y+.16,.80*b,.10);}
  }
 }
 if(f.finish>0){
  const a=f.finish;
  if(kind==='pergola'){
   // Open shelter: beams/slats, never a solid roof that hides the cutaway.
   const n=Math.max(1,s.w*2);for(let i=0;i<n;i++){const b=tileFraction(a,i,n);if(!b)break;plank(ctx,.35+i*(s.w-.7)/n,.40,.12,(s.h-.8)*b,'#d3b17e');}
  }else if(kind==='seating'){
   // Seat surface and end trim; keep the walkable middle clear.
   for(let i=0;i<walls.length;i++){const b=tileFraction(a,i,walls.length);if(b)plank(ctx,walls[i].x-s.x+.12,walls[i].y-s.y+.13,.76*b,.11,'#e3bd83');}
  }else{
   for(let i=0;i<walls.length;i++){const b=tileFraction(a,i,walls.length);if(!b)break;plank(ctx,walls[i].x-s.x+.08,walls[i].y-s.y+.12,.84*b,.14,'#e1c49b');}
   const d=s.doorTile;if(d&&d.x>=s.x&&d.x<s.x+s.w&&d.y>=s.y&&d.y<s.y+s.h){plank(ctx,d.x-s.x+.08,d.y-s.y+.72,.84*a,.10,'#bfa784');}
   if(kind==='market'&&s.storageTile){const x=s.storageTile.x-s.x,y=s.storageTile.y-s.y;if(x>=0&&y>=0&&x<s.w&&y<s.h)plank(ctx,x+.13,y+.25,.74*a,.42,'#bc9469');}
  }
 }
 // Delivered materials remain visible until used. This is not an inventory count.
 if(p<.92){const count=Math.max(1,Math.ceil((1-p)*5));for(let i=0;i<count;i++)plank(ctx,.22,.22+i*.13,Math.min(1.10,width-.20),.11,i%2?'#d0ad78':'#b58c58');}
}
export function drawConstructionProgress(ctx,project,{base,tx,ty,now=0,motion=true,activeWorker=false}){
 const v=constructionVisual(project);if(!v)return;
 const {site:s,progress:p}=v,x=tx+s.x*base,y=ty+s.y*base,w=s.w*base,h=s.h*base;
 ctx.save();ctx.translate(x,y);ctx.scale(base,base);
 if(v.delivered)drawBuildComponents(ctx,v);
 else{
  ctx.strokeStyle='rgba(233,208,157,.7)';ctx.lineWidth=.055;
  for(const [cx,cy] of [[.16,.16],[s.w-.16,.16],[.16,s.h-.16],[s.w-.16,s.h-.16]]){ctx.beginPath();ctx.moveTo(cx-.09,cy);ctx.lineTo(cx+.09,cy);ctx.moveTo(cx,cy-.09);ctx.lineTo(cx,cy+.09);ctx.stroke();}
 }
 // Local dust at the work point only while a verified worker is active.
 if(v.working&&activeWorker&&motion&&base>=9&&s.workTile){
  const wx=s.workTile.x-s.x+.5,wy=s.workTile.y-s.y+.16;
  for(let i=0;i<4;i++){const t=((now/850+i*.25)%1);ctx.globalAlpha=(1-t)*.35;ctx.fillStyle='#e7cf9d';ctx.beginPath();ctx.arc(wx+Math.sin(i*2.4)*t*.38,wy-t*.45,.035+t*.055,0,Math.PI*2);ctx.fill();}ctx.globalAlpha=1;
 }
 ctx.restore();
 if(base>=5){
  const barY=y+h+Math.max(3,base*.18),barH=Math.max(3,base*.14);
  ctx.save();ctx.fillStyle='rgba(24,25,20,.86)';ctx.fillRect(x,barY,w,barH);ctx.fillStyle=project.status==='PAUSED'?'#bba689':'#f0c275';ctx.fillRect(x,barY,w*p,barH);
  if(base>=10){const label=`${project.status==='PAUSED'?'Pause · ':''}${v.label} · ${Math.floor(p*100)} %`;ctx.font=`600 ${Math.min(12,Math.max(9,base*.55))}px system-ui`;ctx.textAlign='center';ctx.textBaseline='top';ctx.strokeStyle='#23241d';ctx.lineWidth=3;ctx.strokeText(label,x+w/2,barY+barH+2);ctx.fillStyle='#fff1d8';ctx.fillText(label,x+w/2,barY+barH+2);}
  ctx.restore();
 }
}


/** Pure presentation overlay for tile traffic density and blocked bottlenecks. */
export function drawMovementHeatmap(ctx, heatmap, {base, tx, ty}){
 if(!heatmap||!Array.isArray(heatmap.tiles)||!heatmap.tiles.length||!(base>0))return;
 const maxV=Math.max(1,heatmap.maxVisits||0),maxB=Math.max(1,heatmap.maxBlocked||0);
 ctx.save();
 for(const cell of heatmap.tiles){
  const x=tx+cell.x*base,y=ty+cell.y*base;
  if(cell.visits>0){
   const alpha=Math.min(0.55,0.10+(cell.visits/maxV)*0.42);
   ctx.fillStyle=`rgba(15,118,110,${alpha.toFixed(3)})`;
   ctx.fillRect(x,y,base,base);
  }
  if(cell.blocked>0){
   const alpha=Math.min(0.85,0.28+(cell.blocked/maxB)*0.52);
   ctx.strokeStyle=`rgba(217,119,6,${alpha.toFixed(3)})`;
   ctx.lineWidth=Math.max(1.2,base*0.12);
   ctx.strokeRect(x+ctx.lineWidth/2,y+ctx.lineWidth/2,Math.max(1,base-ctx.lineWidth),Math.max(1,base-ctx.lineWidth));
  }
 }
 ctx.restore();
}


/** Pure presentation overlay for deterministic weather atmosphere (rain, storm, cold tint). */
export function drawWeatherAtmosphere(ctx, weather, {w, h, now = 0, motion = true} = {}){
 if(!weather||weather.weather==='CLEAR'||!(w>0)||!(h>0))return;
 ctx.save();
 if(weather.lightTint){
  ctx.fillStyle=weather.lightTint;
  ctx.fillRect(0,0,w,h);
 }
 if(weather.weather==='RAIN'||weather.weather==='STORM'){
  const count=weather.weather==='STORM'?64:36;
  const speed=motion?(weather.weather==='STORM'?0.55:0.32):0;
  const drift=weather.weather==='STORM'?14:6;
  ctx.strokeStyle=weather.weather==='STORM'?'rgba(203,213,225,0.34)':'rgba(186,230,253,0.28)';
  ctx.lineWidth=weather.weather==='STORM'?1.35:1;
  ctx.beginPath();
  for(let i=0;i<count;i++){
   const px=((i*97.3+(now*speed*0.4))%(w+40))-20;
   const py=((i*61.7+(now*speed))%(h+30))-15;
   ctx.moveTo(px,py);
   ctx.lineTo(px-drift,py+16);
  }
  ctx.stroke();
 }else if(weather.weather==='COLD_SNAP'){
  const speed=motion?0.06:0;
  ctx.fillStyle='rgba(226,232,240,0.42)';
  for(let i=0;i<42;i++){
   const px=((i*83.7+Math.sin(now/1200+i)*18+(now*speed*0.3))%(w+30))-15;
   const py=((i*53.1+(now*speed))%(h+30))-15;
   ctx.beginPath();
   ctx.arc(px,py,1.2+(i%3)*0.55,0,Math.PI*2);
   ctx.fill();
  }
 }
 ctx.restore();
}


/** Speech bubble rendered above actively conversing speakers (within recent sim minutes). */
export function drawSpeechBubble(ctx,{cx,cy,base,text}){
 if(!text||base<7)return;
 const raw=String(text).trim();
 if(!raw)return;
 const label=raw.length>38?raw.slice(0,37)+'…':raw;
 const size=Math.max(9.5,Math.min(12.5,base*.48+3));
 ctx.save();
 ctx.font=`500 ${size}px "Instrument Sans",system-ui,sans-serif`;
 const padX=9,padY=5,tw=ctx.measureText(label).width,bw=tw+padX*2,bh=size+padY*2;
 const bx=cx-bw/2,by=cy-base*2.35-bh;
 ctx.shadowColor='rgba(0,0,0,.38)';ctx.shadowBlur=8;ctx.shadowOffsetY=2;
 ctx.fillStyle='rgba(247,241,226,.96)';
 ctx.beginPath();ctx.roundRect(bx,by,bw,bh,8);ctx.fill();
 ctx.shadowColor='transparent';
 ctx.strokeStyle='rgba(88,72,46,.55)';ctx.lineWidth=1;ctx.stroke();
 ctx.beginPath();ctx.moveTo(cx-4,by+bh-1);ctx.lineTo(cx+4,by+bh-1);ctx.lineTo(cx,by+bh+5);ctx.closePath();
 ctx.fillStyle='rgba(247,241,226,.96)';ctx.fill();
 ctx.fillStyle='#1f231e';ctx.textAlign='center';ctx.textBaseline='middle';
 ctx.fillText(label,cx,by+bh/2+.5);
 ctx.restore();
}

/** Compact urgent-state icon above the resident dot when critical hunger/fatigue occurs. */
export function drawStatusBadge(ctx,{cx,cy,base,kind}){
 if(!kind||base<6)return;
 const r=Math.max(4.5,Math.min(7.5,base*.28)),x=cx+base*.56,y=cy-base*1.55;
 ctx.save();
 ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);
 ctx.fillStyle=kind==='hunger'?'#d05c4c':kind==='energy'?'#8b7bd4':'#e09f3e';
 ctx.fill();
 ctx.lineWidth=1.2;ctx.strokeStyle='#151814';ctx.stroke();
 ctx.fillStyle='#fff9ef';ctx.font=`700 ${Math.max(7,r*1.25)}px "JetBrains Mono",monospace`;
 ctx.textAlign='center';ctx.textBaseline='middle';
 ctx.fillText(kind==='hunger'?'!':kind==='energy'?'z':'⚙',x,y+.5);
 ctx.restore();
}

/** Tangible bread & apple stacks drawn on open market counters reflecting real stall stock. */
export function drawMarketGoods(ctx,{tx,ty,base,structure,stand}){
 if(!stand||!structure?.footprint||base<6)return;
 const bread=Number.isFinite(stand.stock?.bread)?stand.stock.bread:0;
 const apple=Number.isFinite(stand.stock?.apple)?stand.stock.apple:0;
 if(bread<=0&&apple<=0)return;
 const {x,y}=structure.footprint;
 const ox=tx+(x+1.35)*base,oy=ty+(y+1.85)*base;
 ctx.save();
 for(let i=0;i<Math.min(6,bread);i++){
  ctx.fillStyle='#d8a862';ctx.strokeStyle='#6e4921';ctx.lineWidth=Math.max(.8,base*.04);
  ctx.beginPath();ctx.ellipse(ox+i*base*.24,oy,base*.13,base*.08,0,0,Math.PI*2);ctx.fill();ctx.stroke();
 }
 for(let i=0;i<Math.min(6,apple);i++){
  ctx.fillStyle='#cf5648';ctx.strokeStyle='#5a1f18';ctx.lineWidth=Math.max(.8,base*.04);
  ctx.beginPath();ctx.arc(ox+i*base*.22,oy+base*.24,base*.09,0,Math.PI*2);ctx.fill();ctx.stroke();
 }
 ctx.restore();
}
