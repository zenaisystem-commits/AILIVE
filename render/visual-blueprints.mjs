/**
 * Design proposal compiler for future city visuals. DOES NOT modify/commit world state.
 * Proposals are consumed only by an explicit, separately validated construction flow.
 * Pure deterministic, bounded and versioned: same inputs yield identical proposals.
 */
export const VISUAL_RECIPE_VERSION=1;
export const MARKET_MATERIALS=Object.freeze(['oak','walnut','limestone','plaster','brick']);
const STYLES=Object.freeze(['rustic','simple','garden']);
const mustInt=(v,a,b,name)=>{if(!Number.isSafeInteger(v)||v<a||v>b)throw new RangeError(`INVALID_${name.toUpperCase()}`);return v;};
const hash=(input)=>{let x=2166136261;for(const ch of String(input)){x=Math.imul(x^ch.charCodeAt(0),16777619)>>>0;}return x>>>0;};
function seeded(seed){let state=seed>>>0;return ()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296;};}
const overlap=(a,b)=>a.x<b.x+b.w&&a.x+a.w>b.x&&a.y<b.y+b.h&&a.y+a.h>b.y;
/**
 * Candidate marketplace appearance; nothing is spawned in the active map.
 * A separate authoritative approval/construction workflow would be needed.
 */
export function createMarketVisualProposal({id,width,height,seed=1,stallCount=6,style='rustic',material='oak'}={}){
 if(typeof id!=='string'||!/^[a-z0-9][a-z0-9-]{0,47}$/i.test(id))throw new TypeError('INVALID_BLUEPRINT_ID');
 mustInt(width,12,96,'width');mustInt(height,12,96,'height');mustInt(seed,0,2147483647,'seed');mustInt(stallCount,0,40,'stall_count');
 if(!STYLES.includes(style)||!MARKET_MATERIALS.includes(material))throw new RangeError('INVALID_VISUAL_STYLE');
 // A central 4-tile corridor remains empty; proposals are intentionally sparse.
 const rand=seeded(hash(`${id}/${seed}/${style}/${material}/${VISUAL_RECIPE_VERSION}`));
 const tiles=[];
 for(let y=2;y<=height-4;y+=4){
  for(let x=2;x<=width-5;x+=5){
   const cy=y+1;
   if(Math.abs(cy-height/2)<3)continue;
   tiles.push({x,y,w:3,h:2});
  }
 }
 // Fisher-Yates, bounded. Layout order is stable for a specific seed.
 for(let i=tiles.length-1;i>0;i--){let j=Math.floor(rand()*(i+1));[tiles[i],tiles[j]]=[tiles[j],tiles[i]];}
 const stalls=tiles.slice(0,stallCount).map((t,i)=>({id:`${id}-stall-${String(i+1).padStart(2,'0')}`,type:'market-stall',...t,material,roof:['linen','wood','canvas'][Math.floor(rand()*3)]}));
 const proposal={
  schema:'alw.visual.proposal.marketplace',version:VISUAL_RECIPE_VERSION,
  status:'VISUAL_PROPOSAL_NOT_CONSTRUCTED',id,seed,width,height,style,material,
  corridor:{x:0,y:Math.floor(height/2)-2,w:width,h:4},stalls,
  description:'Unverbindlicher visueller Marktplatz-Entwurf; Bau benötigt autorisierte Weltaktionen.'
 };
 validateMarketVisualProposal(proposal);
 return proposal;
}
export function validateMarketVisualProposal(p){
 if(!p||p.schema!=='alw.visual.proposal.marketplace'||p.version!==VISUAL_RECIPE_VERSION||p.status!=='VISUAL_PROPOSAL_NOT_CONSTRUCTED')throw new TypeError('INVALID_VISUAL_PROPOSAL');
 mustInt(p.width,12,96,'width');mustInt(p.height,12,96,'height');
 if(!Array.isArray(p.stalls)||p.stalls.length>40)throw new RangeError('INVALID_STALLS');
 const ids=new Set();
 for(const s of p.stalls){
  if(!s||s.type!=='market-stall'||ids.has(s.id))throw new TypeError('INVALID_STALL');
  ids.add(s.id);mustInt(s.x,0,p.width-1,'x');mustInt(s.y,0,p.height-1,'y');
  if(s.w!==3||s.h!==2||s.x+s.w>p.width||s.y+s.h>p.height||!MARKET_MATERIALS.includes(s.material))throw new RangeError('INVALID_STALL_FOOTPRINT');
  if(overlap(s,p.corridor))throw new RangeError('CORRIDOR_BLOCKED');
 }
 for(let i=0;i<p.stalls.length;i++)for(let j=0;j<i;j++)if(overlap(p.stalls[i],p.stalls[j]))throw new RangeError('OVERLAPPING_STALLS');
 return true;
}
/** Renderer-only preview on a separate canvas; nothing is applied to live geometry. */
export function drawMarketVisualPreview(ctx,p,{tile=12}={}){
 validateMarketVisualProposal(p);
 if(!ctx||!(tile>=2&&tile<=96))throw new RangeError('INVALID_DRAW_TARGET');
 ctx.save();try{
  ctx.fillStyle='#b4a28a';ctx.fillRect(0,0,p.width*tile,p.height*tile);
  const c=p.corridor;ctx.fillStyle='#d0c4ae';ctx.fillRect(c.x*tile,c.y*tile,c.w*tile,c.h*tile);
  for(const s of p.stalls){
   ctx.fillStyle=s.material==='walnut'?'#77523b':s.material==='brick'?'#a27361':'#ac815a';
   ctx.fillRect(s.x*tile,s.y*tile,s.w*tile,s.h*tile);
   ctx.fillStyle=s.roof==='linen'?'#d9ceb6':s.roof==='wood'?'#9a6742':'#bb8c6b';
   ctx.fillRect((s.x+.2)*tile,(s.y+.2)*tile,(s.w-.4)*tile,(s.h-.4)*tile);
  }
 }finally{ctx.restore();}
 return p.stalls.length;
}
