/** Public dashboard labels. Only describe what the public event actually confirms. */
export function formatSimTime(minute, {includeDay=true}={}) {
  if (!Number.isSafeInteger(minute) || minute < 0) return 'Zeit unbekannt';
  const hh=String(Math.floor(minute%1440/60)).padStart(2,'0');
  const mm=String(minute%60).padStart(2,'0');
  return `${includeDay?`Tag ${Math.floor(minute/1440)+1} · `:''}${hh}:${mm}`;
}
export function eventMinute(event) {
  return Number.isSafeInteger(event?.at) && event.at>=0 ? event.at :
    Number.isSafeInteger(event?.simMinute) && event.simMinute>=0 ? event.simMinute : null;
}
const tileLabel=p=>p&&Number.isSafeInteger(p.x)&&Number.isSafeInteger(p.y)?` (${p.x}/${p.y})`:'';
export function isRoutineEvent(e) {
  return e?.type==='LocalMoveRequestedV2'||
    (e?.type==='LocalPositionAdvancedV2'&&e.outcome==='MOVED')||
    (e?.type==='LocalGoalChosenV2'&&['BUSY','STAY','MOVE'].includes(e.choice));
}
export const constructionPauseLabel=reason=>({
  FOOD:'Hunger',CARE:'Bad oder WC',REST:'Ruhebedarf',BUSY:'anderer Aufgabe',WORK_GAP:'unterbrochenem Arbeitsablauf'
})[reason]??'einer Unterbrechung';

