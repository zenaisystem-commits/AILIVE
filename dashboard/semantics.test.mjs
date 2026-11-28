import test from 'node:test';
import assert from 'node:assert/strict';
import {formatSimTime,eventMinute,eventDescription,isRoutineEvent,roomShortLabel,fitLabel,activityLabel,eventCategory} from './semantics.mjs';

test('public journal field at has precedence; time is always a real simulated clock',()=>{
  assert.equal(eventMinute({at:481,simMinute:999}),481);
  assert.equal(eventMinute({simMinute:540}),540);
  assert.equal(eventMinute({at:'481'}),null);
  assert.equal(formatSimTime(eventMinute({at:481})),'Tag 1 · 08:01');
  assert.equal(formatSimTime(1441),'Tag 2 · 00:01');
  assert.equal(formatSimTime(null),'Zeit unbekannt');
});

test('descriptions distinguish requests, confirmed moves and blocked outcomes without inventing actions',()=>{
  assert.equal(eventDescription({type:'LocalMoveRequestedV2',target:{x:5,y:2}}),'Weg zu Kachel (5/2) angefordert');
  assert.equal(eventDescription({type:'LocalPositionAdvancedV2',tile:{x:5,y:2},outcome:'MOVED'}),'Bewegung zu Kachel (5/2) bestätigt');
  assert.match(eventDescription({type:'LocalPositionAdvancedV2',outcome:'BLOCKED'}),/nicht bestätigt/);
  assert.equal(eventDescription({type:'LocalDoorChangedV2',open:false}),'Tür geschlossen');
  assert.equal(eventDescription({type:'LocalMoveInterruptedV1',reason:'FOOD',from:{x:18,y:29}}),'Weg wegen Hunger auf Kachel (18/29) unterbrochen');
  assert.equal(isRoutineEvent({type:'LocalMoveInterruptedV1',reason:'FOOD'}),false);
  assert.equal(eventDescription({type:'SomeFutureEventV9'}),'Weiteres Ereignis dokumentiert');
  assert.equal(isRoutineEvent({type:'LocalPositionAdvancedV2',outcome:'BLOCKED'}),false);
  assert.equal(isRoutineEvent({type:'LocalPositionAdvancedV2',outcome:'MOVED'}),true);
  assert.equal(eventDescription({type:'LocalPositionAdvancedV2',outcome:'ARRIVED',tile:{x:8,y:4}}),'Wegziel (8/4) erreicht');
  assert.equal(eventDescription({type:'LocalGoalChosenV2',choice:'BUSY'}),'Aktuell beschäftigt – kein neues Wegziel');
  assert.equal(activityLabel('WAIT'),'wartet');
  assert.equal(eventDescription({type:'ExternalVisitorPeerMetV1'}),'Hat einen Außenkontakt persönlich im Hof getroffen');
  assert.equal(eventCategory({type:'ExternalVisitorPeerMetV1'}),'SOCIAL');
});

test('room plaques use short labels and never exceed available width',()=>{
  const fake={measureText:text=>({width:text.length*8})};
  assert.equal(roomShortLabel({kind:'kitchen',title:'Küche & Essen'}),'Küche');
  assert.equal(roomShortLabel({kind:'utility',title:'Hauswirtschaft'}),'Wäsche');
  assert.equal(fitLabel(fake,'Hauswirtschaft',24),'Ha…');
  assert.ok(fake.measureText(fitLabel(fake,'Freies Zimmer',40)).width<=40);
  assert.equal(fitLabel(fake,'Küche',0),'');
});


test('read-only chronicle filters classify real public event types',()=>{
 assert.equal(eventCategory({type:'ConstructionCompletedV2'}),'BUILD');
 assert.equal(eventCategory({type:'LifeSupplyChangedV1',stallId:'market-1'}),'MARKET');
 assert.equal(eventCategory({type:'MarketSaleCompletedV1'}),'MARKET');
 assert.equal(eventCategory({type:'LifeFoodChangedV1'}),'SUPPLY');
 assert.equal(eventCategory({type:'LocalMoveInterruptedV1',reason:'CARE'}),'ACTIVITY');
 assert.equal(eventCategory({type:'ResidencyProspectOpenedV1'}),'SOCIAL');
 assert.equal(eventDescription({type:'ResidencyProspectRespondedV1',status:'INTERESTED'}),'Außenkontakt interessiert sich für das Zusammenleben');
 assert.equal(eventDescription({type:'ResidencyProspectVotedV1',status:'SUPPORTED'}),'Gemeinschaft unterstützt die Kandidatur');
 assert.equal(eventCategory({type:'SomeFutureEventV9'}),'ACTIVITY');
});

