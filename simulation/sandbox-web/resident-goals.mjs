/**
 * Resident goal candidates V1 (observation/shadow mode).
 *
 * Derives possible personal goals from already offered, actor-scoped actions.
 * A goal is NOT an action, a promise, a domain permission or a new task ledger.
 * Empty urgent goals remain visible as unmet needs rather than inventing an
 * executable solution. Source-linked personal experiences can affect priority;
 * rumors and other people's memories never count as confirmed practice.
 */
export const RESIDENT_GOALS_CONTRACT_V1 = 1;
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const score = value => clamp(Math.round(value), 0, 100);
const number = (value, otherwise = 0) => Number.isFinite(value) ? value : otherwise;
const trait = (actor, name) => clamp(number(actor?.traits?.[name], 5), 0, 10);

// Categories are motives, not scripted actions. New domain offers can be
// attached to an existing motive without creating another decision engine.
const DEFINITIONS = Object.freeze([
  {id:'NOURISH', kinds:['EAT','PANTRY'], topic:'alltag:mahlzeit:'},
  {id:'RECOVER', kinds:['REST'], topic:null},
  {id:'CONNECT', kinds:['SOCIAL'], topic:null},
  {id:'EXPLORE', kinds:['ROAM'], topic:null},
  {id:'STUDY', kinds:['STUDY'], topic:null},
  {id:'CULTIVATE', kinds:['GARDEN'], topic:'alltag:garten:ernte'},
  {id:'EARN', kinds:['WORK'], topic:'alltag:arbeit:bezahlt'},
  {id:'HELP_BUILD', kinds:['CONSTRUCTION_VOLUNTEER'], topic:'alltag:bau:'},
  {id:'SELL_GOODS', kinds:['MARKET_VOLUNTEER'], topic:'alltag:handel:verkauf'},
  {id:'IMPROVE', kinds:['TRADE_PROPOSE','TRADE_SEARCH','CONSTRUCTION_PROPOSE'], topic:null},
  {id:'PARTICIPATE', kinds:['TRADE_VOTE','CONSTRUCTION_VOTE'], topic:null},
]);

/** Latest outcome for this particular elective opportunity. A failed visit or
 * route is evidence about its partner or destination only. */
export function recentChoiceOutcome(choice,outcomes,simMinute){
  const result=outcomes.findLast(o=>{
    if(o?.personId!==choice.personId||o.kind!==choice.kind||!Number.isSafeInteger(o.updatedAt)||
       o.updatedAt>simMinute||simMinute-o.updatedAt>180)return false;
    if(choice.kind==='SOCIAL'&&(!choice.partnerId||choice.partnerId!==o.partnerId))return false;
    if(choice.kind==='ROAM'&&(!choice.target||choice.target.x!==o.target?.x||choice.target.y!==o.target?.y))return false;
    if(o.stage==='CONFIRMED')return Number.isSafeInteger(o.evidenceVersion)&&o.evidenceVersion>0&&o.evidenceVersion<=choice.worldVersion;
    return o.stage==='FAILED'||o.stage==='EXPIRED';
  });
  return result?{stage:result.stage,updatedAt:result.updatedAt}:null;
}

