/** Exclusive minute-boundary occupation accounting, not an invented timetable.
 * A sample describes the interval beginning at its timestamp; displacement
 * is checked at the following boundary. Unknown WAIT remains unknown. */
export const CATEGORIES=Object.freeze(['TRAVEL','WAIT_ROUTE','CARE','WAIT_CARE','REST_WINDOW','DAY_RECOVERY','SUPPLY','GARDEN','WORK','PRACTICE','STUDY','EXPLORATION','SOCIAL_COMMITMENT','ACTION_OTHER','WAIT_INTENT','WAIT_UNKNOWN','UNKNOWN']);
const equalTile=(a,b)=>!!a&&!!b&&a.x===b.x&&a.y===b.y;
export function classifyMinute(a,b){
 if(!a||!b)return 'UNKNOWN';
 if(a.transit||b.transit||a.contextId!==b.contextId||a.tile&&b.tile&&!equalTile(a.tile,b.tile))return 'TRAVEL';
 if(a.goal)return 'WAIT_ROUTE';
 if(a.care)return a.care.phase==='IN_USE'?'CARE':'WAIT_CARE';
 if(a.task==='PRACTICE')return 'PRACTICE';
 if(['WATER','FOOD_SUPPLY'].includes(a.task))return 'SUPPLY';
 if(['GARDEN','CIVIC_GREEN'].includes(a.task))return 'GARDEN';
 if(['PAID_WORK','WORKSHOP','CONSTRUCTION','MARKET'].includes(a.task))return 'WORK';
 if(a.rest)return a.rest;
 if(a.contact)return 'SOCIAL_COMMITMENT';
 if(a.intent?.kind==='STUDY'&&a.intent.stage==='ACTIVE'&&['STUDY_AT_OBJECT_V1','STUDY_MINUTE_1_V1','STUDY_MINUTE_2_V1'].includes(a.intent.reason))return 'STUDY';
 if(a.action)return 'ACTION_OTHER';
 if(a.intent)return 'WAIT_INTENT';
 return a.activity==='WAIT'?'WAIT_UNKNOWN':'UNKNOWN';
}
export function createActivityBudget(initial,people,saved=null){
 let previous=initial;const start=saved?.startMinute??initial.minute;
 const actors=Object.fromEntries(people.map(id=>[id,{counts:Object.fromEntries(CATEGORIES.map(k=>[k,0])),segments:[]}]));
 if(saved){
  if(saved.schemaVersion!==1||saved.endMinute!==initial.minute||saved.minutes!==initial.minute-start||!Number.isSafeInteger(start)||start>initial.minute||Object.keys(saved.actors??{}).sort().join('|')!==[...people].sort().join('|'))throw Error('INVALID_ACTIVITY_BUDGET_CHECKPOINT');
  for(const id of people){let cursor=start;for(const segment of saved.actors[id].segments){
   if(!CATEGORIES.includes(segment.category)||segment.startMinute!==cursor||!Number.isSafeInteger(segment.endMinute)||segment.endMinute<=cursor||segment.endMinute>initial.minute||actors[id].segments.at(-1)?.category===segment.category)throw Error('INVALID_ACTIVITY_BUDGET_SEGMENT');
   actors[id].counts[segment.category]+=segment.endMinute-cursor;cursor=segment.endMinute;actors[id].segments.push({...segment});
  }if(cursor!==initial.minute||CATEGORIES.some(k=>actors[id].counts[k]!==saved.actors[id].counts[k]))throw Error('INVALID_ACTIVITY_BUDGET_COUNTS');}
 }
 return {observe(next){
  if(next.minute!==previous.minute+1)throw Error('ACTIVITY_BUDGET_NONCONTIGUOUS');
  for(const id of people){const category=classifyMinute(previous.actors[id],next.actors[id]),a=actors[id],last=a.segments.at(-1);
   a.counts[category]++;
   if(last?.category===category)last.endMinute=next.minute;
   else a.segments.push({category,startMinute:previous.minute,endMinute:next.minute});
  }
  previous=next;
 },report(){return {schemaVersion:1,method:'START_BOUNDARY_WITH_DISPLACEMENT',startMinute:start,endMinute:previous.minute,minutes:previous.minute-start,actors:structuredClone(actors),limitations:'Minute-boundary occupation proxy, not exact sub-minute action durations. REST_WINDOW is protected rest, not proven sleep. Task and contact categories are commitments, not proven continuous work/conversation. WAIT_UNKNOWN is not voluntary leisure.'};}};
}