import {alphaActivityLabel,alphaIntentLabel,alphaStageLabel,alphaContactLabel} from './semantics.mjs';
test('alpha inspector distinguishes observed activity, unconfirmed intention and contact outcome',()=>{
 assert.equal(alphaActivityLabel({activity:'WAIT'}),'Wartet (Grund nicht belegt)');
 assert.equal(alphaActivityLabel({activity:'WAIT',moving:true,task:'PRACTICE'}),'Unterwegs');
 assert.equal(alphaActivityLabel({activity:'WAIT',rest:'DAY_RECOVERY'}),'Geschützte Tageserholung');
 assert.equal(alphaIntentLabel('REST'),'Erholung');assert.equal(alphaStageLabel('ACTIVE'),'in Bearbeitung');
 assert.equal(alphaContactLabel('DECLINED'),'abgelehnt');assert.equal(alphaContactLabel('INVITED'),'eingeladen');
});

import {alphaViewState} from './semantics.mjs';
test('Alpha life view defaults to observation, keeps legacy views and separates developer visibility from write authority',()=>{
 assert.deepEqual(alphaViewState('ALPHA_HOME_V1',false,false),{alpha:true,developer:false,showAdvanced:false,showObservationNotice:false});
 assert.deepEqual(alphaViewState('ALPHA_HOME_V1',true,true),{alpha:true,developer:true,showAdvanced:true,showObservationNotice:true});
 assert.deepEqual(alphaViewState(null,false,true),{alpha:false,developer:false,showAdvanced:true,showObservationNotice:false});
 assert.equal(alphaViewState('ALPHA_HOME_V1',true,false).showObservationNotice,true);
});

test('cottage procurement journal distinguishes a request, approval and withdrawal without implying delivery',()=>{
 assert.match(eventDescription({type:'CottageProcurementRequestedV1'}),/angefragt/);
 assert.match(eventDescription({type:'CottageProcurementApprovedV1'}),/genehmigt/);
 assert.match(eventDescription({type:'CottageProcurementCancelledV1'}),/zurückgezogen/);
 assert.equal(eventCategory({type:'CottageProcurementApprovedV1'}),'SUPPLY');
});

