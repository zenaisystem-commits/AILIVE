/**
 * Actor-scoped, read-only opportunity projection. Providers own eligibility;
 * this catalogue only identifies who may consider an already offered option.
 * It never grants rights, plans tasks, reads private memory or writes the world.
 */
export const RESIDENT_OPPORTUNITY_CONTRACT_V1 = 1;

const CATEGORY_BY_KIND = Object.freeze({
 ROAM:'MOVEMENT', STUDY:'LEARNING', REST:'SUPPLY', PANTRY:'SUPPLY', EAT:'SUPPLY',
 SOCIAL:'CONVERSATION', GARDEN:'WORK', WORK:'WORK',
 MARKET_VOLUNTEER:'WORK', CONSTRUCTION_VOLUNTEER:'WORK',
 TRADE_PROPOSE:'COMMUNITY', TRADE_VOTE:'COMMUNITY', TRADE_SEARCH:'COMMUNITY',
 CONSTRUCTION_PROPOSE:'SPECIALIST', CONSTRUCTION_VOTE:'COMMUNITY',
 FURNISH_PROPOSE:'SPECIALIST', FURNISH_ORDER:'SPECIALIST',
});
const hasValidId = value => typeof value === 'string' && value.length > 0;
const nonnegativeInteger = value => Number.isSafeInteger(value) && value >= 0;

/**
 * Each source is {id, choices}, where choices are produced by existing domain
 * providers for ONE verified world version. Filtering is by personId before
 * copying or exposing any other resident's provider data.
 */
export function projectResidentOpportunities({personId,worldVersion,simMinute,sources,reservation=null}={}) {
 if(!hasValidId(personId)||!nonnegativeInteger(worldVersion)||
    !nonnegativeInteger(simMinute)||!Array.isArray(sources))
  throw new TypeError('INVALID_OPPORTUNITY_CONTEXT');
 const seenSources=new Set(),seenChoices=new Set(),choices=[],sourceCounts={};
 for(const source of sources){
  if(!source||!hasValidId(source.id)||!Array.isArray(source.choices)||seenSources.has(source.id))
   throw new TypeError('INVALID_OPPORTUNITY_SOURCE');
  seenSources.add(source.id);
  sourceCounts[source.id]=0;
  for(const item of source.choices){
   // A different resident's action is never copied into this personal view.
   if(item?.personId!==personId)continue;
   if(!hasValidId(item.id)||!hasValidId(item.kind))
    throw new TypeError('INVALID_OPPORTUNITY_CHOICE');
   if(seenChoices.has(item.id))throw new TypeError('DUPLICATE_OPPORTUNITY_ID');
   seenChoices.add(item.id);
   sourceCounts[source.id]++;
   choices.push({...item,sourceId:source.id,
    actionCategory:CATEGORY_BY_KIND[item.kind]??'OTHER',worldVersion});
  }
 }
 choices.sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);
 const pending=reservation?.personId===personId&&
  ['REGISTERED','ACTIVE'].includes(reservation.stage)?
  {kind:reservation.kind,stage:reservation.stage}:null;
 return {contractVersion:RESIDENT_OPPORTUNITY_CONTRACT_V1,personId,worldVersion,simMinute,
  pendingIntent:pending,sourceCounts,choices};
}
