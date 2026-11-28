/**
 * City studio -> trusted canonical TERRAIN expansion, not a construction adapter.
 * Layout, designs and NPC suggestions are never authority to create a building.
 * Only a host explicitly calling commitCityTerrain may issue MAP_EXPAND; journal,
 * world version, topology and idempotency remain owned by the WorldStore.
 */
import {createHash} from 'node:crypto';
import {createCityDesign,validateCityDesign} from '../../render/city-design.mjs';

const allowedDirections=Object.freeze(['east','south']);
const key=p=>`${p.x},${p.y}`;
const inside=(p,z)=>p.x>=z.x&&p.y>=z.y&&p.x<z.x+z.w&&p.y<z.y+z.h;
const fail=code=>{const e=new Error(code);e.code=code;throw e;};
const bounds=c=>({width:c.width,height:c.height});
const asInt=(x,lo,hi)=>Number.isSafeInteger(x)&&x>=lo&&x<=hi;

/** Read-only, repeatable proposal. Never returns an invented passage or building. */
export function proposeCityTerrain(world,{direction='east',seed=21,style='mixed',density=.65,extent=30}={}){
 if(!allowedDirections.includes(direction)||!asInt(seed,0,2147483647)||
    !asInt(extent,28,96)||typeof density!=='number'||!Number.isFinite(density)||density<0||density>1)
   fail('CITY_TERRAIN_OPTIONS_INVALID');
 const config=world.localSpaceState()?.config;
 if(!config||config.schemaVersion<4||config.width>128||config.height>128)fail('CITY_TERRAIN_WORLD_UNSUPPORTED');
 const old={...bounds(config)};
 const newWidth=direction==='east'?old.width+extent:old.width;
 const newHeight=direction==='south'?old.height+extent:old.height;
 if(newWidth>128||newHeight>128)fail('CITY_TERRAIN_REQUIRES_SECTOR_ENGINE');
 // A proposal always fills the current frontier. It is not a detached island.
 const origin=direction==='east'?{x:old.width,y:0}:{x:0,y:old.height};
 const width=direction==='east'?extent:old.width;
 const height=direction==='east'?old.height:extent;
 if(width<28||width>96||height<24||height>96)fail('CITY_TERRAIN_REQUIRES_SECTOR_ENGINE');
 const blocked=new Set(config.blocked.map(key));
 const candidates=[];
 for(let t=5;t<((direction==='east'?height:width)-5);t++){
  const portal=direction==='east'?{x:old.width-1,y:t}:{x:t,y:old.height-1};
  const inner=direction==='east'?{x:old.width-2,y:t}:{x:t,y:old.height-2};
  if(!blocked.has(key(portal))||blocked.has(key(inner))||
     !config.zones.some(z=>z.contextId==='park'&&inside(inner,z))||
     config.privateRooms?.some(r=>inside(inner,r))||
     config.doors.some(d=>d.x===portal.x&&d.y===portal.y))continue;
  candidates.push({portal,t});
 }
 // Existing boundary gates are explicit verified world geometry, never inferred
 // from the preview's drawn road alone.
 if(!candidates.length)fail('CITY_TERRAIN_NO_AUTHORIZED_FRONTIER');
 const center=(direction==='east'?height:width)/2;
 candidates.sort((a,b)=>Math.abs(a.t-center)-Math.abs(b.t-center)||a.t-b.t);
 const chosen=candidates[0];
 const plan=createCityDesign({id:`extension-${direction}-${old.width}-${old.height}`,
  seed,width,height,origin,style,density,
  ...(direction==='east'?{streetY:chosen.t-1}:{streetX:chosen.t-1})});
 validateCityDesign(plan);
 const crosses=plan.roads.some(r=>r.kind==='avenue'&&(direction==='east'?
  r.x===0&&r.w===width&&chosen.t>=r.y&&chosen.t<r.y+r.h:
  r.y===0&&r.h===height&&chosen.t>=r.x&&chosen.t<r.x+r.w));
 if(!crosses)fail('CITY_TERRAIN_MISSING_STREET_CONNECTION');
 const command={width:newWidth,height:newHeight,contextId:'park',passages:[chosen.portal]};
 const designHash=createHash('sha256').update(JSON.stringify(plan)).digest('hex').slice(0,24);
 return {schema:'alw.city.terrain.proposal',version:1,status:'TERRAIN_PROPOSED_NOT_BUILT',
  expectedWorldVersion:world.frame().worldVersion,oldBounds:old,designHash,
  request:{direction,seed,style,density,extent},command,plan,
  construction:'NONE',landRights:'NOT_ESTABLISHED',publicApproval:'NOT_ESTABLISHED'};
}

/** Trusted in-process command; no HTTP write route and no automatic NPC building. */
export function commitCityTerrain(world,proposal){
 if(!proposal||proposal.schema!=='alw.city.terrain.proposal'||proposal.version!==1||
    proposal.status!=='TERRAIN_PROPOSED_NOT_BUILT'||!asInt(proposal.expectedWorldVersion,0,Number.MAX_SAFE_INTEGER))
  fail('CITY_TERRAIN_PROPOSAL_INVALID');
 if(world.frame().worldVersion!==proposal.expectedWorldVersion)fail('CITY_TERRAIN_PROPOSAL_STALE');
 const checked=proposeCityTerrain(world,proposal.request);
 if(JSON.stringify(proposal)!==JSON.stringify(checked))fail('CITY_TERRAIN_PROPOSAL_TAMPERED');
 const receipt=world.expandMap({expectedVersion:checked.expectedWorldVersion,
  idempotencyKey:`map-expand-city-${checked.designHash}`, ...checked.command});
 return {receipt,worldVersion:world.frame().worldVersion,terrain:'CANONICAL_MAP_EXPANDED',
  designHash:checked.designHash,buildings:'NOT_BUILT',streets:'DESIGN_ONLY',
  decoration:'DESIGN_ONLY',consent:'NOT_GRANTED',construction:'NOT_STARTED'};
}
