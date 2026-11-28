import {activityAudit,studyAudit} from './activity-audit.mjs';
import {workshopOnDuty} from '../dist/core/domain-workshop.js';
import {projectFurnishings,projectFurnishingUses} from '../dist/core/domain-furnishings.js';
import {waterCandidate,waterBlock,waterUrgency,waterRelayCandidates} from '../dist/core/domain-water.js';
import {propertyProfile} from '../dist/core/domain-property.js';
import {constructionBlock,constructionOnDuty} from '../dist/core/domain-construction.js';
import {marketSellerPresent,retailEmploymentOffers} from '../dist/core/domain-local-market.js';
import {marketOnDuty} from '../dist/core/local-market-state.js';
import {WorldStore} from './sqlite.mjs';
import {createCompanionPort} from './companion.mjs';
import {worldSnapshotV1,eventFeedV1,characterPublicStatusV1} from '../dist/read-models/public.js';
import {WorldError} from '../dist/core/types.js';
import {prepareWorldGeometryMove} from '../dist/core/domain-world-geometry.js';
import {suggestHelpResponse,explainHelpResponse} from '../dist/core/social.js';
import {portablePersonalityFor} from '../dist/core/portable-personality.js';
import {portableDevelopmentFor} from '../dist/core/portable-memory.js';
import {isDomainState} from '../dist/core/runtime.js';
import {domainSnapshot,domainEventFeed,domainCharacter} from '../dist/read-models/domain-public.js';
import {ownLocalPerception,ownLocalMood,ownPlaceHints} from '../dist/core/domain-local-space.js';
import {ownSocialClaims} from '../dist/core/domain-social-claims.js';
import {ownClaimReactions} from '../dist/core/domain-claim-reactions.js';
import {ownLocationReports} from '../dist/core/domain-location-reports.js';
import {activeExecutions,availableRegisteredActions,actionStateFor} from '../dist/core/capabilities.js';
import {domainBeliefsFor,ownDomainClaimsFor,ownDomainDevelopment} from '../dist/core/domain-memory.js';
import {evaluateDomainDecision,whyNotDomainDecision} from '../dist/core/domain-decision.js';
import {planDomainGoals} from '../dist/core/domain-planning.js';
import {evaluateSocialVisit,ownSocialVisitDecision,evaluateWorkChoice} from '../dist/core/domain-visits.js';
import {evaluateWorldInteractions,ownWorldInteraction} from '../dist/core/domain-world-interactions.js';
import {ownMeetingPlans,evaluateMeeting,ownMeetingExperience} from '../dist/core/domain-meetings.js';
import {ownContactHistory,ownContactRelations,ownRelationship,ownRelationships,evaluateContact,ownContactBoundary,evaluateContactBoundary,ownCommitmentReliability,evaluateContactAttention,ownKnownPartnerInterests} from '../dist/core/domain-contacts.js';
import {externalVisitDue,visitorIsActive} from '../dist/core/domain-external-visits.js';
import {residencyProspectDue} from '../dist/core/domain-residency-prospects.js';
import {roomDecisionDue} from '../dist/core/domain-resident-admission.js';
import {eligibleHousingUnits,needsCottage,supportedHousingProspects,housingBuildFinance} from '../dist/core/domain-residential-housing.js';
import {assessHousingPosition} from '../dist/core/domain-community-consent.js';
import {householdFridge} from '../dist/core/domain-life.js';
import {cottageHouse,cottageEscrow} from '../dist/core/domain-cottage.js';
import {leadershipStyle} from '../dist/core/domain-governance.js';
import {cottageFixtures} from '../dist/core/construction-catalog.js';
import {admissionSupply} from '../dist/core/domain-admission-supply.js';
import {ownSocialCommitments,ownSocialExpectations,evaluateSocialResponse,ownSocialDecision} from '../dist/core/domain-commitments.js';

const deny=(code,detail)=>{throw new WorldError(code,detail);};
const validWorldId=id=>typeof id==='string'&&/^[A-Za-z0-9_-]{1,80}$/.test(id);
/**
 * Headless SDK for native games, web servers, desktop apps and simulations.
 * Only a trusted application process may hold this root capability.
 * Never serialize or expose this object directly via HTTP or an LLM.
 */