export function projectResidentGoals({actor,opportunities,memories=[],outcomes=[],simMinute}={}) {
  if(!actor||typeof actor.id!=='string'||!opportunities||
     opportunities.personId!==actor.id||!Number.isSafeInteger(opportunities.worldVersion)||
     !Number.isSafeInteger(simMinute)||simMinute<0||!Array.isArray(opportunities.choices)||
     !Array.isArray(memories)||!Array.isArray(outcomes))
    throw new TypeError('INVALID_RESIDENT_GOAL_CONTEXT');
  const available=opportunities.choices;
  if(available.some(a=>a?.personId!==actor.id||a.worldVersion!==opportunities.worldVersion))
    throw new TypeError('CROSS_ACTOR_OR_STALE_GOAL_ACTION');
  const hunger=clamp(number(actor.hunger),0,100);
  const hygiene=clamp(number(actor.hygiene,100),0,100);
  const bladder=clamp(number(actor.bladder),0,100);
  const urgentCare=bladder>=85||hygiene<=43;
  const goals=[];
  for(const definition of DEFINITIONS){
    const options=available.filter(a=>definition.kinds.includes(a.kind));
    if(!options.length && !(definition.id==='NOURISH'&&hunger>=75))continue;
    const reasons=[];
    let value=30;
    switch(definition.id){
      case 'NOURISH': value=15+hunger*.95;reasons.push('HUNGER');break;
      case 'RECOVER': value=19+trait(actor,'quietPreference')*3;reasons.push('PERSONAL_PREFERENCE');if(options.some(o=>o.leisureEligible)){value+=(100-number(actor.energy,100))*.35;reasons.push('ACTUAL_RECOVERY_NEED');}break;
      case 'CONNECT': value=18+trait(actor,'disclosure')*3;reasons.push('SOCIAL_DISPOSITION');if(options.some(o=>o.leisureEligible)){value+=(100-number(actor.social,100))*.4;reasons.push('ACTUAL_SOCIAL_NEED');}break;
      case 'STUDY': value=30+trait(actor,'curiosity')*2;reasons.push('PERSONAL_INTEREST_IN_DISCOVERY');{const bonus=options[0]?.interestInfluence;if(Number.isSafeInteger(bonus)&&Math.abs(bonus)<=12&&bonus!==0){value+=bonus;reasons.push('OWN_INTEREST_EVIDENCE');}}break;
      case 'EXPLORE': value=15+trait(actor,'curiosity')*3;reasons.push('CURIOSITY');break;
      case 'CULTIVATE': {
        value=28+trait(actor,'curiosity')*2;
        reasons.push('CULTIVATION_OPPORTUNITY');
        // A TEND/HARVEST/DELIVER offer comes from the real garden provider:
        // favour completing work already paid for with time and resources.
        // No new right or long-lived plan is inferred from this preference.
        const phase=options.find(o=>o.kind==='GARDEN')?.phase;
        const bonus={TEND:8,HARVEST:14,DELIVER:18,SAVE_SEED:5}[phase]??0;
        if(bonus){value+=bonus;reasons.push(`CONTINUE_GARDEN_${phase}`);}
        break;
      }
      case 'EARN': value=30+trait(actor,'persistence')*2;reasons.push('WORK_OPPORTUNITY');
        if(options.some(o=>o.sourceId==='resident'&&o.discoveryPractice===true)&&trait(actor,'curiosity')>=6){
          value+=trait(actor,'curiosity')*2;reasons.push('DISCOVERED_WORK_OPPORTUNITY');
        }break;
      case 'HELP_BUILD': value=30+trait(actor,'persistence')*2;reasons.push('PRACTICAL_OPPORTUNITY');break;
      case 'SELL_GOODS': value=29+trait(actor,'initiative')*2;reasons.push('MARKET_OPPORTUNITY');break;
      case 'IMPROVE': value=23+trait(actor,'initiative')*3;reasons.push('PERSONAL_INITIATIVE');break;
      case 'PARTICIPATE': value=39+trait(actor,'disclosure');reasons.push('COMMUNITY_DECISION_OPEN');break;
    }
    // Only own, source-linked experiences, never rumors, become practice evidence.
    const evidence=definition.topic?memories.some(m=>m?.kind==='EPISODE'&&
      m.knowledgeType==='EXPERIENCED'&&typeof m.sourceEventId==='string'&&m.sourceEventId.length>0&&
      typeof m.topic==='string'&&m.topic.startsWith(definition.topic)&&
      Number.isSafeInteger(m.at)&&m.at<=simMinute&&simMinute-m.at<=2880):false;
    if(evidence){value+=8;reasons.push('OWN_VERIFIED_PRACTICE');}
    // Planting and tending also teach practical competence before the first
    // harvest. Credit only the actor's own canonical, evidenced INTENT outcome;
    // an accepted goal, unverifiable claim or another person's work is NOT proof.
    // A harvest episode already earns its separate practice credit; do not
    // double-score the same accomplishment merely because it has two views.
    if(definition.id==='CULTIVATE'&&!evidence&&outcomes.some(o=>
      o?.personId===actor.id&&o.kind==='GARDEN'&&o.stage==='CONFIRMED'&&
      ['GARDEN_PLANTED','GARDEN_TENDED','GARDEN_STORED','GARDEN_SEED_SAVED'].includes(o.reason)&&
      Number.isSafeInteger(o.evidenceVersion)&&o.evidenceVersion>0&&
      Number.isSafeInteger(o.updatedAt)&&o.updatedAt<=simMinute&&simMinute-o.updatedAt<=2880)){
      value+=5;reasons.push('OWN_VERIFIED_CULTIVATION_RESULT');
    }
    const recentFailure=options.length>0&&options.every(option=>
      ['FAILED','EXPIRED'].includes(recentChoiceOutcome(option,outcomes,simMinute)?.stage));
    if(recentFailure && definition.id!=='NOURISH'){
      value-=10;reasons.push('RECENT_VERIFIED_FAILURE');
    }
    if(definition.id==='NOURISH' && hunger>=75)reasons.push('URGENT_NEED');
    // Care and safety remain the domain policies' authority. Goals are shown,
    // not used to bypass those policies or to move a resident during care.
    if(urgentCare && definition.id!=='NOURISH')reasons.push('CARE_TAKES_PRECEDENCE');
    if(!options.length)reasons.push('NO_FEASIBLE_ACTION_OFFERED');
    goals.push({goalId:definition.id,priority:score(value),
      status:options.length?'POSSIBLE':'UNMET',
      actionIds:options.map(a=>a.id).sort(),reasonCodes:reasons});
  }
  goals.sort((a,b)=>b.priority-a.priority||a.goalId.localeCompare(b.goalId));
  return {contractVersion:RESIDENT_GOALS_CONTRACT_V1,personId:actor.id,
    worldVersion:opportunities.worldVersion,simMinute,goals};
}
