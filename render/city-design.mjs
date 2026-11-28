/**
 * City studio: deterministic, presentation-only neighborhood design proposals.
 * No promises of built houses, no world mutation, no phantom collisions or NPC behavior.
 * The optional construction adapter must separately validate land rights, materials,
 * approvals, navigation and journal each authorized action before anything is built.
 */
export const CITY_DESIGN_VERSION = 1;
export const CITY_STYLES = Object.freeze(['mixed', 'garden', 'brick', 'modern']);
export const CITY_ROOFS = Object.freeze(['gable', 'hip', 'flat', 'terrace']);
export const CITY_MATERIALS = Object.freeze(['brick', 'plaster', 'timber', 'stone']);
const hash = value => {let h=2166136261;for(const c of String(value))h=Math.imul(h^c.charCodeAt(0),16777619)>>>0;return h;};
const seeded = value => {let n=hash(value);return ()=>((n=(Math.imul(n,1664525)+1013904223)>>>0)/4294967296);};
const between = (r,lo,hi) => lo+Math.floor(r()*(hi-lo+1));
const inside = (p,r) => p.x>=r.x&&p.y>=r.y&&p.x<r.x+r.w&&p.y<r.y+r.h;
const overlap = (a,b) => a.x<b.x+b.w&&a.x+a.w>b.x&&a.y<b.y+b.h&&a.y+a.h>b.y;
const validInt=(n,lo,hi)=>Number.isSafeInteger(n)&&n>=lo&&n<=hi;
const palette = Object.freeze({
 brick:{roof:'#9e5848',side:'#8a6254',wall:'#ba8164',edge:'#684f45'},
 plaster:{roof:'#876b61',side:'#b29f86',wall:'#e0d1b3',edge:'#756b60'},
 timber:{roof:'#776d50',side:'#947e5b',wall:'#c4a780',edge:'#5e5144'},
 stone:{roof:'#596f70',side:'#87908a',wall:'#b6b6a6',edge:'#536062'}
});
const globalRect=(origin,r)=>({x:origin.x+r.x,y:origin.y+r.y,w:r.w,h:r.h});
const polygonFor=(r,shape,rotation)=>{
 const {x,y,w,h}=r;const p=[[x,y],[x+w,y],[x+w,y+h],[x,y+h]];
 if(shape==='rectangle')return p;
 const dx=Math.min(w*.45,Math.max(1,w*.35)),dy=Math.min(h*.45,Math.max(1,h*.34));
 // Concave footprints stay within their owning parcel; no universal box buildings.
 if(shape==='L'){
  const paths=[[[x,y],[x+w,y],[x+w,y+dy],[x+dx,y+dy],[x+dx,y+h],[x,y+h]],
   [[x,y],[x+w,y],[x+w,y+h],[x+w-dx,y+h],[x+w-dx,y+dy],[x,y+dy]],
   [[x,y],[x+w,y],[x+w,y+h],[x,y+h],[x,y+h-dy],[x+w-dx,y+h-dy],[x+w-dx,y]],
   [[x,y],[x+w,y],[x+w,y+h],[x,y+h],[x,y+dy],[x+dx,y+dy],[x+dx,y]]];
  return paths[rotation%4];
 }
 if(shape==='courtyard')return p;
 // Stepped gable: one wing is recessed from the road frontage.
 return rotation%2===0?[[x,y],[x+w*.54,y],[x+w*.54,y+dy*.6],[x+w,y+dy*.6],[x+w,y+h],[x,y+h]]:
  [[x,y],[x+w,y],[x+w,y+h],[x+w*.47,y+h],[x+w*.47,y+h-dy*.6],[x,y+h-dy*.6]];
};
function partition(area,r,min=8,lanes=[]){
 const result=[area],done=[];
 while(result.length){
  const part=result.shift();const horizontal=part.h>part.w*1.26 ? true:part.w>part.h*1.26 ? false:r()>.55;
  const size=horizontal?part.h:part.w;
  if(size<min*2+2||r()<.18){done.push(part);continue;}
  const gap=between(r,1,2),pivot=between(r,min,size-min-gap);
  if(horizontal){
   result.push({x:part.x,y:part.y,w:part.w,h:pivot},{x:part.x,y:part.y+pivot+gap,w:part.w,h:size-pivot-gap});
   lanes.push({x:part.x,y:part.y+pivot,w:part.w,h:gap,kind:'lane'});
  }else{
   result.push({x:part.x,y:part.y,w:pivot,h:part.h},{x:part.x+pivot+gap,y:part.y,w:size-pivot-gap,h:part.h});
   lanes.push({x:part.x+pivot,y:part.y,w:gap,h:part.h,kind:'lane'});
  }
  if(result.length+done.length>30)done.push(...result.splice(0));
 }
 return done;
}
/** Create parcel/road/landscape ideas for a free-form neighborhood. */
export function createCityDesign({id='new-neighborhood',seed=1,width=48,height=34,origin={x:0,y:0},style='mixed',density=.65,streetX=null,streetY=null}={}){
 if(typeof id!=='string'||!/^[a-z][a-z0-9-]{0,47}$/.test(id)||!validInt(seed,0,2147483647)||
  !validInt(width,28,96)||!validInt(height,24,96)||!validInt(origin?.x,-100000,100000)||!validInt(origin?.y,-100000,100000)||
  !CITY_STYLES.includes(style)||typeof density!=='number'||!Number.isFinite(density)||density<0||density>1||
  (streetX!==null&&!validInt(streetX,4,width-7))||(streetY!==null&&!validInt(streetY,4,height-7)))throw new RangeError('INVALID_CITY_DESIGN_INPUT');
 const r=seeded(`${id}/${seed}/${width}/${height}/${origin.x},${origin.y}/${style}/${density}/${CITY_DESIGN_VERSION}`);
 const avenueX=streetX??between(r,Math.floor(width*.32),Math.floor(width*.68));
 const avenueY=streetY??between(r,Math.floor(height*.36),Math.floor(height*.67));
 const roads=[{x:avenueX,y:0,w:3,h:height,kind:'avenue'}, {x:0,y:avenueY,w:width,h:3,kind:'avenue'}];
 // Avenues separate lots. Branch streets will be placed only after parcel splitting
 // and parcel subdivision, so they cannot silently overlap future houses.
 const parcels=[];
 const cells=[{x:2,y:2,w:avenueX-3,h:avenueY-3},{x:avenueX+4,y:2,w:width-avenueX-6,h:avenueY-3},
  {x:2,y:avenueY+4,w:avenueX-3,h:height-avenueY-6},{x:avenueX+4,y:avenueY+4,w:width-avenueX-6,h:height-avenueY-6}].filter(a=>a.w>=10&&a.h>=10);
 for(const cell of cells)for(const area of partition(cell,r,8,roads))parcels.push(area);
 const parkIndex=between(r,0,parcels.length-1);
 const lots=[],buildings=[],green=[],decorations=[];
 for(let i=0;i<parcels.length;i++){
  const lot=parcels[i];const reservedHousing=new Set([(parkIndex+1)%parcels.length,(parkIndex+2)%parcels.length]);
  const type=i===parkIndex?'park':reservedHousing.has(i)?'building':r()>density?'garden':'building';
  lots.push({id:`${id}-lot-${i+1}`,type,...lot});
  if(type==='park'||type==='garden'){
   const n=type==='park'?between(r,3,7):between(r,1,3);
   for(let j=0;j<n;j++)green.push({id:`${id}-tree-${i}-${j}`,type:'tree',x:lot.x+between(r,1,Math.max(1,lot.w-2)),y:lot.y+between(r,1,Math.max(1,lot.h-2)),size:between(r,2,4)});
   if(type==='park'){
    decorations.push({id:`${id}-square`,type:'square',x:lot.x+lot.w/2,y:lot.y+lot.h/2});
    decorations.push({id:`${id}-bench`,type:'bench',x:lot.x+1.2,y:lot.y+lot.h*.54});
   }
   continue;
  }
  // The setback, footprint and shape are independently variable, preserving the street rhythm.
  const margin={l:between(r,1,2),t:between(r,1,2),r:between(r,1,2),b:between(r,1,2)};
  const footprint={x:lot.x+margin.l,y:lot.y+margin.t,w:lot.w-margin.l-margin.r,h:lot.h-margin.t-margin.b};
  if(footprint.w<5||footprint.h<5)continue;
  const shape=['rectangle','rectangle','L','stepped','courtyard'][between(r,0,4)];
  const material=style==='brick'?(r()<.75?'brick':'stone'):style==='modern'?(r()<.68?'stone':'plaster'):
   style==='garden'?(r()<.7?'timber':'plaster'):CITY_MATERIALS[between(r,0,3)];
  const roof=style==='modern'?(r()<.66?'flat':'terrace'):CITY_ROOFS[between(r,0,3)];
  const rotation=between(r,0,3),floors=between(r,1,style==='modern'?5:3);
  buildings.push({id:`${id}-house-${i+1}`,lotId:`${id}-lot-${i+1}`,footprint,shape,polygon:polygonFor(footprint,shape,rotation),roof,material,floors,rotation,
   purpose:r()<.18?'community':'residential'});
 }
 // Non-functional design opportunities: require agent intent, funding and public approval.
 const opportunities=[{kind:'PUBLIC_GREENING',priority:'QUALITY_OF_LIFE',site:lots[parkIndex]?.id??null},
  {kind:'STREET_FURNISHING',priority:'SOCIAL_COMFORT',site:'public-avenue'},
  {kind:'FACADE_CARE',priority:'CIVIC_IDENTITY',site:buildings[0]?.id??null}];
 const proposal={schema:'alw.city.design',version:CITY_DESIGN_VERSION,status:'DESIGN_ONLY_NOT_BUILT',id,seed,width,height,origin:{...origin},style,density,
  roads,parcels:lots,buildings,green,decorations,opportunities,requires:['LAND_RIGHTS','PUBLIC_CONSENT','MATERIALS','BUILDERS','NAVIGATION_VALIDATION','WORLD_JOURNAL']};
 validateCityDesign(proposal);return proposal;
}
export function validateCityDesign(plan){
 if(!plan||plan.schema!=='alw.city.design'||plan.version!==CITY_DESIGN_VERSION||plan.status!=='DESIGN_ONLY_NOT_BUILT'||
  !validInt(plan.width,28,96)||!validInt(plan.height,24,96)||!Array.isArray(plan.roads)||!Array.isArray(plan.parcels)||
  !Array.isArray(plan.buildings)||!Array.isArray(plan.green)||!Array.isArray(plan.decorations)||plan.parcels.length>64||plan.buildings.length>64||plan.green.length>256||plan.decorations.length>24)throw Error('INVALID_CITY_DESIGN');
 const bounds={x:0,y:0,w:plan.width,h:plan.height},ids=new Set();
 const rectInside=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&Number.isFinite(p.w)&&Number.isFinite(p.h)&&p.w>0&&p.h>0&&
  p.x>=0&&p.y>=0&&p.x+p.w<=bounds.w&&p.y+p.h<=bounds.h;
 for(const r of [...plan.roads,...plan.parcels])if(!rectInside(r))throw Error('INVALID_ROAD_OR_PARCEL');
 for(let i=0;i<plan.parcels.length;i++)for(let j=0;j<i;j++)if(overlap(plan.parcels[i],plan.parcels[j]))throw Error('OVERLAPPING_PARCELS');
 for(const b of plan.buildings){
  if(ids.has(b.id)||!rectInside(b.footprint)||!CITY_MATERIALS.includes(b.material)||!CITY_ROOFS.includes(b.roof)||
   !['rectangle','L','stepped','courtyard'].includes(b.shape)||!validInt(b.floors,1,5)||
   !Array.isArray(b.polygon)||b.polygon.length<4||b.polygon.some(([x,y])=>!Number.isFinite(x)||!Number.isFinite(y)||
    x<b.footprint.x||x>b.footprint.x+b.footprint.w||y<b.footprint.y||y>b.footprint.y+b.footprint.h))throw Error('INVALID_BUILDING');
  const owner=plan.parcels.find(p=>p.id===b.lotId&&p.type==='building');
  if(!owner||b.footprint.x<owner.x||b.footprint.y<owner.y||b.footprint.x+b.footprint.w>owner.x+owner.w||
   b.footprint.y+b.footprint.h>owner.y+owner.h||plan.roads.some(r=>overlap(r,b.footprint)))throw Error('ILLEGAL_BUILDING_FOOTPRINT');
  ids.add(b.id);
 }
 for(const g of plan.green)if(!inside(g,bounds)||!plan.parcels.some(p=>p.type!=='building'&&inside(g,p)))throw Error('ILLEGAL_GREEN_SPACE');
 for(const d of plan.decorations)if(!['square','bench'].includes(d.type)||!inside(d,bounds)||!plan.parcels.some(p=>p.type==='park'&&inside(d,p)))throw Error('ILLEGAL_DECORATION');
 return true;
}
/** Top-down canvas preview – no interactive building or changes to the simulation. */
export function drawCityDesign(ctx,plan,{tile=10}={}){
 validateCityDesign(plan);if(!ctx||!Number.isFinite(tile)||tile<2||tile>40)throw RangeError('INVALID_PREVIEW');
 const W=plan.width*tile,H=plan.height*tile;ctx.save();
 try{
  ctx.fillStyle='#60755d';ctx.fillRect(0,0,W,H);
  ctx.fillStyle='rgba(228,221,185,.12)';
  for(let x=0;x<W;x+=tile*2)for(let y=0;y<H;y+=tile*2)if(((x+y)/tile)%3===0)ctx.fillRect(x,y,tile*.25,tile*.25);
  for(const lot of plan.parcels){ctx.fillStyle=lot.type==='park'?'#87a873':lot.type==='garden'?'#789b6e':'#b4ac92';ctx.fillRect(lot.x*tile,lot.y*tile,lot.w*tile,lot.h*tile);
   ctx.strokeStyle='rgba(61,66,55,.27)';ctx.lineWidth=.8;ctx.strokeRect(lot.x*tile+.5,lot.y*tile+.5,lot.w*tile-1,lot.h*tile-1);}
  for(const road of plan.roads){ctx.fillStyle=road.kind==='lane'?'#777774':'#696d69';ctx.fillRect(road.x*tile,road.y*tile,road.w*tile,road.h*tile);
   ctx.strokeStyle='rgba(239,226,185,.31)';ctx.lineWidth=Math.max(.6,tile*.065);ctx.setLineDash([tile*.58,tile*.62]);ctx.beginPath();
   if(road.w<road.h){const x=(road.x+road.w/2)*tile;ctx.moveTo(x,road.y*tile);ctx.lineTo(x,(road.y+road.h)*tile);}else{const y=(road.y+road.h/2)*tile;ctx.moveTo(road.x*tile,y);ctx.lineTo((road.x+road.w)*tile,y);}ctx.stroke();ctx.setLineDash([]);}
  for(const b of plan.buildings){const col=palette[b.material];const p=b.polygon;ctx.save();
   ctx.shadowColor='rgba(21,25,22,.35)';ctx.shadowBlur=tile*.55;ctx.shadowOffsetY=tile*.32;
   ctx.beginPath();ctx.moveTo(p[0][0]*tile,p[0][1]*tile);for(const [x,y]of p.slice(1))ctx.lineTo(x*tile,y*tile);ctx.closePath();ctx.fillStyle=col.wall;ctx.fill();ctx.restore();
   ctx.save();ctx.beginPath();ctx.moveTo(p[0][0]*tile,p[0][1]*tile);for(const [x,y]of p.slice(1))ctx.lineTo(x*tile,y*tile);ctx.closePath();ctx.fillStyle=col.roof;ctx.fill();ctx.strokeStyle=col.edge;ctx.lineWidth=Math.max(1,tile*.16);ctx.stroke();ctx.clip();
   const f=b.footprint,cx=(f.x+f.w/2)*tile,cy=(f.y+f.h/2)*tile;
   ctx.strokeStyle='rgba(255,244,211,.45)';ctx.lineWidth=tile*.09;ctx.beginPath();
   if(b.roof==='gable'||b.roof==='hip'){ctx.moveTo((f.x+.5)*tile,cy);ctx.lineTo((f.x+f.w-.5)*tile,cy);}
   else{ctx.strokeRect((f.x+.55)*tile,(f.y+.55)*tile,(f.w-1.1)*tile,(f.h-1.1)*tile);}
   ctx.stroke();
   // Material-aware roof seams, ridge stones and a subtle roof-light facing north.
   // Everything is clipped to the actual L / stepped / courtyard silhouette.
   const seam= b.material==='brick'?'rgba(68,35,35,.21)':b.material==='stone'?'rgba(26,44,47,.24)':'rgba(70,56,41,.22)';
   ctx.strokeStyle=seam;ctx.lineWidth=Math.max(.4,tile*.04);
   for(let yy=f.y+.55;yy<f.y+f.h-.55;yy+=.92){
    ctx.beginPath();ctx.moveTo((f.x+.28)*tile,yy*tile);ctx.lineTo((f.x+f.w-.28)*tile,yy*tile);ctx.stroke();
   }
   if(b.roof==='gable'||b.roof==='hip'){
    ctx.strokeStyle='rgba(248,229,194,.32)';ctx.lineWidth=Math.max(.6,tile*.055);
    ctx.beginPath();ctx.moveTo((f.x+.45)*tile,(f.y+.58)*tile);ctx.lineTo((f.x+f.w-.45)*tile,(f.y+.58)*tile);ctx.stroke();
   }else{
    const bx=(f.x+f.w*.7)*tile,by=(f.y+f.h*.27)*tile;
    ctx.fillStyle='rgba(43,58,59,.58)';ctx.fillRect(bx,by,tile*1.15,tile*.88);
    ctx.fillStyle='rgba(188,215,207,.54)';ctx.fillRect(bx+tile*.13,by+tile*.12,tile*.9,tile*.63);
   }
   // A chimney is an architectural part of the preview recipe, not a world entity.
   if(b.roof==='gable'&&f.w>7&&f.h>6){
    const bx=(f.x+f.w*.73)*tile,by=(f.y+f.h*.18)*tile;
    ctx.fillStyle=col.edge;ctx.fillRect(bx,by,tile*.9,tile*.8);
    ctx.fillStyle='#d3bb9e';ctx.fillRect(bx+tile*.11,by+tile*.08,tile*.65,tile*.42);
   }
   ctx.fillStyle='rgba(255,246,216,.09)';ctx.fillRect(f.x*tile,f.y*tile,f.w*tile*.46,f.h*tile);ctx.restore();
  }
  for(const d of plan.decorations){const x=d.x*tile,y=d.y*tile;
   if(d.type==='square'){
    ctx.fillStyle='#c5b998';ctx.beginPath();ctx.arc(x,y,tile*1.22,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#9bb4a1';ctx.beginPath();ctx.arc(x,y,tile*.53,0,Math.PI*2);ctx.fill();
    ctx.strokeStyle='rgba(250,248,219,.65)';ctx.lineWidth=tile*.11;ctx.stroke();
   }else{
    ctx.fillStyle='rgba(30,37,24,.28)';ctx.fillRect(x+tile*.15,y+tile*.3,tile*1.4,tile*.38);
    ctx.fillStyle='#926d4c';ctx.fillRect(x,y,tile*1.4,tile*.29);
    ctx.fillStyle='#e2c292';ctx.fillRect(x+tile*.12,y+tile*.07,tile*1.1,tile*.07);
   }
  }
  for(const g of plan.green){const x=g.x*tile,y=g.y*tile,size=g.size*tile*.58;
   ctx.fillStyle='rgba(21,50,34,.27)';ctx.beginPath();ctx.ellipse(x+tile*.24,y+tile*.27,size*.95,size*.62,0,0,Math.PI*2);ctx.fill();
   for(const [dx,dy,color]of [[-.3,-.15,'#315d43'],[.24,.08,'#447752'],[-.02,-.33,'#629261']]){
    ctx.fillStyle=color;ctx.beginPath();ctx.arc(x+dx*size,y+dy*size,size*.58,0,Math.PI*2);ctx.fill();}
   ctx.fillStyle='rgba(187,219,163,.35)';ctx.beginPath();ctx.arc(x-size*.22,y-size*.33,size*.22,0,Math.PI*2);ctx.fill();}
 }finally{ctx.restore();}return plan.buildings.length;
}
/** Converts a proposed area to a possible positive-direction expansion request.
 * Geometry, roads and houses remain proposals. The host alone submits this to the domain.
 */
export function expansionEnvelope(currentWidth,currentHeight,plan,{passages=[],contextId='park'}={}){
 validateCityDesign(plan);
 if(!validInt(currentWidth,3,128)||!validInt(currentHeight,3,128)||!validInt(plan.origin.x,0,128)||!validInt(plan.origin.y,0,128))throw Error('INVALID_EXPANSION_ENVELOPE');
 const width=Math.max(currentWidth,plan.origin.x+plan.width),height=Math.max(currentHeight,plan.origin.y+plan.height);
 if(width>128||height>128||(width===currentWidth&&height===currentHeight))throw Error('EXPANSION_REQUIRES_NEW_WORLD_SECTOR');
 return {width,height,contextId,passages}; // Explicit passages are vetted by the canonical domain.
}