export function eventDescription(e) {
  if (!e || typeof e.type!=='string') return 'Unbekanntes Ereignis';
  switch (e.type) {
    case 'LocalMoveRequestedV2': return `Weg zu Kachel${tileLabel(e.target)} angefordert`;
    case 'LocalMoveInterruptedV1': return e.reason==='FOOD'?`Weg wegen Hunger auf Kachel${tileLabel(e.from)} unterbrochen`:e.reason==='CARE'?`Weg für ein dringendes Grundbedürfnis auf Kachel${tileLabel(e.from)} unterbrochen`:
      e.reason==='REST'?'Weg wegen Ruhebedarf unterbrochen':'Weg aus persönlichen Gründen unterbrochen';
    case 'LocalWorldRouteRequestedV2': return 'Wechsel zu einem anderen Ort angefordert';
    case 'LocalPositionAdvancedV2':
      if (e.outcome==='ABORT_BLOCKED') return 'Weg wegen einer Blockade abgebrochen';
      if (e.blocked || e.outcome==='BLOCKED' || e.outcome==='WAIT_BLOCKED') return 'Weg blockiert – Bewegung nicht bestätigt';
      if (e.outcome==='ARRIVED') return `Wegziel${tileLabel(e.tile)} erreicht`;
      return e.outcome==='MOVED'?`Bewegung zu Kachel${tileLabel(e.tile)} bestätigt`:'Bewegung geprüft';
    case 'LocalGoalChosenV2':
      if(e.choice==='MOVE') return `Wegziel${tileLabel(e.target)} gewählt`;
      if(e.choice==='STAY') return 'Bleibt am bisherigen Ort';
      if(e.choice==='BUSY') return 'Aktuell beschäftigt – kein neues Wegziel';
      return 'Wegzielentscheidung protokolliert';
    case 'LocalDoorChangedV2': return e.open===true?'Tür geöffnet':e.open===false?'Tür geschlossen':'Türzustand aktualisiert';
    case 'LocalExitRequestedV2': return 'Ortswechsel angefordert';
    case 'LocalExitCheckedV2': return e.outcome==='DEPART'?'Ortswechsel freigegeben':'Ortswechsel geprüft';
    case 'ContextTravelStartedV2': return 'Weg zu einem anderen Ort begonnen';
    case 'ContextArrivedV2':
    case 'ContextEnteredV2': return 'Neuen Ort erreicht';
    case 'ActionStartedV2': return 'Aktion begonnen';
    case 'ActionCompletedV2': return e.status==='FAILED'?'Aktion fehlgeschlagen':'Aktion beendet';
    case 'OfficeNpcHiredV1': return 'Person eingestellt';
    case 'GovernanceFoundedV1': return 'Wurde durch das Los als Gründungsleitung bestimmt';
    case 'GovernanceElectionOpenedV1': return 'Die Bewohner wählen ihre Siedlungsleitung';
    case 'GovernanceElectionClosedV1': return e.winnerId?'Wurde von den Bewohnern zur Siedlungsleitung gewählt':'Zu wenige Stimmen. Die bisherige Leitung bleibt im Amt.';
    case 'ResidencyProspectOpenedV1': return 'Nach einem Treffen wurde über einen möglichen Zuzug gesprochen';
    case 'ResidencyProspectRespondedV1': return e.status==='INTERESTED'?'Außenkontakt interessiert sich für das Zusammenleben':'Außenkontakt möchte derzeit nicht zuziehen';
    case 'ResidentialRoomOfferedV1': return 'Ein freies Zimmer wurde angeboten';
    case 'ResidentialRoomReleasedV1': return 'Ein Zimmerangebot wurde zurückgenommen';
    case 'ResidentialRoomDeclinedV1': return 'Der Außenkontakt hat das Zimmerangebot abgelehnt';
    case 'ResidentAdmittedV1': return 'Hat das Zimmer angenommen und ist eingezogen';
    case 'FurnishingOrderedV1': return 'Hat Einrichtung oder Material beim Fachhändler bestellt';
    case 'FurnishingDeliveredV1': return 'Die Einrichtung wurde zum Hof geliefert';
    case 'FurnishingCollectedV1': return 'Hat die Einrichtung am Hof abgeholt';
    case 'FurnishingPlacedV1': return 'Hat einen neuen Einrichtungsgegenstand aufgestellt oder den Boden gestaltet';
    case 'FurnishingUseReservedV1': return 'Hat einen Nutzungsplatz an einem eigenen Möbel reserviert';
    case 'FurnishingUseStartedV1': return 'Hat mit der Nutzung des Möbelstücks begonnen';
    case 'FurnishingUseCompletedV1': return 'Hat die Nutzung des Möbelstücks abgeschlossen';
    case 'FurnishingUseInterruptedV1': return 'Hat die Nutzung unterbrochen; der Platz wurde freigegeben';
    case 'FurnishingUseCancelledV1': return 'Hat die Möbelnutzung abgebrochen';
    case 'FurnishingMovedV1': return 'Hat die Einrichtung im eigenen Raum umgestellt';
    case 'FurnishingArchitectAppointedV1': return 'Wurde von allen Bewohnern mit der Stadtarchitektur betraut';
    case 'CottageProcurementRequestedV1': return 'Hat Lebensmittel für den eigenen Haushalt angefragt';
    case 'CottageProcurementApprovedV1': return 'Hat eine externe Lebensmittelbestellung für einen anderen Haushalt genehmigt';
    case 'CottageProcurementCancelledV1': return 'Hat die eigene Beschaffungsanfrage zurückgezogen';
    case 'CottageFoodOrderedV1': return 'Hat Vorräte für den eigenen Haushalt bestellt';
    case 'CottageFoodDeliveredV1': return 'Vorräte wurden ans kleine Wohnhaus geliefert';
    case 'CottageWaterCollectedV1': return `Der Tank am kleinen Wohnhaus hat ${e.quantity} Einheiten Regenwasser aufgenommen`;
    case 'ResidencyProspectVotedV1': return e.status==='REJECTED'?'Gemeinschaft lehnt die Kandidatur ab':e.status==='SUPPORTED'?'Gemeinschaft unterstützt die Kandidatur':'Ein Bewohner hat zur Kandidatur abgestimmt';
    case 'ExternalVisitorInvitedV1':
    case 'ExternalVisitorInvitedV2': return 'Ein externer Kontakt wurde eingeladen';
    case 'ExternalVisitorPeerMetV1': return 'Hat einen Außenkontakt persönlich im Hof getroffen';
    case 'ExternalVisitorRespondedV1': return e.status==='ACCEPTED'?'Der Gast hat die Einladung angenommen':'Der Gast hat die Einladung abgelehnt';
    case 'ExternalVisitorAdvancedV1':
    case 'ExternalVisitorAdvancedV2': return ({WALKING_IN:'Besuch ist am Hof angekommen',WAITING:'Besucher wartet im Hof',MET:'Begegnung im Hof bestätigt',WALKING_OUT:'Besucher tritt den Rückweg an',LEFT:'Besuch hat den Hof verlassen'})[e.status]??'Besucher geht weiter';
    case 'CommunityPositionRecordedV1': return ({
      CAPACITY_FULL:'Befürwortet den Wohnbau, weil alle Zimmer belegt sind',
      FREE_ROOM:'Schlägt vor, ein vorhandenes Zimmer anzubieten',
      RESERVE_TOO_LOW:'Möchte wegen der geringen Rücklage mit dem Bau warten',
      OFFER_EXPIRED:'Möchte ein gültiges Lieferangebot abwarten',
      NEED_LAPSED:'Sieht derzeit keinen bestätigten Bedarf für den Wohnbau'
    })[e.reason]??'Möchte mit dem Wohnbau warten';
    case 'ConstructionProjectRegisteredV1':
    case 'ConstructionProjectRegisteredV2': return 'Gemeinschaft hat dem Bau zugestimmt';
    case 'ConstructionMaterialsOrderedV1': return 'Baumaterial bestellt und Betrag reserviert';
    case 'ConstructionMaterialsDeliveredV1': return 'Baumaterial geliefert und bezahlt';
    case 'ConstructionWorkerVolunteeredV1':
    case 'ConstructionWorkerVolunteeredV2': return 'Hat sich freiwillig für die Baustelle gemeldet';
    case 'ConstructionWorkStartedV1':
    case 'ConstructionWorkStartedV2': return 'Hat die Arbeit am Bauplatz aufgenommen';
    case 'ConstructionWorkPausedV1':
    case 'ConstructionWorkPausedV2': return `Bau pausiert wegen ${constructionPauseLabel(e.reason)}`;
    case 'ConstructionCompletedV1':
    case 'ConstructionCompletedV2': return `${e.building??'Gebäude'} fertiggestellt`;
    case 'ConstructionCancelledV1': return 'Bauvorhaben beendet';
    case 'LifeSupplyChangedV1': return `Hat ${e.quantity} ${e.food==='bread'?'Brote':'Äpfel'} am Marktstand abgeliefert`;
    case 'MarketEmploymentAcceptedV1': return 'Hat eine bezahlte Verkaufsschicht angenommen';
    case 'MarketEmploymentEndedV1': return 'Hat die bezahlte Schicht beendet; Restlohnreserve freigegeben';
    case 'MarketShiftChangedV1': return ({MARKET_VOLUNTEER:'Meldet sich freiwillig für den Marktstand',
      MARKET_START_SHIFT:'Öffnet den Marktstand',MARKET_END_SHIFT:'Beendet die Schicht am Marktstand'})[e.stage]??'Schicht am Marktstand aktualisiert';
    case 'MarketSaleCompletedV1': return `Kauft ${e.food==='bread'?'Brot':'einen Apfel'} am Marktstand`;
    case 'WaterCatchmentChangedV1':
      if(e.stage==='INSTALLED')return 'Regenwasserzulauf am Gemeinschaftsbrunnen fertig montiert';
      if(e.stage==='DELIVERED')return 'Bauteil für den Regenwasserzulauf am Brunnen angekommen';
      return 'Bauteil für den Regenwasserzulauf bestellt';
    case 'CognitionRecordedV1': return `KI-Protokoll: ${typeof e.kind==='string'&&e.kind.length<=32?e.kind.toLowerCase():'Eintrag'} (${typeof e.outcome==='string'&&e.outcome.length<=32?e.outcome.toLowerCase():'dokumentiert'})`;
    default: return 'Weiteres Ereignis dokumentiert';
  }
}
export function activityLabel(value){
  const labels={WAIT:'wartet',TRAVEL:'unterwegs',ACTION:'führt eine Aktion aus',WORK:'arbeitet',REST:'ruht',LEISURE:'Freizeit',PROJECT:'Projektarbeit'};
  return labels[value]??(typeof value==='string'&&value.trim()?value:'keine Angabe');
}
export const roomShortLabel = room => {
  const kinds={kitchen:'Küche',workshop:'Werkstatt',living:'Wohnen',bath:'Bad',wc:'WC',entrance:'Diele',utility:'Wäsche',pantry:'Vorrat',yard:'Gemeinschaftshof',vacant:'Freies Zimmer'};
  return kinds[room?.kind]??room?.title??'Raum';
};
/** Prefer a short but complete label. Never draw text wider than available space. */
export function fitLabel(ctx,preferred,maximumWidth) {
  if (!(maximumWidth>0)) return '';
  const word=String(preferred??'').trim();
  if (ctx.measureText(word).width<=maximumWidth) return word;
  let candidate=word;
  while(candidate && ctx.measureText(candidate+'…').width>maximumWidth) candidate=candidate.slice(0,-1);
  return candidate?candidate+'…':'';
}

