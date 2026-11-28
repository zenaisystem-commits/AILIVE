/** Read-only operator view of real facilities and funded employment. */
import {blueprintById} from '../dist/core/construction-catalog.js';
import {projectLocalMarket,marketRestockEvidence} from './local-market-policy.mjs';
import {projectWorkCapabilities} from './work-capabilities.mjs';
import {HOUSE_RESIDENTS} from './house-residents.mjs';
import {projectCityRealization} from './city-realization.mjs';

export function projectSettlementOperations(world,layout=null){
 const frame=world.frame();
 const marketState=world.localMarketState();
 const market=projectLocalMarket(world,marketState,layout);
 const employmentOffers=world.retailEmploymentOffers?.()??[];
 const work=projectWorkCapabilities(world);
 const livelihood=world.livelihoodState();
 const government=world.governanceState?.();
 const city=typeof world.citySurveyState==='function'&&typeof world.communityConsentState==='function'?projectCityRealization(world):null;
 const buildings=Object.values(world.constructionState()?.structures??{}).sort((a,b)=>a.id.localeCompare(b.id));
 const facilities=buildings.map(b=>{
  const recipe=blueprintById(b.blueprintId);
  if(!recipe)throw new Error('SETTLEMENT_UNKNOWN_BLUEPRINT');
  const retail=market?.stands.find(s=>s.id===b.id);
  const jobs=work.orders.filter(o=>o.siteId===`workshop:${b.id}`);
  const offers=work.offers.filter(o=>o.siteId===`workshop:${b.id}`);
  const services=recipe.services.map(service=>{
   switch(service.kind){
    case 'FOOD_RETAIL': {
     if(!retail)throw new Error('SETTLEMENT_MISSING_RETAIL_LEDGER');
     const staffing=retail.demand?.staffing,employment=marketState.stalls[b.id]?.employment;
     return {kind:service.kind,status:retail.status,stock:{...retail.stock},capacityPerFood:service.stockCapacity,
      sold:{...retail.sold},staffSlots:1,assignedStaff:retail.staffId?1:0,
      // A staffed shift is not a permanent contract; no vacancy inferred from an empty building.
      staffingStatus:retail.staffId?'SHIFT_ASSIGNED':staffing?.status??'NOT_EVALUATED',
      willingStaff:retail.staffId?null:staffing?.willingStaff??null,
      employment:employment?{status:employment.endedAt===null?'ACTIVE':'ENDED',paidMinutes:employment.paidMinutes,reservedCents:employment.reservedCents,totalPaidCents:employment.totalPaidCents}:null};
    }
    case 'PAID_WORK': return {kind:service.kind,status:'SHARED_COMMISSION_POOL',dailyOfferContribution:service.dailyOffers};
    case 'SHARED_STORAGE': return {kind:service.kind,status:world.propertyState()?.storages?.[b.storage?.id]?'REGISTERED':'UNCONFIRMED'};
    case 'DWELLING': return {kind:service.kind,status:'BUILT',occupied:world.cottageState?.()?.buildingId===b.id&&!!world.cottageState?.()?.residentId};
    default: throw new Error('SETTLEMENT_UNKNOWN_SERVICE');
   }
  });
  return {id:b.id,blueprintId:b.blueprintId,label:b.label,kind:recipe.kind,services,
   production:recipe.production?{activeOrders:jobs.length,availableRecipes:offers.filter(o=>o.status==='POTENTIAL').length,
    waitingRecipes:offers.filter(o=>o.status==='WAITING').length}:null};
 });
 const retail=facilities.flatMap(b=>b.services.filter(s=>s.kind==='FOOD_RETAIL'));
 return {schemaVersion:1,worldVersion:frame.worldVersion,simMinute:frame.simMinute,
  scope:'BUILT_FACILITIES_AND_EXISTING_WORK_ONLY',facilities,
  labor:{residentCount:frame.residents.length,formalEmployment:'CONSENT_FUNDED_RETAIL_SHIFTS',employmentOffers,
   payroll:{activeContracts:retail.filter(s=>s.employment?.status==='ACTIVE').length,reservedCents:retail.reduce((n,s)=>n+(s.employment?.reservedCents??0),0),paidCents:retail.reduce((n,s)=>n+(s.employment?.totalPaidCents??0),0)},
   commissions:livelihood?{availableOffers:livelihood.availableOffers,activeOrders:livelihood.active?1:0,
    concurrentOrderLimit:1,scope:'SHARED_POOL_NOT_PER_BUILDING'}:null,
   retail:{staffSlots:retail.length,assignedStaff:retail.reduce((n,s)=>n+s.assignedStaff,0),
    openBusinesses:retail.filter(s=>s.status==='OPEN').length,
    voluntaryShiftOpportunities:layout?retail.filter(s=>s.staffingStatus==='VOLUNTEER_POSSIBLE').length:null},
   activeProductionOrders:work.orders.filter(o=>o.source==='workshop'||o.source==='garden').length,
   activeConstructionOrders:work.orders.filter(o=>o.source==='construction').length},
  civic:{leadership:government?{status:'ESTABLISHED',mandate:government.mandate,electionOpen:!!government.election}:null,
   city:city?{surveyedDistricts:Object.keys(city.districts).length,builtSurveyedParcels:city.built,activeSurveyedProjects:city.working}:null},
  authority:'READ_ONLY_CANONICAL_SOURCES'};
}

/** Observed activity is not interest, qualification, a job offer or an appointment.
 * Only currently retained evidence is counted; zero never means unwilling.
 * This is a trusted operator projection, not an NPC source of knowledge. */