import {homeOverview} from './semantics.mjs';
test('home overview separates kitchen, garden, depot, cargo and water; no invented totals',()=>{
 const h=homeOverview({residents:[{id:'p',name:'Mia'}],lifeSummary:{fridge:{bread:0,apple:3}},household:{balanceCents:60000,reservedCents:0,resourceAwareness:{depot:{bread:8,apple:6},cargo:{bread:2,apple:0},logisticsNeeded:true},pending:{id:'a',food:'bread',quantity:4,deliverAt:600},deliveryDelay:{orderId:'a',deliverAfter:660}},settlementCapacity:{utilityWater:{readyInHouse:0,atSource:120}},livelihood:{earnedCents:2400,availableOffers:0,requiredMinutes:25,active:{actorId:'p',creditedMinutes:12}},produceStock:[{quantity:3},{quantity:4}],gardenPlants:[{name:'Salat',plantedAt:1,tendedAt:2,progress:1,ripe:true},{name:'Karotte',plantedAt:null,progress:0}],taskLiveness:{supply:{actorId:'p',phase:'DELIVER',food:'bread',quantity:2}}});
 assert.equal(h.food,3);assert.equal(h.produce,7);assert.equal(h.depot,14);assert.equal(h.cargo,2);assert.equal(h.water,0);assert.equal(h.well,120);assert.equal(h.cash,60000);assert.equal(h.reserved,0);assert.equal(h.earned,2400);assert.equal(h.offers,0);assert.deepEqual(h.work,{name:'Mia',minutes:12,required:25});assert.equal(h.supply.phase,'Ausliefern');assert.equal(h.pending.due,660);assert.equal(h.crops[0].state,'Erntereif');assert.equal(h.crops[1].state,'Nicht bepflanzt');
});
test('home overview preserves unknown data, empty stocks and inactive work separately',()=>{
 const h=homeOverview({lifeSummary:{fridge:{bread:0}},settlementCapacity:{utilityWater:{readyInHouse:null,atSource:0}}});
 assert.equal(h.food,null);assert.equal(h.bread,0);assert.equal(h.apple,null);assert.equal(h.water,null);assert.equal(h.well,0);assert.equal(h.produce,null);assert.equal(h.depot,null);assert.equal(h.workKnown,false);assert.equal(h.supplyKnown,false);assert.equal(h.crops,null);
 const empty=homeOverview({lifeSummary:{fridge:{bread:0,apple:0}},livelihood:{active:null,availableOffers:0},produceStock:[],gardenPlants:[],taskLiveness:{supply:null}});
 assert.equal(empty.food,0);assert.equal(empty.produce,0);assert.equal(empty.offers,0);assert.equal(empty.workKnown,true);assert.equal(empty.work,null);assert.equal(empty.supplyKnown,true);
});

import {observationSignals,observationEvidence,appendObservationSample} from './semantics.mjs';
test('observation signals distinguish unavailable measurements, distribution and shortage without diagnosing a defect',()=>{
 assert.deepEqual(observationSignals({}),[]);
 const world={residents:[{id:'p',name:'Mia'}],lifeSummary:{fridge:{bread:0,apple:0},hunger:{p:92}},settlementCapacity:{utilityWater:{readyInHouse:0,atSource:120}},livelihood:{availableOffers:0,active:null},gardenPlants:[{plantedAt:1,ripe:true}]};
 const hints=observationSignals(world);assert.deepEqual(hints.map(h=>h.id),['water','food','hunger','work','garden']);
 assert.match(hints[0].observation,/120/);assert.match(hints[1].observation,/unbekannt/);assert.match(hints[2].observation,/Mia: 92/);
 assert.equal(observationSignals({...world,settlementCapacity:{utilityWater:{readyInHouse:0,atSource:0}}})[0].title,'Wasservorrat');
 assert.ok(!observationSignals({...world,livelihood:{availableOffers:0,active:{actorId:'p'}}}).some(h=>h.id==='work'));
});
test('public evidence filters by actor, category and routine and reports total coverage separately',()=>{
 const events=[{sequence:1,at:1,personId:'p',type:'LocalMoveRequestedV2'},{sequence:2,at:2,personId:'p',type:'WaterCatchmentChangedV1'},{sequence:3,at:4,personId:'q',type:'MarketSaleCompletedV1'},{sequence:4,at:4,personId:'p',type:'CottageFoodDeliveredV1'},{sequence:5,type:'Invalid'}];
 let e=observationEvidence(events,{person:'p',limit:1});assert.equal(e.loaded,4);assert.equal(e.matching,2);assert.equal(e.from,1);assert.equal(e.to,4);assert.deepEqual(e.rows.map(r=>r.sequence),[4]);
 assert.deepEqual(observationEvidence(events,{category:'MARKET'}).rows.map(r=>r.sequence),[3]);
 assert.equal(observationEvidence(events,{routine:true}).matching,4);assert.deepEqual(observationEvidence([]),{loaded:0,matching:0,from:null,to:null,rows:[]});
});
test('session samples keep unknowns and zero separate, replace same-minute revisions and isolate worlds or rollbacks',()=>{
 const w={id:'a',version:1,simMinute:10,household:{balanceCents:0},lifeSummary:{fridge:{bread:0,apple:0}}};
 const a=appendObservationSample([],w);assert.equal(a[0].food,0);assert.equal(a[0].water,null);assert.equal(a[0].funds,0);assert.equal(a[0].busy,null);
 assert.equal(appendObservationSample(a,w),a);
 const b=appendObservationSample(a,{...w,version:2,household:{balanceCents:2400}});assert.equal(b.length,1);assert.equal(b[0].funds,24);
 const c=appendObservationSample(b,{...w,version:3,simMinute:25});assert.equal(c.length,2);assert.equal(c[1].m,25);
 assert.equal(appendObservationSample(c,{...w,id:'b',version:4,simMinute:50}).length,1);
 assert.equal(appendObservationSample(c,{...w,version:2,simMinute:25}).length,1);
 assert.equal(appendObservationSample(c,{...w,version:4,simMinute:5}).length,1);
});