/** Categories of public journal evidence. Unknown events stay visible under Alle. */
export function eventCategory(event){
 const type=event?.type??'';
 if(type.startsWith('Cottage'))return 'SUPPLY';
 if(type.startsWith('Governance')||type.startsWith('ExternalVisitor')||type.startsWith('ResidencyProspect')||
    type.startsWith('ResidentialRoom')||type==='ResidentAdmittedV1')return 'SOCIAL';
 if(type.startsWith('Construction')||type==='WaterCatchmentChangedV1'||type==='CommunityPositionRecordedV1')return 'BUILD';
 if(type==='FurnishingArchitectAppointedV1')return 'SOCIAL';
 if(['FurnishingOrderedV1','FurnishingDeliveredV1'].includes(type))return 'MARKET';
 if(type.startsWith('Furnishing'))return 'BUILD';
 if(type.startsWith('Market')||(type==='LifeSupplyChangedV1'&&event.stallId))return 'MARKET';
 if(type.startsWith('Life')||type.startsWith('Garden')||type.startsWith('Water')||type.startsWith('Care'))return 'SUPPLY';
 return 'ACTIVITY';
}

/** Alpha inspector labels: activity is observed, intention is not completion. */
export const alphaIntentLabel=kind=>({REST:'Erholung',SOCIAL:'Begegnung',STUDY:'Gegenstand untersuchen',ROAM:'Erkundung',GARDEN:'Gartenpflege',WORK:'Erwerbsarbeit',PANTRY:'Essen beschaffen',EAT:'Essen'})[kind]??'Andere Absicht';
export const alphaStageLabel=stage=>({REGISTERED:'vorgemerkt',ACTIVE:'in Bearbeitung',CONFIRMED:'bestätigt',FAILED:'nicht gelungen',EXPIRED:'abgelaufen',CANCELLED:'abgebrochen',INVALIDATED:'nicht mehr möglich'})[stage]??'unbekannt';
export const alphaContactLabel=status=>({INVITED:'eingeladen',ACCEPTED:'angenommen',DECLINED:'abgelehnt',EXPIRED:'abgelaufen',COMPLETED:'abgeschlossen',INTERRUPTED:'unterbrochen'})[status]??'unbekannt';
export function alphaActivityLabel(a){
 if(!a)return 'Keine bestätigte Angabe';
 if(a.care)return 'Körperpflege / WC (Aufgabe aktiv)';
 if(a.moving)return 'Unterwegs';
 if(a.contact)return 'Sozialer Kontakt aktiv';
 if(a.task)return ({WATER:'Wasserbeschaffung',FOOD_SUPPLY:'Lebensmittelversorgung',GARDEN:'Gartenaufgabe',CIVIC_GREEN:'Grünpflege',PAID_WORK:'Erwerbsarbeit',PRACTICE:'Freiwillige Praxis',WORKSHOP:'Werkstattaufgabe',CONSTRUCTION:'Bauaufgabe',MARKET:'Marktaufgabe'})[a.task]??'Aufgabe aktiv';
 if(a.rest)return a.rest==='DAY_RECOVERY'?'Geschützte Tageserholung':'Geschützte Nachtruhe';
 if(a.action)return 'Aktion aktiv';
 return a.activity==='WAIT'?'Wartet (Grund nicht belegt)':activityLabel(a.activity);
}

