import {nominalUtilityWaterPerDay} from '../dist/core/domain-house-care.js';
import {MARKET_DAILY_OUTPUT} from '../dist/core/domain-household.js';
import {minimumDailyBasket,projectAdmissionSupply} from '../dist/core/domain-admission-supply.js';
import {P07_ROOM_SITE} from '../dist/core/domain-residential-housing.js';
import {WATER_CATCHMENT_SUMMARY,WATER_CATCHMENT_PRICE_CENTS,WATER_CATCHMENT_RESERVE_CENTS,
 WATER_CATCHMENT_DELIVERY_MINUTES,WATER_CATCHMENT_WORK_MINUTES,waterFlow} from '../dist/core/domain-water.js';

export function projectSettlementCapacity({residentCount,household,livelihood,water,care,layout,life,garden,simMinute,externalVisitors=[],residencyProspects=[],housingOffers=[],housingUnits,cottage}){
 const demand=count=>Math.ceil(nominalUtilityWaterPerDay(count));
 const flow=water?waterFlow(water):null;
 const sustainableUnits=flow?Math.min(flow.rechargePerDay,flow.maxExtractionPerDay):0;
 const food=household?{minimumDailyBasket:minimumDailyBasket(residentCount,household.pricesCents),
  marketDailyOutput:MARKET_DAILY_OUTPUT,commissionCentsIfCompleted:livelihood?.payCents??0}:null;
 const nextBasket=household?minimumDailyBasket(residentCount+1,household.pricesCents):null;
 const activeOffers=housingOffers.filter(o=>o.status==='HELD'&&o.expiresAt>simMinute);
 const occupied=housingOffers.filter(o=>o.status==='OCCUPIED');
 const eligible=layout?.revision?.endsWith('_P07')===true;
 const unit=P07_ROOM_SITE.unit;
 const room=eligible&&layout.vacantRoom?.id===unit.roomId?layout.vacantRoom:null;
 const units=housingUnits??(room?[unit]:[]);
 const reserved=new Set([...activeOffers,...occupied].map(o=>o.unit.roomId));
 const availableRooms=units.filter(u=>!reserved.has(u.roomId)).map(u=>({...u,id:u.roomId,
  title:u.buildingId===unit.buildingId?room?.title??'Zimmer':'Kleines Wohnhaus'}));
 const evidence=projectAdmissionSupply({household,livelihood,water,care,life,garden,simMinute,residentCount});
 const supplyStatus=!evidence?'UNKNOWN':evidence.phase==='MEASURING'?'MEASURING':
  evidence.blockers.length?'BLOCKED':'EVIDENCED';
 const knownVisitor=externalVisitors.some(v=>v?.invitedAt!=null);
 const physicalVisit=externalVisitors.some(v=>!['INVITED','ACCEPTED','DECLINED'].includes(v?.status)&&
  (v?.tile!=null||v?.leftAt!=null));
 const interested=residencyProspects.filter(p=>['INTERESTED','SUPPORTED'].includes(p.status));
 const communitySupported=interested.filter(p=>p.status==='SUPPORTED').length;
 const status=activeOffers.length?'ROOM_OFFERED':occupied.length&&!availableRooms.length?'OCCUPIED':
  interested.length||residencyProspects.some(p=>p.status==='ASKED')?'CANDIDACY_ONLY':
  eligible?'AVAILABLE':'UNAVAILABLE';
 const admissionPath={schemaVersion:1,status,supplyStatus,
  prospects:{total:residencyProspects.length,interested:interested.length,communitySupported},
  availableRooms,
  heldRooms:activeOffers.map(o=>({buildingId:o.unit.buildingId,roomId:o.unit.roomId,prospectId:o.prospectId,expiresAt:o.expiresAt})),
  occupiedRooms:occupied.map(o=>({...o.unit,residentId:o.contactId,admittedAt:o.answer.at})),
  visitorEvidence:{knownVisitor,physicalVisit},
  blockers:[...(evidence?.blockers??[]),
   ...(!availableRooms.length&&!activeOffers.length?['BED']:[]),
   ...(!knownVisitor?['VERIFIED_EXTERNAL_VISITOR']:[]),
   ...(!physicalVisit?['PHYSICAL_VISIT']:[]),
   ...(!communitySupported?['MUTUAL_ADMISSION_CONSENT']:[])]};
 const mainResidentCount=residentCount-(cottage?.residentId?1:0);
 return {
  estimate:'NOMINAL_PER_SIM_DAY',residentCount,food,
  utilityWater:{dailyDemand:demand(mainResidentCount),renewableLimit:sustainableUnits,
   rechargePerDay:flow?.rechargePerDay??0,extractionPerDay:flow?.maxExtractionPerDay??0,
   readyInHouse:care?.waterRemaining??null,atSource:water?.waterAvailable??null,
   dailyDeficit:Math.max(0,demand(mainResidentCount)-sustainableUnits)},
  oneMoreResident:{minimumDailyBasket:nextBasket,utilityWaterDemand:demand(residentCount+1),
   spaceForBed:availableRooms.length>0,admissionSupported:activeOffers.length>0&&supplyStatus==='EVIDENCED',
   evidence,admissionPath}
 };
}

export function projectWaterCatchment({household,water,consent}){
 if(!water||!household)return null;
 const project=water.catchment;
 const latest=Object.values(consent?.proposals??{}).filter(p=>p.summary===WATER_CATCHMENT_SUMMARY).at(-1)??null;
 const proposal=project?consent.proposals[project.proposalId]:latest;
 const canAfford=household.balanceCents>=WATER_CATCHMENT_PRICE_CENTS+WATER_CATCHMENT_RESERVE_CENTS;
 const state=project?(project.installedAt!==null?'INSTALLED':project.deliveredAt!==null?'WORKING':'ORDERED'):
  !proposal?'AVAILABLE':proposal.status==='APPROVED'?(canAfford?'APPROVED':'NEEDS_FUNDS'):proposal.status;
 return {state,proposal,priceCents:WATER_CATCHMENT_PRICE_CENTS,reserveCents:WATER_CATCHMENT_RESERVE_CENTS,
  workMinutes:WATER_CATCHMENT_WORK_MINUTES,workedMinutes:project?.workedMinutes??0,
  deliverAt:project?project.orderedAt+WATER_CATCHMENT_DELIVERY_MINUTES:null,
  afterInstallation:waterFlow(water,true)};
}