import {residentChronicle,residentHunger,acceptsResidentDossier,appendObservationSample as appendResidentSample} from './semantics.mjs';
test('personal chronology isolates actors and bounds the loaded public excerpt',()=>{
 const events=Array.from({length:14},(_,i)=>({sequence:i+1,at:480+i,personId:i===0?'mia':'nora',type:'LocalMoveInterruptedV1'}));
 const result=residentChronicle(events,'nora');assert.equal(result.loaded,14);assert.equal(result.matching,13);assert.equal(result.rows.length,8);assert.ok(result.rows.every(e=>e.personId==='nora'));assert.equal(result.rows[0].sequence,14);assert.equal(residentChronicle(events,null).rows.length,0);
});
test('individual hunger uses actual person value; unknown values are not zero',()=>{
 const world={id:'a',version:1,simMinute:480,residents:[{id:'nora'},{id:'mia'},{id:'lea'}],lifeSummary:{hunger:{nora:0,mia:62}}};
 const first=appendResidentSample([],world);assert.equal(residentHunger(first[0],'nora'),0);assert.equal(residentHunger(first[0],'mia'),62);assert.equal(residentHunger(first[0],'lea'),null);assert.equal(residentHunger(first[0],'toString'),null);
 const second=appendResidentSample(first,{...world,id:'b',version:2,lifeSummary:{hunger:{nora:42}}});assert.equal(second.length,1);assert.equal(residentHunger(second[0],'nora'),42);
});
test('private dossier response cannot survive selection, token, world or public-mode changes',()=>{
 const valid={requestId:1,currentRequest:1,actor:'nora',selected:'nora',worldId:'a',world:{id:'a'},publicObserver:false,tokenMatches:true,data:{personId:'nora',worldVersion:1,simMinute:480}};
 assert.equal(acceptsResidentDossier(valid),true);
 for(const changed of [{currentRequest:2},{selected:'mia'},{world:{id:'b'}},{publicObserver:true},{tokenMatches:false},{data:{...valid.data,personId:'mia'}},{data:{...valid.data,simMinute:null}}])assert.equal(acceptsResidentDossier({...valid,...changed}),false);
});

import {socialNetworkProjection} from './semantics.mjs';
const socialPeople=[{id:'a',name:'A'},{id:'b',name:'B'},{id:'c',name:'C'}];
test('directed network preserves signed values, unknown edges and contact outcomes separately',()=>{
 const data={personId:'a',relationships:[{partnerId:'b',encounters:0,familiarity:1,inclination:-7},{partnerId:'c',encounters:0,familiarity:null,inclination:null}],contacts:[{partnerId:'b',direction:'OUTGOING',status:'DECLINED',at:10},{partnerId:'c',direction:'INCOMING',status:'INVITED',at:11}]};
 const [b,c]=socialNetworkProjection(data,socialPeople,'a');
 assert.deepEqual([b.known,b.encounters,b.inclination],[true,0,-7]);assert.equal(b.history[0].status,'DECLINED');
 assert.deepEqual([c.known,c.encounters,c.inclination],[false,null,null]);assert.equal(c.history[0].status,'INVITED');
 assert.deepEqual(socialNetworkProjection(data,socialPeople,'b'),[]);
});
test('network excludes self and unknown residents, rejects malformed values and invalid contacts',()=>{
 const data={personId:'a',relationships:[{partnerId:'b',encounters:3,familiarity:101,inclination:0},{partnerId:'outside',encounters:3,familiarity:10,inclination:5}],contacts:[{partnerId:'b',direction:'INCOMING',status:'COMPLETED',at:-1},{partnerId:'b',direction:'INCOMING',status:'bogus',at:10}]};
 const result=socialNetworkProjection(data,socialPeople,'a');assert.deepEqual(result.map(r=>r.id),['b','c']);assert.equal(result[0].known,false);assert.deepEqual(result[0].history,[]);
});