/** Presentation only: server authorization remains independent of visibility. */
export function alphaViewState(profile,observationOnly,developerRequested){
 const alpha=profile==='ALPHA_HOME_V1';
 const developer=alpha&&developerRequested===true;
 return {alpha,developer,showAdvanced:!alpha||developer,showObservationNotice:alpha&&observationOnly===true};
}

/** Read-only snapshot projection. Missing measurements stay null, never become zero. */
export function homeOverview(world={}){
 const count=n=>Number.isSafeInteger(n)&&n>=0?n:null;
 const sum=(...v)=>v.every(n=>count(n)!==null)?v.reduce((a,b)=>a+b,0):null;
 const fridge=world.lifeSummary?.fridge,house=world.household,resource=house?.resourceAwareness;
 const water=world.settlementCapacity?.utilityWater,work=world.livelihood;
 const names=new Map((world.residents??[]).map(r=>[r.id,r.name]));
 const person=id=>names.get(id)??'Bewohner nicht bekannt';
 const crops=Array.isArray(world.gardenPlants)?world.gardenPlants.map(p=>({name:p.name??'Beet',state:p.plantedAt==null?'Nicht bepflanzt':p.ripe?'Erntereif':p.tendedAt==null?'Pflege ausstehend':'Wächst',progress:Number.isFinite(p.progress)?Math.round(Math.max(0,Math.min(1,p.progress))*100):null})):null;
 const produce=Array.isArray(world.produceStock)?sum(...world.produceStock.map(p=>p.quantity)):count(world.garden?.stored);
 const supply=world.taskLiveness?.supply;
 return {food:sum(fridge?.bread,fridge?.apple),bread:count(fridge?.bread),apple:count(fridge?.apple),depot:sum(resource?.depot?.bread,resource?.depot?.apple),cargo:sum(resource?.cargo?.bread,resource?.cargo?.apple),
  water:count(water?.readyInHouse),well:count(water?.atSource),cash:Number.isSafeInteger(house?.balanceCents)?house.balanceCents:null,reserved:count(house?.reservedCents),earned:count(work?.earnedCents),offers:count(work?.availableOffers),produce,crops,
  work:work?.active?{name:person(work.active.actorId),minutes:count(work.active.creditedMinutes),required:count(work.requiredMinutes)}:null,
  workKnown:!!work,supply:supply?{name:person(supply.actorId),phase:supply.phase==='COLLECT'?'Abholen':supply.phase==='DELIVER'?'Ausliefern':'Transport',food:supply.food==='bread'?'Brot':supply.food==='apple'?'Äpfel':'Nahrung',quantity:count(supply.quantity)}:null,supplyKnown:!!world.taskLiveness,
  pending:house?.pending?{quantity:count(house.pending.quantity),food:house.pending.food==='bread'?'Brot':house.pending.food==='apple'?'Äpfel':'Nahrung',due:count(house.deliveryDelay?.orderId===house.pending.id?house.deliveryDelay.deliverAfter:house.pending.deliverAt)}:null,logistics:resource?.logisticsNeeded===true};
}

