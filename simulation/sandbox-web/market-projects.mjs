/**
 * Marketplace planning adapter for the one canonical WorldStore.
 * Links a reproducible visual recipe to real event-sourced COMMUNITY_PROPOSE /
 * COMMUNITY_VOTE actions. There is NO construction or state publication here.
 *
 * Every blueprint is fully recoverable from the community proposal summary;
 * no second database, sidecar state or in-memory mutable proposal registry.
 */
import {createHash} from 'node:crypto';
import {createMarketVisualProposal,MARKET_MATERIALS,VISUAL_RECIPE_VERSION} from '../../render/visual-blueprints.mjs';

const STYLES=new Set(['rustic','simple','garden']);
const ALLOWED_FIELDS=new Set(['actorId','expectedVersion','idempotencyKey','width','height','seed','stallCount','style','material']);
const VOTE_FIELDS=new Set(['actorId','expectedVersion','idempotencyKey','proposalId','vote']);
const idRx=/^market-[a-f0-9]{24}$/;
const keyRx=/^market-(?:propose|vote)-[A-Za-z0-9_-]{8,72}$/;
const marketError=code=>Object.assign(new Error(code),{code});
const int=(x,a,b)=>Number.isSafeInteger(x)&&x>=a&&x<=b;
const own=(x,k)=>Object.prototype.hasOwnProperty.call(x,k);
const exact=(o,allowed,required)=>!!o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).every(k=>allowed.has(k))&&required.every(k=>own(o,k));
const digest=recipe=>createHash('sha256').update(JSON.stringify(recipe)).digest('hex').slice(0,24);
const validResident=(world,actorId)=>typeof actorId==='string'&&world.frame().residents.some(r=>r.id===actorId);

/** User- or mind-provided proposal; checked before world submission. */
export function describeMarketProposal(body,world){
 if(!exact(body,ALLOWED_FIELDS,['actorId','expectedVersion','idempotencyKey','width','height','seed','stallCount','style','material'])||
  !validResident(world,body.actorId)||!int(body.expectedVersion,0,Number.MAX_SAFE_INTEGER)||
  typeof body.idempotencyKey!=='string'||!keyRx.test(body.idempotencyKey)||!body.idempotencyKey.startsWith('market-propose-')||
  !int(body.width,12,96)||!int(body.height,12,96)||!int(body.seed,0,2147483647)||!int(body.stallCount,1,40)||
  !STYLES.has(body.style)||!MARKET_MATERIALS.includes(body.material))throw marketError('INVALID_MARKET_PROPOSAL');
 // Stable key order is deliberate; this is a persisted recipe serialization contract.
 const recipe={width:body.width,height:body.height,seed:body.seed,stallCount:body.stallCount,style:body.style,material:body.material};
 const proposalId=`market-${digest(recipe)}`;
 const blueprint=createMarketVisualProposal({id:proposalId,...recipe});
 if(blueprint.stalls.length!==recipe.stallCount)throw marketError('NOT_ENOUGH_STALL_POSITIONS');
 const summary=`Marktplatz|v${VISUAL_RECIPE_VERSION}|${recipe.width}|${recipe.height}|${recipe.seed}|${recipe.stallCount}|${recipe.style}|${recipe.material}`;
 if(summary.length>160)throw marketError('INVALID_MARKET_SUMMARY');
 return {proposalId,summary,blueprint,action:{type:'COMMUNITY_PROPOSE',actorId:body.actorId,proposalId,areaId:'courtyard-commons',summary}};
}
/** Never trusts a proposal summary as arbitrary code or an arbitrary external asset URL. */
export function parseMarketProposal(proposal){
 if(!proposal||typeof proposal.id!=='string'||!idRx.test(proposal.id)||proposal.areaId!=='courtyard-commons'||
  typeof proposal.summary!=='string')return null;
 const m=/^Marktplatz\|v1\|(\d{2})\|(\d{2})\|(\d{1,10})\|(\d{1,2})\|(rustic|simple|garden)\|(oak|walnut|limestone|plaster|brick)$/.exec(proposal.summary);
 if(!m)return null;
 const recipe={width:Number(m[1]),height:Number(m[2]),seed:Number(m[3]),stallCount:Number(m[4]),style:m[5],material:m[6]};
 if(!int(recipe.width,12,96)||!int(recipe.height,12,96)||!int(recipe.seed,0,2147483647)||!int(recipe.stallCount,1,40)||
  proposal.id!==`market-${digest(recipe)}`)return null;
 try{
  const blueprint=createMarketVisualProposal({id:proposal.id,...recipe});
  return blueprint.stalls.length===recipe.stallCount?blueprint:null;
 }catch{return null;}
}
export function describeMarketVote(body,world){
 if(!exact(body,VOTE_FIELDS,['actorId','expectedVersion','idempotencyKey','proposalId','vote'])||
  !validResident(world,body.actorId)||!int(body.expectedVersion,0,Number.MAX_SAFE_INTEGER)||
  !keyRx.test(body.idempotencyKey)||!body.idempotencyKey.startsWith('market-vote-')||
  !idRx.test(body.proposalId)||!['YES','NO'].includes(body.vote))throw marketError('INVALID_MARKET_VOTE');
 const p=world.communityConsentState()?.proposals?.[body.proposalId];
 if(!parseMarketProposal(p))throw marketError('MARKET_PROPOSAL_NOT_FOUND');
 return {type:'COMMUNITY_VOTE',actorId:body.actorId,proposalId:body.proposalId,vote:body.vote};
}
/**
 * Read model only. The existing house/courtyard is not a generic city building
 * site, and its inventories do NOT contain a market construction materials ledger.
 * Consent alone can never turn on construction or publish geometry.
 */
export function projectMarketProjects(world,layout){
 const proposals=Object.values(world.communityConsentState()?.proposals??{});
 const site=(layout.regions??[]).find(r=>r.contextId==='park');
 return proposals.flatMap(p=>{
  const blueprint=parseMarketProposal(p);if(!blueprint)return [];
  const siteFits=!!site&&site.w>=blueprint.width&&site.h>=blueprint.height;
  const blocked=[];
  if(p.status!=='APPROVED')blocked.push(p.status==='REJECTED'?'COMMUNITY_REJECTED':'AWAITING_UNANIMOUS_CONSENT');
  if(!siteFits)blocked.push('NO_VALIDATED_BUILD_SITE');
  // The resource amounts are estimates, NOT inventory balances or reservations.
  blocked.push('CONSTRUCTION_MATERIAL_LEDGER_UNAVAILABLE');
  blocked.push('CONSTRUCTION_WORKFLOW_UNAVAILABLE');
  return [{proposalId:p.id,proposerId:p.proposerId,createdAt:p.createdAt,status:p.status,
    electorate:[...p.electorate],votes:{...p.votes},blueprint,
    site:{areaId:'courtyard-commons',knownWidth:site?.w??null,knownHeight:site?.h??null,footprintFits:siteFits,
      note:'Only geometric bounding-box test; NOT a land-use, permissions or collision permit'},
    indicativeMaterials:{timberUnits:blueprint.stalls.length*3,roofUnits:blueprint.stalls.length,meaning:'ESTIMATE_ONLY_NOT_STOCK'},
    blockers:blocked,constructionStatus:'NOT_STARTED',published:false}];
 });
}