export function createLivingCore({databaseFile=':memory:',authorizePlayer=null,checkpointKey=null,exclusiveWorldId=null}={}) {
  if(typeof databaseFile!=='string'||!databaseFile.trim())throw new TypeError('databaseFile required');
  if(authorizePlayer!==null&&typeof authorizePlayer!=='function')throw new TypeError('authorizePlayer must be a trusted verifier');
  if(exclusiveWorldId!==null&&!validWorldId(exclusiveWorldId))throw new TypeError('Invalid exclusiveWorldId');
  const store=new WorldStore(databaseFile,{checkpointKey,exclusiveWorldId});
  let closed=false;
  const alive=()=>{if(closed)deny('CORE_CLOSED','LivingCore already closed');};
  const load=id=>{alive();if(!validWorldId(id))deny('INVALID_WORLD','Invalid world ID');return store.readProjection(id);};
  const publicEvents=(id,{after=0,limit=200}={})=>store._readConsistent(()=>{
    const state=load(id);return (isDomainState(state)?domainEventFeed:eventFeedV1)(state,store.events(id,after),{after,limit});
  });
  const snapshot=(id,{after=0,limit=200}={})=>store._readConsistent(()=>{
    const state=load(id);
    // Initial time is read from the canonical seed, not an external demo fixture.
    const record=store.db.prepare('SELECT seed_json FROM initial_packages WHERE world_id=?').get(id);
    if(!record)deny('CORRUPT_WORLD','Missing initial seed');
    const allEvents=store.events(id);
    if(isDomainState(state))return domainSnapshot(state,allEvents,JSON.parse(record.seed_json).simMinute,{after,limit});
    const result=worldSnapshotV1(state,allEvents,JSON.parse(record.seed_json).simMinute);
    result.feed=eventFeedV1(state,allEvents,{after,limit});
    return result;
  });
  /** Trusted world-renderer delta; no private social or memory payloads.
   * A delta is a current-state projection, NOT a historical state reconstruction.
   * If a client falls too far behind, request a full public snapshot instead. */
  /** Current, verified world projection for trusted real-time policies.
   * Unlike snapshot(), this deliberately has NO history/feed/public-event count:
   * replay and audit remain the responsibility of snapshot(), events() and verify().
   * It reads the same canonical SQLite state (never a second game world).
   */
  // The verified readProjection() reuses the SAME frozen object only while the
  // SQLite version, state hash AND full canonical JSON still match. A WeakMap
  // therefore safely memoizes the public frame by exact verified state identity
  // without introducing a second source of game truth. Callers get a fresh
  // copy so their local edits can never change a later projection.
  const frameProjectionCache=new WeakMap();
  const frame=id=>store._readConsistent(()=>{
    const state=load(id);
    if(!isDomainState(state))deny('FEATURE_NOT_ENABLED','Current frame requires Domain V2');
    const cached=frameProjectionCache.get(state);
    if(cached)return structuredClone(cached);
    const record=store.db.prepare('SELECT seed_json FROM initial_packages WHERE world_id=?').get(id);
    if(!record)deny('CORRUPT_WORLD','Missing initial seed');
    const initialMinute=JSON.parse(record.seed_json).simMinute;
    const {feed,stats,...current}=domainSnapshot(state,[],initialMinute,{after:0,limit:1});
    const projected={...current,stats:{processedTasks:stats.processedTasks}};
    frameProjectionCache.set(state,projected);
    return structuredClone(projected);
  });
  const changesSince=(id,fromVersion,{maxEvents=500}={})=>store._readConsistent(()=>{
    const state=load(id);
    if(!isDomainState(state))deny('FEATURE_NOT_ENABLED','Changes require Domain V2');
    if(!Number.isSafeInteger(fromVersion)||fromVersion<0||fromVersion>state.version||
       !Number.isSafeInteger(maxEvents)||maxEvents<1||maxEvents>500)
      deny('INVALID_READ','Invalid frame delta cursor or event budget');
    if(state.version-fromVersion>maxEvents)return {
      model:'WorldChanges',schemaVersion:1,worldId:id,fromVersion,throughVersion:state.version,
      simMinute:state.simMinute,resetRequired:true,changed:[],publicEvents:[],activeActions:[]};
    const events=store.db.prepare(
      'SELECT seq,event_json FROM events WHERE world_id=? AND seq>? AND seq<=? ORDER BY seq'
    ).all(id,fromVersion,state.version).map(row=>{
      const e=JSON.parse(row.event_json);
      if(e.seq!==row.seq||e.worldId!==id)deny('CORRUPT_EVENTS','Invalid delta event row');
      return e;
    });
    const changedIds=new Set();
    for(const e of events){
      const contextChanged=e.type==='WorldInitialized'||e.type==='ResidentAdmittedV1'||e.type==='LocalPositionAdvancedV2'||e.type==='LocalWorldRouteRequestedV2'||e.type==='LocalMoveRequestedV2'||e.type==='LocalGoalChosenV2'||e.type==='LocalExitRequestedV2'||e.type==='LocalExitCheckedV2'||
        e.type==='ContextEnteredV2'||e.type==='ContextTravelStartedV2'||
        e.type==='SchedulerStep'&&e.payload?.choice==='CONTEXT_ARRIVED'||
        e.type==='SocialVisitConsideredV2'&&e.payload?.nextHopContextId!==null||
        (e.type==='ActionStartedV2'||e.type==='ActionCompletedV2')&&e.visibility==='PUBLIC';
      if(contextChanged)for(const who of e.affectedIds??[])
        if(Object.hasOwn(state.people,who))changedIds.add(who);
    }
    const changed=[...changedIds].sort().map(who=>{
      const status=domainCharacter(state,who);
      return {personId:who,contextId:status.contextId,activity:status.activity,transit:status.transit,
       ...(state.localSpace?{localTile:status.localTile}:{})};
    });
    const publicEvents=domainEventFeed(state,events,{after:fromVersion,limit:500}).items;
    const publicActions=activeExecutions(state).filter(a=>changedIds.has(a.actorId)&&
      state.actions?.pack.actions.some(def=>def.id===a.actionId&&def.visibility==='PUBLIC'))
      .map(a=>({personId:a.actorId,executionId:a.id,actionId:a.actionId,contextId:a.contextId,
        targetId:a.targetId,startedAt:a.startedAt,finishesAt:a.finishesAt}));
    return {model:'WorldChanges',schemaVersion:1,worldId:id,fromVersion,
      throughVersion:state.version,simMinute:state.simMinute,resetRequired:false,
      changed,publicEvents,activeActions:publicActions};
  });
  const world=(id,{domainContractVersion=1}={})=>{
    const domain=isDomainState(load(id));
    if(domainContractVersion!==(domain?2:1))deny('DOMAIN_MISMATCH','Open this world with its explicit domainContractVersion');
    const checkActor=(personId,kind)=>{
      const state=load(id),person=state.people[personId];
      if(!person || person.kind!==kind)deny('POLICY_DENIED',`Expected ${kind} actor`);
    };
    const actorPort=(personId,origin)=>Object.freeze({
      visitPlan:()=>{if(!domain||origin!=='npc')deny('FEATURE_NOT_ENABLED','Domain NPC social visit only');checkActor(personId,'NPC');return evaluateSocialVisit(load(id),personId);},
      lastVisitDecision:()=>{if(!domain||origin!=='npc')deny('FEATURE_NOT_ENABLED','Domain NPC social visit only');checkActor(personId,'NPC');return ownSocialVisitDecision(load(id),personId);},
      workPlan:()=>{if(!domain||origin!=='npc')deny('FEATURE_NOT_ENABLED','Private Domain V2 work plan only');checkActor(personId,'NPC');return evaluateWorkChoice(load(id),personId);},
      worldObjectOptions:()=>{if(!domain||origin!=='npc')deny('FEATURE_NOT_ENABLED','Private Domain V2 object options only');checkActor(personId,'NPC');return evaluateWorldInteractions(load(id),personId);},
      lastWorldInteraction:()=>{if(!domain||origin!=='npc')deny('FEATURE_NOT_ENABLED','Private Domain V2 object trace only');checkActor(personId,'NPC');return ownWorldInteraction(load(id),personId);},
      meetingPlans:()=>{if(!domain||origin!=='npc')deny('FEATURE_NOT_ENABLED','Meetings require Domain V2 NPC');checkActor(personId,'NPC');return ownMeetingPlans(load(id),personId);},
      relationshipState:partnerId=>{if(!domain||origin!=='npc')deny('FEATURE_NOT_ENABLED','Relationship state requires Domain V2 NPC');checkActor(personId,'NPC');const state=load(id);if(state.socialContacts?.schemaVersion!==7||state.socialContacts.config.meetingPolicy.schemaVersion<3)deny('FEATURE_NOT_ENABLED','Meeting appraisals require policy V3+');return {schemaVersion:1,ownerId:personId,partnerId,relationship:ownRelationship(state,personId,partnerId),boundary:ownContactBoundary(state,personId,partnerId),meetingExperience:ownMeetingExperience(state,personId,partnerId)};},
      evaluateMeeting:(partnerId,venueContextId,startsAt)=>{if(!domain||origin!=='npc')deny('FEATURE_NOT_ENABLED','Meetings require Domain V2 NPC');checkActor(personId,'NPC');return evaluateMeeting(load(id),personId,partnerId,venueContextId,startsAt);},
      localMood:()=>{if(!domain||origin!=='npc')deny('FEATURE_NOT_ENABLED','Private mood requires Domain V2 NPC');checkActor(personId,'NPC');return ownLocalMood(load(id),personId);},
      locationReports:()=>{if(!domain||origin!=='npc')deny('FEATURE_NOT_ENABLED','Private location reports require NPC');checkActor(personId,'NPC');return ownLocationReports(load(id),personId);},
      socialClaims:()=>{if(!domain||origin!=='npc')deny('FEATURE_NOT_ENABLED','Private social claims require NPC');checkActor(personId,'NPC');return ownSocialClaims(load(id),personId);},
      claimReactions:()=>{if(!domain||origin!=='npc')deny('FEATURE_NOT_ENABLED','Private claim reactions require NPC');checkActor(personId,'NPC');return ownClaimReactions(load(id),personId);},
      placeHints:()=>{if(!domain||origin!=='npc')deny('FEATURE_NOT_ENABLED','Private clues require Domain V2 NPC');checkActor(personId,'NPC');return ownPlaceHints(load(id),personId);},
      localPerception:()=>{if(!domain||origin!=='npc')deny('FEATURE_NOT_ENABLED','Private perception requires Domain V2 NPC');checkActor(personId,'NPC');return ownLocalPerception(load(id),personId);},
      perceptionHistory:({limit=10}={})=>{
        if(!domain||origin!=='npc')deny('FEATURE_NOT_ENABLED','Private perception requires Domain V2 NPC');
        checkActor(personId,'NPC');
        if(!Number.isSafeInteger(limit)||limit<1||limit>30)deny('INVALID_READ','Limit must be 1..30');
        if((load(id).localSpace?.config.schemaVersion??0)<5)return [];
        // Exact actor filter enforced inside the trusted host; no public read-model escape.
        return store.db.prepare(`SELECT event_json FROM events WHERE world_id=? AND
          json_extract(event_json,'$.type')='LocalPerceptionEvaluatedV2' AND
          json_extract(event_json,'$.payload.personId')=? ORDER BY seq DESC LIMIT ?`)
          .all(id,personId,limit).map(row=>{
            const e=JSON.parse(row.event_json),v=e.payload;
            return {eventId:e.eventId,at:v.at,choice:v.choice,
              visiblePersonIds:v.visible.map(x=>x.personId),approachPersonId:v.approachPersonId,source:v.source};
          });
      },
      contactHistory:()=>{if(!domain||origin!=='npc')deny('FEATURE_NOT_ENABLED','Domain NPC contact only');checkActor(personId,'NPC');return ownContactHistory(load(id),personId);},
      contactAttention:()=>{if(!domain||origin!=='npc')deny('FEATURE_NOT_ENABLED','Domain NPC contact attention only');checkActor(personId,'NPC');return evaluateContactAttention(load(id),personId);},
      contactRelations:()=>{if(!domain||origin!=='npc')deny('FEATURE_NOT_ENABLED','Domain NPC contact only');checkActor(personId,'NPC');return ownContactRelations(load(id),personId);},
      relationshipTo:partnerId=>{if(!domain||origin!=='npc')deny('FEATURE_NOT_ENABLED','Domain NPC relationship only');checkActor(personId,'NPC');return ownRelationship(load(id),personId,partnerId);},
      relationships:()=>{if(!domain||origin!=='npc')deny('FEATURE_NOT_ENABLED','Domain NPC relationship only');checkActor(personId,'NPC');return ownRelationships(load(id),personId);},
      evaluateContact:partnerId=>{if(!domain||origin!=='npc')deny('FEATURE_NOT_ENABLED','Domain NPC contact only');checkActor(personId,'NPC');return evaluateContact(load(id),personId,partnerId);},
      contactBoundary:partnerId=>{if(!domain||origin!=='npc')deny('FEATURE_NOT_ENABLED','Contact boundary requires Domain V2 NPC');checkActor(personId,'NPC');return ownContactBoundary(load(id),personId,partnerId);},
      evaluateContactBoundary:partnerId=>{if(!domain||origin!=='npc')deny('FEATURE_NOT_ENABLED','Contact boundary requires Domain V2 NPC');checkActor(personId,'NPC');return evaluateContactBoundary(load(id),personId,partnerId);},
      commitmentReliability:partnerId=>{if(!domain||origin!=='npc')deny('FEATURE_NOT_ENABLED','Contact reliability requires Domain V2 NPC');checkActor(personId,'NPC');return ownCommitmentReliability(load(id),personId,partnerId);},
      knownInterests:partnerId=>{if(!domain||origin!=='npc')deny('FEATURE_NOT_ENABLED','Disclosed interests require Domain V2 NPC');checkActor(personId,'NPC');return ownKnownPartnerInterests(load(id),personId,partnerId);},
      commitments:()=>{
        if(!domain||origin!=='npc')deny('FEATURE_NOT_ENABLED','Social commitments need a Domain V2 NPC');
        checkActor(personId,'NPC');return ownSocialCommitments(load(id),personId);
      },
      evaluateCommitmentResponse:commitmentId=>{
        if(!domain||origin!=='npc')deny('FEATURE_NOT_ENABLED','Social response requires Domain V2 NPC');
        checkActor(personId,'NPC');return evaluateSocialResponse(load(id),personId,commitmentId);
      },
      socialDecisionTrace:commitmentId=>{
        if(!domain||origin!=='npc')deny('FEATURE_NOT_ENABLED','Social trace requires Domain V2 NPC');
        checkActor(personId,'NPC');return ownSocialDecision(load(id),personId,commitmentId);
      },
      socialExpectations:()=>{
        if(!domain||origin!=='npc')deny('FEATURE_NOT_ENABLED','Social expectations need a Domain V2 NPC');
        checkActor(personId,'NPC');return ownSocialExpectations(load(id),personId);
      },
      planGoals:options=>{
        if(!domain||origin!=='npc')deny('FEATURE_NOT_ENABLED','Planning requires an explicit Domain V2 NPC binding');
        checkActor(personId,'NPC');return planDomainGoals(load(id),personId,options);
      },
      decide:options=>{
        if(!domain||origin!=='npc')deny('FEATURE_NOT_ENABLED','Decision requires an explicit Domain V2 NPC binding');
        checkActor(personId,'NPC');return evaluateDomainDecision(load(id),personId,options);
      },
      traceDecision:options=>{
        if(!domain||origin!=='npc')deny('FEATURE_NOT_ENABLED','Trace requires an explicit Domain V2 NPC binding');
        checkActor(personId,'NPC');return evaluateDomainDecision(load(id),personId,options);
      },
      whyNot:(actionId,options)=>{
        if(!domain||origin!=='npc')deny('FEATURE_NOT_ENABLED','Trace requires an explicit Domain V2 NPC binding');
        checkActor(personId,'NPC');return whyNotDomainDecision(load(id),personId,actionId,options);
      },
      beliefs:()=>{
        if(!domain||origin!=='npc')deny('FEATURE_NOT_ENABLED','Private beliefs require domain V2 NPC binding');
        checkActor(personId,'NPC');return domainBeliefsFor(load(id),personId);
      },
      /** Opt-in read-only, evidence-verified A2 projection. Does not rewrite legacy beliefs. */
      claims:()=>{
        if(!domain||origin!=='npc')deny('FEATURE_NOT_ENABLED','Private claims require domain V2 NPC binding');
        checkActor(personId,'NPC');
        return store._readConsistent(()=>{
          const state=load(id),records=state.memory?.byNpc?.[personId]?.records??[];
          // Query only needed canonical event rows. Never scan or expose the
          // public world feed or another resident's private memory.
          const ids=new Set();
          for(const m of records)if(m.propositions?.length){
            ids.add(m.sourceEventId);ids.add(m.memoryEventId);
            if(m.perceptionEventId)ids.add(m.perceptionEventId);
            for(const p of m.propositions)ids.add(p.asOfEventId);
          }
          const numbers=[...ids].map(eventId=>{
            if(typeof eventId!=='string'||!eventId.startsWith(`${id}:`))return -1;
            const n=Number(eventId.slice(id.length+1));
            return Number.isSafeInteger(n)&&n>=1&&n<=state.version?n:-1;
          }).filter(n=>n>=1);
          const proofs=new Map();
          for(let i=0;i<numbers.length;i+=160){
            const batch=numbers.slice(i,i+160);
            if(!batch.length)continue;
            const rows=store.db.prepare(`SELECT event_json FROM events WHERE world_id=? AND seq IN (${batch.map(()=>'?').join(',')})`).all(id,...batch);
            for(const row of rows){const event=JSON.parse(row.event_json);proofs.set(event.eventId,event);}
          }
          return ownDomainClaimsFor(state,personId,proofs);
        });
      },
      consolidate:request=>{
        if(!domain||origin!=='npc')deny('FEATURE_NOT_ENABLED','Consolidation requires domain V2 NPC binding');
        checkActor(personId,'NPC');
        return store.submit(id,'npc',{...request,action:{type:'CONSOLIDATE_MEMORY',actorId:personId}});
      },
      availableActions:options=>{
        if(!domain||origin!=='npc')deny('FEATURE_NOT_ENABLED','Registered actions require domain V2 NPC binding');
        checkActor(personId,'NPC');return availableRegisteredActions(load(id),personId,options);
      },
      actionState:options=>{
        if(!domain||origin!=='npc')deny('FEATURE_NOT_ENABLED','Action state requires domain V2 NPC binding');
        checkActor(personId,'NPC');return actionStateFor(load(id),personId,options);
      },
      submit(command){
        if(!command||!command.action||command.action.actorId!==personId)
          deny('POLICY_DENIED','Command actor is not the bound identity');
        checkActor(personId,origin==='npc'?'NPC':'PLAYER');
        return store.submit(id,origin,command);
      },
      // This is an actor-owned read, not a world-level private read endpoint.
      recall:filter=>{checkActor(personId,origin==='npc'?'NPC':'PLAYER');return store.recallFor(id,personId,filter);},
      personality:()=>{
        if(origin!=='npc')deny('POLICY_DENIED','Only an NPC has a portable personality');
        checkActor(personId,'NPC');
        const state=load(id);
        if(isDomainState(state))return structuredClone(state.personalities.profiles.find(p=>p.personId===personId));
        return portablePersonalityFor(state,personId)??null;
      },
      development:()=>{
        if(origin!=='npc')deny('POLICY_DENIED','Only an NPC has portable development');
        checkActor(personId,'NPC');
        if(domain)return ownDomainDevelopment(load(id),personId);
        return portableDevelopmentFor(load(id),personId);
      },
      explainHelpResponse:requestId=>{
        if(origin!=='npc')deny('POLICY_DENIED','Only an NPC planner can explain NPC help decisions');
        checkActor(personId,'NPC');
        if(domain)deny('FEATURE_NOT_ENABLED','Help policies belong to the legacy domain');
        return explainHelpResponse(load(id),personId,requestId);
      },
      suggestHelpResponse:requestId=>{
        if(origin!=='npc')deny('POLICY_DENIED','Only NPC planner can suggest NPC help decisions');
        checkActor(personId,'NPC');
        if(domain)deny('FEATURE_NOT_ENABLED','Help policies belong to the legacy domain');
        return suggestHelpResponse(load(id),personId,requestId);
      }
    });
    return Object.freeze({
      snapshot:options=>snapshot(id,options),
      frame:()=>frame(id),
      events:options=>publicEvents(id,options),
      changesSince:(fromVersion,options)=>changesSince(id,fromVersion,options),
      character:personId=>(domain?domainCharacter:characterPublicStatusV1)(load(id),personId),
      /** Life First L0/L1: canonical, opt-in food ledger with derived hunger. */
      lifeState(){
        alive();if(!domain)deny('FEATURE_NOT_ENABLED','Life needs Domain V2');
        const state=load(id),life=state.life;
        if(!life)return null;
        return structuredClone({...life,simMinute:state.simMinute,
          hunger:Object.fromEntries(Object.entries(life.residents).map(([personId,r])=>
            [personId,Math.max(0,Math.min(100,r.hungerBase+Math.floor((state.simMinute-r.atMinute)/30)))]))});
      },
      /** Non-resident visitor ledger, strictly read-only from outside the root. */
      externalVisitors(){alive();if(!domain)deny('FEATURE_NOT_ENABLED','Visitors need Domain V2');return structuredClone(load(id).externalVisits?.visits??[]);},
      visitorProgressDue(){const s=load(id),visit=s.externalVisits?.visits.find(visitorIsActive);
        return visit?{id:visit.id,minute:s.simMinute,due:externalVisitDue(s)}:null;},
      /** Trusted clock drives only a due, already invited visitor. */
      visitorControl({idempotencyKey,expectedVersion}={}){
        alive();if(!domain)deny('FEATURE_NOT_ENABLED','Visitors need Domain V2');
        if(typeof idempotencyKey!=='string'||!/^visitor-control-[A-Za-z0-9_-]{8,100}$/.test(idempotencyKey))deny('INVALID_VISITOR_CONTROL','Invalid visitor clock key');
        return store.submit(id,'system',{idempotencyKey,expectedVersion,action:{type:'EXTERNAL_VISIT_PROGRESS',actorId:'world'}});
      },
      /** Outside candidates remain read-only social evidence, never principals. */
      residencyProspects(){alive();if(!domain)deny('FEATURE_NOT_ENABLED','Candidate ledger needs Domain V2');return structuredClone(load(id).residencyProspects?.items??[]);},
      /** Conditional room offers and their canonical answers. */
      housingOffers(){alive();if(!domain)deny('FEATURE_NOT_ENABLED','Housing needs Domain V2');return structuredClone(load(id).residentialHousing?.offers??[]);},
      housingUnits(){return eligibleHousingUnits(load(id));},
      needsCottage(prospectId){return needsCottage(load(id),prospectId);},
      supportedHousingProspects(){return structuredClone(supportedHousingProspects(load(id),{renewAfterDecline:true}));},
      housingBuildFinance(){return housingBuildFinance(load(id));},
      assessHousingPosition(proposalId,personId){
        const state=load(id);
        const proposal=Object.hasOwn(state.communityConsent?.proposals??{},proposalId)?
          state.communityConsent.proposals[proposalId]:undefined;
        return assessHousingPosition(state,proposal,personId);
      },
      founderAuthorityState(){
        const state=load(id);return state.founderAuthority?structuredClone(state.founderAuthority):null;
      },
      governanceState(){
        const state=load(id),g=state.governance;
        if(!g)return null;
        const {election,...leadership}=g;
        return {...structuredClone(leadership),style:leadershipStyle(state),election:election?{
          openedAt:election.openedAt,closesAt:election.closesAt,electorate:[...election.electorate],
          voted:Object.keys(election.votes)}:null};
      },
      governanceControl({action,expectedVersion,idempotencyKey}){
        if(!['GOVERNANCE_FOUND','GOVERNANCE_UPGRADE_V2','GOVERNANCE_OPEN_ELECTION','GOVERNANCE_CLOSE_ELECTION'].includes(action?.type)||
           !/^governance-control-[a-z0-9-]+$/.test(idempotencyKey))deny('INVALID_GOVERNANCE_CONTROL','Invalid governance action');
        return store.submit(id,'system',{expectedVersion,idempotencyKey,action:{...action,actorId:'world'}});
      },
      cottageState(){
        const s=load(id),c=s.cottage,b=cottageHouse(s);
        if(!c||!b)return null;
        return structuredClone({...c,careRoomId:cottageFixtures(b).care.id,
          fridge:c.residentId?householdFridge(s,c.residentId):null,
          marketReserved:{bread:cottageEscrow(s,'bread'),apple:cottageEscrow(s,'apple')}});
      },
      cottageControl({type,expectedVersion,idempotencyKey}){
        if(!['COTTAGE_RAIN','COTTAGE_DELIVER'].includes(type)||!/^cottage-control-[a-z0-9-]+$/.test(idempotencyKey))
          deny('INVALID_COTTAGE_CONTROL','Invalid household supply action');
        return store.submit(id,'system',{expectedVersion,idempotencyKey,action:{type,actorId:'world'}});
      },
      admissionSupply(){return admissionSupply(load(id));},
      roomDecisionDue(){return roomDecisionDue(load(id));},
      reviewRoomOffer({offerId,expectedVersion}){
        alive();if(!domain)deny('FEATURE_NOT_ENABLED','Housing needs Domain V2');
        if(typeof offerId!=='string'||!/^housing-[A-Za-z0-9_-]{1,90}$/.test(offerId))deny('INVALID_ROOM_OFFER','Invalid offer ID');
        return store.submit(id,'system',{idempotencyKey:`housing-reply-${offerId}`,expectedVersion,
          action:{type:'RESIDENCE_ROOM_REVIEW',actorId:'world',offerId}});
      },
      residencyProspectDue(){const s=load(id);return {due:residencyProspectDue(s),minute:s.simMinute};},
      residencyProspectControl({idempotencyKey,expectedVersion}={}){
        alive();if(!domain)deny('FEATURE_NOT_ENABLED','Candidates need Domain V2');
        if(typeof idempotencyKey!=='string'||!/^prospect-control-[A-Za-z0-9_-]{8,100}$/.test(idempotencyKey))deny('INVALID_PROSPECT_CONTROL','Invalid candidate clock key');
        return store.submit(id,'system',{idempotencyKey,expectedVersion,action:{type:'RESIDENCE_GUEST_CONSIDER',actorId:'world'}});
      },
      /** One persisted household purchasing ledger; no extra world or SQLite database. */
      householdState(){
        alive();if(!domain)deny('FEATURE_NOT_ENABLED','Household needs Domain V2');
        return structuredClone(load(id).household??null);
      },
      householdControl({idempotencyKey,expectedVersion,action}={}){
        alive();if(!domain)deny('FEATURE_NOT_ENABLED','Household needs Domain V2');
        if(typeof idempotencyKey!=='string'||!/^household-control-[A-Za-z0-9_-]{8,100}$/.test(idempotencyKey)||
           !action||!['HOUSEHOLD_OPEN','HOUSEHOLD_DELIVER','HOUSEHOLD_CANCEL','HOUSEHOLD_MARKET_SUPPLY','HOUSEHOLD_DELAY_DELIVERY','HOUSEHOLD_ARCHIVE'].includes(action.type))
          deny('INVALID_HOUSEHOLD_CONTROL','Invalid household action');
        return store.submit(id,'system',{idempotencyKey,expectedVersion,action:{...action,actorId:'world'}});
      },
      civicGreenState(){
        alive();if(!domain)deny('FEATURE_NOT_ENABLED','Public gardens need Domain V2');
        return structuredClone(load(id).civicGreen??null);
      },
      /** Finite shared vegetable plots in the same event journal; no new world. */
      gardenState(){
        alive();if(!domain)deny('FEATURE_NOT_ENABLED','Garden needs Domain V2');
        return structuredClone(load(id).garden??null);
      },
      gardenControl({idempotencyKey,expectedVersion,action}={}){
        alive();if(!domain)deny('FEATURE_NOT_ENABLED','Garden needs Domain V2');
        if(typeof idempotencyKey!=='string'||!/^garden-control-[A-Za-z0-9_-]{8,100}$/.test(idempotencyKey)||
          (!['GARDEN_OPEN','GARDEN_ARCHIVE','GARDEN_COOK_ENABLE','GARDEN_ADVANCED_ENABLE','GARDEN_WEATHER_ENABLE','GARDEN_ADD_PLOT'].includes(action?.type))||(action.type==='GARDEN_OPEN'&&!Array.isArray(action.plots)))
          deny('INVALID_GARDEN_CONTROL','Invalid garden setup');
        return store.submit(id,'system',{idempotencyKey,expectedVersion,action:{...action,actorId:'world'}});
      },
      /** Verified, finite paid commissions in the same journal and household budget. */
      livelihoodState(){
        alive();if(!domain)deny('FEATURE_NOT_ENABLED','Livelihood needs Domain V2');
        return structuredClone(load(id).livelihood??null);
      },
      livelihoodControl({idempotencyKey,expectedVersion,action}={}){
        alive();if(!domain)deny('FEATURE_NOT_ENABLED','Livelihood needs Domain V2');
        if(typeof idempotencyKey!=='string'||!/^livelihood-control-[A-Za-z0-9_-]{8,100}$/.test(idempotencyKey)||
           !action||!['LIVELIHOOD_OPEN','LIVELIHOOD_RENEW','LIVELIHOOD_OBSERVE','LIVELIHOOD_OBSERVE_V2','LIVELIHOOD_CANCEL','LIVELIHOOD_AUTH_EXPIRE'].includes(action.type))
          deny('INVALID_LIVELIHOOD_CONTROL','Invalid livelihood action');
        return store.submit(id,'system',{idempotencyKey,expectedVersion,action:{...action,actorId:'world'}});
      },
      /** Journaled AI cognition trail: proposals and their validated outcome, never world writes. */
      cognitionState(){
        alive();if(!domain)deny('FEATURE_NOT_ENABLED','Cognition needs Domain V2');
        return structuredClone(load(id).cognition??null);
      },
      cognitionControl({idempotencyKey,expectedVersion,action}={}){
        alive();if(!domain)deny('FEATURE_NOT_ENABLED','Cognition needs Domain V2');
        if(typeof idempotencyKey!=='string'||!/^cognition-control-[A-Za-z0-9_-]{8,100}$/.test(idempotencyKey)||
           !action||!['COGNITION_OPEN','COGNITION_DIALOGUE_UPGRADE','COGNITION_RECORD','COGNITION_INTENT','COGNITION_SPEAK'].includes(action.type))
          deny('INVALID_COGNITION_CONTROL','Invalid cognition action');
        return store.submit(id,'system',{idempotencyKey,expectedVersion,action:{...action,actorId:'world'}});
      },
      waterState(){
        alive();if(!domain)deny('FEATURE_NOT_ENABLED','Water needs Domain V2');
        const s=load(id);if(!s.water)return null;
        return structuredClone({...s.water,simMinute:s.simMinute,
          candidates:Object.keys(s.people).filter(id=>waterCandidate(s,id)),block:waterBlock(s),
          relayCandidates:waterRelayCandidates(s,{allowEmpty:s.founderAuthority?.ruleVersion===2}),
          interruption:s.water.task?waterUrgency(s,s.water.task.actorId):null,
          balance:{opening:80+s.water.config.openingWater,recharged:s.water.recharged,
            used:s.houseCare.waterUsed,current:s.water.waterAvailable+s.water.canisterWater+s.houseCare.waterRemaining}});
      },
      waterControl({idempotencyKey,expectedVersion,action}={}){
        alive();if(!domain)deny('FEATURE_NOT_ENABLED','Water needs Domain V2');
        if(typeof idempotencyKey!=='string'||!/^water-control-[A-Za-z0-9_-]{8,100}$/.test(idempotencyKey)||
          !['WATER_OPEN','WATER_WEATHER_ENABLE','WATER_RECHARGE','WATER_OBSERVE','WATER_WAIT','WATER_CATCHMENT_DELIVER'].includes(action?.type))deny('INVALID_WATER_CONTROL','Invalid water control');
        return store.submit(id,'system',{idempotencyKey,expectedVersion,action:{...action,actorId:'world'}});
      },
      /** H2c: canonical ownership/location/access ledger for physical objects. */
      propertyState(){
        alive();if(!domain)deny('FEATURE_NOT_ENABLED','Property needs Domain V2');
        const state=load(id),property=state.property;
        return property?structuredClone({...property,initialItems:propertyProfile(state).items,simMinute:state.simMinute}):null;
      },
      toolControl({idempotencyKey,expectedVersion,action}={}){
        alive();if(!domain||typeof idempotencyKey!=='string'||!/^tool-control-[A-Za-z0-9_-]{8,100}$/.test(idempotencyKey)||!['TOOL_ENABLE','TOOL_DIAGNOSTICS_ENABLE','TOOL_MANUFACTURING_ENABLE','TOOL_TRADE_ENABLE','TOOL_SERVICES_ENABLE','TOOL_INFRASTRUCTURE_ENABLE','TOOL_EQUIPMENT_ENABLE','TOOL_PUMP_ENABLE','TOOL_COMPUTER_ENABLE','TOOL_DOORS_ENABLE','TOOL_DELIVER'].includes(action?.type))deny('INVALID_TOOL_CONTROL','Invalid tool control');
        return store.submit(id,'system',{idempotencyKey,expectedVersion,action:{type:action.type,actorId:'world'}});
      },
      openProperty({idempotencyKey,expectedVersion}={}){
        alive();if(!domain)deny('FEATURE_NOT_ENABLED','Property needs Domain V2');
        if(typeof idempotencyKey!=='string'||!/^property-open-[A-Za-z0-9_-]{8,72}$/.test(idempotencyKey))
          deny('INVALID_PROPERTY_KEY','Invalid property opening key');
        return store.submit(id,'system',{idempotencyKey,expectedVersion,action:{type:'PROPERTY_OPEN',actorId:'world'}});
      },
      relocateP06Cabinet(expectedVersion){
        alive();if(!domain)deny('FEATURE_NOT_ENABLED','Cabinet relocation requires Domain V2');
        return store.submit(id,'system',{idempotencyKey:'property-relocate-p06-cabinet',expectedVersion,
          action:{type:'PROPERTY_RELOCATE_CABINET',actorId:'world'}});
      },
      openLife({idempotencyKey,expectedVersion}={}){
        alive();if(!domain)deny('FEATURE_NOT_ENABLED','Life needs Domain V2');
        if(typeof idempotencyKey!=='string'||!/^life-open-[A-Za-z0-9_-]{8,72}$/.test(idempotencyKey))
          deny('INVALID_LIFE_KEY','Invalid life opening key');
        return store.submit(id,'system',{idempotencyKey,expectedVersion,
          action:{type:'LIFE_OPEN',actorId:'world'}});
      },
      /** Only the trusted household host can archive closed food receipts. */
      lifeControl({idempotencyKey,expectedVersion,action}={}){
        alive();if(!domain)deny('FEATURE_NOT_ENABLED','Life needs Domain V2');
        if(typeof idempotencyKey!=='string'||!/^life-control-[A-Za-z0-9_-]{8,100}$/.test(idempotencyKey)||
          action?.type!=='LIFE_ARCHIVE')deny('INVALID_LIFE_CONTROL','Invalid life control');
        return store.submit(id,'system',{idempotencyKey,expectedVersion,action:{type:'LIFE_ARCHIVE',actorId:'world'}});
      },
      /** Trusted-only bounded terminal contact ledger; NPCs cannot invoke compaction. */
      contactState(){
        alive();if(!domain)deny('FEATURE_NOT_ENABLED','Contact needs Domain V2');
        return structuredClone(load(id).socialContacts??null);
      },
      contactControl({idempotencyKey,expectedVersion,action}={}){
        alive();if(!domain)deny('FEATURE_NOT_ENABLED','Contact needs Domain V2');
        if(typeof idempotencyKey!=='string'||!/^contact-control-[A-Za-z0-9_-]{8,100}$/.test(idempotencyKey)||
          action?.type!=='ARCHIVE_CONTACTS')deny('INVALID_CONTACT_CONTROL','Invalid contact control');
        return store.submit(id,'system',{idempotencyKey,expectedVersion,
          action:{type:'ARCHIVE_CONTACTS',actorId:'world'}});
      },
      communityControl({idempotencyKey,expectedVersion,action}={}){
        alive();if(!domain)deny('FEATURE_NOT_ENABLED','Community needs Domain V2');
        if(typeof idempotencyKey!=='string'||!/^community-control-[A-Za-z0-9_-]{8,100}$/.test(idempotencyKey)||
          !['COMMUNITY_ARCHIVE','COMMUNITY_ARCHIVE_COMPLETED'].includes(action?.type))deny('INVALID_COMMUNITY_CONTROL','Invalid community control');
        return store.submit(id,'system',{idempotencyKey,expectedVersion,
          action:{type:action.type,actorId:'world'}});
      },
      institutionsState(){
        alive();if(!domain)deny('FEATURE_NOT_ENABLED','Institutions need Domain V2');
        return structuredClone(load(id).institutions??null);
      },
      emigrationState(){
        alive();if(!domain)deny('FEATURE_NOT_ENABLED','Emigration needs Domain V2');
        return structuredClone(load(id).emigration??null);
      },
      officeWorkState(){
        alive();if(!domain)deny('FEATURE_NOT_ENABLED','Office work needs Domain V2');
        return structuredClone(load(id).officeWork??null);
      },
      /** H2b: trusted, read-only derived hygiene; remains in canonical world. */
      careState(){
        alive();if(!domain)deny('FEATURE_NOT_ENABLED','Care needs Domain V2');
        const state=load(id),c=state.houseCare;
        if(!c)return null;
        return structuredClone({...c,simMinute:state.simMinute,bathroom:state.localSpace?.config.careBathroom,careRooms:state.localSpace?.config.houseProfile?.careRooms??null,
          needs:Object.fromEntries(Object.entries(c.residents).map(([personId,r])=>{
            const dt=state.simMinute-r.atMinute;
            return [personId,{hygiene:Math.max(0,Math.min(100,r.hygieneBase-Math.floor(dt/25))),
              bladder:Math.max(0,Math.min(100,r.bladderBase+Math.floor(dt/15)))}];
          }))});
      },
      openCare({idempotencyKey,expectedVersion}={}){
        alive();if(!domain)deny('FEATURE_NOT_ENABLED','Care needs Domain V2');
        if(typeof idempotencyKey!=='string'||!/^house-care-[A-Za-z0-9_-]{8,100}$/.test(idempotencyKey))
          deny('INVALID_CARE_KEY','Invalid care opening key');
        return store.submit(id,'system',{idempotencyKey,expectedVersion,action:{type:'CARE_OPEN',actorId:'world'}});
      },
      observeCare({idempotencyKey,expectedVersion,personId}={}){
        alive();if(!domain)deny('FEATURE_NOT_ENABLED','Care needs Domain V2');
        if(typeof idempotencyKey!=='string'||!/^house-care-[A-Za-z0-9_-]{8,100}$/.test(idempotencyKey)||
          typeof personId!=='string')deny('INVALID_CARE_KEY','Invalid trusted care observation');
        return store.submit(id,'system',{idempotencyKey,expectedVersion,
          action:{type:'CARE_OBSERVE',actorId:'world',personId}});
      },
      reviewCare({idempotencyKey,expectedVersion}={}){
        alive();if(!domain)deny('FEATURE_NOT_ENABLED','Care needs Domain V2');
        if(typeof idempotencyKey!=='string'||!/^house-care-[A-Za-z0-9_-]{8,100}$/.test(idempotencyKey))
          deny('INVALID_CARE_KEY','Invalid care review key');
        return store.submit(id,'system',{idempotencyKey,expectedVersion,
          action:{type:'CARE_REVIEW',actorId:'world'}});
      },
      /** P15: trusted, simulated counterparty policy only; never exposed to clients or Mind. */
      respondSupplier({idempotencyKey,expectedVersion,proposalId}={}){
        alive();if(!domain)deny('FEATURE_NOT_ENABLED','Supplier replies require Domain V2');
        if(typeof idempotencyKey!=='string'||!/^supplier-reply-[a-z0-9_-]{8,90}$/.test(idempotencyKey)||
           typeof proposalId!=='string'||!/^trade-[a-f0-9]{24}$/.test(proposalId))
          deny('INVALID_SUPPLIER_REPLY','Invalid trusted supplier reply');
        return store.submit(id,'system',{idempotencyKey,expectedVersion,
          action:{type:'COMMUNITY_SUPPLIER_RESPOND',actorId:'world',proposalId}});
      },
      /** House H0: journalled agreements. Approval is NEVER a construction receipt. */
      communityConsentState(){
        alive();if(!domain)deny('FEATURE_NOT_ENABLED','Community agreements require Domain V2');
        return structuredClone(load(id).communityConsent??null);
      },
      /** Trusted internal navigation geometry for host path planning; never returned by public API. */
      localSpaceState(){
        alive();if(!domain)deny('FEATURE_NOT_ENABLED','Local space requires Domain V2');
        return structuredClone(load(id).localSpace??null);
      },
      /** P2d: canonical construction projection and trusted lifecycle actions. */
      furnishingState(options){
        alive();return domain?projectFurnishings(load(id),options):null;
      },
      furnishingUseState(){
        alive();return domain?projectFurnishingUses(load(id)):[];
      },
      furnishingUserBusy(actorId){
        alive();return domain&&(load(id).furnishings?.orders.some(o=>o.use?.actorId===actorId)??false);
      },
      furnishingUseObserve(orderId,expectedVersion){
        alive();return store.submit(id,'system',{expectedVersion,idempotencyKey:`furnish-use-observe-${orderId}-${expectedVersion}`,
          action:{type:'FURNISH_USE_OBSERVE',actorId:'world',orderId}});
      },
      furnishingWorkPending(){
        alive();return load(id).furnishings?.orders.some(o=>o.deliveredAt!==null&&o.placedAt===null)??false;
      },
      furnishingDeliveryDue(){
        alive();const state=load(id);
        return state.furnishings?.orders.find(o=>o.deliveredAt===null&&state.simMinute>=o.dueAt)?.id??null;
      },
      furnishingDelivery(orderId,expectedVersion){
        alive();
        return store.submit(id,'system',{expectedVersion,idempotencyKey:`furnish-control-${orderId}`,
          action:{type:'FURNISH_DELIVER',actorId:'world',orderId}});
      },
      /** Canonical, read-only cadastral survey ledger; no ownership or building permissions. */
      citySurveyState(){
        alive();if(!domain)deny('FEATURE_NOT_ENABLED','City survey requires Domain V2');
        return structuredClone(load(id).citySurveys??{schemaVersion:1,districts:{}});
      },
      /** Only trusted in-process host code can publish surveyed district parcels. */
      surveyCityDistrict({idempotencyKey,expectedVersion,districtId,designHash,bounds,parcels}={}){
        alive();if(!domain)deny('FEATURE_NOT_ENABLED','City survey requires Domain V2');
        if(typeof idempotencyKey!=='string'||!/^city-survey-[a-f0-9]{24}$/.test(idempotencyKey)||
          !Number.isSafeInteger(expectedVersion)||expectedVersion<0)
          deny('CITY_SURVEY_INVALID','Invalid trusted survey command');
        return store.submit(id,'system',{idempotencyKey,expectedVersion,action:{type:'CITY_SURVEY',actorId:'world',districtId,designHash,bounds,parcels}});
      },
      constructionState(){
        alive();if(!domain)deny('FEATURE_NOT_ENABLED','Construction requires Domain V2');
        return structuredClone(load(id).construction??null);
      },
      // Trusted in-process observation only; not exposed to NPC/HTTP/LLM ports.
      activityAuditState(){alive();if(!domain)deny('FEATURE_NOT_ENABLED','Audit requires Domain V2');return activityAudit(load(id));},
      studyAuditState(intent){alive();if(!domain)deny('FEATURE_NOT_ENABLED','Audit requires Domain V2');return studyAudit(load(id),intent);},
      // Trusted verification only: committed local route evidence, no private memories or raw state.
      movementAuditEvents(){
        alive();if(!domain)deny('FEATURE_NOT_ENABLED','Audit requires Domain V2');
        const types=new Set(['LocalMoveRequestedV2','LocalWorldRouteRequestedV2','LocalSearchRequestedV3','LocalGoalChosenV2','LocalPositionAdvancedV2','LocalMoveInterruptedV1']);
        return store.events(id).filter(e=>types.has(e.type)||e.type==='LocalPerceptionEvaluatedV2'&&e.payload.choice==='APPROACH'&&e.payload.stepTask&&e.payload.target).map(e=>({seq:e.seq,simMinute:e.simMinute,type:e.type,causationId:e.causationId,payload:e.type==='LocalPerceptionEvaluatedV2'?{personId:e.payload.personId,at:e.payload.at,choice:'APPROACH',target:{x:e.payload.target.x,y:e.payload.target.y}}:structuredClone(e.payload)}));
      },
      constructionWorkerBlock(personId){
        return constructionBlock(load(id),personId);
      },
      workshopWorkerOnDuty(personId){
        return workshopOnDuty(load(id),personId);
      },
      constructionWorkerOnDuty(personId){
        return constructionOnDuty(load(id).construction?.project,personId);
      },
      localMarketState(){
        return structuredClone(load(id).localMarket??null);
      },
      marketControl({idempotencyKey,expectedVersion,action}={}){
        alive();if(!domain)deny('FEATURE_NOT_ENABLED','Market needs Domain V2');
        if(typeof idempotencyKey!=='string'||!/^market-control-[A-Za-z0-9_-]{8,100}$/.test(idempotencyKey)||
           action?.type!=='MARKET_PRICING_ENABLE')deny('INVALID_MARKET_CONTROL','Invalid market action');
        return store.submit(id,'system',{idempotencyKey,expectedVersion,action:{...action,actorId:'world'}});
      },
      fiscalState(){
        alive();if(!domain)deny('FEATURE_NOT_ENABLED','Fiscal ledger needs Domain V2');
        return structuredClone(load(id).fiscalLedger??null);
      },
      fiscalControl({idempotencyKey,expectedVersion,action}={}){
        alive();if(!domain)deny('FEATURE_NOT_ENABLED','Fiscal ledger needs Domain V2');
        if(typeof idempotencyKey!=='string'||!/^fiscal-control-[A-Za-z0-9_-]{8,100}$/.test(idempotencyKey)||
           !['FISCAL_OPEN','FISCAL_OPEN_ACCOUNT','FISCAL_TRANSFER','FISCAL_EXTERNAL_FLOW'].includes(action?.type))
          deny('INVALID_FISCAL_CONTROL','Invalid fiscal action');
        return store.submit(id,'system',{idempotencyKey,expectedVersion,action:{...action,actorId:'world'}});
      },
      marketWorkerOnDuty(personId){
        const state=load(id);
        return marketOnDuty(state.localMarket,personId,state.simMinute);
      },
      retailEmploymentOffers(){return structuredClone(retailEmploymentOffers(load(id)));},
      marketSellerPresent(stallId){
        return marketSellerPresent(load(id),stallId);
      },
      expandMap({idempotencyKey,expectedVersion,width,height,contextId,passages}={}){
        alive();if(!domain)deny('FEATURE_NOT_ENABLED','Map expansion requires Domain V2');
        if(typeof idempotencyKey!=='string'||!/^map-expand-[A-Za-z0-9_-]{8,80}$/.test(idempotencyKey)||
          !Number.isSafeInteger(expectedVersion)||expectedVersion<0)
          deny('INVALID_MAP_EXPANSION','Invalid trusted expansion command');
        return store.submit(id,'system',{idempotencyKey,expectedVersion,
          action:{type:'MAP_EXPAND',actorId:'world',width,height,contextId,passages}});
      },
      constructionControl({idempotencyKey,expectedVersion,action}={}){
        alive();if(!domain)deny('FEATURE_NOT_ENABLED','Construction requires Domain V2');
        const allowed=['CONSTRUCTION_REGISTER','CONSTRUCTION_ORDER','CONSTRUCTION_DELIVER','CONSTRUCTION_START',
          'CONSTRUCTION_WORK_MINUTE','CONSTRUCTION_PAUSE','CONSTRUCTION_COMPLETE','CONSTRUCTION_CANCEL'];
        if(typeof idempotencyKey!=='string'||!/^construction-control-[A-Za-z0-9_-]{8,100}$/.test(idempotencyKey)||
          !allowed.includes(action?.type))deny('INVALID_CONSTRUCTION_CONTROL','Invalid trusted construction action');
        return store.submit(id,'system',{idempotencyKey,expectedVersion,action:{...action,actorId:'world'}});
      },
      advance(request,{includeSnapshot=true}={}){
        alive();
        if(typeof includeSnapshot!=='boolean')deny('INVALID_READ','Invalid snapshot response policy');
        const receipt=store.advanceBy(id,request);
        return includeSnapshot?{receipt,snapshot:snapshot(id)}:{receipt};
      },
      /** Trusted host models may invoke NPC actions; clients must not receive the binder. */
      npc(personId){checkActor(personId,'NPC');return actorPort(personId,'npc');},
      /** Called ONLY after the host authenticates a credential through its own verifier. */
      player(credential){
        alive();
        if(domain)deny('POLICY_DENIED','Domain V2 has no PLAYER identity or implicit principal authority');
        if(!authorizePlayer)deny('POLICY_DENIED','No player authenticator configured');
        const personId=authorizePlayer(credential,Object.freeze({worldId:id}));
        if(typeof personId!=='string'||personId!==load(id).protagonistId)
          deny('POLICY_DENIED','Credential does not bind to world observer');
        checkActor(personId,'PLAYER');
        return actorPort(personId,'player');
      },
      /** Personal memory is never a public snapshot or caller-selected reader. */
      companion(personId){checkActor(personId,'NPC');if(domain)deny('FEATURE_NOT_ENABLED','No implicit legacy companion module');return createCompanionPort(store,id,personId);},
      verify:()=>{alive();return store.verify(id);},
    });
  };
  return Object.freeze({
    apiVersion:'1.0.0',
    createWorld(seed,{enableScheduler=true,schedulerSeed=173,venueDefinitions=null,resumeVerification='strict'}={}){
      alive();
      if(!seed||!validWorldId(seed.worldId))deny('INVALID_WORLD','Invalid world ID');
      store.bootstrapWorld(seed,{enableScheduler,schedulerSeed,venueDefinitions},{resumeVerification});
      return world(seed.worldId,{domainContractVersion:seed.schemaVersion===3?2:1});
    },
    world,
    /** Trusted root only: never forward migration or private receipts to actor ports. */
    enableFounderAuthority(worldId){load(worldId);return store.enableFounderAuthority(worldId);},
    upgradeFounderApprovalPolicy(worldId){load(worldId);return store.upgradeFounderApprovalPolicy(worldId);},
    upgradeActionLedger(worldId){load(worldId);return store.upgradeActionLedger(worldId);},
    upgradeActionLedgerV3(worldId){load(worldId);return store.upgradeActionLedgerV3(worldId);},
    actionReceipt(worldId,executionId){load(worldId);return store.actionReceipt(worldId,executionId);},
    /** Trusted root only: signed checkpoints contain the full private world state. */
    createVerifiedCheckpoint(worldId){load(worldId);return store.createVerifiedCheckpoint(worldId);},
    restoreVerifiedCheckpoint(worldId,options){load(worldId);return store.restoreVerifiedCheckpoint(worldId,options);},
    refreshVerifiedCheckpoint(worldId){load(worldId);return store.refreshVerifiedCheckpoint(worldId);},
    runHostTransaction(step){alive();return store.runHostTransaction(step,{reuseReadProjection:true});},
    close(){if(!closed){closed=true;store.close();}}
  });
}