/** Observational hints only: no diagnosis or automatic intervention. */
export function observationSignals(world={}){
 const h=homeOverview(world),signals=[];
 const add=(id,title,observation,question,category)=>signals.push({id,title,observation,question,category});
 if(h.water===0&&h.well!==null&&h.well>0)add('water','Wasserverteilung','Haushaltstank leer; Brunnen: '+h.well+' Einheiten.','Sind Transportmittel, Wege und Helfer verfügbar?','SUPPLY');
 else if(h.water===0)add('water','Wasservorrat','Haushaltstank leer. '+(h.well===0?'Brunnen ebenfalls leer.':'Brunnenbestand unbekannt.'),'Wie entwickelt sich die Wassergewinnung und Verteilung?','SUPPLY');
 if(h.food===0)add('food','Küche: Brot und Obst','Kein Brot oder Obst im Kühlschrank. '+(h.depot===null?'Depotbestand unbekannt.':`Außendepot: ${h.depot} Portionen.`),'Sind andere Lebensmittel verfügbar? Gibt es einen Transportbedarf?','SUPPLY');
 else if(h.bread===0||h.apple===0)add('food','Einseitiger Vorrat',`${h.bread===0?'Brot':'Äpfel'} fehlen im Kühlschrank.`,'Reichen Alternativen aus, oder fehlt eine Lieferung?','SUPPLY');
 const hungry=(world.residents??[]).filter(p=>Number.isFinite(world.lifeSummary?.hunger?.[p.id])&&world.lifeSummary.hunger[p.id]>=90);
 if(hungry.length)add('hunger','Hoher Hunger',hungry.map(p=>`${p.name}: ${world.lifeSummary.hunger[p.id]}/100`).join(' · '),'Sind Nahrung, Zugang und Zeit für eine Mahlzeit vorhanden?','SUPPLY');
 if(h.offers===0&&h.workKnown&&!h.work)add('work','Keine offenen Erwerbsangebote','0 offene Angebote; kein aktiver Auftrag gemeldet.','Wann erneuert sich das Angebot? Welche Alternativen bestehen?','MARKET');
 if(h.crops?.some(c=>c.state==='Erntereif'))add('garden','Ernte möglich',`${h.crops.filter(c=>c.state==='Erntereif').length} erntereife Beete.`,'Wer übernimmt die Ernte und den Transport?','SUPPLY');
 return signals;
}
/** Filter the already loaded, public feed only. No causal inference or private data. */
export function observationEvidence(events=[],{person='',category='ALL',routine=false,limit=24}={}){
 const available=events.filter(e=>Number.isSafeInteger(e?.sequence)&&eventMinute(e)!==null);
 const matching=available.filter(e=>(!person||e.personId===person)&&(category==='ALL'||eventCategory(e)===category)&&(routine||!isRoutineEvent(e)));
 return {loaded:available.length,matching:matching.length,from:available.length?Math.min(...available.map(eventMinute)):null,to:available.length?Math.max(...available.map(eventMinute)):null,rows:matching.slice(-limit).reverse()};
}
/** Session-only trend points: separate world identities and rewinds. */
export function appendObservationSample(samples,world,eventCount=0){
 if(!Number.isSafeInteger(world?.simMinute)||!Number.isSafeInteger(world.version)||typeof world.id!=='string')return samples;
 const last=samples.at(-1),reset=last&&(last.world!==world.id||last.version>world.version||last.m>world.simMinute);
 const prior=reset?[]:samples;
 const h=homeOverview(world),hunger=Object.values(world.lifeSummary?.hunger??{}).filter(Number.isFinite),people=world.residents??[];
 const residentHunger=Object.fromEntries(people.slice(0,128).filter(p=>typeof p.id==='string').map(p=>[p.id,Number.isFinite(world.lifeSummary?.hunger?.[p.id])?world.lifeSummary.hunger[p.id]:null]));
 const point={residentHunger,world:world.id,version:world.version,m:world.simMinute,avg:hunger.length?Math.round(hunger.reduce((a,b)=>a+b,0)/hunger.length*10)/10:null,max:hunger.length?Math.max(...hunger):null,funds:h.cash===null?null:h.cash/100,busy:people.length?Math.round(people.filter(p=>p.activity!=='WAIT').length/people.length*100):null,food:h.food,produce:h.produce,depot:h.depot,water:h.water,well:h.well,offers:h.offers,earned:h.earned===null?null:h.earned/100,ev:eventCount};
 if(!reset&&last?.m===point.m){if(last.version===point.version)return samples;return [...prior.slice(0,-1),{...point,ev:last.ev+eventCount}];}
 return [...prior,point].slice(-900);
}