import {buildResearchHandoff} from './semantics.mjs';
import {researchHandoffDraft,parseResearchHandoff} from '../tools/studio/research-handoff.mjs';
const handoffWorld={id:'ai-living-world-main',version:54,simMinute:600,residents:[{id:'mia',name:'Mia'}],settlementCapacity:{utilityWater:{readyInHouse:0,atSource:120}},privateDossier:{secret:'MUST_NOT_TRANSFER'}};
test('world observation draft has bounded explicit provenance and no raw/private data',()=>{
 const d=buildResearchHandoff(handoffWorld,{runId:'run-abc',personId:'mia'});assert.equal(d.title,'Beobachtung: Mia');assert.equal(d.personId,'mia');assert.equal(d.event,null);assert.doesNotMatch(JSON.stringify(d),/MUST_NOT_TRANSFER/);
 const result=parseResearchHandoff('#'+new URLSearchParams({researchDraft:JSON.stringify(d)}));assert.deepEqual(result.source,{runId:'run-abc',type:'run',code:null,minute:null});assert.equal(result.fields.kind,'observation');assert.equal(result.fields.status,'open');assert.match(result.fields.reproduction,/Weltversion: 54/);assert.match(result.fields.reproduction,/nicht kanonisch verifiziert/);
 assert.equal(buildResearchHandoff(handoffWorld,{personId:'unknown'}),null);
});
test('signal and journal evidence are separate and derive only from current public projection',()=>{
 const s=buildResearchHandoff(handoffWorld,{signalId:'water'});assert.match(s.observation,/120/);assert.equal(s.event,null);assert.equal(s.personId,null);assert.equal(buildResearchHandoff(handoffWorld,{signalId:'gone'}),null);
 const event={sequence:42,at:580,type:'LocalMoveInterruptedV1',personId:'mia',reason:'FOOD',privatePayload:'MUST_NOT_TRANSFER'};
 const d=buildResearchHandoff(handoffWorld,{event});assert.deepEqual(d.event,{sequence:42,minute:580,type:'LocalMoveInterruptedV1'});assert.equal(d.personId,'mia');assert.doesNotMatch(JSON.stringify(d),/MUST_NOT_TRANSFER/);assert.match(researchHandoffDraft(d).fields.reproduction,/#42 · Minute 580/);
 for(const changed of [{sequence:55},{at:601},{sequence:0},{at:null},{type:'<script>'}])assert.equal(buildResearchHandoff(handoffWorld,{event:{...event,...changed}}),null);
});
test('draft parser rejects forged shape, bad identifiers, duplicate parameters and oversize inputs',()=>{
 const d=buildResearchHandoff(handoffWorld,{});for(const changed of [{extra:'x'},{worldId:'../world'},{runId:'../../secret'},{version:-1},{personId:'<x>'},{observation:'x'.repeat(501)},{title:'\u0000'},{kind:'event'},{event:{sequence:1,minute:1,type:'X'}}])assert.equal(researchHandoffDraft({...d,...changed}),null);
 const valid=new URLSearchParams({researchDraft:JSON.stringify(d)}).toString();for(const f of ['#'+valid+'&studio=secret','#'+valid+'&'+valid,'#researchDraft=not-json','#researchDraft='+'x'.repeat(9000)])assert.equal(parseResearchHandoff(f),null);
});

import {decisionRecords,residentWhySummary,movementHeatmapProjection,economyFlowSummary,seasonWeatherLabel} from './semantics.mjs';
import {buildResidentInspectorRows} from './inspector-panel.mjs';
import {filterVisibleChronicleEvents} from './chronicle-panel.mjs';
test('decision records show only documented stages and reasons; no speculative pairing',()=>{
 const data={personId:'mia',simMinute:600,pending:{kind:'WORK',stage:'ACTIVE',reason:'LIVELIHOOD_ACCEPT',at:598},outcomes:[{kind:'WORK',stage:'CONFIRMED',reason:'COMMISSION_PAID',at:590},{kind:'WORK',stage:'FAILED',reason:'COMMISSION_INTERRUPTED',at:597},{kind:'REST',stage:'ACTIVE',reason:'UNMAPPED_CODE',at:597},{kind:'REST',stage:'CONFIRMED',at:602}]};
 const d=decisionRecords(data,'mia');assert.equal(d.pending.reason,'Erwerbsauftrag angenommen');assert.deepEqual(d.records.map(r=>r.stage),['ACTIVE','FAILED','CONFIRMED']);assert.equal(d.records[0].reason,'Nicht weiter erläutert');assert.equal(d.records[0].code,'UNMAPPED_CODE');assert.equal(d.records[2].reason,'Auftrag vergütet');assert.equal(d.records.length,3);assert.equal(d.records[0].at,d.records[1].at);
 assert.deepEqual(decisionRecords(data,'nora'),{pending:null,records:[]});assert.deepEqual(decisionRecords({...data,simMinute:null},'mia'),{pending:null,records:[]});
});
test('decision projection does not replace missing reasons or timestamps with guesses',()=>{
 const d=decisionRecords({personId:'mia',simMinute:5,pending:{kind:'EAT',stage:'REGISTERED',at:null},outcomes:[{kind:'EAT',stage:'CONFIRMED',at:2},{kind:'ROAM',stage:'OTHER',at:3}]},'mia');assert.equal(d.pending,null);assert.equal(d.records[0].status,'unbekannt');assert.equal(d.records[1].reason,'Kein Grund übermittelt');assert.equal(d.records[1].code,null);
});


test('AP07 residentWhySummary projects verified public pressures, intent and latest blocker without inventing motives', () => {
 const world = {
  id: 'w1',
  simMinute: 540,
  residents: [{ id: 'lea', name: 'Lea', activity: 'TRAVEL', contextId: 'house', localTile: { x: 42, y: 10 } }],
  localLayout: { floors: [{ title: 'Küche', x: 40, y: 8, w: 8, h: 6 }] },
  lifeSummary: { hunger: { lea: 84 }, fridge: { bread: 0, apple: 0 } },
  settlementCapacity: { utilityWater: { readyInHouse: 12, atSource: 40 } },
  ai: { pending: [{ personId: 'lea', kind: 'PANTRY', result: 'ACTIVE', reason: 'WALKING_TO_FOOD' }], recent: [] }
 };
 const events = [
  { sequence: 10, at: 534, personId: 'lea', type: 'LocalPositionAdvancedV2', outcome: 'MOVED', tile: { x: 41, y: 10 } },
  { sequence: 11, at: 536, personId: 'lea', type: 'LocalMoveInterruptedV1', reason: 'FOOD', from: { x: 41, y: 10 } },
  { sequence: 12, at: 538, personId: 'mia', type: 'LocalPositionAdvancedV2', outcome: 'ABORT_BLOCKED', tile: { x: 43, y: 10 } }
 ];
 const why = residentWhySummary(world, events, 'lea');
 assert.ok(why);
 assert.equal(why.place, 'Küche');
 assert.ok(why.pressures.some(p => p.includes('Hunger kritisch (84/100)')));
 assert.ok(why.pressures.includes('Kühlschrank leer'));
 assert.equal(why.intent.rawKind, 'PANTRY');
 assert.equal(why.intent.active, true);
 assert.equal(why.blocker.at, 536);
 assert.equal(why.blocker.type, 'LocalMoveInterruptedV1');
 assert.ok(why.headline.includes('Küche'));
 assert.equal(residentWhySummary(world, events, 'unknown'), null);
});

test('movementHeatmapProjection aggregates tile density and blocked bottlenecks deterministically', () => {
 const events = [
  { type: 'LocalPositionAdvancedV2', personId: 'lea', outcome: 'MOVED', tile: { x: 40, y: 12 } },
  { type: 'LocalPositionAdvancedV2', personId: 'lea', outcome: 'ARRIVED', tile: { x: 40, y: 12 } },
  { type: 'LocalPositionAdvancedV2', personId: 'mia', outcome: 'BLOCKED', tile: { x: 41, y: 12 } },
  { type: 'LocalPositionAdvancedV2', personId: 'mia', outcome: 'ABORT_BLOCKED', tile: { x: 41, y: 12 } },
  { type: 'LocalMoveRequestedV2', personId: 'lea', target: { x: 42, y: 12 } }
 ];
 const all = movementHeatmapProjection(events);
 assert.equal(all.totalMoves, 2);
 assert.equal(all.totalBlocked, 2);
 assert.equal(all.maxVisits, 2);
 assert.equal(all.maxBlocked, 2);
 assert.equal(all.hotspots[0].x, 41);
 assert.equal(all.hotspots[0].blocked, 2);
 const onlyLea = movementHeatmapProjection(events, { personId: 'lea' });
 assert.equal(onlyLea.totalMoves, 2);
 assert.equal(onlyLea.totalBlocked, 0);
 assert.equal(onlyLea.tiles.length, 1);
});


test('economyFlowSummary projects household and resident wallet totals without inventing unknown values', () => {
 const full = economyFlowSummary({
  household: { balanceCents: 60000, reservedCents: 2400 },
  livelihood: { earnedCents: 4800, availableOffers: 3 },
  house: { market: { wallets: { lea: { balanceCents: 1500 }, mia: { balanceCents: 900 } } } }
 });
 assert.equal(full.householdCents, 60000);
 assert.equal(full.reservedCents, 2400);
 assert.equal(full.residentWalletsCents, 2400);
 assert.equal(full.combinedKnownCents, 62400);
 assert.equal(full.availableOffers, 3);

 const empty = economyFlowSummary({});
 assert.equal(empty.householdCents, null);
 assert.equal(empty.residentWalletsCents, null);
 assert.equal(empty.combinedKnownCents, null);
});


test('seasonWeatherLabel and extracted buildResidentInspectorRows format public state cleanly', () => {
 assert.equal(seasonWeatherLabel({ season: 'AUTUMN', dayInSeason: 3, weather: 'RAIN' }), 'Herbst Tag 3 · Regen');
 assert.equal(seasonWeatherLabel(null), 'Wetter unbekannt');

 const rows = buildResidentInspectorRows({
  snapshot: {
   residents: [{ id: 'lea', name: 'Lea', activity: 'WORK', contextId: 'house', localTile: { x: 42, y: 10 } }],
   lifeSummary: { hunger: { lea: 65 }, fridge: { bread: 3, apple: 2 } },
   house: { market: { wallets: { lea: { balanceCents: 1200 } } } }
  },
  events: [],
  target: { id: 'lea', name: 'Lea', activity: 'WORK', contextId: 'house', localTile: { x: 42, y: 10 } }
 });
 assert.ok(rows.some(([k, v]) => k === 'Warum jetzt? (Belegspur)' && v.includes('Hunger erhöht (65/100)')));
 assert.ok(rows.some(([k, v]) => k === 'Hunger' && v === '65 / 100'));
});


test('filterVisibleChronicleEvents respects routine toggle, category filter and newest-first order', () => {
 const feed = [
  { sequence: 1, at: 500, type: 'LocalPositionAdvancedV2', outcome: 'MOVED' },
  { sequence: 2, at: 501, type: 'MarketSaleCompletedV1', food: 'bread' },
  { sequence: 3, at: 502, type: 'ConstructionCompletedV1', building: 'Marktstand' }
 ];
 const nonRoutine = filterVisibleChronicleEvents(feed, { showRoutine: false, eventFilter: 'ALL' });
 assert.deepEqual(nonRoutine.map(e => e.sequence), [3, 2]);
 const onlyMarket = filterVisibleChronicleEvents(feed, { showRoutine: true, eventFilter: 'MARKET' });
 assert.deepEqual(onlyMarket.map(e => e.sequence), [2]);
});
