/** Publish a *survey*, not a build. A city design has no ownership or agency rights. */
import {createCityDesign,validateCityDesign} from '../../render/city-design.mjs';
import {createHash} from 'node:crypto';
const reject=code=>{const err=new Error(code);err.code=code;throw err;};
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
/** Trusted in-process operation, deliberately not an HTTP POST. */
export function registerCityTerrainSurvey(world,proposal){
 if(!proposal||proposal.schema!=='alw.city.terrain.proposal'||proposal.version!==1||
    proposal.status!=='TERRAIN_PROPOSED_NOT_BUILT'||!proposal.request||!proposal.command||!proposal.plan)
  reject('CITY_SURVEY_PROPOSAL_INVALID');
 if(world.frame().worldVersion!==proposal.expectedWorldVersion+1)reject('CITY_SURVEY_WORLD_VERSION_CHANGED');
 const {direction,seed,style,density,extent}=proposal.request;
 const {width:oldWidth,height:oldHeight}=proposal.oldBounds??{};
 const expectedBounds={width:direction==='east'?oldWidth+extent:oldWidth,height:direction==='south'?oldHeight+extent:oldHeight};
 if(!['east','south'].includes(direction)||!Number.isSafeInteger(oldWidth)||!Number.isSafeInteger(oldHeight)||
    !same(expectedBounds,{width:proposal.command.width,height:proposal.command.height})||
    !same({width:world.localSpaceState().config.width,height:world.localSpaceState().config.height},expectedBounds))
  reject('CITY_SURVEY_TERRAIN_MISMATCH');
 const {x,y}=proposal.command.passages?.[0]??{};
 if(!Number.isSafeInteger(x)||!Number.isSafeInteger(y)||
    (direction==='east'&&(x!==oldWidth-1||y<5||y>=oldHeight-5))||
    (direction==='south'&&(y!==oldHeight-1||x<5||x>=oldWidth-5)))reject('CITY_SURVEY_PASSAGE_INVALID');
 const origin=direction==='east'?{x:oldWidth,y:0}:{x:0,y:oldHeight};
 const width=direction==='east'?extent:oldWidth;
 const height=direction==='south'?extent:oldHeight;
 const expectedPlan=createCityDesign({id:`extension-${direction}-${oldWidth}-${oldHeight}`,seed,style,density,
  width,height,origin,...(direction==='east'?{streetY:y-1}:{streetX:x-1})});
 validateCityDesign(expectedPlan);
 if(!same(expectedPlan,proposal.plan))reject('CITY_SURVEY_DESIGN_TAMPERED');
 const digest=createHash('sha256').update(JSON.stringify(expectedPlan)).digest('hex').slice(0,24);
 if(digest!==proposal.designHash||proposal.command.contextId!=='park'||
    proposal.command.passages.length!==1||
    world.localSpaceState().config.blocked.some(tile=>tile.x===x&&tile.y===y))reject('CITY_SURVEY_PROPOSAL_TAMPERED');
 // No simulated construction, parcel ownership, planning approval or resource
 // transfer is implied. Only surveyed rectangles are registered in the journal.
 return world.surveyCityDistrict({idempotencyKey:`city-survey-${proposal.designHash}`,
  expectedVersion:world.frame().worldVersion,districtId:expectedPlan.id,designHash:proposal.designHash,
  bounds:{x:origin.x,y:origin.y,w:width,h:height},
  parcels:expectedPlan.parcels.map(({id,type,x,y,w,h})=>({id,type,x:x+origin.x,y:y+origin.y,w,h}))});
}