/** Only the currently loaded public excerpt, never a reconstructed biography. */
export function residentChronicle(events,person){
 if(!person)return {loaded:0,matching:0,rows:[]};
 return observationEvidence(events,{person,limit:8});
}
export function residentHunger(point,id){
 return id&&Object.hasOwn(point?.residentHunger??{},id)?point.residentHunger[id]:null;
}
/** An authenticated, versioned response must still belong to the same selection and world. */
export function acceptsResidentDossier({requestId,currentRequest,actor,selected,worldId,world,publicObserver,tokenMatches,data}){
 return !publicObserver&&tokenMatches&&requestId===currentRequest&&actor===selected&&world?.id===worldId&&data?.personId===actor&&Number.isSafeInteger(data.worldVersion)&&Number.isSafeInteger(data.simMinute);
}

/** Directed, authenticated dossier projection. A missing edge is unknown, not neutral.
 * Encounters count completed contacts, not invitations or inferred proximity. */
export function socialNetworkProjection(data, residents, actor){
 if(!actor||data?.personId!==actor||!Array.isArray(residents))return [];
 const names=new Map(residents.filter(r=>typeof r?.id==='string').map(r=>[r.id,r.name]));
 if(!names.has(actor))return [];
 const relations=Array.isArray(data.relationships)?data.relationships:[],contacts=Array.isArray(data.contacts)?data.contacts:[];
 const int=(v,min,max)=>Number.isSafeInteger(v)&&v>=min&&v<=max?v:null;
 return [...names].filter(([id])=>id!==actor).map(([id,name])=>{
  const r=relations.find(r=>r?.partnerId===id);
  const familiarity=int(r?.familiarity,0,100),inclination=int(r?.inclination,-100,100);
  const known=familiarity!==null&&inclination!==null;
  const encounters=known?int(r?.encounters,0,Number.MAX_SAFE_INTEGER):null;
  const history=contacts.filter(c=>c?.partnerId===id&&['OUTGOING','INCOMING'].includes(c.direction)&&['INVITED','ACCEPTED','DECLINED','EXPIRED','COMPLETED','INTERRUPTED'].includes(c.status)&&eventMinute(c)!==null).slice(-12).reverse().map(c=>({direction:c.direction,status:c.status,at:c.at??c.simMinute}));
  return {id,name:name??id,known,familiarity:known?familiarity:null,inclination:known?inclination:null,encounters,history};
 });
}

/** A bounded, user-reviewed handoff; browser provenance is NOT canonical proof. */
const handoffId=v=>typeof v==='string'&&/^[A-Za-z0-9_-]{1,100}$/.test(v);
const handoffNumber=v=>Number.isSafeInteger(v)&&v>=0;
const handoffText=(v,max)=>typeof v==='string'&&v.length<=max&&!/[\x00-\x1f\x7f]/.test(v);
const handoffExact=(v,keys)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const handoffRun=v=>v===null||typeof v==='string'&&/^run-[A-Za-z0-9]{1,40}$/.test(v);
function validHandoff(d){
 if(!handoffExact(d,['schema','runId','worldId','version','minute','personId','kind','event','title','observation','question'])||d.schema!==1||!handoffRun(d.runId)||!handoffId(d.worldId)||!handoffNumber(d.version)||!handoffNumber(d.minute)||!(d.personId===null||handoffId(d.personId))||!['snapshot','signal','event'].includes(d.kind)||!handoffText(d.title,120)||!d.title.trim()||!handoffText(d.observation,500)||!handoffText(d.question,300))return false;
 const e=d.event;
 if(d.kind==='event'?(!handoffExact(e,['sequence','minute','type'])||!handoffNumber(e.sequence)||e.sequence<1||e.sequence>d.version||!handoffNumber(e.minute)||e.minute>d.minute||!handoffId(e.type)):e!==null)return false;
 return true;
}
export function buildResearchHandoff(world,{runId=null,personId=null,event=null,signalId=null}={}){
 if(!world||!Array.isArray(world.residents)||!handoffRun(runId)||event&&signalId)return null;
 const short=(v,n)=>String(v??'').replace(/[\x00-\x1f\x7f]/g,' ').slice(0,n);
 let kind='snapshot',title='Beobachtung in der Welt',observation='',question='',reference=null;
 if(event){kind='event';personId=event.personId??null;reference={sequence:event.sequence,minute:eventMinute(event),type:event.type};title='Journal: '+eventDescription(event);observation=eventDescription(event);question='Ereignis und vorausgehende Handlungen im Journal prüfen.';}
 else if(signalId){const s=observationSignals(world).find(x=>x.id===signalId);if(!s)return null;kind='signal';personId=null;title=s.title;observation=s.observation;question=s.question;}
 else if(personId){const p=world.residents.find(p=>p.id===personId);if(!p)return null;title='Beobachtung: '+p.name;}
 const data={schema:1,runId,worldId:world.id,version:world.version,minute:world.simMinute,personId,kind,event:reference,title:short(title,120),observation:short(observation,500),question:short(question,300)};
 return validHandoff(data)?data:null;
}