export function projectRoleEvidence(residents,founderIds,work,market,leaderId=null){
 const founders=new Set(founderIds);
 return residents.map(r=>{
  const receipts=work.receipts.filter(x=>x.actorId===r.id);
  const garden=receipts.filter(x=>x.source==='garden');
  return {personId:r.id,founder:founders.has(r.id),
   currentMandate:leaderId===r.id?'LEADERSHIP':null,
   administrativeAppointment:null,
   activeTasks:work.orders.filter(x=>x.actorId===r.id).map(x=>({source:x.source,phase:x.phase,siteId:x.siteId})),
   retainedEvidence:{gardenStages:garden.length,harvestUnits:garden.filter(x=>x.phase==='PICKED').reduce((n,x)=>n+x.quantity,0),
    commissions:receipts.filter(x=>x.source==='livelihood').length,
    workshopCompletions:receipts.filter(x=>x.source==='workshop').length,
    constructionCompletions:receipts.filter(x=>x.source==='construction').length},
   observedRetailSales:market?.wallets?.[r.id]?.sales??0};
 });
}

/** Operator-only bridge between currently implemented subsystems. No office,
 * job, tax claim, immigration permission or public money is created here. */
export function projectUrbanFoundation(world,layout){
 const frame=world.frame(),operations=projectSettlementOperations(world,layout);
 const residents=frame.residents,government=world.governanceState(),household=world.householdState();
 const market=world.localMarketState(),life=world.lifeState();
 const housingOffers=world.housingOffers(),units=world.housingUnits(),evidence=world.admissionSupply();
 const residentIds=new Set(residents.map(r=>r.id));
 const founderIds=HOUSE_RESIDENTS.map(r=>r.id).filter(id=>residentIds.has(id));
 const desks=layout?.furniture?.filter(f=>f.kind==='desk'&&founderIds.includes(f.owner))??[];
 const withDesk=new Set(desks.map(d=>d.owner));
 const unitKey=u=>JSON.stringify([u.buildingId,u.roomId]);
 const occupiedOrHeld=new Set(housingOffers.filter(o=>o.status==='OCCUPIED'||(o.status==='HELD'&&o.expiresAt>frame.simMinute)).map(o=>unitKey(o.unit)));
 const availableHousing=units.filter(u=>!occupiedOrHeld.has(unitKey(u))).length;
 const restock=marketRestockEvidence(world,life,market);
 const work=projectWorkCapabilities(world),garden=world.gardenState();
 const roleEvidence=projectRoleEvidence(residents,founderIds,work,market,government?.leaderId);
 const fiscal={householdCashCents:household?.balanceCents??null,
  householdPurchaseReserveCents:household?.reservedCents??null,
  constructionReserveCents:household?.projectReservedCents??0,
  payrollReserveCents:operations.labor.payroll.reservedCents,
  separatePublicTreasury:'NOT_IMPLEMENTED',separateEnterpriseAccounts:'NOT_IMPLEMENTED',
  taxes:{status:'NOT_IMPLEMENTED',receiptsCents:null},
  // A household budget is not an unrestricted municipal budget.
  municipalSpendableCents:null};
 return {schemaVersion:1,worldVersion:frame.worldVersion,simMinute:frame.simMinute,
  authority:'READ_ONLY_NOT_APPOINTMENT_OR_BUDGET',
  population:{residents:residents.length,foundingResidents:founderIds.length,laterResidents:residents.length-founderIds.length,
   availableHousing,admission:{phase:evidence?.phase??'UNKNOWN',blockers:evidence?.blockers??[]}},
  administration:{leadership:government?{mandate:government.mandate,leaderId:government.leaderId}:null,
   foundingResidentsWithDesk:withDesk.size,deskEvidence:layout?'PHYSICAL_LAYOUT_ONLY':'UNKNOWN',
   administrativeWorkstations:{status:'NOT_REGISTERED_FOR_CITY_WORK',confirmedCount:null},
   additionalOffices:{status:'NOT_ESTABLISHED',count:0},
   proposedFunctions:['COORDINATION','FINANCE','PLANNING_AND_INFRASTRUCTURE','RESIDENCY_AND_SERVICES','ECONOMIC_DEVELOPMENT','COMMUNITY_RECORDS'],
   functionsAreNotAppointments:true,foundersAreNotReservedForAdministration:true,officesAreNotFounderExclusive:true},
  livelihoods:{scope:'OPERATOR_RETAINED_ACTIVITY_NOT_INTEREST_OR_QUALIFICATION',residents:roleEvidence,
   garden:{plots: garden?.plots.length??0,activeOrders:work.orders.filter(o=>o.source==='garden').length,
    retainedStageReceipts:work.receipts.filter(r=>r.source==='garden').length,archivedRecords:garden?.archived?.count??0}},
  economy:{facilities:operations.facilities.length,retailSites:operations.labor.retail.staffSlots,
   openRetailSites:operations.labor.retail.openBusinesses,activeFundedContracts:operations.labor.payroll.activeContracts,
   restock:{scope:'CURRENT_ELIGIBILITY_NOT_DELIVERY',sharedSupplyTaskActive:!!life?.supply?.task,rows:restock},fiscal},
  growth:{survey:operations.civic.city,automaticAdmission:false,automaticBusinessCreation:false,
   businessLinkedMigration:'NOT_IMPLEMENTED',housingAndSupplyGateRequired:true,
   employmentOrBusinessDoesNotGrantAdmission:true,foundingHouseRemainsOrigin:true}};
}