/** Private dossier records only. No trace ID is present in the read model, so
 * entries stay independent: never match by kind/time or infer motivation. */
const intentReasonLabels={FOOD_EATEN:'Mahlzeit bestätigt',FOOD_TAKEN:'Nahrung aufgenommen',WALKING_TO_FOOD:'Auf dem Weg zur Nahrung',PANTRY_EMPTY:'Vorrat leer',PANTRY_UNREACHABLE:'Vorrat nicht erreichbar',NEED_SATISFIED_BY_OTHER_MEANS:'Bedürfnis auf anderem Weg erfüllt',DEADLINE_REACHED:'Frist erreicht',PERSON_UNAVAILABLE:'Person nicht verfügbar',ROUTE_BLOCKED_AGAIN:'Weg erneut blockiert',MOVE_REJECTED:'Bewegung abgelehnt',MOVE_REQUESTED:'Bewegung angefordert',ARRIVAL_VERIFIED:'Ankunft bestätigt',EXPLORATION_ARRIVAL_V1:'Erkundungsziel erreicht',COMMISSION_PAID:'Auftrag vergütet',COMMISSION_INTERRUPTED:'Auftrag unterbrochen',LIVELIHOOD_ACCEPT:'Erwerbsauftrag angenommen',GARDEN_ASSIGN:'Gartenaufgabe übernommen',GARDEN_JOB_ENDED:'Gartenaufgabe beendet',GARDEN_SEED_SAVED:'Saatgut gesichert',LEISURE_CONTACT_COMPLETED_V1:'Begegnung abgeschlossen',LEISURE_CONTACT_STARTED_V1:'Begegnung begonnen',LEISURE_CONTACT_REJECTED:'Begegnung abgelehnt',STUDY_INTERRUPTED:'Untersuchung unterbrochen',LEISURE_REST_INTERRUPTED:'Erholung unterbrochen',LEISURE_NO_RECOVERY:'Keine Erholung bestätigt',DIALOGUE_EXCHANGED:'Gesprächsaustausch bestätigt'};
export function decisionRecords(data,actor){
 if(!actor||data?.personId!==actor||!Number.isSafeInteger(data.simMinute)||data.simMinute<0)return {pending:null,records:[]};
 const project=e=>{
  if(!e||!Number.isSafeInteger(e.at)||e.at<0||e.at>data.simMinute||typeof e.kind!=='string'||typeof e.stage!=='string')return null;
  const code=typeof e.reason==='string'&&e.reason.length?e.reason:null;
  return {at:e.at,kind:alphaIntentLabel(e.kind),stage:e.stage,status:alphaStageLabel(e.stage),reason:code?(Object.hasOwn(intentReasonLabels,code)?intentReasonLabels[code]:'Nicht weiter erläutert'):'Kein Grund übermittelt',code};
 };
 return {pending:project(data.pending),records:(Array.isArray(data.outcomes)?data.outcomes:[]).slice(-12).reverse().map(project).filter(Boolean).sort((a,b)=>b.at-a.at)};
}


/** AP07 causal trace: projects only verified public state and loaded events, never invented motives. */
export function residentWhySummary(world={}, events=[], personId=''){
 if(!personId||!Array.isArray(world?.residents))return null;
 const target=world.residents.find(r=>r?.id===personId);
 if(!target)return null;
 const tile=target.localTile;
 const room=tile&&world.localLayout?.floors?.find(r=>tile.x>=r.x&&tile.x<r.x+r.w&&tile.y>=r.y&&tile.y<r.y+r.h);
 const place=room?.title??(target.contextId==='street'?'Hof':world.places?.find(item=>item.id===target.contextId)?.title??null);
 const activity=activityLabel(target.activity);
 const pressures=[];
 const hunger=world.lifeSummary?.hunger?.[personId];
 if(Number.isFinite(hunger)){
  if(hunger>=80)pressures.push(`Hunger kritisch (${Math.round(hunger)}/100)`);
  else if(hunger>=60)pressures.push(`Hunger erhöht (${Math.round(hunger)}/100)`);
 }
 const h=homeOverview(world);
 if(h.food===0)pressures.push('Kühlschrank leer');
 if(h.water===0)pressures.push('Haushaltstank leer');
 const pending=(world.ai?.pending??[]).find(x=>x?.personId===personId)??null;
 const recentIntent=pending??(world.ai?.recent??[]).filter(x=>x?.personId===personId).at(-1)??null;
 const intent=recentIntent?{
  kind:alphaIntentLabel(recentIntent.kind),
  rawKind:recentIntent.kind,
  status:recentIntent.result??recentIntent.stage??'offen',
  reason:typeof recentIntent.reason==='string'&&recentIntent.reason?recentIntent.reason:null,
  active:!!pending
 }:null;
 const safeEvents=Array.isArray(events)?events.filter(e=>e?.personId===personId&&eventMinute(e)!==null):[];
 let blocker=null;
 for(let i=safeEvents.length-1;i>=0;i--){
  const e=safeEvents[i];
  const isBlocked=e.type==='LocalMoveInterruptedV1'||
   e.type==='ConstructionWorkPausedV1'||
   e.type==='ConstructionWorkPausedV2'||
   (e.type==='LocalPositionAdvancedV2'&&(e.blocked||e.outcome==='ABORT_BLOCKED'||e.outcome==='BLOCKED'||e.outcome==='WAIT_BLOCKED'));
  if(isBlocked){blocker={at:eventMinute(e),type:e.type,description:eventDescription(e)};break;}
 }
 let lastEvidence=null;
 for(let i=safeEvents.length-1;i>=0;i--){
  const e=safeEvents[i];
  if(!isRoutineEvent(e)){lastEvidence={at:eventMinute(e),type:e.type,description:eventDescription(e)};break;}
 }
 const parts=[place?`${activity} (${place})`:activity];
 if(pressures.length)parts.push(pressures[0]);
 if(intent)parts.push(`Absicht: ${intent.kind}`);
 else if(blocker)parts.push(`Blockade: ${blocker.description}`);
 return {personId,activity,place,pressures,intent,blocker,lastEvidence,headline:parts.join(' · ')};
}

/** Read-only tile density and bottleneck projection from loaded LocalPositionAdvancedV2 events. */
export function movementHeatmapProjection(events=[], {personId=''}={}){
 const map=new Map();
 let totalMoves=0,totalBlocked=0;
 for(const e of Array.isArray(events)?events:[]){
  if(e?.type!=='LocalPositionAdvancedV2')continue;
  if(personId&&e.personId!==personId)continue;
  const t=e.tile;
  if(!t||!Number.isSafeInteger(t.x)||!Number.isSafeInteger(t.y))continue;
  const key=`${t.x},${t.y}`;
  let cell=map.get(key);
  if(!cell){cell={x:t.x,y:t.y,visits:0,blocked:0};map.set(key,cell);}
  if(e.blocked||e.outcome==='ABORT_BLOCKED'||e.outcome==='BLOCKED'||e.outcome==='WAIT_BLOCKED'){
   cell.blocked++;totalBlocked++;
  }else if(e.outcome==='MOVED'||e.outcome==='ARRIVED'){
   cell.visits++;totalMoves++;
  }
 }
 const tiles=[...map.values()];
 const maxVisits=tiles.reduce((m,c)=>Math.max(m,c.visits),0);
 const maxBlocked=tiles.reduce((m,c)=>Math.max(m,c.blocked),0);
 const hotspots=[...tiles].sort((a,b)=>(b.blocked*3+b.visits)-(a.blocked*3+a.visits)||a.x-b.x||a.y-b.y).slice(0,5);
 return {tiles,maxVisits,maxBlocked,totalMoves,totalBlocked,hotspots};
}


/** Read-only household & wallet economy snapshot. Unknown values stay null, never zero. */
export function economyFlowSummary(world={}){
 const intOrNull=n=>Number.isSafeInteger(n)?n:null;
 const house=world?.household,work=world?.livelihood,wallets=world?.house?.market?.wallets;
 const householdCents=intOrNull(house?.balanceCents);
 const reservedCents=intOrNull(house?.reservedCents);
 const earnedCents=intOrNull(work?.earnedCents);
 const availableOffers=intOrNull(work?.availableOffers);
 let residentWalletsCents=null,residentWalletCount=0;
 if(wallets&&typeof wallets==='object'){
  const vals=Object.values(wallets).map(w=>w?.balanceCents).filter(Number.isSafeInteger);
  residentWalletCount=vals.length;
  if(vals.length)residentWalletsCents=vals.reduce((a,b)=>a+b,0);
 }
 const combinedKnownCents=(householdCents!==null&&residentWalletsCents!==null)?householdCents+residentWalletsCents:householdCents;
 return {householdCents,reservedCents,earnedCents,residentWalletsCents,residentWalletCount,combinedKnownCents,availableOffers};
}


/** Compact German label for deterministic season & weather state. */
export function seasonWeatherLabel(w){
 if(!w||typeof w.season!=='string'||typeof w.weather!=='string')return 'Wetter unbekannt';
 const s={SPRING:'Frühling',SUMMER:'Sommer',AUTUMN:'Herbst',WINTER:'Winter'}[w.season]??w.season;
 const k={CLEAR:'Klar',CLOUDY:'Bewölkt',RAIN:'Regen',STORM:'Sturm',COLD_SNAP:'Kältewelle'}[w.weather]??w.weather;
 const day=Number.isSafeInteger(w.dayInSeason)?` Tag ${w.dayInSeason}`:'';
 return `${s}${day} · ${k}`;
}
