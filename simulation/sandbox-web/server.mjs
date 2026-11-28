#!/usr/bin/env node
import {createCareExecution,createTravelExecution,createMindExecution,createGoalPlanningContext} from './host-action-boundaries.mjs';
import {projectGardenLiveness,projectSupplyLiveness} from './task-liveness.mjs';
import {recallResidentInterests} from './resident-interests.mjs';
import {alphaManifest,alphaV2Manifest,alphaMarkerName,basketResearchManifest,basketResearchDir,isBasketResearchDir,isAlphaV2Dir} from './alpha-home-save.mjs';
import {ALPHA_HOME_ID,ALPHA_HOME_V2_ID,alphaHomeOptions,alphaHomeV2Options,BASKET_RESEARCH_ID,validBasketResearch} from './alpha-home-profile.mjs';
import {reservedStudyActors,restObservationReserved,reservedPersonalActors} from './activity-coordination.mjs';
/** AI Living World – world engine host.
 *
 * One persistent household world (SQLite journal), one authoritative WorldStore.
 * This process serves the lightweight read-only dashboard and the canonical JSON API.
 * Deterministic per-minute policies keep basic needs covered. Elective choices
 * (garden, paid work, roaming, resting, company) come from the external mind
 * service via validated intentions – or from the deterministic fallback when
 * the mind is offline. Nothing here may teleport, fabricate goods or bypass
 * the canonical command path.
 */
import {ACTIVE_LAYOUT_ID,LEGACY_LAYOUT_ID} from './layout-registry.mjs';
import http from 'node:http';
import {existsSync,lstatSync,mkdirSync,readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {basename,dirname,join,resolve} from 'node:path';
import {randomBytes,randomInt} from 'node:crypto';
import {admitHttpRequest} from './http-authority.mjs';
import {performance} from 'node:perf_hooks';
import {createLivingCore} from '../index.mjs';
import {assertExclusiveWorldDatabase} from './world-identity.mjs';
import {acquireWorldWriter} from './world-writer.mjs';
import {advanceHouseMinutes} from './house-clock.mjs';
import {dispatchSocialFood} from './social-food-dispatch.mjs';
import {dispatchFoodAid,projectFoodAid} from './food-aid-policy.mjs';
import {projectFoodSocialEvidence} from '../dist/core/life-social-evidence.js';
import {chooseGardenRecipe,GARDEN_COOK_TIMES,unreservedProduce,cookingPhase,gardenJobs,gardenFreeSeeds,gardenGenericFree,gardenTypedFree,gardenExportedUnits,gardenExportIncome} from '../dist/core/domain-garden.js';
import {COTTAGE_BLUEPRINT_ID} from '../dist/core/construction-catalog.js';
import {COGNITION_PROVIDERS} from '../dist/core/domain-cognition.js';
import {HOUSE_SCENARIOS,WORLD_ID} from './house-fixture.mjs';
import {selectHouseRuntime} from './house-seed-compat.mjs';
import {SPRITE_FILES} from '../../render/sprite-assets.mjs';
import {animationView} from './animation-view.mjs';
import {careOccupants,careBusy,careClosedFor,legacyOccupant} from './care-view.mjs';
import {HOUSE_RESIDENTS,HOUSE_ZONES,HOUSE_ROLES} from './house-residents.mjs';
import {projectJournaledNavigation} from './local-map.mjs';
import {projectOpportunityCandidates} from './opportunity-projection.mjs';
import {projectLifeFirstOpportunities} from './life-first-opportunities.mjs';
import {projectResidentInventory} from './logistics-capabilities.mjs';
import {previewRoute} from './route-preview.mjs';
import {chooseFoodApproach} from './food-approach.mjs';
import {dispatchWater,dispatchCatchmentDecision,dispatchWaterCatchment,dispatchProperty} from './house-supply-policy.mjs';
import {dispatchFoodSupply} from './food-supply-policy.mjs';
import {dispatchResidentFood,dispatchCookingProgress} from './resident-food-policy.mjs';
import {dispatchFoodNeeds,projectHousingNeeds,projectNeedDecisions} from './need-decisions.mjs';
import {projectResourceAwareness} from './resource-awareness.mjs';
import {dispatchHouseholdProcurement,projectPurchaseOpportunities} from './household-procurement-policy.mjs';
import {dispatchLivelihood,paidWorkInterruption,refreshLivelihoodOffers} from './livelihood-policy.mjs';
import {dispatchGarden,dispatchGardenExport} from './garden-policy.mjs';
import {dispatchCivicGreen,projectCivicGreen} from './civic-green-policy.mjs';
import {dispatchWorkContinuations} from './work-continuation-policy.mjs';
import {dispatchMaintenance,maintenanceProjection} from './maintenance-policy.mjs';
import {dispatchSocialExchange} from './social-exchange-policy.mjs';
// One idempotent activation sequence, both during startup and retry on later minutes.
function enableAlphaMaintenance(w){
 const version=()=>w.frame().worldVersion;
 if(w.gardenState()?.produce&&!w.gardenState().advanced&&!w.gardenState().job)w.gardenControl({idempotencyKey:'garden-control-enable-advanced-v1',expectedVersion:version(),action:{type:'GARDEN_ADVANCED_ENABLE'}});
 if(w.gardenState()?.advanced&&!w.propertyState()?.maintenance)w.toolControl({idempotencyKey:'tool-control-enable-v1',expectedVersion:version(),action:{type:'TOOL_ENABLE'}});
 if(w.propertyState()?.maintenance&&!w.propertyState().maintenance.diagnostics&&!w.propertyState().maintenance.job)w.toolControl({idempotencyKey:'tool-control-diagnostics-v1',expectedVersion:version(),action:{type:'TOOL_DIAGNOSTICS_ENABLE'}});
 if(w.propertyState()?.maintenance?.diagnostics&&!w.propertyState().maintenance.manufacturing&&!w.propertyState().maintenance.job)w.toolControl({idempotencyKey:'tool-control-manufacturing-v1',expectedVersion:version(),action:{type:'TOOL_MANUFACTURING_ENABLE'}});
 if(w.propertyState()?.maintenance?.manufacturing&&!w.propertyState().maintenance.trade&&!w.propertyState().maintenance.job)w.toolControl({idempotencyKey:'tool-control-trade-v1',expectedVersion:version(),action:{type:'TOOL_TRADE_ENABLE'}});
 if(w.propertyState()?.maintenance?.trade&&!w.propertyState().maintenance.services&&!w.propertyState().maintenance.job)w.toolControl({idempotencyKey:'tool-control-services-v1',expectedVersion:version(),action:{type:'TOOL_SERVICES_ENABLE'}});
 if(w.propertyState()?.maintenance?.services&&!w.propertyState().maintenance.infrastructure&&!w.propertyState().maintenance.job)w.toolControl({idempotencyKey:'tool-control-infrastructure-v1',expectedVersion:version(),action:{type:'TOOL_INFRASTRUCTURE_ENABLE'}});
}
function enableSharedEquipment(w){const p=w.propertyState(),g=w.gardenState();if(p?.maintenance?.infrastructure&&!p.maintenance.infrastructure.equipment&&!p.maintenance.job&&g?.cooking&&!g.cooking.session&&!Object.values(p.workshop?.jobs??{}).some(j=>j.structureId==='house-workbench'))w.toolControl({idempotencyKey:'tool-control-equipment-v1',expectedVersion:w.frame().worldVersion,action:{type:'TOOL_EQUIPMENT_ENABLE'}});const e=w.propertyState()?.maintenance?.infrastructure?.equipment,water=w.waterState();if(e&&e.condition.pump===undefined&&!e.job&&water&&!water.task)w.toolControl({idempotencyKey:'tool-control-pump-enable-v1',expectedVersion:w.frame().worldVersion,action:{type:'TOOL_PUMP_ENABLE'}});const c=w.propertyState()?.maintenance?.infrastructure?.equipment;if(c&&c.condition.computer===undefined&&!c.job&&!w.livelihoodState()?.active)w.toolControl({idempotencyKey:'tool-control-computer-v1',expectedVersion:w.frame().worldVersion,action:{type:'TOOL_COMPUTER_ENABLE'}});const d=w.propertyState()?.maintenance?.infrastructure?.equipment;if(d&&!d.doorRepairs&&!d.job&&Object.keys(w.frame().localDoors??{}).length)w.toolControl({idempotencyKey:'tool-control-doors-v1',expectedVersion:w.frame().worldVersion,action:{type:'TOOL_DOORS_ENABLE'}});}
import {dispatchWorkshopInitiatives} from './workshop-initiative-policy.mjs';
import {projectGardenCycleEvidence} from './garden-cycle-evidence.mjs';
import {chooseNewTask,chooseNewTaskBatch,projectResidentArbitrationTraces,canStartElective} from './resident-task-arbiter.mjs';
import {residentDecisionSchedule} from './resident-controller.mjs';
import {RESIDENT_OPPORTUNITY_CONTRACT_V1} from './resident-opportunities.mjs';
import {leisureRest,leisureSocial,leisureOffers} from './cognition-bridge.mjs';
import {planResidentGoalPilot,chooseResidentGoalPilot,orderGoalPilotActors} from './resident-goal-pilot.mjs';
import {IntentQueue,perceive,intentTarget,maintainEquipmentChoice,recordCognition,listResidentChoices,listActorOpportunities,readySocialDialogue,personalConversationHistory} from './cognition-bridge.mjs';
import {ROUTE_RETRIED} from './resident-controller.mjs';
import {describeMarketProposal,describeMarketVote,projectMarketProjects} from './market-projects.mjs';
import {describeTradeInvitation,describeTradeVote,describeTradeSearch,projectSettlementDevelopment,dispatchSupplierResponses} from './settlement-development.mjs';
import {projectSettlementCapacity,projectWaterCatchment} from './settlement-capacity.mjs';
import {projectSettlementOperations,projectUrbanFoundation} from './settlement-operations.mjs';
import {WATER_CATCHMENT_SUMMARY} from '../dist/core/domain-water.js';
import {CARE_REQUEST_THRESHOLDS,CARE_WATER_UNITS} from '../dist/core/domain-house-care.js';
import {listTradeDeliberationChoices} from './trade-deliberation.mjs';
import {describeConstructionProposal,describeConstructionVote,describeConstructionVolunteer,listConstructionChoices,projectConstruction,dispatchConstruction,layoutWithConstruction} from './construction-policy.mjs';
import {dispatchSettlementDecisions} from './settlement-decisions.mjs';
import {dispatchGovernance} from './governance-policy.mjs';
import {createGovernancePort} from './scoped-world-port.mjs';
import {createMarketPort,createConstructionPort,createSupplierPort,createCivicGreenPort,createCottagePort,createVisitorPort,createWaterPort,createCatchmentPort,createPropertyPort,createFoodSupplyPort,createDepotRouteAdviser,createResidentMealPort,createFoodNeedsPort,createCookingPort,createSocialFoodPort,createFoodAidPort,createFoodSoftSubmit,createLivelihoodPort,createLivelihoodOffersPort,createGardenPort,createGardenExportPort,createMaintenancePort,createWorkContinuationPort,createWorkshopPort,createFurnishingPort,createFurnishingUsePort,createResidencyDiscussionPort,createResidencyDecisionPort} from './operational-world-ports.mjs';
import {createSettlementPort,createProcurementPort} from './decision-world-ports.mjs';
import {resolveDispatchGates} from './dispatch-policy.mjs';
import {dispatchLocalMarket,listMarketVolunteerChoices,projectLocalMarket} from './local-market-policy.mjs';
import {retailEmploymentSummary} from '../dist/core/local-market-state.js';
import {EXTERNAL_CONTACTS} from '../dist/core/domain-external-visits.js';
import {dispatchExternalInvitation,dispatchVisitorHostApproach,dispatchVisitorPeerContact} from './external-visitor-policy.mjs';
import {dispatchResidencyDiscussion,dispatchResidencyDecisions,projectResidencyVoteEvidence,residencyDecisionDue} from './residency-prospect-policy.mjs';
import {dispatchFurnishings,dispatchFurnishingUses} from './furnishing-policy.mjs';
import {dispatchCottageSupply} from './cottage-policy.mjs';
import {layoutWithOccupiedRoom,layoutWithCottage} from './residential-layout.mjs';
import {layoutWithExpandedBounds} from './expanded-layout.mjs';
import {projectCityRealization} from './city-realization.mjs';
import {projectLiveExpansion} from './expansion-facade.mjs';
import {compileCityDesignToBuildPlan} from './chunk-world-bridge.mjs';
import {getAccompanimentOptions,submitAccompanimentAction,submitAccompanimentSpeech} from './player-accompaniment.mjs';
import {proposeCityTerrain,commitCityTerrain} from './city-terrain-bridge.mjs';
import {registerCityTerrainSurvey} from './city-survey-bridge.mjs';

const DASHBOARD=resolve(dirname(fileURLToPath(import.meta.url)),'../../dashboard');
const RENDER=resolve(DASHBOARD,'../render');
const RENDER_ASSETS=new Set(['architecture.mjs','city-design.mjs','city-atlas.mjs','lighting.mjs','lighting-fx.mjs','characters.mjs','figures.mjs','surface-detail.mjs','sprite-assets.mjs','sprite-catalog.mjs','furniture-art.mjs','sprite-external-p08.mjs','materials.mjs','material-textures.mjs','architecture-skin.mjs','pbr-skins.mjs','world-fx.mjs','motion.mjs','scene-raster.mjs','scene-motion.mjs','decor-catalog.mjs','world-decor.mjs','crop-art.mjs','meal-art.mjs']);
const SPRITE_ASSETS=new Set(SPRITE_FILES);
const PBR_ASSETS=new Set([
 'oak-floor.png','kitchen-limestone.png','wall-plaster-light.png','wall-plaster-patina.png','wall-outside.png',
 'wall-cap-h.png','wall-cap-v.png','wall-cap-end.png','wall-corner-ne.png','wall-corner-se.png','wall-corner-sw.png','wall-corner-nw.png',
 'wall-tee-n.png','wall-tee-e.png','wall-tee-s.png','wall-tee-w.png','wall-cross.png',
 'door-wood-h-closed.png','door-wood-h-open.png','door-wood-v-closed.png','door-wood-v-open.png',
 'door-entry-open.png','door-entry-closed.png','door-threshold-h.png','door-threshold-v.png','door-threshold-open.png',
 'window-frame-north.png','window-frame-south.png','window-frame-east.png',
 'p-seven-counter-wide.png','p-seven-dining.png','p08-kitchen-stool.png','p-seven-fridge-wide.png','p-seven-cabinet-wide.png','p-seven-sofa.png','p08-living-armchair.png','p08-living-coffee.png'
]);
const ARCHITECTURE_ASSETS=new Set(['wall-cap-horizontal.png','wall-cap-vertical.png','wall-cap-corner-nw.png','door-oak-h-open.png','door-oak-h-closed.png','door-oak-v-open.png','door-oak-v-closed.png','door-threshold-oak.png','window-framed-h.png','window-framed-v.png']);
const MAX_BODY=8192;
const SCENARIO_ID='everyday';
const json=(res,status,data)=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(JSON.stringify(data));};
const deny=(res,status,code)=>json(res,status,{ok:false,error:code});
async function receive(req,maxBytes=MAX_BODY){
  let bytes=0,parts=[];
  for await(const part of req){bytes+=part.length;if(bytes>maxBytes)throw new Error('BODY_TOO_LARGE');parts.push(part);}
  let body;try{body=JSON.parse(Buffer.concat(parts).toString('utf8'))}catch{throw new Error('INVALID_JSON')}
  if(body===null||typeof body!=='object'||Array.isArray(body))throw new Error('INVALID_JSON');
  return body;
}
const MOVE_SOFT_ERRORS=['LOCAL_SPACE_INVALID','LOCAL_BUSY','ACTION_BUSY','CONTEXT_BUSY','CONTACT_BUSY','DOMAIN_ACTION_REJECTED'];
const isHouse=(scenarioId)=>HOUSE_SCENARIOS.some(x=>x.id===scenarioId);

const visitorContacts=frame=>EXTERNAL_CONTACTS.filter(c=>!frame.residents.some(r=>r.id===c.id));

function statusOf(world,intents,runtime,builtLayout,scenarioId,verificationRun,resourceAwareness=false){
 const life=world.lifeState(),water=world.waterState(),household=world.householdState(),livelihood=world.livelihoodState(),garden=world.gardenState();
 const care=world.careState(),occ=careOccupants(care);
 const construction=projectConstruction(world,builtLayout);
 const market=world.localMarketState();
 const s=world.frame(),housingOffers=world.housingOffers(),cottage=world.cottageState();
 const people=s.residents.map(({id,name,contextId})=>({
  ...HOUSE_RESIDENTS.find(p=>p.id===id),id,name,contextId,residenceStatus:'RESIDENT',
  householdId:cottage?.residentId===id?cottage.buildingId:'main-dwelling',
  roomId:builtLayout.privateRooms.find(room=>room.residentId===id)?.id??null
 }));
 const scenario=HOUSE_SCENARIOS.find(x=>x.id===scenarioId);
 const marketView=market?projectLocalMarket(world,market,builtLayout):null;
 const audit=world.activityAuditState(),cognition=world.cognitionState();
 const furnishings=world.furnishingState();
 const animation=animationView({frame:s,audit,layout:builtLayout,life,water,property:world.propertyState(),garden,livelihood,care:occ,market:marketView,civicGreen:world.civicGreenState(),contacts:Object.values(audit.actors).some(a=>a.contact)?world.contactState():null,cognition,furnishings});
 // Do not forward private root objects, actor-port capabilities or raw journal entries.
 return {ok:true,world:{id:s.worldId,version:s.worldVersion,simMinute:s.simMinute,initialMinute:s.initialMinute,
  processedTasks:s.stats.processedTasks,residents:s.residents,animation,cottage,furnishings,governance:world.governanceState(),externalVisitors:s.externalVisitors,residencyProspects:s.residencyProspects,admissionVoteEvidence:projectResidencyVoteEvidence(world,s),housingOffers,visitorContacts:visitorContacts(s),places:HOUSE_ZONES,people,
  scenario:{id:scenario.id,name:scenario.name,description:scenario.description,roles:HOUSE_ROLES},
  worldMode:'SEAMLESS_REACTIONS_V9',verificationRun,layoutId:runtime.layoutId,
  opportunities:projectOpportunityCandidates(s,[...builtLayout.points,...builtLayout.bedAnchors]),
  localLayout:{...builtLayout,structures:construction.structures.map(st=>({...st,
   greenBed:projectCivicGreen(world).beds.find(b=>b.structureId===st.id)??null})),
   ...(water?{waterStations:water.config}:{}),...(life?.supply?{foodDepot:life.supply.depot}:{})},
  localNavigation:projectJournaledNavigation(s),
  taskLiveness:{continuity:world.localSpaceState()?.config?.autonomy?.taskContinuity===1,
   garden:projectGardenLiveness(world,s),supply:projectSupplyLiveness(world)},
  ...(household?{household:{...household,opportunities:projectPurchaseOpportunities(life,household,s.residents,market,cottage),...(resourceAwareness?{resourceAwareness:projectResourceAwareness(life,household,s.residents,cottage,s.simMinute)}:{})}}:{}),
  ...(world.fiscalState?.()?{fiscalLedger:world.fiscalState()}:{}),
  ...(livelihood?{livelihood}:{}),
  settlementCapacity:projectSettlementCapacity({residentCount:s.residents.length,household,livelihood,water,care,layout:builtLayout,
   life,garden,simMinute:s.simMinute,externalVisitors:s.externalVisitors,residencyProspects:s.residencyProspects,housingOffers,housingUnits:world.housingUnits(),cottage}),
  waterCatchment:water?projectWaterCatchment({household,water,consent:world.communityConsentState()}):null,
  ...(garden?{garden,...(world.founderAuthorityState?.()?{gardenExports:{units:gardenExportedUnits(garden),incomeCents:gardenExportIncome(garden)}}:{}),...(garden.advanced?{gardenWork:gardenJobs(garden),seedStock:Object.entries(garden.advanced.seedStock).map(([id,quantity])=>({id,name:GARDEN_CROPS[id].name,quantity,available:gardenTypedFree(garden,id)})),freeSeeds:gardenFreeSeeds(garden),genericSeeds:gardenGenericFree(garden)}:{}),...(garden.produce?{cookingProgress:garden.cooking?.session?{...garden.cooking.session,phase:cookingPhase(garden.cooking.session),duration:GARDEN_COOK_TIMES[garden.cooking.session.recipeId].reduce((a,b)=>a+b,0)}:null,gardenRecipes:Object.entries(GARDEN_RECIPES).map(([id,r])=>({id,name:r.name,ingredients:r.ingredients,relief:gardenRecipeRelief(id),duration:GARDEN_COOK_TIMES[id].reduce((a,b)=>a+b,0),available:r.ingredients.every(c=>(unreservedProduce(garden).produce[c]??0)>0)})),produceStock:Object.entries(garden.produce).map(([id,quantity])=>({id,name:GARDEN_CROPS[id].name,quantity,relief:PRODUCE_RELIEF_V1[id]}))}:{}),gardenPlants:garden.plots.map(p=>{const crop=gardenCrop(p);const effGrowth=effectiveGardenGrowthMinutes(p,garden.weatherRuleVersion?{weatherRuleVersion:garden.weatherRuleVersion,seed:runtime.seed.personalities.generationSeed}:undefined);return {id:p.id,cropId:gardenCropId(p)??'legacy',name:p.cropCycle==='adaptive'&&!p.selectedCrop?'Saatgut noch nicht gewählt':crop.name,growthMinutes:effGrowth,yield:crop.yield,plantedAt:p.plantedAt,tendedAt:p.tendedAt,progress:p.plantedAt===null?0:Math.min(p.tendedAt===null?.30:1,Math.max(0,(s.simMinute-p.plantedAt)/effGrowth)),ripe:p.plantedAt!==null&&p.tendedAt!==null&&s.simMinute>=p.plantedAt+effGrowth};})}:{}),
  ...(world.propertyState()?.maintenance?{maintenance:maintenanceProjection(world.propertyState())}:{}),
  civicGreen:projectCivicGreen(world),
  ...(cognition?{cognition}:{}),
  ...(life?{lifeSummary:{hunger:life.hunger,fridge:life.fridge.stock,
    inventory:Object.fromEntries(Object.entries(life.residents).map(([id,r])=>[id,r.inventory])),
    recentMeals:life.history.filter(e=>e.kind==='EAT').slice(-16).map(e=>({actorId:e.actorId,food:e.food,minute:e.minute,hungerAfter:e.hungerAfter})),
    ...(scenarioId==='delivery_delay'?{foodAid:projectFoodAid(life)}:{})}}:{}),
  lifeEnabled:s.lifeEnabled===true,waterEnabled:!!water,careEnabled:!!care,propertyEnabled:!!world.propertyState(),
  profileId:'house',topology:'HOUSE',mapSkin:{id:'house',title:'Wohnhaus',viewBox:{width:builtLayout.width*10,height:builtLayout.height*10}},
  house:{profile:'HOUSE',layoutRevision:builtLayout.revision,layoutHash:builtLayout.layoutHash??null,
   privateRooms:builtLayout.privateRooms.map(({id,residentId,title})=>({id,residentId,title})),
   vacantRoom:builtLayout.vacantRoom?{id:builtLayout.vacantRoom.id,title:builtLayout.vacantRoom.title,residentId:null,
    heldFor:housingOffers.find(o=>o.status==='HELD'&&o.expiresAt>s.simMinute)?.prospectId??null}:null,careOccupants:occ,
   courtyard:{id:'courtyard-commons',status:construction.structures.length===1&&construction.structures[0].id==='yard-shed-1'?
    'TOOL_SHED_BUILT':construction.structures.length?'COMMUNITY_BUILDINGS':'OPEN_FOR_USE_NOT_CONSTRUCTION',
    structures:construction.structures.map(st=>({id:st.id,label:st.label}))},
   construction,
   ...(marketView?{market:marketView}:{}),
   rightsEnforced:true,careOccupiedBy:legacyOccupant(care)??Object.keys(occ)[0]??null,
   careSessionBy:care?.session?.personId??null,careSessionKind:care?.session?.kind??null},
  ai:intents.status()}};
}
const sanitizeFeed=(feed)=>({items:feed.items,nextCursor:feed.nextCursor,hasMore:feed.hasMore,throughVersion:feed.throughVersion});

/** Application entry: the one running household. */
export function createSandboxServer({databaseFile=':memory:',port=4242,token=randomBytes(24).toString('hex'),seed=17,scenarioId=SCENARIO_ID,waterSupply=true,waterConfig,autoTickMs=0,initialClockSpeed=1,layoutRevision,verificationRun=false,radiumPreview=false,requireNewWorld=false,autoDevelopment=false,enableGovernance=false,enableNeedDecisions=false,foundingDraw,checkpointKey=null,fastResume=false,chooseDepotRoute,goalPilotPersonId=null,goalPilotPersonIds=null,goalPilotGoalId='NOURISH',workshopPilotPersonIds=null,workshopPilotPurpose=null,workshopPracticeVersion=1,enableHousePractice=false,enableWorkLearning=false,enableMealLearning=false,memoryRuleVersion,auditStudy=false,auditMovement=false,coordinateActivities=false,purposeDrivenProperty=false,includeLeisure=false,includeInterests=false,autonomyVersion,alphaHomeProfile=null,basketResearchMode=null,supplySelectionObserver=null,basketReturnObserver=null,maintenanceObserver=null,observationOnly=false,observationMindToken=null,operationsView=null,offlineClockControl=false,arbiterRuleVersion=1,dynamicIntentTtl=false,basketLogistics=false,weatherRuleVersion=0,extendedDialogue=false,mindResidentOnly=false,enableFiscalLedger=false,allowMindSocialDialogue=false,...legacy}={}){
 if([verificationRun,radiumPreview,requireNewWorld,fastResume,waterSupply,autoDevelopment,enableGovernance,dynamicIntentTtl,basketLogistics,extendedDialogue,mindResidentOnly,enableFiscalLedger,allowMindSocialDialogue].some(value=>typeof value!=='boolean'))throw Error('INVALID_HOST_MODE_FLAG');
 if(![1,2].includes(arbiterRuleVersion))throw new TypeError('INVALID_ARBITER_RULE_VERSION');
 if(![0,1].includes(weatherRuleVersion))throw new TypeError('INVALID_WEATHER_RULE_VERSION');
 if(operationsView!==null&&(!observationOnly||typeof operationsView!=='function'))throw Error('INVALID_OPERATIONS_VIEW');
 if(observationMindToken!==null&&(!observationOnly||typeof observationMindToken!=='string'||observationMindToken.length<32||observationMindToken===token))throw Error('INVALID_OBSERVATION_MIND_TOKEN');
 if(typeof observationOnly!=='boolean'||observationOnly&&(!alphaHomeProfile||autoTickMs<100||initialClockSpeed!==1))throw Error('INVALID_OBSERVATION_MODE');
 if(typeof offlineClockControl!=='boolean'||offlineClockControl&&(!observationOnly||alphaHomeProfile!==ALPHA_HOME_ID||observationMindToken!==null))throw Error('INVALID_OFFLINE_CLOCK_MODE');
 if(chooseDepotRoute!==undefined&&(typeof chooseDepotRoute!=='function'||!verificationRun||layoutRevision!==ACTIVE_LAYOUT_ID))
   throw new TypeError('DEPOT_ROUTING_REQUIRES_P07_VERIFICATION');
 // Historic multi-world options are rejected: the application owns exactly one household world.
 if(Object.keys(legacy).some(k=>k!=='worldProfileId')||(legacy.worldProfileId!==undefined&&legacy.worldProfileId!=='house'))throw new TypeError('ONLY_ONE_HOUSE_WORLD');
 if(!isHouse(scenarioId))throw new TypeError('Unknown scenario');
 if(fastResume&&!checkpointKey)throw new Error('CHECKPOINT_KEY_REQUIRED: Fast resume requires an external secret');
 const deliveryScenario=scenarioId==='delivery_delay';
 if(deliveryScenario&&(!verificationRun||layoutRevision!==ACTIVE_LAYOUT_ID))throw new Error('DELIVERY_SCENARIO_REQUIRES_P07_VERIFICATION');
 if(!Number.isSafeInteger(port)||port<0||port>65535)throw new TypeError('Invalid port');
 if(!Number.isSafeInteger(autoTickMs)||autoTickMs<0||(autoTickMs>0&&autoTickMs<100))throw new TypeError('INVALID_TICK_INTERVAL');
 if(![1,2,4].includes(initialClockSpeed))throw new TypeError('INVALID_CLOCK_SPEED');
 if(typeof enableNeedDecisions!=='boolean')throw new TypeError('INVALID_NEED_DECISIONS_MODE');
 if(typeof enableWorkLearning!=='boolean')throw new TypeError('INVALID_WORK_LEARNING_MODE');
 if(typeof enableMealLearning!=='boolean')throw new TypeError('INVALID_MEAL_LEARNING_MODE');
 if(foundingDraw!==undefined&&(!Number.isSafeInteger(foundingDraw)||foundingDraw<0||foundingDraw>=HOUSE_RESIDENTS.length))throw new TypeError('INVALID_FOUNDING_DRAW');
 if(typeof token!=='string'||token.length<16)throw new TypeError('Admin token must have at least 16 characters');
 if(goalPilotPersonId!==null&&(typeof goalPilotPersonId!=='string'||!/^[a-z][a-z0-9_-]{0,50}$/.test(goalPilotPersonId)))
   throw new TypeError('INVALID_GOAL_PILOT_PERSON');
 if(goalPilotPersonIds!==null&&(!Array.isArray(goalPilotPersonIds)||goalPilotPersonIds.length>8||
   goalPilotPersonIds.some(id=>typeof id!=='string'||!/^[a-z][a-z0-9_-]{0,50}$/.test(id))||
   new Set(goalPilotPersonIds).size!==goalPilotPersonIds.length))
   throw new TypeError('INVALID_GOAL_PILOT_PEOPLE');
 if(goalPilotPersonId!==null&&goalPilotPersonIds!==null)
   throw new TypeError('AMBIGUOUS_GOAL_PILOT_PEOPLE');
 // One canonical world, zero or more explicitly opted-in test actors.
 // Sorted order is stable over restarts and independent of configuration order.
 const goalPilotActors=(goalPilotPersonIds??(goalPilotPersonId===null?[]:[goalPilotPersonId])).toSorted();
 if(!['NOURISH','CULTIVATE','EXPLORE','AUTO','OPEN','OPEN_CURIOUS'].includes(goalPilotGoalId))throw new TypeError('INVALID_GOAL_PILOT_GOAL');
 if(workshopPilotPersonIds!==null&&(!Array.isArray(workshopPilotPersonIds)||workshopPilotPersonIds.length>8||
   workshopPilotPersonIds.some(id=>typeof id!=='string'||!/^[a-z][a-z0-9_-]{0,50}$/.test(id))||
   new Set(workshopPilotPersonIds).size!==workshopPilotPersonIds.length))
   throw new TypeError('INVALID_WORKSHOP_PILOT_PEOPLE');
 if(![null,'PRACTICE'].includes(workshopPilotPurpose)||workshopPilotPurpose==='PRACTICE'&&!workshopPilotPersonIds?.length)throw new TypeError('INVALID_WORKSHOP_PILOT_PURPOSE');
 if(typeof enableHousePractice!=='boolean'||enableHousePractice&&(workshopPilotPurpose!=='PRACTICE'||workshopPracticeVersion!==2))throw new TypeError('INVALID_HOUSE_PRACTICE_MODE');
 if(![1,2].includes(workshopPracticeVersion)||(workshopPracticeVersion===2&&workshopPilotPurpose!=='PRACTICE'))throw new TypeError('INVALID_WORKSHOP_PRACTICE_VERSION');
 const workshopPilotActors=(workshopPilotPersonIds??[]).toSorted();
 if(typeof auditMovement!=='boolean'||typeof coordinateActivities!=='boolean')throw new TypeError('INVALID_ACTIVITY_COORDINATION_MODE');
 if(typeof purposeDrivenProperty!=='boolean'||purposeDrivenProperty&&!coordinateActivities)throw new TypeError('PROPERTY_PURPOSE_REQUIRES_COORDINATION');
 if(coordinateActivities&&goalPilotGoalId!=='OPEN_CURIOUS')throw new TypeError('COORDINATION_REQUIRES_OPEN_CURIOUS');
 if(typeof includeLeisure!=='boolean'||includeLeisure&&!coordinateActivities)throw new TypeError('LEISURE_REQUIRES_COORDINATION');
 if(typeof includeInterests!=='boolean'||includeInterests&&(!includeLeisure||goalPilotGoalId!=='OPEN_CURIOUS'))throw new TypeError('INTERESTS_REQUIRE_LEISURE_AND_CURIOSITY');
 if(typeof auditStudy!=='boolean')throw new TypeError('INVALID_STUDY_AUDIT_MODE');
 const basketResearch=alphaHomeProfile===BASKET_RESEARCH_ID;
 if(basketResearch?(!validBasketResearch(seed,basketResearchMode)||databaseFile===':memory:'||port!==0||autoTickMs!==0||initialClockSpeed!==1||observationOnly||checkpointKey!==null||fastResume):basketResearchMode!==null)throw Error('INVALID_BASKET_RESEARCH_PROFILE');
 if(basketReturnObserver!==null&&(!basketResearch||typeof basketReturnObserver!=='function'))throw Error('BASKET_RETURN_TRACE_REQUIRES_RESEARCH');
 if(supplySelectionObserver!==null&&(!basketResearch||typeof supplySelectionObserver!=='function'))throw Error('SUPPLY_SELECTION_TRACE_REQUIRES_RESEARCH');
 if(maintenanceObserver!==null&&(!basketResearch||typeof maintenanceObserver!=='function'))throw Error('MAINTENANCE_TRACE_REQUIRES_RESEARCH');
 const basketEnabled=basketLogistics||(basketResearch&&['PILOT','PREDICTIVE','FINANCIAL','INCOME','SCARCITY','COORDINATED','MAINTENANCE','REFLECTION','PERSONALITY','SOCIAL','LIFE','INFRASTRUCTURE','GOODLIFE','CUSTODY','CONTINUITY','COOPERATION','COOPERATIONTIMED','COOPERATIONREQUEST'].includes(basketResearchMode));
 const incomePilot=basketLogistics||(basketResearch&&['INCOME','SCARCITY','COORDINATED','MAINTENANCE','REFLECTION','PERSONALITY','SOCIAL','LIFE','INFRASTRUCTURE','GOODLIFE','CUSTODY','CONTINUITY','COOPERATION','COOPERATIONTIMED','COOPERATIONREQUEST'].includes(basketResearchMode));
 const maintenancePilot=basketResearch&&basketResearchMode==='MAINTENANCE';
 const alphaV2=alphaHomeProfile===ALPHA_HOME_V2_ID;
 // Compatibility must be established read-only, before createLivingCore touches SQLite.
 if(alphaHomeProfile!==null){
  if((!basketResearch&&!alphaV2&&alphaHomeProfile!==ALPHA_HOME_ID)||verificationRun||radiumPreview||enableNeedDecisions||enableMealLearning||(!basketResearch&&!alphaV2&&seed!==17)||scenarioId!==SCENARIO_ID||!waterSupply||waterConfig!==undefined||foundingDraw!==undefined)throw Error('INVALID_ALPHA_PROFILE');
  const actual={layoutRevision,memoryRuleVersion,autonomyVersion,goalPilotPersonIds,goalPilotGoalId,workshopPilotPersonIds,workshopPilotPurpose,workshopPracticeVersion,enableWorkLearning,enableHousePractice,autoDevelopment,enableGovernance,coordinateActivities,purposeDrivenProperty,includeLeisure,includeInterests,auditStudy,auditMovement,...(alphaV2?{arbiterRuleVersion,dynamicIntentTtl,basketLogistics,weatherRuleVersion,extendedDialogue}:{})};
  if(JSON.stringify(actual)!==JSON.stringify(alphaV2?alphaHomeV2Options():alphaHomeOptions()))throw Error('ALPHA_PROFILE_MISMATCH');
 }
 const writer=acquireWorldWriter(databaseFile);
 try{
  const marker=databaseFile===':memory:'?null:join(dirname(writer.databaseFile),alphaMarkerName);
  const bound=marker&&lstatSync(marker,{throwIfNoEntry:false});
  if(bound||alphaHomeProfile!==null||(marker&&(basename(dirname(writer.databaseFile))==='alpha-home-v1'||isAlphaV2Dir(dirname(writer.databaseFile))||isBasketResearchDir(dirname(writer.databaseFile))))){
   if(databaseFile!==':memory:'||bound){
    if(!bound?.isFile()||bound.nlink!==1||(!basketResearch&&!alphaV2&&alphaHomeProfile!==ALPHA_HOME_ID)||writer.databaseFile!==join(dirname(writer.databaseFile),'world.sqlite')||basketResearch&&basename(dirname(writer.databaseFile))!==basketResearchDir(seed,basketResearchMode)||alphaV2&&basename(dirname(writer.databaseFile))!==`alpha-home-v2-${seed}`)throw Error('ALPHA_SAVE_REQUIRES_ALPHA_LAUNCHER');
    const manifest=basketResearch?basketResearchManifest(seed,basketResearchMode):alphaV2?alphaV2Manifest(seed):alphaManifest();
    if(JSON.stringify(JSON.parse(readFileSync(marker,'utf8')))!==JSON.stringify(manifest))throw Error('ALPHA_PROFILE_MISMATCH');
   }
  }
 }catch(error){writer.release();throw error;}
 databaseFile=writer.databaseFile;
 let runtime,activeLayout,occupiedCount=0,physicalLayoutKey=null,protectedSupplyPoints=[];
 function refreshActiveLayout(){
  const structures=Object.values(world.constructionState()?.structures??{});
  const offers=world.housingOffers();
  const homes=offers.filter(o=>o.status==='OCCUPIED').length;
  const config=world.localSpaceState().config;
  const physicalKey=config.houseProfile?.furnishingPhysics===1?config.blocked.map(t=>`${t.x},${t.y}`).join('|'):null;
  if(physicalKey===physicalLayoutKey&&(activeLayout.structures?.length??0)===structures.length&&occupiedCount===homes&&activeLayout.width===config.width&&activeLayout.height===config.height)return;
  const baseLayout=layoutWithExpandedBounds(runtime.module.HOUSE_LAYOUT,config);
  const layout=layoutWithConstruction(baseLayout,structures),residents=world.frame().residents;
  activeLayout=layoutWithOccupiedRoom(layoutWithCottage(layout,world.cottageState(),residents),offers,residents);
  if(physicalKey!==null)activeLayout={...activeLayout,navigationObstacles:config.blocked};
  physicalLayoutKey=physicalKey;occupiedCount=homes;
 }
 const curiosityV2=goalPilotGoalId==='OPEN_CURIOUS';
 const intents=new IntentQueue({curiosityV2,auditStudy,coordinateActivities,includeLeisure,includeInterests,dynamicIntentTtl});
 let core=null,world=null,requestCounter=0,requestEpoch='',listenerPort=null,ticker=null,governed=false;
 let clockRunning=autoTickMs>0&&!offlineClockControl,clockSpeed=initialClockSpeed,clockError=null,closed=false;
 const clockStatus=()=>({running:clockRunning,speed:clockSpeed,error:clockError,
   secondsPerMinute:autoTickMs>0?autoTickMs/1000/clockSpeed:null,...(observationOnly?{observationOnly:true}:{}),
   ...(offlineClockControl?{offlineClockControl:true}:{})});
 const openWorld=()=>{
   assertExclusiveWorldDatabase(databaseFile,WORLD_ID);
   const nextCore=createLivingCore({databaseFile,exclusiveWorldId:WORLD_ID,checkpointKey});
   try{
     // Exactly one stable world identity: restarting opens the same journal.
     const w=nextCore.createWorld(runtime.seed,{resumeVerification:fastResume?'checkpoint':'strict'});
     core=nextCore;world=w;requestCounter=0;
     const version=()=>w.frame().worldVersion;
     if(!w.careState())w.openCare({idempotencyKey:'house-care-initialize',expectedVersion:version()});
     if(!w.propertyState())w.openProperty({idempotencyKey:'property-open-initialize',expectedVersion:version()});
     if(runtime.layoutId===LEGACY_LAYOUT_ID&&w.propertyState().storages['house-cabinet'].x===29)w.relocateP06Cabinet(version());
     if(waterSupply&&!w.waterState())w.waterControl({idempotencyKey:'water-control-initialize',expectedVersion:version(),action:{type:'WATER_OPEN',config:waterConfig}});
     if(!w.lifeState())w.openLife({idempotencyKey:'life-open-initialize',expectedVersion:version()});
     // Journalled one-time additions to the SAME world, including saved worlds.
     if(!w.householdState())w.householdControl({idempotencyKey:'household-control-open-initialize',expectedVersion:version(),action:{type:'HOUSEHOLD_OPEN'}});
     if(!w.livelihoodState())w.livelihoodControl({idempotencyKey:'livelihood-control-open-initialize',expectedVersion:version(),action:{type:'LIVELIHOOD_OPEN'}});
     if(!w.gardenState()){
       const plots=activeLayout.furniture.filter(f=>f.kind==='gardenbed').map(f=>({id:f.id,x:f.x+Math.floor(f.w/2),y:f.y-1,contextId:'park',...(alphaHomeProfile?{cropCycle:'adaptive'}:{})}));
       w.gardenControl({idempotencyKey:'garden-control-open-initialize',expectedVersion:version(),action:{type:'GARDEN_OPEN',plots,...(alphaHomeProfile?{trackProduce:true}:{})}});
     }
     if(alphaHomeProfile)enableAlphaMaintenance(w);
     if(alphaHomeProfile&&w.gardenState()?.produce&&!w.gardenState().cooking)w.gardenControl({idempotencyKey:'garden-control-enable-cooking-v1',expectedVersion:version(),action:{type:'GARDEN_COOK_ENABLE'}});
     if(alphaHomeProfile)enableSharedEquipment(w);
     if(!w.cognitionState())w.cognitionControl({idempotencyKey:'cognition-control-open-initialize',expectedVersion:version(),action:{type:'COGNITION_OPEN'}});
     if(weatherRuleVersion===1&&w.waterState()&&w.waterState().weatherRuleVersion===undefined)w.waterControl({idempotencyKey:'water-control-weather-enable-v1',expectedVersion:version(),action:{type:'WATER_WEATHER_ENABLE'}});
     if(weatherRuleVersion===1&&w.gardenState()&&w.gardenState().weatherRuleVersion===undefined)w.gardenControl({idempotencyKey:'garden-control-weather-enable-v1',expectedVersion:version(),action:{type:'GARDEN_WEATHER_ENABLE'}});
     if(extendedDialogue&&w.cognitionState()&&w.cognitionState().maxDialogueTurns===undefined)w.cognitionControl({idempotencyKey:'cognition-control-dialogue-upgrade-v1',expectedVersion:version(),action:{type:'COGNITION_DIALOGUE_UPGRADE',maxTurns:4}});
     if(extendedDialogue&&w.cognitionState()&&(w.cognitionState().maxDialogueTurns??0)<6)w.cognitionControl({idempotencyKey:'cognition-control-dialogue-upgrade-v2',expectedVersion:version(),action:{type:'COGNITION_DIALOGUE_UPGRADE',maxTurns:6}});
     if(enableFiscalLedger&&!w.fiscalState())w.fiscalControl({idempotencyKey:'fiscal-control-open-initialize',expectedVersion:version(),action:{type:'FISCAL_OPEN'}});
     if(enableGovernance&&runtime.layoutId===ACTIVE_LAYOUT_ID&&!w.governanceState())
       w.governanceControl({idempotencyKey:'governance-control-founding',expectedVersion:version(),
        action:{type:'GOVERNANCE_FOUND',draw:foundingDraw??randomInt(w.frame().residents.length)}});
     governed=!!w.governanceState();
     // Seal the first new world before it accumulates thousands of events.
     // Subsequent normal resumes verify only a signed prefix and strict suffix.
     if(requireNewWorld&&checkpointKey)nextCore.createVerifiedCheckpoint(WORLD_ID);
     const utility=w.waterState()?.config;
     protectedSupplyPoints=[utility?.well,utility?.tank,w.lifeState()?.supply?.depot].filter(Boolean).map(({x,y})=>({x,y}));
     refreshActiveLayout();
     intents.bind(w);
     requestEpoch=databaseFile===':memory:'?'':`_resume${w.frame().worldVersion}`;
   }catch(err){nextCore.close();throw err;}
 };
 try{
  if(requireNewWorld&&(databaseFile===':memory:'||lstatSync(databaseFile,{throwIfNoEntry:false})))
   throw new Error('WORLD_ALREADY_EXISTS: Welt-Erststart verweigert; der Zielpfad ist belegt.');
  runtime=selectHouseRuntime(databaseFile,seed,scenarioId,layoutRevision,memoryRuleVersion,autonomyVersion,!!alphaHomeProfile,!!alphaHomeProfile,basketEnabled,basketResearch&&['SCARCITY','COORDINATED'].includes(basketResearchMode),basketLogistics||(basketResearch&&['INFRASTRUCTURE','GOODLIFE','CUSTODY','CONTINUITY','COOPERATION','COOPERATIONTIMED','COOPERATIONREQUEST'].includes(basketResearchMode)));
  if(curiosityV2&&runtime.seed.memory?.ruleVersion!==4)throw new Error('CURIOSITY_V2_REQUIRES_MEMORY_V4');
  if(workshopPilotPurpose==='PRACTICE'&&runtime.seed.memory?.ruleVersion!==4)throw new Error('WORKSHOP_PRACTICE_REQUIRES_MEMORY_V4');
  activeLayout=runtime.module.HOUSE_LAYOUT;
  waterConfig??=runtime.module.HOUSE_WATER_CONFIG;
  openWorld();
 }catch(error){writer.release();throw error;}
 if(workshopPilotActors.some(id=>!world.frame().residents.some(r=>r.id===id))){
   core.close();writer.release();throw new TypeError('UNKNOWN_WORKSHOP_PILOT_PERSON');
 }
 if(goalPilotActors.some(id=>!world.frame().residents.some(r=>r.id===id))){
   core.close();writer.release();throw new TypeError('UNKNOWN_GOAL_PILOT_PERSON');
 }
 const currentStatus=()=>statusOf(world,intents,runtime,activeLayout,scenarioId,verificationRun,!!alphaHomeProfile);
 const isResident=id=>world.frame().residents.some(r=>r.id===id);
 const version=()=>world.frame().worldVersion;
 const careExecution=createCareExecution(world);
 const travelExecution=createTravelExecution(world);
 const mindExecution=createMindExecution(world,()=>activeLayout);

 /** An active task route may yield at a verified tile for an actually
  * reachable urgent need. The original assignment survives this journalled
  * stop and can be planned again after the need has been met. */
 function dispatchTravelInterruptions(){
   const snapshot=world.frame();
   for(const actor of snapshot.residents){
     travelExecution.interrupt(actor.id,{snapshot,layout:activeLayout,options:{adaptiveSupply:!!alphaHomeProfile},
       key:`local-need-interrupt-${actor.id}-${snapshot.simMinute}-${version()}`,
       softCodes:['LOCAL_SPACE_INVALID','LOCAL_BUSY','ACTION_BUSY','CONTACT_BUSY']});
   }
 }
 // Bathroom and WC are independent leases; one verified minute per real world minute.
 const CARE_SOFT=['CARE_BATH_OCCUPIED','CARE_NOT_AT_FIXTURE','CARE_NOT_COMPLETE','CARE_NOT_ACTIVE','CARE_ALREADY_RESERVED',
   'CARE_WATER_EMPTY','CARE_PERSON_UNAVAILABLE','LOCAL_SPACE_INVALID','LOCAL_BUSY','ACTION_BUSY','CONTACT_BUSY'];
 function dispatchCare(){
   const c=world.careState();if(!c||c.schemaVersion!==2)return;
   const commit=(id,action)=>careExecution.submit(id,action,`care-auto-${id}-${c.simMinute}-${version()}`,CARE_SOFT);
   for(const slot of Object.values(c.rooms))if(slot.session&&slot.session.minutes>=(slot.session.kind==='TOILET'?3:6))commit(slot.session.personId,{type:'CARE_FINISH'});
   let state=world.careState();
   for(const [roomId,slot] of Object.entries(state.rooms)){
     const r=slot.reservation;if(!r)continue;
     const snapshot=world.frame(),actor=snapshot.residents.find(p=>p.id===r.personId);
     if(state.simMinute>=r.requestedAt+120){careExecution.review({idempotencyKey:`house-care-expire-${r.personId}-${r.requestedAt}-${snapshot.worldVersion}`,expectedVersion:snapshot.worldVersion});continue;}
     if(!actor?.localTile||actor.transit||actor.localGoal)continue;
     const target=state.careRooms.find(x=>x.id===roomId).fixtures[r.kind];
     if(actor.localTile.x===target.x&&actor.localTile.y===target.y){commit(actor.id,{type:'CARE_START',kind:r.kind});continue;}
     const route=previewRoute({snapshot,layout:activeLayout,personId:actor.id,target,careClosed:careClosedFor(state,actor.id)});
     if(route.status==='REACHABLE')commit(actor.id,{type:'MOVE_LOCAL',x:target.x,y:target.y});
   }
   state=world.careState();
   const occ=careOccupants(state),snapshot=world.frame(),cottage=world.cottageState();
   const choices=snapshot.residents.flatMap(a=>{
     const n=state.needs[a.id];if((world.livelihoodState()?.active?.actorId===a.id&&paidWorkInterruption(world,activeLayout,a)!=='CARE')||!n||occ[a.id]||!a.localTile||a.localGoal||a.transit||a.id===world.waterState()?.task?.actorId)return [];
     const kind=n.bladder>=CARE_REQUEST_THRESHOLDS.TOILET?'TOILET':n.hygiene<=CARE_REQUEST_THRESHOLDS.SHOWER?'SHOWER':null;
     const water=cottage?.residentId===a.id?cottage.water:state.waterRemaining;
     if(!kind||water<CARE_WATER_UNITS[kind])return [];
     return [{actor:a,kind,urgency:kind==='TOILET'?n.bladder:100-n.hygiene}];
   }).sort((a,b)=>b.urgency-a.urgency||a.actor.id.localeCompare(b.actor.id));
   const taken=new Set(Object.entries(state.rooms).filter(([,x])=>x.session||x.reservation).map(([id])=>id));
   for(const {actor,kind} of choices){
     const options=state.careRooms.filter(r=>r.fixtures[kind]&&!taken.has(r.id)&&
      (cottage?.residentId===actor.id?r.id===cottage.careRoomId:r.id!==cottage?.careRoomId)).map(r=>({r,route:previewRoute({snapshot,layout:activeLayout,personId:actor.id,target:r.fixtures[kind],careClosed:careClosedFor(state,actor.id)})}))
       .filter(o=>o.route.status==='REACHABLE'||o.route.status==='AT_TARGET').sort((a,b)=>(a.route.steps??0)-(b.route.steps??0)||a.r.id.localeCompare(b.r.id));
     if(!options.length)continue;
     if(commit(actor.id,{type:'CARE_RESERVE',kind,roomId:options[0].r.id}))taken.add(options[0].r.id);
   }
 }
 function observeCare(){
   const state=world.careState();if(state?.schemaVersion!==2)return;
   for(const slot of Object.values(state.rooms))if(slot.session){
     const v=version();
     careExecution.observe({idempotencyKey:`house-care-observe-${slot.session.personId}-${state.simMinute}-${v}`,expectedVersion:v,personId:slot.session.personId});
   }
 }
 /**
  * Optional one-resident vertical slice. This call may only register an intent
  * offered by the canonical host; no new task/execution state is introduced.
  * The ordinary food and care policies continue regardless of pilot settings.
  */
 function dispatchGoalPilot(excluded=[]){
   if(!goalPilotActors.length)return [];
   const results=[];
   // Rotate the chance to claim scarce shared work without using host time.
   for(const personId of orderGoalPilotActors(goalPilotActors,world.frame().simMinute)){
     if(excluded.includes(personId)){countDecision(goalPilotVisits,`${personId}:RESERVED_BY_WORKSHOP`);continue;}
     const frame=world.frame(),actor=frame.residents.find(a=>a.id===personId);
     if(!actor){countDecision(goalPilotVisits,`${personId}:MISSING_ACTOR`);continue;}
     // This check is per resident, not a global Mind heartbeat.
     const pending=world.cognitionState()?.intentLedger?.pending??{};
     if(pending[personId]){countDecision(goalPilotVisits,`${personId}:PENDING_INTENT`);continue;}
     if(includeLeisure&&Object.values(world.contactState()?.records??{}).some(r=>['INVITED','ACCEPTED'].includes(r.status)&&[r.initiatorId,r.recipientId].includes(personId))){countDecision(goalPilotVisits,`${personId}:CONTACT_COMMITMENT`);continue;}
     countDecision(goalPilotVisits,`${personId}:PLANNER_REACHED`);
     const life=world.lifeState(),care=world.careState();
     // Exactly one garden assignment may run at once. If an earlier actor
     // has registered a garden intention this same minute, do not queue a
     // second long-lived, unfulfillable intention behind it.
     const reservedKinds=!world.gardenState()?.advanced&&(Object.values(pending).some(x=>x.personId!==personId&&
       x.kind==='GARDEN'&&['REGISTERED','ACTIVE'].includes(x.stage))||
       (world.gardenState()?.job?.actorId!==null&&world.gardenState()?.job?.actorId!==undefined))
       ?['GARDEN']:[];
     if(Object.values(pending).some(x=>x.personId!==personId&&x.kind==='WORK'&&['REGISTERED','ACTIVE'].includes(x.stage)))reservedKinds.push('WORK');
     const offers=listActorOpportunities(world,activeLayout,personId,{includeExplorationTargets:['EXPLORE','OPEN','OPEN_CURIOUS'].includes(goalPilotGoalId),includeDiscoveryPractice:(goalPilotGoalId==='OPEN'||curiosityV2),includeStudy:(goalPilotGoalId==='OPEN'||curiosityV2),curiosityV2,coordinateActivities,includeLeisure,includeInterests});
     const recentOutcomes=(world.cognitionState()?.intentLedger?.recent??[])
       .filter(e=>e.personId===personId).slice(-12);
     const context=createGoalPlanningContext(world,{opportunities:offers,
       actor:{id:personId,hunger:life?.hunger?.[personId]??0,
         bladder:care?.needs?.[personId]?.bladder??0,
         hygiene:care?.needs?.[personId]?.hygiene??100},
       simMinute:frame.simMinute,recentOutcomes,reservedKinds},
       {socialExperience:basketResearch&&['SOCIAL','LIFE','INFRASTRUCTURE','GOODLIFE','CUSTODY','CONTINUITY','COOPERATION','COOPERATIONTIMED','COOPERATIONREQUEST'].includes(basketResearchMode)});
     const plan=['AUTO','OPEN','OPEN_CURIOUS'].includes(goalPilotGoalId)?chooseResidentGoalPilot(context,{includeExploration:(goalPilotGoalId==='OPEN'||curiosityV2),includeLeisure}):
       planResidentGoalPilot({...context,goalId:goalPilotGoalId});
     if(plan.status!=='PROPOSED'){results.push(plan);continue;}
     const registered=intents.register(world,activeLayout,plan.proposal.intent);
     results.push({...plan,registered:registered.accepted,registrationReason:registered.reason});
   }
   return results;
 }
 /** Executes registered intentions through the normal NPC command path. */
 function dispatchIntentions(excludeActorIds=[],foodActors=[]){
   const executable=intents.consume(world,activeLayout);
   const schedule=residentDecisionSchedule(world.frame(),
     Object.values(world.cognitionState()?.intentLedger?.pending??{}),executable);
   const preferred=schedule.preferred;
   for(const intent of executable){
     if(foodActors.includes(intent.personId)||(world.propertyState()?.maintenance?.job?.actorId===intent.personId||world.propertyState()?.maintenance?.infrastructure?.equipment?.job?.actorId===intent.personId))continue;
     if(intent.kind==='GARDEN'||intent.kind==='WORK')continue;
     // Multi-stage food goal: walk to a real shared fridge, take stock, then eat.
     // A successful MOVE_LOCAL is merely progress, not a completed meal.
     if(intent.kind==='EAT'||intent.kind==='PANTRY'){
       const life=world.lifeState(),actor=world.frame().residents.find(r=>r.id===intent.personId);
       const food=intent.food;
       if(!life||!actor||!['bread','apple'].includes(food)){intents.settle(intent,'INVALIDATED','FOOD_CONTEXT_GONE');continue;}
       const tryEat=()=>mindExecution.submit(intent,{type:'LIFE_EAT',food,
         receiptId:`food-mind-eat-${intent.traceId}`},`mind-food-eat-${intent.traceId}-${version()}`,
         ['LIFE_PERSON_UNAVAILABLE','LIFE_NOT_OWNED','ACTION_BUSY','LOCAL_BUSY','CONTEXT_BUSY','CONTACT_BUSY']);
       if((life.residents[intent.personId]?.inventory?.[food]??0)>0){
         if(tryEat())intents.settle(intent,'CONFIRMED','FOOD_EATEN',version());
         continue;
       }
       if(intent.kind==='EAT'){intents.settle(intent,'INVALIDATED','OWNED_FOOD_GONE');continue;}
       if((life.fridge.stock[food]??0)<1){intents.settle(intent,'INVALIDATED','PANTRY_EMPTY');continue;}
       if(!actor.localTile||actor.localGoal||actor.transit)continue;
       const target=chooseFoodApproach({snapshot:world.frame(),layout:activeLayout,
         personId:intent.personId,fridge:life.fridge});
       if(!target){intents.settle(intent,'INVALIDATED','PANTRY_UNREACHABLE');continue;}
       const atKitchen=actor.contextId===life.fridge.contextId&&
         Math.max(Math.abs(actor.localTile.x-life.fridge.x),Math.abs(actor.localTile.y-life.fridge.y))<=1;
       if(atKitchen){
         const taken=mindExecution.submit(intent,{type:'LIFE_TAKE',food,
           receiptId:`food-mind-take-${intent.traceId}`},`mind-food-take-${intent.traceId}-${version()}`,
           ['LIFE_PERSON_UNAVAILABLE','LIFE_NOT_AT_FRIDGE','LIFE_FOOD_EMPTY','ACTION_BUSY','LOCAL_BUSY','CONTEXT_BUSY','CONTACT_BUSY']);
         if(taken){if(tryEat())intents.settle(intent,'CONFIRMED','FOOD_EATEN',version());
           else intents.settle(intent,'ACTIVE','FOOD_TAKEN');}
       }else{
         // Do not settle on movement initiation: the food must really be acquired.
         if(mindExecution.submit(intent,{type:'MOVE_LOCAL',x:target.x,y:target.y},
           `mind-pantry-walk-${intent.traceId}-${version()}`,MOVE_SOFT_ERRORS))intents.settle(intent,'ACTIVE','WALKING_TO_FOOD');
       }
       continue;
     }
     if(leisureSocial(intent)){
       const choice={kind:'SOCIAL',partnerId:intent.partnerId};
       if(!leisureOffers(world,activeLayout,intent.personId,[choice]).length){intents.settle(intent,'FAILED','LEISURE_CONTACT_NO_LONGER_FEASIBLE');continue;}
       const invited=mindExecution.submit(intent,{type:'INVITE_CONTACT',contactId:intent.traceId,recipientId:intent.partnerId},`mind-invite-${intent.traceId}`,
         ['CONTACT_BUSY','CONTACT_COOLDOWN','CONTACT_LIMIT','CONTACT_BOUNDARY','POLICY_DENIED','ACTION_BUSY','CONTEXT_BUSY','LOCAL_BUSY']);
       intents.settle(intent,invited?'ACTIVE':'FAILED',invited?'LEISURE_CONTACT_STARTED_V1':'LEISURE_CONTACT_REJECTED',invited?version():null);continue;
     }
     if(leisureRest(intent)){
       const a=world.activityAuditState().actors[intent.personId];
       if(a?.rest==='DAY_RECOVERY'&&!a.task&&!a.care&&!a.action&&!a.contact&&a.energy<=67&&canStartElective(world,world.frame().residents.find(r=>r.id===intent.personId))){
         intents.settle(intent,'ACTIVE',`LEISURE_REST_V2_${a.energy}_0`,version());continue;
       }
     }
     if(intent.kind==='COOK'){
       const garden=world.gardenState(),life=world.lifeState(),snapCook=world.frame(),actorCook=snapCook.residents.find(r=>r.id===intent.personId);
       if(garden?.cooking?.session?.actorId===intent.personId)continue;
       if(!garden?.cooking||garden.cooking.session||!life?.fridge||!actorCook?.localTile||actorCook.localGoal||actorCook.transit){
         if(!garden?.cooking||garden?.cooking?.session||!life?.fridge)intents.settle(intent,'INVALIDATED','COOK_UNAVAILABLE');
         continue;
       }
       const atKitchen=actorCook.contextId===life.fridge.contextId&&
         Math.max(Math.abs(actorCook.localTile.x-life.fridge.x),Math.abs(actorCook.localTile.y-life.fridge.y))<=1;
       if(atKitchen){
         const eq=world.propertyState()?.maintenance?.infrastructure?.equipment;
         const recipeId=chooseGardenRecipe(garden,life.hunger?.[intent.personId]??0,intent.personId,id=>!eq||(eq.job?.equipment!=='stove'&&(eq.condition?.stove??100)>=GARDEN_COOK_TIMES[id][1]));
         if(!recipeId){intents.settle(intent,'INVALIDATED','COOK_UNAVAILABLE');continue;}
         if(mindExecution.submit(intent,{type:'GARDEN_COOK_START',recipeId},`mind-cook-start-${intent.traceId}-${version()}`,
           ['GARDEN_COOK_UNAVAILABLE','ACTION_BUSY','LOCAL_BUSY','CONTEXT_BUSY','CONTACT_BUSY']))intents.settle(intent,'ACTIVE','COOKING_STARTED',version());
       }else{
         const targetCook=chooseFoodApproach({snapshot:snapCook,layout:activeLayout,personId:intent.personId,fridge:life.fridge});
         if(!targetCook){intents.settle(intent,'INVALIDATED','COOK_UNREACHABLE');continue;}
         if(mindExecution.submit(intent,{type:'MOVE_LOCAL',x:targetCook.x,y:targetCook.y},`mind-cook-walk-${intent.traceId}-${snapCook.worldVersion}`,MOVE_SOFT_ERRORS))
           intents.settle(intent,'ACTIVE',intent.resumeAtVersion===undefined?'MOVE_REQUESTED':ROUTE_RETRIED);
       }
       continue;
     }
     if(intent.kind==='MAINTAIN'){
       const eqState=world.propertyState()?.maintenance?.infrastructure?.equipment,snapMaint=world.frame(),actorMaint=snapMaint.residents.find(r=>r.id===intent.personId);
       if(eqState?.job?.actorId===intent.personId)continue;
       if(actorMaint?.localGoal||actorMaint?.transit)continue;
       const choice=maintainEquipmentChoice(world,activeLayout,intent.personId);
       if(!choice){intents.settle(intent,'INVALIDATED','MAINTENANCE_UNAVAILABLE');continue;}
       if(choice.present){
         if(mindExecution.submit(intent,{type:'TOOL_EQUIPMENT_START',equipment:choice.equipment},`mind-maint-start-${intent.traceId}-${version()}`,
           ['TOOL_EQUIPMENT_UNAVAILABLE','ACTION_BUSY','LOCAL_BUSY','CONTEXT_BUSY','CONTACT_BUSY']))intents.settle(intent,'ACTIVE','MAINTENANCE_STARTED',version());
       }else{
         if(mindExecution.submit(intent,{type:'MOVE_LOCAL',x:choice.target.x,y:choice.target.y},`mind-maint-walk-${intent.traceId}-${snapMaint.worldVersion}`,MOVE_SOFT_ERRORS))
           intents.settle(intent,'ACTIVE',intent.resumeAtVersion===undefined?'MOVE_REQUESTED':ROUTE_RETRIED);
       }
       continue;
     }
     const target=intentTarget(world,activeLayout,intent);
     if(!target){intents.settle(intent,'INVALIDATED','NO_TARGET');continue;}
     const snap=world.frame(),actor=snap.residents.find(r=>r.id===intent.personId);
     if(intent.resumeAtVersion!==undefined&&intent.resumeAtVersion!==snap.worldVersion)continue;
     if(actor?.localTile&&Math.max(Math.abs(actor.localTile.x-target.x),Math.abs(actor.localTile.y-target.y))<=(intent.kind==='SOCIAL'?2:0)){
       if(intent.kind==='STUDY'){
         try{intents.settle(intent,'ACTIVE','STUDY_AT_OBJECT_V1',version());}
         catch(e){if(e?.code!=='COGNITION_STUDY_EVIDENCE_DENIED')throw e;intents.settle(intent,'CANCELLED','STUDY_EVIDENCE_UNAVAILABLE');}
       }else if(leisureRest(intent))intents.settle(intent,'FAILED','LEISURE_NO_RECOVERY_AT_TARGET');
       else if(intent.kind==='SOCIAL')intents.settle(intent,'ACTIVE','APPROACH_ONLY_NOT_DIALOGUE');
       else intents.settle(intent,'CONFIRMED','ARRIVAL_VERIFIED',version());continue;}
     const ok=mindExecution.submit(intent,{type:'MOVE_LOCAL',x:target.x,y:target.y},`mind-intent-${intent.personId}-${intent.traceId}-${snap.worldVersion}`,MOVE_SOFT_ERRORS);
     if(ok)intents.settle(intent,'ACTIVE',intent.resumeAtVersion===undefined?'MOVE_REQUESTED':ROUTE_RETRIED);
     else intents.settle(intent,'FAILED','MOVE_REJECTED');
   }
   const workBefore=world.livelihoodState()?.active?.actorId??null;
   // First offer the currently executable, per-actor Mind preferences.
   // These still compete under the existing eligibility and resource rules.
   const activeAgreements=Object.values(world.institutionsState?.()?.items??{});
   const founderOriginIds=world.founderAuthorityState?.()?.founderIds??[];
   const activeMandateHolderIds=Object.entries(world.founderAuthorityState?.()?.mandates??{}).filter(([,m])=>Object.values(m??{}).some(exp=>exp>world.frame().simMinute)).map(([id])=>id);
   const preferredActors=new Set([preferred.WORK?.personId,preferred.GARDEN?.personId].filter(Boolean));
   const preferredChoice=preferredActors.size?chooseNewTask(world,activeLayout,{
     allowWork:!!preferred.WORK,allowGarden:!!preferred.GARDEN,allowCivicGreen:false,
     allowMarket:false,allowVisit:false,
     preferredWorkActorId:preferred.WORK?.personId??null,
     preferredGardenActorId:preferred.GARDEN?.personId??null,enableWorkLearning,incomePilot,maintenancePilot,
     multiFactorArbiter:arbiterRuleVersion>=2,activeAgreements,founderOriginIds,activeMandateHolderIds,seed,
     excludeActorIds:[...new Set([...schedule.reservedActorIds.filter(id=>!preferredActors.has(id)),...excludeActorIds])]}):null;
   // A live Mind connection cannot disable the rest of the community.
   // Only residents with an outstanding intent are held for that intent.
   // New tasks still go through the canonical domain policies.
   const exported=!preferredChoice&&dispatchGardenExport(gardenExportPort,{excludeActorIds:[...schedule.reservedActorIds,...excludeActorIds]});
   if(arbiterRuleVersion>=2){
     const batchExcludes=[...new Set([...schedule.reservedActorIds,...excludeActorIds,...(preferredChoice?[preferredChoice.personId]:[])])];
     const batch=exported?[]:chooseNewTaskBatch(world,activeLayout,{
       allowWork:preferredChoice?.kind!=='WORK',
       allowVisit:runtime.layoutId===ACTIVE_LAYOUT_ID&&preferredChoice?.kind!=='VISIT',
       allowCivicGreen:preferredChoice?.kind!=='CIVIC_GREEN',
       enableWorkLearning,incomePilot,maintenancePilot,
       activeAgreements,founderOriginIds,activeMandateHolderIds,seed,
       excludeActorIds:batchExcludes});
     const allChoices=[...(preferredChoice?[preferredChoice]:[]),...batch];
     const workPick=allChoices.find(c=>c.kind==='WORK')??null;
     const civicPick=allChoices.find(c=>c.kind==='CIVIC_GREEN')??null;
     const gardenPicks=allChoices.filter(c=>c.kind==='GARDEN');
     const gardenResults=[];
     dispatchLivelihood(livelihoodPort,activeLayout,{allowNewAssignments:!!workPick,
       preferredActorId:workPick?.personId??null,incomePilot,maintenancePilot});
     dispatchCivicGreen(civicGreenPort,activeLayout,{allowNewAssignments:!!civicPick,
       preferredActorId:civicPick?.personId??null});
     const gardenResult=dispatchGarden(gardenPort,activeLayout,{allowNewAssignments:gardenPicks.length>0,
       preferredActorId:gardenPicks[0]?.personId??null,
       preferredActorIds:gardenPicks.map(c=>c.personId),
       resultsOut:gardenResults});
     if(preferred.WORK&&world.livelihoodState()?.active?.actorId===preferred.WORK.personId&&workBefore!==preferred.WORK.personId)intents.settle(preferred.WORK,'ACTIVE','LIVELIHOOD_ACCEPT');
     const matchedGarden=gardenResults.find(r=>r.personId===preferred.GARDEN?.personId)??(gardenResult?.personId===preferred.GARDEN?.personId?gardenResult:null);
     if(matchedGarden&&preferred.GARDEN){
       if(matchedGarden.stage==='SEED_SAVED')intents.settle(preferred.GARDEN,'CONFIRMED','GARDEN_SEED_SAVED',version());
       else intents.settle(preferred.GARDEN,'ACTIVE','GARDEN_ASSIGN');
     }
     const primary=allChoices.find(c=>c.kind==='VISIT'||c.kind==='MARKET')??allChoices[0]??null;
     return primary?{...primary,batch:allChoices}:null;
   }
   const chosen=preferredChoice??(exported?null:chooseNewTask(world,activeLayout,{
     allowVisit:runtime.layoutId===ACTIVE_LAYOUT_ID,enableWorkLearning,incomePilot,maintenancePilot,
     excludeActorIds:[...new Set([...schedule.reservedActorIds,...excludeActorIds])]}));
   dispatchLivelihood(livelihoodPort,activeLayout,{allowNewAssignments:chosen?.kind==='WORK',
     preferredActorId:chosen?.kind==='WORK'?chosen.personId:null,incomePilot,maintenancePilot});
   dispatchCivicGreen(civicGreenPort,activeLayout,{allowNewAssignments:chosen?.kind==='CIVIC_GREEN',
     preferredActorId:chosen?.kind==='CIVIC_GREEN'?chosen.personId:null});
   const gardenResult=dispatchGarden(gardenPort,activeLayout,{allowNewAssignments:chosen?.kind==='GARDEN',
     preferredActorId:chosen?.kind==='GARDEN'?chosen.personId:null});
   if(preferred.WORK&&world.livelihoodState()?.active?.actorId===preferred.WORK.personId&&workBefore!==preferred.WORK.personId)intents.settle(preferred.WORK,'ACTIVE','LIVELIHOOD_ACCEPT');
   if(gardenResult&&preferred.GARDEN?.personId===gardenResult.personId){
     if(gardenResult.stage==='SEED_SAVED')intents.settle(preferred.GARDEN,'CONFIRMED','GARDEN_SEED_SAVED',version());
     else intents.settle(preferred.GARDEN,'ACTIVE','GARDEN_ASSIGN');
   }
   return chosen;
 }
 // Old journals keep their original receipts. Only a verified host event
 // rolls closed garden receipts out of the active state, leaving their counts.
 function archiveGardenHistory(){
   const g=world.gardenState();
   if(!g||g.records.length<384)return;
   // A still-open mind intention protects its visible evidence; if it spans
   // the oldest entries, the next minute may archive them once it settles.
   const pending=Object.values(world.cognitionState()?.intentLedger?.pending??{})
     .filter(x=>x.kind==='GARDEN');
   const oldest=Math.min(...pending.map(x=>x.gardenSeenAt));
   if(oldest<=(g.archived?.count??0))return;
   world.gardenControl({idempotencyKey:`garden-control-archive-${g.archived?.count??0}-${g.records[0].id}`,
     expectedVersion:version(),action:{type:'GARDEN_ARCHIVE'}});
 }
 function archiveCommunityHistory(){
   const c=world.communityConsentState();if(!c||Object.keys(c.proposals).length<24)return;
   try{world.communityControl({idempotencyKey:`community-control-archive-${c.archived?.count??0}-${version()}`,
     expectedVersion:version(),action:{type:'COMMUNITY_ARCHIVE'}});
   }catch(e){
     if(e?.code!=='COMMUNITY_ARCHIVE_NOT_READY')throw e;
     try{world.communityControl({idempotencyKey:`community-control-archive-done-${c.archived?.count??0}-${version()}`,
       expectedVersion:version(),action:{type:'COMMUNITY_ARCHIVE_COMPLETED'}});
     }catch(e2){if(e2?.code!=='COMMUNITY_ARCHIVE_NOT_READY')throw e2;}
   }
 }
 function archiveContactHistory(){
   const l=world.contactState();if(l?.schemaVersion!==3||
     Object.keys(l.records).length<Math.min(192,Math.max(8,l.config.maxRecords-16)))return;
   try{world.contactControl({idempotencyKey:`contact-control-archive-${l.archived?.count??0}-${version()}`,
     expectedVersion:version(),action:{type:'ARCHIVE_CONTACTS'}});
   }catch(e){if(e?.code!=='CONTACT_ARCHIVE_NOT_READY')throw e;}
 }
 function archiveLifeHistory(){
   const l=world.lifeState();if(!l)return;
   if(l.history.length<384&&(l.supply?.history.length??0)<384&&Object.keys(l.offers).length<=96)return;
   const pending=Object.values(world.cognitionState()?.intentLedger?.pending??{})
     .filter(x=>x.kind==='EAT'||x.kind==='PANTRY');
   if(l.history.length>=384&&pending.some(x=>x.lifeSeenAt<=(l.archived?.count??0))&&
       (l.supply?.history.length??0)<384&&Object.keys(l.offers).length<=96)return;
   try{world.lifeControl({idempotencyKey:`life-control-archive-${l.archived?.count??0}-${l.supply?.archived?.count??0}-${version()}`,
     expectedVersion:version(),action:{type:'LIFE_ARCHIVE'}});
   }catch(e){if(!['LIFE_ARCHIVE_NOT_READY'].includes(e?.code))throw e;}
 }
 // Diagnostics are strictly host-local: timings never enter the journal or
 // affect deterministic NPC decisions. This identifies costly policy stages
 // separately from WorldStore/scheduler/SQLite overhead in a real Mac run.
 let timedAdvanceCalls=0,timedRequestedMinutes=0,timedAdvanceMs=0;
 const timedPhases=new Map(), optionalTaskSelections=new Map();
 // Host-local counts only, never inputs to arbitration or persistence.
 const goalPilotDecisions=new Map(), workshopPilotDecisions=new Map(),goalPilotVisits=new Map(),workshopReadiness=new Map();
 const countDecision=(map,key)=>map.set(key,(map.get(key)??0)+1);
 function observeGoalPilot(excluded=[]){
   const results=dispatchGoalPilot(excluded);
   for(const plan of results){
     const checks=plan.checked??[{goalId:plan.goalId,status:plan.status}];
     for(const check of checks)countDecision(goalPilotDecisions,`${plan.personId}:${check.goalId??"NONE"}:${check.status}`);
     if(plan.status==='PROPOSED')countDecision(goalPilotDecisions,`${plan.personId}:${plan.goalId}:${plan.registered?"REGISTERED":"REGISTRATION_REJECTED"}`);
   }
   return results;
 }
 function measurePhase(name,task){
   const started=performance.now();
   try{return task();}
   finally{
     const value=timedPhases.get(name)??{calls:0,ms:0};
     value.calls++;value.ms+=performance.now()-started;
     timedPhases.set(name,value);
   }
 }
 function performanceDiagnostics(){
   const phases=[...timedPhases].map(([name,{calls,ms}])=>({name,calls,totalMs:Math.round(ms),
     avgMs:Math.round(ms/calls*100)/100})).sort((a,b)=>b.totalMs-a.totalMs||a.name.localeCompare(b.name));
   const result={advanceCalls:timedAdvanceCalls,requestedMinutes:timedRequestedMinutes,
     optionalTaskSelections:Object.fromEntries(optionalTaskSelections),
     goalPilotVisits:Object.fromEntries(goalPilotVisits),goalPilotDecisions:Object.fromEntries(goalPilotDecisions),workshopPilotDecisions:Object.fromEntries(workshopPilotDecisions),
     workshopReadiness:Object.fromEntries(workshopReadiness),
     totalMs:Math.round(timedAdvanceMs),phases,
     otherMs:Math.max(0,Math.round(timedAdvanceMs-[...timedPhases.values()].reduce((sum,x)=>sum+x.ms,0)))};
   timedAdvanceCalls=0;timedRequestedMinutes=0;timedAdvanceMs=0;timedPhases.clear();optionalTaskSelections.clear();goalPilotDecisions.clear();workshopPilotDecisions.clear();goalPilotVisits.clear();workshopReadiness.clear();
   return result;
 }
 const propertyMovementRanges=[];
 const governancePort=createGovernancePort(world);
 const settlementPort=createSettlementPort(world);
 const procurementPort=createProcurementPort(world);
 const marketPort=createMarketPort(world);
 const constructionPort=createConstructionPort(world);
 const supplierPort=createSupplierPort(world);
 const civicGreenPort=createCivicGreenPort(world);
 const cottagePort=createCottagePort(world);
 const visitorPort=createVisitorPort(world);
 const waterPort=createWaterPort(world);
 const catchmentPort=createCatchmentPort(world);
 const propertyPort=createPropertyPort(world);
 const foodSupplyPort=createFoodSupplyPort(world);
 const residentMealPort=createResidentMealPort(world);
 const foodNeedsPort=createFoodNeedsPort(world);
 const cookingPort=createCookingPort(world);
 const socialFoodPort=createSocialFoodPort(world);
 const foodAidPort=createFoodAidPort(world);
 const livelihoodPort=createLivelihoodPort(world);
 const livelihoodOffersPort=createLivelihoodOffersPort(world);
 const gardenPort=createGardenPort(world);
 const gardenExportPort=createGardenExportPort(world);
 const maintenancePort=createMaintenancePort(world);
 const workContinuationPort=createWorkContinuationPort(world);
 const workshopPort=createWorkshopPort(world);
 const furnishingPort=createFurnishingPort(world);
 const furnishingUsePort=createFurnishingUsePort(world);
 const residencyDiscussionPort=createResidencyDiscussionPort(world);
 const residencyDecisionPort=createResidencyDecisionPort(world);


 const socialFoodSubmit=createFoodSoftSubmit(socialFoodPort);
 const foodAidSubmit=createFoodSoftSubmit(foodAidPort);
 // Verification-only adviser gets detached read capabilities, never the WorldStore or a writable port.
 const depotRouteAdviser=createDepotRouteAdviser(world,chooseDepotRoute);
 function personalReservations(){return reservedPersonalActors(world,{includeRest:true,includeStudyArrival:basketResearch&&['GOODLIFE','CUSTODY','CONTINUITY','COOPERATION','COOPERATIONTIMED','COOPERATIONREQUEST'].includes(basketResearchMode),eligible:p=>canStartElective(world,p)});}
 function dispatchMinute(){
     if(alphaHomeProfile)enableAlphaMaintenance(world);
     if(alphaHomeProfile)enableSharedEquipment(world);
     // One auditable registry owns the activation of the major decision loops.
     // Gates change no journal state and grant no permission to mutate the world.
     const gates=resolveDispatchGates({governed,autoDevelopment,mindActive:!!intents.mindActive,
       mindResidentOnly,activeLayout:runtime.layoutId===ACTIVE_LAYOUT_ID,enableNeedDecisions,
       goalPilotCount:goalPilotActors.length});
     const needDecisions=gates.needDecisions;
     if(gates.governance)measurePhase('governance',()=>dispatchGovernance(governancePort));
     measurePhase('careObserve',observeCare);
     measurePhase('archive',()=>{archiveGardenHistory();archiveLifeHistory();archiveContactHistory();archiveCommunityHistory();});
     measurePhase('travelInterruptions',dispatchTravelInterruptions);
     measurePhase('supplier',()=>dispatchSupplierResponses(supplierPort));
     measurePhase('externalVisitor',()=>{
       // This due check is read-only; a visit progresses only via the same
       // canonical journal/authorization path as other world actions.
       if(!world.frame().externalVisitors?.some(v=>!['LEFT','DECLINED'].includes(v.status)))return;
       const state=world.visitorProgressDue();
       if(state?.due)world.visitorControl({
         idempotencyKey:`visitor-control-${state.minute}-${state.id}`,expectedVersion:version()});
     });
     measurePhase('visitorApproach',()=>{
       dispatchVisitorHostApproach(visitorPort,activeLayout,p=>canStartElective(world,p,{allowVisitorAppointment:true}));
       dispatchVisitorPeerContact(visitorPort,activeLayout,p=>!restObservationReserved(world.cognitionState()?.intentLedger?.pending?.[p.id],p,world.frame().simMinute)&&canStartElective(world,p));
     });
     measurePhase('prospectiveResidents',()=>{
       const candidate=world.residencyProspectDue();
       if(candidate.due)world.residencyProspectControl({expectedVersion:version(),
         idempotencyKey:`prospect-control-${candidate.minute}-${String(version()).padStart(8,'0')}`});
       if(runtime.layoutId!==ACTIVE_LAYOUT_ID)return;
       dispatchResidencyDiscussion(residencyDiscussionPort,p=>canStartElective(world,p));
       const frame=world.frame();
       if(gates.residency&&residencyDecisionDue(frame.simMinute)){
         const roomOffer=needDecisions?
           projectHousingNeeds(world,activeLayout,frame).find(need=>need.selected.kind==='OFFER_ROOM')?.selected.action??null:
           undefined;
         dispatchResidencyDecisions(residencyDecisionPort,frame,{roomOffer});
       }
       const decision=world.roomDecisionDue();
       if(decision){
         world.reviewRoomOffer({offerId:decision.offerId,expectedVersion:version()});
         refreshActiveLayout();
       }
     });
     if(waterSupply)measurePhase('water',()=>dispatchWater(waterPort,activeLayout,{shortElectiveActorIds:coordinateActivities&&includeLeisure?personalReservations():[]}));
     measurePhase('livelihoodOffers',()=>refreshLivelihoodOffers(livelihoodOffersPort));
     if(needDecisions)measurePhase('care',dispatchCare);
     measurePhase('cooking',()=>dispatchCookingProgress(cookingPort));
     const foodActors=needDecisions?measurePhase('foodNeeds',()=>dispatchFoodNeeds(foodNeedsPort,activeLayout,{experienceLearning:enableMealLearning})):[];
     // Alpha household supply gets first access to still-free actors after
     // immediate needs, before new elective commitments. Existing jobs retain ownership.
     if(alphaHomeProfile)measurePhase('foodSupply',()=>dispatchFoodSupply(foodSupplyPort,activeLayout,depotRouteAdviser,{
       adaptive:true,basketPilot:basketEnabled,basketAcquisitionPilot:basketEnabled,predictivePilot:basketLogistics||(basketResearch&&['PREDICTIVE','FINANCIAL','INCOME','SCARCITY','COORDINATED','MAINTENANCE','REFLECTION','PERSONALITY','SOCIAL','LIFE','INFRASTRUCTURE','GOODLIFE','CUSTODY','CONTINUITY','COOPERATION','COOPERATIONTIMED','COOPERATIONREQUEST'].includes(basketResearchMode)),careWindowPilot:basketResearch&&basketResearchMode==='LIFE',selectionObserver:supplySelectionObserver,basketReturnObserver,returnContinuityPilot:basketLogistics||(basketResearch&&['CUSTODY','CONTINUITY','COOPERATION','COOPERATIONTIMED','COOPERATIONREQUEST'].includes(basketResearchMode)),collectionContinuityPilot:basketLogistics||(basketResearch&&['CONTINUITY','COOPERATION','COOPERATIONTIMED','COOPERATIONREQUEST'].includes(basketResearchMode)),excludeActorIds:foodActors,shortElectiveActorIds:coordinateActivities&&includeLeisure?personalReservations():[]}));
     if(runtime.layoutId===ACTIVE_LAYOUT_ID){const changed=measurePhase('furnishings',()=>dispatchFurnishings(furnishingPort,activeLayout,{autoDevelopment,privateDesign:!!alphaHomeProfile,financialPilot:basketResearch&&['FINANCIAL','INCOME','SCARCITY','COORDINATED','MAINTENANCE','REFLECTION','PERSONALITY','SOCIAL','LIFE','INFRASTRUCTURE','GOODLIFE','CUSTODY','CONTINUITY','COOPERATION','COOPERATIONTIMED','COOPERATIONREQUEST'].includes(basketResearchMode)}));if(changed==='PLACED')refreshActiveLayout();measurePhase('furnishingUses',()=>dispatchFurnishingUses(furnishingUsePort,activeLayout,{allowNew:!!alphaHomeProfile}));}
     if(gates.goalPilot&&workshopPilotPurpose!=='PRACTICE')measurePhase('goalPilot',observeGoalPilot);
     // A paid, delivered water installation competes for free residents before
     // new optional work, but never overrides urgent needs or existing tasks.
     if(waterSupply)measurePhase('waterCatchment',()=>{
       if(gates.catchment)dispatchCatchmentDecision(catchmentPort);
       dispatchWaterCatchment(catchmentPort,activeLayout);
     });
     // The opt-in production pilot goes before new elective assignments. A
     // successful supply/work command reserves only its own actor this minute.
     const workshopInitiative=workshopPilotActors.length?measurePhase('workshopInitiative',()=>
       dispatchWorkshopInitiatives(workshopPort,activeLayout,{personIds:workshopPilotActors.filter(id=>!foodActors.includes(id)),
        experienceLearning:enableWorkLearning,purpose:workshopPilotPurpose,practiceVersion:workshopPracticeVersion,enableHousePractice,includeInterests,reflectionPilot:basketResearch&&['REFLECTION','PERSONALITY','SOCIAL','LIFE','INFRASTRUCTURE','GOODLIFE','CUSTODY','CONTINUITY','COOPERATION','COOPERATIONTIMED','COOPERATIONREQUEST'].includes(basketResearchMode),personalityPilot:basketResearch&&['PERSONALITY','SOCIAL','LIFE','INFRASTRUCTURE','GOODLIFE','CUSTODY','CONTINUITY','COOPERATION','COOPERATIONTIMED','COOPERATIONREQUEST'].includes(basketResearchMode)})):[];
     if(workshopPilotActors.length){
       if(!workshopInitiative.length)countDecision(workshopPilotDecisions,'NO_WORKSHOP_PLAN');
       for(const plan of workshopInitiative){countDecision(workshopPilotDecisions,plan.status);for(const reason of Object.values(plan.readiness??{}))countDecision(workshopReadiness,reason);}
     }
     const pilotReserved=workshopInitiative.filter(x=>x.executed).map(x=>x.personId);
     if(gates.goalPilot&&workshopPilotPurpose==='PRACTICE')measurePhase('goalPilot',()=>observeGoalPilot(pilotReserved));
     const toolActors=alphaHomeProfile?measurePhase('maintenance',()=>dispatchMaintenance(maintenancePort,activeLayout,[...pilotReserved,...foodActors],maintenanceObserver)):[];
     const voluntaryTask=measurePhase('intentions',()=>dispatchIntentions([...pilotReserved,...foodActors,...toolActors],foodActors));
     const voluntaryBatch=voluntaryTask?.batch??(voluntaryTask?[voluntaryTask]:[]);
     for(const item of (voluntaryBatch.length?voluntaryBatch:[{kind:'NONE'}])){
       optionalTaskSelections.set(item.kind,(optionalTaskSelections.get(item.kind)??0)+1);
     }
     const visitPick=voluntaryBatch.find(c=>c.kind==='VISIT')??(voluntaryTask?.kind==='VISIT'?voluntaryTask:null);
     const marketPick=voluntaryBatch.find(c=>c.kind==='MARKET')??(voluntaryTask?.kind==='MARKET'?voluntaryTask:null);
     // The selected optional market opportunity is acted upon before another
     // unrelated optional task may claim its buyer/seller. Canonical needs,
     // existing transport tasks and the kitchen-first restock rule remain in
     // force; no sale happens until both actors physically reach the counter.
     measurePhase('visitorInvitation',()=>dispatchExternalInvitation(visitorPort,visitPick));
     measurePhase('market',()=>dispatchLocalMarket(marketPort,activeLayout,{
      allowNewShifts:!!marketPick,
      allowPurchases:!needDecisions,experienceLearning:enableMealLearning,employmentOffers:world.retailEmploymentOffers(),
      preferredSellerId:marketPick?.personId??null}));
     measurePhase('cottageSupply',()=>dispatchCottageSupply(cottagePort));
     measurePhase('procurement',()=>dispatchHouseholdProcurement(procurementPort,{delayFirstDelivery:deliveryScenario,resourceAwareness:!!alphaHomeProfile,coordinationPilot:basketResearch&&basketResearchMode==='COORDINATED'}));
     if(!alphaHomeProfile)measurePhase('foodSupply',()=>dispatchFoodSupply(foodSupplyPort,activeLayout,depotRouteAdviser,{
       shortElectiveActorIds:coordinateActivities&&includeLeisure?personalReservations():Object.values(world.cognitionState()?.intentLedger?.pending??{}).filter(e=>e.kind==='STUDY'&&e.stage==='ACTIVE'&&['STUDY_AT_OBJECT_V1','STUDY_MINUTE_1_V1','STUDY_MINUTE_2_V1'].includes(e.reason)).map(e=>e.personId)}));
     if(!needDecisions)measurePhase('care',dispatchCare);
     if(deliveryScenario)measurePhase('foodAid',()=>dispatchFoodAid(foodAidPort,foodAidSubmit));
     if(!needDecisions)measurePhase('food',()=>dispatchResidentFood(residentMealPort,activeLayout,{experienceLearning:enableMealLearning}));
     measurePhase('foodSocial',()=>dispatchSocialFood(socialFoodPort,socialFoodSubmit,['COOPERATION','COOPERATIONTIMED','COOPERATIONREQUEST'].includes(basketResearchMode)?{cooperationPilot:true,timedOffers:['COOPERATIONTIMED','COOPERATIONREQUEST'].includes(basketResearchMode),localRequests:basketResearchMode==='COOPERATIONREQUEST',protectedActorIds:personalReservations()}:undefined));
     if(coordinateActivities)measurePhase('socialExchange',()=>dispatchSocialExchange(world,{enableSocialClaims:true,enableLocationReports:true}));
     if(waterSupply)measurePhase('waterProperty',()=>{
       const before=auditMovement?version():null;
       dispatchProperty(propertyPort,activeLayout,{shortElectiveActorIds:coordinateActivities?(includeLeisure?personalReservations():reservedStudyActors(world)):[],purposeDriven:purposeDrivenProperty});
       if(auditMovement){const after=version();if(after>before)propertyMovementRanges.push({start:before+1,end:after});}
     });
     if(gates.settlement)
       measurePhase('settlement',()=>dispatchSettlementDecisions(settlementPort,activeLayout,{needDecisions}));
     const built=measurePhase('construction',()=>dispatchConstruction(constructionPort,{...activeLayout,protectedSupplyPoints}));
     if(built?.layoutChanged)measurePhase('layout',refreshActiveLayout);
     // Canonical workshop orders retain their owner across care and food breaks.
     // Resume only existing jobs; the WorldStore checks every route and minute.
     measurePhase('workContinuation',()=>dispatchWorkContinuations(workContinuationPort,activeLayout));
     measurePhase('intentReconcile',()=>intents.reconcile(world,activeLayout));
 }
 const advanceMinutes=minutes=>{
   const started=performance.now();
   try{return advanceHouseMinutes({world,core,seed,dispatch:dispatchMinute},minutes);}
   catch(error){refreshActiveLayout();throw error;}
   finally{timedAdvanceCalls++;timedRequestedMinutes+=minutes;timedAdvanceMs+=performance.now()-started;}
 };
 const ACTION_TESTS={
   '/api/care/test-action':{prefix:/^care-test-[A-Za-z0-9_-]{8,72}$/,types:['CARE_RESERVE','CARE_START','CARE_FINISH','CARE_CANCEL']},
   '/api/life/test-action':{prefix:/^life-test-[A-Za-z0-9_-]{8,72}$/,types:['LIFE_TAKE','LIFE_EAT','LIFE_OFFER','LIFE_RESPOND']},
   '/api/community/test-action':{prefix:/^community-test-[A-Za-z0-9_-]{8,70}$/,types:['COMMUNITY_PROPOSE','COMMUNITY_VOTE']},
   '/api/property/action':{prefix:/^property-act-[A-Za-z0-9_-]{8,72}$/,types:['PROPERTY_TAKE','PROPERTY_STORE','PROPERTY_HANDOVER','PROPERTY_GIFT','PROPERTY_RELEASE']}
 };
 const server=http.createServer(async(req,res)=>{
   res.setHeader('X-Frame-Options','DENY');
   res.setHeader('Referrer-Policy','no-referrer');
   const admission=admitHttpRequest({method:req.method,target:req.url,headers:req.headers,port:listenerPort??port,token,mindToken:observationMindToken,observationOnly,offlineClockControl,allowMindSocialDialogue});
   if(admission.error)return deny(res,admission.status,admission.error);
   const {url:u,path:p}=admission;
   try{
   if(req.method==='GET'&&['/','/dashboard.js','/dashboard.css','/semantics.mjs','/inspector-panel.mjs','/chronicle-panel.mjs','/accompaniment-panel.mjs','/minimap.mjs','/ambient-audio.mjs','/editor.js','/editor.css'].includes(p)){
     const name=p==='/'?'index.html':p.slice(1);
     const mime=/\.(?:js|mjs)$/.test(name)?'text/javascript':name.endsWith('.css')?'text/css':'text/html';
     const body=readFileSync(join(DASHBOARD,name));
     res.writeHead(200,{'Content-Type':`${mime}; charset=utf-8`,'X-Content-Type-Options':'nosniff','Cache-Control':'no-store'});
     return res.end(body);
   }
   if(req.method==='GET'&&p==='/sprites/Katalog.html'){
     res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store',
       'Content-Security-Policy':"default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'"});
     return res.end(readFileSync(join(RENDER,'sprites','Katalog.html')));
   }
   if(req.method==='GET'&&/^\/pbr\/[a-z0-9-]+\.png$/.test(p)&&PBR_ASSETS.has(p.slice('/pbr/'.length))){
     const file=join(RENDER,'pbr-library',p.slice('/pbr/'.length));
     if(!existsSync(file))return deny(res,404,'PBR_NOT_AVAILABLE');
     res.writeHead(200,{'Content-Type':'image/png','Cache-Control':'public, max-age=3600'});
     return res.end(readFileSync(file));
   }
   if(req.method==='GET'&&/^\/render\/[a-z0-9-]+\.mjs$/.test(p)&&RENDER_ASSETS.has(p.slice('/render/'.length))){
     res.writeHead(200,{'Content-Type':'text/javascript; charset=utf-8','X-Content-Type-Options':'nosniff','Cache-Control':'no-store'});
     return res.end(readFileSync(join(RENDER,p.slice('/render/'.length))));
   }
   if(req.method==='GET'&&/^\/sprites\/[a-z0-9-]+\.png$/.test(p)&&SPRITE_ASSETS.has(p.slice('/sprites/'.length))){
     res.writeHead(200,{'Content-Type':'image/png','X-Content-Type-Options':'nosniff','Cache-Control':'public, max-age=3600'});
     return res.end(readFileSync(join(RENDER,'sprites',p.slice('/sprites/'.length))));
   }
   if(req.method==='GET'&&/^\/architecture\/[a-z0-9-]+\.png$/.test(p)&&ARCHITECTURE_ASSETS.has(p.slice('/architecture/'.length))){
     res.writeHead(200,{'Content-Type':'image/png','X-Content-Type-Options':'nosniff','Cache-Control':'public, max-age=3600'});
     return res.end(readFileSync(join(RENDER,'architecture-sprites',p.slice('/architecture/'.length))));
   }
   // Strictly allowlisted optional locally provided floor texture.
   // Missing file is a normal 404 (the client keeps procedural floor rendering).
   if(req.method==='GET'&&['/textures/oak-floor.png','/textures/walnut-floor.png','/textures/bathroom-floor.png','/textures/kitchen-limestone.png'].includes(p)){
     const file=join(RENDER,'textures',p.split('/').at(-1));
     if(!existsSync(file))return deny(res,404,'TEXTURE_NOT_AVAILABLE');
     res.writeHead(200,{'Content-Type':'image/png','X-Content-Type-Options':'nosniff','Cache-Control':'no-store'});
     return res.end(readFileSync(file));
   }
   if(req.method==='GET'&&p==='/api/city/surveys'){
     return json(res,200,{ok:true,publication:'READ_ONLY_SURVEYS_NOT_BUILDINGS',worldVersion:version(),ledger:world.citySurveyState(),
      realization:projectCityRealization(world)});
   }
   if(req.method==='GET'&&p==='/api/city/terrain-preview'){
     // Read only: produces one technically connectable TERRAIN proposal. The
     // public dashboard cannot submit MAP_EXPAND or construct buildings.
     const direction=u.searchParams.get('direction')??'east';
     const style=u.searchParams.get('style')??'mixed';
     const seed=Number(u.searchParams.get('seed')??21);
     const density=Number(u.searchParams.get('density')??0.65);
     const extent=Number(u.searchParams.get('extent')??28);
     try{return json(res,200,{ok:true,proposal:proposeCityTerrain(world,{direction,seed,style,density,extent}),publication:'READ_ONLY_TERRAIN_NOT_BUILT'});}
     catch(e){return json(res,200,{ok:true,proposal:null,reason:e.code??'CITY_TERRAIN_PREVIEW_UNAVAILABLE',publication:'READ_ONLY_TERRAIN_NOT_BUILT'});}
   }
   if(req.method==='POST'&&p==='/api/city/compile-plan'){
     // Read-only bill of materials for a City Studio design. Builds nothing.
     const body=await receive(req)??{};
     try{return json(res,200,{ok:true,plan:compileCityDesignToBuildPlan(body.design,{origin:body.origin})});}
     catch{return deny(res,400,'INVALID_CITY_DESIGN');}
   }
   if(req.method==='POST'&&p==='/api/city/propose-plan'){
     // Non-binding community proposal derived from a design BOM. Needs consent of every resident,
     // creates no building, spends no money and is not a construction permit.
     const {actorId,design,origin,expectedVersion,idempotencyKey}=await receive(req)??{};
     if(!isResident(actorId)||!Number.isSafeInteger(expectedVersion)||expectedVersion<0||typeof idempotencyKey!=='string'||
        !/^cityplan-[A-Za-z0-9_-]{8,90}$/.test(idempotencyKey)||typeof design?.id!=='string'||!/^[a-z][a-z0-9-]{3,40}$/.test(design.id))
       return deny(res,400,'INVALID_CITY_PLAN_PROPOSAL');
     if(expectedVersion!==version())return deny(res,409,'STALE_VERSION');
     let plan;try{plan=compileCityDesignToBuildPlan(design,{origin});}catch{return deny(res,400,'INVALID_CITY_DESIGN');}
     const summary=`Stadtplan|v1|${design.id}|h${plan.totals.wood}|s${plan.totals.stone}|a${plan.totals.laborMinutes}`;
     const proposalId=`cityplan-${design.id}`;
     const receipt=world.npc(actorId).submit({expectedVersion,idempotencyKey,
       action:{type:'COMMUNITY_PROPOSE',actorId,proposalId,areaId:'courtyard-commons',summary}});
     return json(res,200,{ok:true,receipt:{duplicate:receipt.duplicate===true},proposalId,plan,status:'CONSENT_ONLY_NO_CONSTRUCTION',worldVersion:version()});
   }
   if(req.method==='GET'&&p==='/api/clock')return json(res,200,{ok:true,...clockStatus()});
   if(req.method==='GET'&&p==='/api/state'){
     const status=currentStatus();
     if(radiumPreview)status.world.radiumPreview=true;
     if(alphaHomeProfile)status.world.alphaHomeProfile=alphaHomeProfile;
     const arbitrationTraces=projectResidentArbitrationTraces(world,activeLayout,{enableWorkLearning,incomePilot,maintenancePilot,seed});
     status.world.expansion=projectLiveExpansion(status.world,{seed,arbitrationTraces,institutions:world.institutionsState?.(),founderAuthority:world.founderAuthorityState?.(),household:world.householdState?.(),cottage:world.cottageState?.()});
     return json(res,200,{...status,clock:clockStatus()});
   }
   if(req.method==='GET'&&p==='/api/expansion/diagnostics'){
     const status=currentStatus();
     const arbitrationTraces=projectResidentArbitrationTraces(world,activeLayout,{enableWorkLearning,incomePilot,maintenancePilot,seed});
     return json(res,200,{ok:true,expansion:projectLiveExpansion(status.world,{seed,arbitrationTraces,institutions:world.institutionsState?.(),founderAuthority:world.founderAuthorityState?.(),household:world.householdState?.(),cottage:world.cottageState?.()})});
   }
   if(req.method==='GET'&&p==='/api/visitors')return json(res,200,{ok:true,visitors:world.externalVisitors(),contacts:visitorContacts(world.frame()).map(c=>({id:c.id,name:c.name,knownBy:c.knownBy}))});
   if(req.method==='GET'&&p==='/api/scenarios')return json(res,200,{ok:true,items:HOUSE_SCENARIOS});
   if(req.method==='GET'&&p==='/api/events'){
      const after=Number(u.searchParams.get('after')??0);
      if(!Number.isSafeInteger(after)||after<0)return deny(res,400,'INVALID_CURSOR');
      try{return json(res,200,{ok:true,feed:sanitizeFeed(world.events({after,limit:300}))});}
      catch{return deny(res,400,'INVALID_CURSOR')}
   }
   if(req.method==='GET'&&p==='/api/ai/status')return json(res,200,{ok:true,ai:intents.status()});
   if(req.method==='GET'&&p==='/api/health')return json(res,200,{ok:true,mode:'SINGLE_HOUSEHOLD_WORLD',worldId:WORLD_ID,localNavigation:'sdk_journal',globalTransit:'NONE_SEAMLESS'});
   // Unknown public asset names must not fall through to private handlers.
   if(admission.role==='anonymous')return deny(res,404,'UNKNOWN_ENDPOINT');
     if(req.method==='GET'&&p==='/api/alpha/operations'){
       if(!operationsView)return deny(res,404,'OPERATIONS_NOT_AVAILABLE');
       return json(res,200,{ok:true,operations:operationsView()});
     }
     // Versioned, read-only evidence. No simulation actions are triggered.
     if(req.method==='GET'&&p==='/api/settlement/civic-green')return json(res,200,{ok:true,
       worldVersion:version(),civicGreen:projectCivicGreen(world)});
     if(req.method==='GET'&&p==='/api/garden/cycles'){
       const expectedVersion=Number(u.searchParams.get('expectedVersion'));
       if(!u.searchParams.has('expectedVersion')||!Number.isSafeInteger(expectedVersion)||expectedVersion<0)
         return deny(res,400,'INVALID_GARDEN_EVIDENCE_VERSION');
       if(expectedVersion!==version())return deny(res,409,'STALE_VERSION');
       return json(res,200,{ok:true,worldVersion:version(),
         gardenCycle:projectGardenCycleEvidence(world.gardenState(),world.frame().simMinute)});
     }
     if(req.method==='POST'&&p==='/api/settlement/furnishings'){
       const body=await receive(req);
       const {expectedVersion,idempotencyKey,action}=body??{};
       if(!Number.isSafeInteger(expectedVersion)||expectedVersion<0||typeof idempotencyKey!=='string'||
        !/^furnish-[A-Za-z0-9_-]{8,90}$/.test(idempotencyKey)||!action||!isResident(action.actorId)||
        !['FURNISH_ORDER','FURNISH_PROPOSE','FURNISH_COLLECT','FURNISH_PLACE','FURNISH_MOVE','FURNISH_NOMINATE',
          'FURNISH_APPOINT','FURNISH_USE_RESERVE','FURNISH_USE_START','FURNISH_USE_CANCEL','COMMUNITY_VOTE'].includes(action.type))return deny(res,400,'FURNISHING_INVALID_ACTION');
       if(action.type==='COMMUNITY_VOTE'&&!world.furnishingState({includeSpots:false})?.proposals.some(row=>row.id===action.proposalId))
         return deny(res,400,'FURNISHING_UNKNOWN_PROPOSAL');
       const receipt=world.npc(action.actorId).submit({expectedVersion,idempotencyKey,action});
       if(['FURNISH_PLACE','FURNISH_MOVE'].includes(action.type))refreshActiveLayout();
       return json(res,200,{ok:true,duplicate:receipt.duplicate===true,worldVersion:version(),furnishings:world.furnishingState()});
     }
     if(req.method==='POST'&&p==='/api/residency/prospects'){
       const body=await receive(req);
       if(typeof body.actorId!=='string'||typeof body.visitId!=='string'||
         !Number.isSafeInteger(body.expectedVersion)||typeof body.idempotencyKey!=='string'||
         !/^prospect-open-[A-Za-z0-9_-]{8,100}$/.test(body.idempotencyKey))return deny(res,400,'INVALID_PROSPECT_REQUEST');
       const receipt=world.npc(body.actorId).submit({expectedVersion:body.expectedVersion,idempotencyKey:body.idempotencyKey,
         action:{type:'RESIDENCE_EXPLORE',actorId:body.actorId,visitId:body.visitId}});
       return json(res,200,{ok:true,receipt:{duplicate:receipt.duplicate===true},prospects:world.residencyProspects(),worldVersion:version()});
     }
     if(req.method==='POST'&&p==='/api/residency/vote'){
       const body=await receive(req);
       if(typeof body.actorId!=='string'||typeof body.prospectId!=='string'||!['YES','NO'].includes(body.vote)||
          !Number.isSafeInteger(body.expectedVersion)||typeof body.idempotencyKey!=='string'||
          !/^prospect-vote-[A-Za-z0-9_-]{8,100}$/.test(body.idempotencyKey))return deny(res,400,'INVALID_PROSPECT_VOTE');
       const receipt=world.npc(body.actorId).submit({expectedVersion:body.expectedVersion,idempotencyKey:body.idempotencyKey,
         action:{type:'RESIDENCE_VOTE',actorId:body.actorId,prospectId:body.prospectId,vote:body.vote}});
       return json(res,200,{ok:true,receipt:{duplicate:receipt.duplicate===true},prospects:world.residencyProspects(),worldVersion:version()});
     }
     if(req.method==='POST'&&p==='/api/residency/room-offers'){
       const body=await receive(req);
       if(typeof body.actorId!=='string'||typeof body.prospectId!=='string'||
          typeof body.buildingId!=='string'||typeof body.roomId!=='string'||
          !Number.isSafeInteger(body.expectedVersion)||typeof body.idempotencyKey!=='string'||
          !/^housing-offer-[A-Za-z0-9_-]{8,100}$/.test(body.idempotencyKey))return deny(res,400,'INVALID_HOUSING_OFFER');
       const receipt=world.npc(body.actorId).submit({expectedVersion:body.expectedVersion,idempotencyKey:body.idempotencyKey,
         action:{type:'RESIDENCE_ROOM_OFFER',actorId:body.actorId,prospectId:body.prospectId,
           buildingId:body.buildingId,roomId:body.roomId}});
       return json(res,200,{ok:true,receipt:{duplicate:receipt.duplicate===true},housingOffers:world.housingOffers(),worldVersion:version()});
     }
     if(req.method==='POST'&&p==='/api/residency/room-release'){
       const body=await receive(req);
       if(typeof body.actorId!=='string'||typeof body.offerId!=='string'||
          !Number.isSafeInteger(body.expectedVersion)||typeof body.idempotencyKey!=='string'||
          !/^housing-offer-[A-Za-z0-9_-]{8,100}$/.test(body.idempotencyKey))return deny(res,400,'INVALID_HOUSING_RELEASE');
       const receipt=world.npc(body.actorId).submit({expectedVersion:body.expectedVersion,idempotencyKey:body.idempotencyKey,
         action:{type:'RESIDENCE_ROOM_RELEASE',actorId:body.actorId,offerId:body.offerId}});
       return json(res,200,{ok:true,receipt:{duplicate:receipt.duplicate===true},housingOffers:world.housingOffers(),worldVersion:version()});
     }
     if(req.method==='POST'&&p==='/api/visitors/invite'){
       const body=await receive(req);
       if(typeof body.actorId!=='string'||typeof body.contactId!=='string'||
          typeof body.expectedVersion!=='number'||typeof body.idempotencyKey!=='string'||
          !/^visitor-invite-[A-Za-z0-9_-]{8,100}$/.test(body.idempotencyKey))return deny(res,400,'INVALID_VISITOR_INVITE');
       const receipt=world.npc(body.actorId).submit({expectedVersion:body.expectedVersion,idempotencyKey:body.idempotencyKey,
         action:{type:'EXTERNAL_VISIT_INVITE',actorId:body.actorId,contactId:body.contactId}});
       return json(res,200,{ok:true,receipt:{duplicate:receipt.duplicate===true},visitors:world.externalVisitors(),worldVersion:version()});
     }
     // --- Mind service contract -------------------------------------------------
     if(p.startsWith('/api/cognition/')){
       if(req.method==='GET'&&p==='/api/cognition/capabilities')return json(res,200,{ok:true,capabilities:{
         protocolVersion:1,opportunityVersion:RESIDENT_OPPORTUNITY_CONTRACT_V1,layoutId:runtime.layoutId,
         providers:COGNITION_PROVIDERS,tasks:['resident_intention','npc_quick_reply'],
         evidence:['actor_claims','conversation_history']}});
       if(req.method==='GET'&&p==='/api/cognition/perceive')return json(res,200,{ok:true,perception:perceive(world,activeLayout)});
       if(req.method==='GET'&&p==='/api/cognition/choices')return json(res,200,{ok:true,choices:[...listResidentChoices(world,activeLayout),
         ...listTradeDeliberationChoices(world),...listConstructionChoices(world,activeLayout),...listMarketVolunteerChoices(world,activeLayout)],worldVersion:version()});
       // Versioned, actor-scoped opportunity catalogue. It exposes only choices
       // already offered by the existing domain providers, not new permissions.
       if(req.method==='GET'&&p==='/api/cognition/opportunities'){
         const personId=u.searchParams.get('personId');
         const expectedVersion=Number(u.searchParams.get('expectedVersion'));
         if(!isResident(personId))return deny(res,404,'UNKNOWN_NPC');
         if(!u.searchParams.has('expectedVersion')||!Number.isSafeInteger(expectedVersion)||expectedVersion<0)
           return deny(res,400,'INVALID_OPPORTUNITY_VERSION');
         if(expectedVersion!==version())return deny(res,409,'STALE_VERSION');
         const opportunities=listActorOpportunities(world,activeLayout,personId,{
           includeExplorationTargets:true,includeDiscoveryPractice:curiosityV2,includeStudy:curiosityV2,
           curiosityV2,coordinateActivities,includeLeisure,includeInterests});
         if(opportunities.worldVersion!==expectedVersion)return deny(res,409,'STALE_VERSION');
         return json(res,200,{ok:true,opportunities});
       }
       // Mind obtains memories only for the resident it is deciding for. Never
       // put everyone's private ledgers into the shared perception bundle.
       if(req.method==='GET'&&p==='/api/cognition/recall'){
         const personId=u.searchParams.get('personId');
         const expectedVersion=Number(u.searchParams.get('expectedVersion'));
         if(!isResident(personId))return deny(res,404,'UNKNOWN_NPC');
         if(!u.searchParams.has('expectedVersion')||!Number.isSafeInteger(expectedVersion)||expectedVersion<0)
           return deny(res,400,'INVALID_MEMORY_VERSION');
         if(expectedVersion!==version())return deny(res,409,'STALE_VERSION');
         const memories=world.npc(personId).recall({limit:5,includeUnconfirmed:false}).map(({memory:m})=>({
           id:m.id,at:m.at,topic:m.topic.slice(0,80),summary:m.summary.slice(0,180),
           kind:m.kind,knowledgeType:m.knowledgeType,importance:m.importance,
           sourceEventId:m.sourceEventId
         }));
         return json(res,200,{ok:true,personId,worldVersion:expectedVersion,memories});
       }
       // A4: actor-scoped, evidence-verified, read-only A2 claim projection.
       // Private claims never enter the shared perception bundle. The Mind
       // must request ONE resident and the same authoritative world version.
       if(req.method==='GET'&&p==='/api/cognition/claims'){
         const personId=u.searchParams.get('personId');
         const expectedVersion=Number(u.searchParams.get('expectedVersion'));
         if(!isResident(personId))return deny(res,404,'UNKNOWN_NPC');
         if(!u.searchParams.has('expectedVersion')||!Number.isSafeInteger(expectedVersion)||expectedVersion<0)
           return deny(res,400,'INVALID_CLAIM_VERSION');
         if(expectedVersion!==version())return deny(res,409,'STALE_VERSION');
         const view=world.npc(personId).claims(); // WorldStore checks the canonical proof chain.
         if(expectedVersion!==version())return deny(res,409,'STALE_VERSION');
         if(view.ownerId!==personId||view.worldId!==world.frame().worldId||
            view.authority!=='READ_ONLY_SUBJECTIVE')return deny(res,409,'CLAIM_CONTEXT_MISMATCH');
         // Expose at most eight recent claims; select deterministically by the
         // canonical anchor, not by a subjective confidence or model score.
         // The adapter independently validates and strips every free-text field.
         const recent=view.claims.toSorted((a,b)=>{
           const seq=id=>Number(id.slice(id.lastIndexOf(':')+1));
           return seq(b.asOfEventId)-seq(a.asOfEventId)||(a.claimKey<b.claimKey?-1:a.claimKey>b.claimKey?1:0);
         }).slice(0,8).map(c=>({...c,
           previousAnchors:c.previousAnchors.slice(0,4),
           alternatives:c.alternatives.map(a=>({...a,
             sourceEventIds:a.sourceEventIds.slice(0,2),
             memoryEventIds:a.memoryEventIds.slice(0,2)}))
         }));
         return json(res,200,{ok:true,personId,worldVersion:expectedVersion,view:{...view,claims:recent}});
       }
       if(req.method==='GET'&&p==='/api/cognition/social-ready'){
         return json(res,200,{ok:true,worldVersion:version(),dialogue:readySocialDialogue(world)});
       }
       if(req.method==='GET'&&p==='/api/cognition/social-relation'){
         const personId=u.searchParams.get('personId'),partnerId=u.searchParams.get('partnerId');
         const expectedVersion=Number(u.searchParams.get('expectedVersion'));
         if(!isResident(personId)||!isResident(partnerId)||personId===partnerId)return deny(res,404,'UNKNOWN_SOCIAL_PAIR');
         if(!u.searchParams.has('expectedVersion')||!Number.isSafeInteger(expectedVersion)||expectedVersion<0)
          return deny(res,400,'INVALID_SOCIAL_VERSION');
         if(expectedVersion!==version())return deny(res,409,'STALE_VERSION');
         return json(res,200,{ok:true,personId,partnerId,worldVersion:expectedVersion,
          relationship:world.npc(personId).relationshipTo(partnerId)});
       }
       if(req.method==='GET'&&p==='/api/cognition/conversation-history'){
         const personId=u.searchParams.get('personId'),expectedVersion=Number(u.searchParams.get('expectedVersion'));
         if(!isResident(personId))return deny(res,404,'UNKNOWN_NPC');
         if(!u.searchParams.has('expectedVersion')||!Number.isSafeInteger(expectedVersion)||expectedVersion<0)
           return deny(res,400,'INVALID_CONVERSATION_VERSION');
         if(expectedVersion!==version())return deny(res,409,'STALE_VERSION');
         return json(res,200,{ok:true,personId,worldVersion:expectedVersion,
          utterances:personalConversationHistory(world,personId,8)});
       }
       if(req.method==='POST'&&p==='/api/cognition/speak'){
         const body=await receive(req,4096);
         if(!body||typeof body!=='object'||Array.isArray(body)||
            !Number.isSafeInteger(body.expectedVersion)||body.expectedVersion<0)return deny(res,400,'INVALID_SPEECH_VERSION');
         if(body.expectedVersion!==version())return deny(res,409,'STALE_VERSION');
         if(typeof body.idempotencyKey!=='string'||!/^cognition-control-[A-Za-z0-9_-]{8,100}$/.test(body.idempotencyKey)||
            !body.turn||typeof body.turn!=='object')return deny(res,400,'INVALID_SPEECH');
         const receipt=world.cognitionControl({expectedVersion:body.expectedVersion,idempotencyKey:body.idempotencyKey,
          action:{type:'COGNITION_SPEAK',turn:body.turn}});
         const total=(world.cognitionState()?.utterances??[]).filter(t=>t.sessionTraceId===body.turn.sessionTraceId).length;
         const maxTurns=world.cognitionState()?.maxDialogueTurns??2;
         if(total>=maxTurns){
          const pending=Object.values(world.cognitionState()?.intentLedger?.pending??{})
            .find(t=>t.traceId===body.turn.sessionTraceId&&t.kind==='SOCIAL');
          if(pending)intents.confirmDialogue(pending);
         }
         return json(res,200,{ok:true,receipt:{duplicate:receipt.duplicate===true},
          turns:total,worldVersion:version()});
       }
       if(req.method==='GET'&&p==='/api/cognition/state')return json(res,200,{ok:true,cognition:world.cognitionState(),intents:intents.status()});
       if(req.method==='POST'&&p==='/api/cognition/heartbeat'){
         const body=await receive(req);if(typeof body.active!=='boolean')return deny(res,400,'INVALID_HEARTBEAT');
         intents.heartbeat(body.active);return json(res,200,{ok:true,intents:intents.status()});
       }
       if(req.method==='POST'&&p==='/api/cognition/intent'){
         const body=await receive(req);
         const result=intents.register(world,activeLayout,body.intent);
         return json(res,200,{ok:true,...result,worldVersion:version()});
       }
       if(req.method==='POST'&&p==='/api/cognition/record'){
         const body=await receive(req,16*1024);
         if(typeof body.idempotencyKey!=='string'||!/^cognition-control-[A-Za-z0-9_-]{8,100}$/.test(body.idempotencyKey)||!body.record)return deny(res,400,'INVALID_COGNITION_RECORD');
         const receipt=recordCognition(world,body.record,{idempotencyKey:body.idempotencyKey});
         const c=world.cognitionState();
         return json(res,200,{ok:true,receipt:{duplicate:receipt.duplicate===true},record:c.recent.at(-1)??null,worldVersion:version()});
       }
       return deny(res,404,'UNKNOWN_COGNITION_ENDPOINT');
     }
     // --- Read models -----------------------------------------------------------
     if(req.method==='GET'&&p==='/api/settlement/construction')return json(res,200,{ok:true,construction:projectConstruction(world,activeLayout)});
     if(req.method==='GET'&&p==='/api/settlement/market')return json(res,200,{ok:true,market:projectLocalMarket(world,world.localMarketState(),activeLayout)});
     if(req.method==='GET'&&p==='/api/settlement/operations')return json(res,200,{ok:true,operations:projectSettlementOperations(world,activeLayout)});
     if(req.method==='GET'&&p==='/api/settlement/urban-foundation')return json(res,200,{ok:true,urbanFoundation:projectUrbanFoundation(world,activeLayout)});
     if(req.method==='GET'&&p==='/api/community/status')return json(res,200,{ok:true,community:world.communityConsentState(),publication:'PROPOSAL_ONLY_NOT_A_BUILD_PERMIT'});
     if(req.method==='GET'&&p==='/api/marketplace/projects')return json(res,200,{ok:true,projects:projectMarketProjects(world,activeLayout),worldVersion:version(),authority:'READ_ONLY_NOT_CONSTRUCTION'});
     if(req.method==='GET'&&p==='/api/settlement/development'){
       const {settlementCapacity,waterCatchment}=currentStatus().world;
       const development=projectSettlementDevelopment(world,settlementCapacity,waterCatchment);
       if(runtime.layoutId===ACTIVE_LAYOUT_ID){
         development.needDecisions={enabled:enableNeedDecisions,...projectNeedDecisions(world,activeLayout,{experienceLearning:enableMealLearning})};
       }
       return json(res,200,{ok:true,development,authority:'READ_ONLY_WITH_JOURNALED_TRADE_INVITATIONS'});
     }
     if(req.method==='GET'&&p==='/api/care/state')return json(res,200,{ok:true,care:world.careState(),mode:'HOUSE_VERIFIED_BATHROOM',limitations:world.waterState()?'UTILITY_WATER_ONLY':'FINITE_WATER_NO_REFILL'});
     if(req.method==='GET'&&p==='/api/water/state')return json(res,200,{ok:true,water:world.waterState()});
     if(req.method==='GET'&&p==='/api/property/state')return json(res,200,{ok:true,property:world.propertyState(),mode:'HOUSE_H2C_OWNERSHIP_V1',contract:'OWNER_LOCATION_ACCESS_QUANTITY_SEPARATE'});
     if(req.method==='GET'&&p==='/api/property/inventory'){
       const personId=u.searchParams.get('personId');
       if(!isResident(personId))return deny(res,404,'UNKNOWN_NPC');
       return json(res,200,{ok:true,inventory:projectResidentInventory(world,personId)});
     }
     if(req.method==='GET'&&p==='/api/opportunities/life-first'){
       const personId=u.searchParams.get('personId');
       if(!personId||!isResident(personId))return deny(res,400,'UNKNOWN_OPPORTUNITY_PERSON');
       return json(res,200,{ok:true,projection:projectLifeFirstOpportunities(world.frame(),activeLayout,personId)});
     }
     if(req.method==='GET'&&p==='/api/life/state')return json(res,200,{ok:true,life:world.lifeState(),mode:'CANONICAL_FOOD_SUPPLY',autoPolicy:'L3_GROUNDED_SOCIAL_AID'});
     if(req.method==='GET'&&p==='/api/life/garden')return json(res,200,{ok:true,garden:world.gardenState()});
     if(req.method==='GET'&&p==='/api/life/work')return json(res,200,{ok:true,livelihood:world.livelihoodState()});
     if(req.method==='GET'&&p==='/api/life/household')return json(res,200,{ok:true,household:world.householdState(),
       opportunities:projectPurchaseOpportunities(world.lifeState(),world.householdState(),world.frame().residents,world.localMarketState(),world.cottageState())});
     if(req.method==='GET'&&p==='/api/life/supply'){
       const life=world.lifeState();
       if(!life?.supply)return deny(res,404,'LIFE_SUPPLY_UNAVAILABLE');
       return json(res,200,{ok:true,supply:life.supply,fridge:life.fridge.stock,authority:'CANONICAL_WORLDSTORE_READ_ONLY'});
     }
     if(req.method==='GET'&&p==='/api/life/inspect'){
       const personId=u.searchParams.get('personId');
       if(!personId||!isResident(personId))return deny(res,400,'UNKNOWN_LIFE_PERSON');
       return json(res,200,{ok:true,evidence:projectFoodSocialEvidence(world.lifeState(),personId)});
     }
     if(req.method==='GET'&&p==='/api/route'){
       const personId=u.searchParams.get('personId');
       const x=Number(u.searchParams.get('x')),y=Number(u.searchParams.get('y'));
       const v=Number(u.searchParams.get('version'));
       if(!isResident(personId)||!u.searchParams.has('x')||!u.searchParams.has('y')||
          !u.searchParams.has('version')||!Number.isSafeInteger(v)||v<0||!Number.isSafeInteger(x)||!Number.isSafeInteger(y))return deny(res,400,'INVALID_ROUTE_QUERY');
       const snapshot=world.frame();
       if(snapshot.worldVersion!==v)return deny(res,409,'STALE_VERSION');
       const route=previewRoute({snapshot,layout:activeLayout,personId,target:{x,y},careClosed:careClosedFor(world.careState(),personId)});
       return json(res,200,{ok:true,route:{...route,personId,target:{x,y},worldVersion:v,authority:'READ_ONLY_SDK_GRID_PREVIEW'}});
     }
     // Alpha inspector: authenticated, single-resident read model, no writes.
     if(req.method==='GET'&&p==='/api/alpha/resident'){
       if(!alphaHomeProfile)return deny(res,404,'ALPHA_PROFILE_REQUIRED');
       const personId=u.searchParams.get('personId');
       if(!isResident(personId))return deny(res,404,'UNKNOWN_NPC');
       const frame=world.frame(),npc=world.npc(personId),audit=world.activityAuditState().actors[personId];
       const memories=npc.recall({limit:12,includeUnconfirmed:false}).map(({memory:m})=>({at:m.at,summary:m.summary,topic:m.topic,sourceEventId:m.sourceEventId}));
       const practice=(world.propertyState().workshop?.receipts??[]).filter(r=>r.actorId===personId&&r.purpose==='PRACTICE').slice(-12).map(r=>({recipeId:r.recipeId,workedMinutes:r.workedMinutes,studyEventId:r.studyEventId}));
       const interests=recallResidentInterests(npc,personId,frame.simMinute);
       const ledger=world.cognitionState()?.intentLedger;
       const summarizeIntent=e=>({kind:e.kind,stage:e.stage,reason:e.reason,at:e.updatedAt,partnerId:e.partnerId,studyObjectId:e.studyObjectId??null});
       const pending=ledger?.pending[personId];
       const outcomes=(ledger?.recent??[]).filter(e=>e.personId===personId).slice(-12).map(summarizeIntent);
       const contacts=npc.contactHistory().slice(-12).map(c=>({partnerId:c.initiatorId===personId?c.recipientId:c.initiatorId,direction:c.initiatorId===personId?'OUTGOING':'INCOMING',status:c.status,at:c.endedAt??c.repliedAt??c.invitedAt}));
       const relationships=frame.residents.filter(r=>r.id!==personId).map(r=>{
         const edge=npc.relationshipTo(r.id);return {partnerId:r.id,encounters:edge?.encounters??0,familiarity:edge?.familiarity??null,inclination:edge?.inclination??null};
       });
       const careNeeds=world.careState()?.needs?.[personId]??null;
       const mood=npc.localMood?.()??null;
       const traits=npc.personality?.()?.traits??null;
       const beliefs=(npc.beliefs?.()??[]).slice(0,8);
       return json(res,200,{ok:true,personId,simMinute:frame.simMinute,worldVersion:frame.worldVersion,
         energy:audit?.energy??null,rest:audit?.rest??null,
         bladder:Number.isFinite(careNeeds?.bladder)?careNeeds.bladder:null,
         hygiene:Number.isFinite(careNeeds?.hygiene)?careNeeds.hygiene:null,
         mood,traits,beliefs,
         activity:audit?{activity:audit.activity,care:audit.care?.kind??null,task:audit.task,rest:audit.rest,contact:audit.contact,action:audit.action,moving:!!(audit.goal||audit.transit)}:null,
         pending:pending?summarizeIntent(pending):null,outcomes,contacts,relationships,interests,practice,memories});
     }
     if(req.method==='GET'&&p==='/api/verify')return json(res,200,{ok:true,verification:world.verify()});
     if(req.method==='GET'&&p.startsWith('/api/npc/')){
       const id=p.slice('/api/npc/'.length);
       if(!isResident(id))return deny(res,404,'UNKNOWN_NPC');
       const port=world.npc(id);
       const currentVersion=version();
       const recent=world.events({after:Math.max(0,currentVersion-500),limit:500}).items;
       const lastLocalGoal=recent.filter(e=>e.type==='LocalGoalChosenV2'&&e.personId===id).at(-1)??null;
       return json(res,200,{ok:true,npc:{id,status:world.character(id),lastLocalGoal,personality:port.personality(),
         perception:port.localPerception(),mood:port.localMood(),socialClaims:port.socialClaims(),claimReactions:port.claimReactions(),
         locationReports:port.locationReports(),placeHints:port.placeHints(),perceptionHistory:port.perceptionHistory({limit:8}),
         beliefs:port.beliefs(),contacts:port.contactHistory().slice(-12),
         relationships:world.frame().residents.filter(o=>o.id!==id).map(o=>({personId:o.id,relationship:port.relationshipTo(o.id)}))}});
     }
     // --- Clock control (no hidden world reset, and every tick is journaled) ------
     if(req.method==='POST'&&p==='/api/clock'){
       const body=await receive(req);
       if(offlineClockControl&&(closed||clockError))return deny(res,503,'CLOCK_UNAVAILABLE');
       if((body.running!==undefined&&typeof body.running!=='boolean')||
          (body.speed!==undefined&&![1,2,4].includes(body.speed)))return deny(res,400,'INVALID_CLOCK');
       if(offlineClockControl&&(!Object.keys(body).length||Object.keys(body).some(key=>!['running','speed'].includes(key))))return deny(res,400,'INVALID_CLOCK');
       const changed=(body.running!==undefined&&body.running!==clockRunning)||(body.speed!==undefined&&body.speed!==clockSpeed);
       if(body.running!==undefined)clockRunning=body.running;
       if(body.speed!==undefined)clockSpeed=body.speed;
       if(offlineClockControl){
         if(changed)scheduleTicker();
         return json(res,200,{ok:true,...clockStatus()});
       }
       return json(res,200,{ok:true,running:clockRunning,speed:clockSpeed});
     }
     // --- Commands (operator or trusted host) ------------------------------------
     if(req.method==='POST'&&p==='/api/advance'){
       const body=await receive(req);
       const minutes=body.minutes,expectedVersion=body.expectedVersion;
       if(!Number.isSafeInteger(minutes)||minutes<1||minutes>60||!Number.isSafeInteger(expectedVersion)||expectedVersion<0)return deny(res,400,'INVALID_ADVANCE');
       if(offlineClockControl){
         if(closed||clockError)return deny(res,503,'CLOCK_UNAVAILABLE');
         if(minutes!==1||Object.keys(body).length!==2)return deny(res,400,'INVALID_ADVANCE');
         if(clockRunning)return deny(res,409,'CLOCK_MUST_BE_PAUSED');
       }
       if(expectedVersion!==version())return deny(res,409,'STALE_VERSION');
       const from=world.frame().simMinute;
       try{advanceMinutes(minutes);clockError=null;}
       catch(error){
         clockRunning=false;clockError='HOUSEHOLD_TICK_FAILED';
         console.error('Clock paused:',error);
         const now=world.frame();
         return json(res,500,{ok:false,error:clockError,advancedMinutes:now.simMinute-from,
           simMinute:now.simMinute,worldVersion:now.worldVersion});
       }
       return json(res,200,currentStatus());
     }
     if(req.method==='POST'&&(p==='/api/settlement/traders/propose'||p==='/api/settlement/traders/vote'||p==='/api/settlement/traders/search')){
       const input=await receive(req);
       if(!input||typeof input!=='object'||Array.isArray(input))return deny(res,400,'INVALID_TRADE_REQUEST');
       const {choiceId,...body}=input;
       const proposed=p==='/api/settlement/traders/propose';
       const search=p==='/api/settlement/traders/search';
       const kind=proposed?'TRADE_PROPOSE':search?'TRADE_SEARCH':'TRADE_VOTE';
       const currentVersion=version();
       if(choiceId!==undefined){
         if(typeof choiceId!=='string'||choiceId.length>160||
            !isResident(body.actorId)||
            !Number.isSafeInteger(body.expectedVersion)||body.expectedVersion<0||body.expectedVersion>currentVersion)
           return deny(res,400,'INVALID_TRADE_CHOICE');
         // Validate the exact quoted option, then submit within the same
         // synchronous turn. Unrelated commits need no second model request.
         const current=listTradeDeliberationChoices(world,body.actorId).find(option=>
           option.id===choiceId&&option.kind===kind&&(
             proposed?option.category===body.category&&option.attempt===body.attempt:
             option.proposalId===body.proposalId&&(search||option.vote===body.vote)));
         if(!current)return deny(res,409,'TRADE_CHOICE_UNAVAILABLE');
         body.expectedVersion=currentVersion;
       }
       const traderAction=proposed?describeTradeInvitation(body,world):null;
       const action=proposed?traderAction.action:search?describeTradeSearch(body,world):describeTradeVote(body,world);
       if(body.expectedVersion!==currentVersion)return deny(res,409,'STALE_VERSION');
       if(search&&choiceId===undefined&&!listTradeDeliberationChoices(world,action.actorId).some(c=>
         c.kind==='TRADE_SEARCH'&&c.proposalId===action.proposalId))
         return deny(res,400,'TRADE_SEARCH_NOT_AVAILABLE');
       const receipt=world.npc(action.actorId).submit({idempotencyKey:body.idempotencyKey,expectedVersion:body.expectedVersion,action});
       return json(res,200,{ok:true,receipt:{duplicate:receipt.duplicate===true},
         ...(proposed?{proposalId:traderAction.proposalId}:{}),worldVersion:version(),
         development:projectSettlementDevelopment(world),status:search?'SEARCH_REQUESTED_NO_VERIFIED_LEAD':'CONSENT_ONLY_NO_TRADER_OR_INVENTORY'});
     }
     if(req.method==='POST'&&(p==='/api/settlement/construction/propose'||p==='/api/settlement/construction/vote'||p==='/api/settlement/construction/volunteer')){
       const input=await receive(req);
       if(!input||typeof input!=='object'||Array.isArray(input))return deny(res,400,'INVALID_CONSTRUCTION_REQUEST');
       const {choiceId,...body}=input;
       const expected=version();
       const proposal=p.endsWith('/propose'),vote=p.endsWith('/vote');
       if(choiceId!==undefined){
         const kind=proposal?'CONSTRUCTION_PROPOSE':vote?'CONSTRUCTION_VOTE':'CONSTRUCTION_VOLUNTEER';
         if(typeof choiceId!=='string'||choiceId.length>160||!Number.isSafeInteger(body.expectedVersion)||
            body.expectedVersion<0||body.expectedVersion>expected||typeof body.actorId!=='string')
           return deny(res,400,'INVALID_CONSTRUCTION_CHOICE');
         const current=listConstructionChoices(world,activeLayout,body.actorId).some(c=>c.id===choiceId&&c.kind===kind&&
           (proposal?c.supplierProposalId===body.supplierProposalId&&c.blueprintId===body.blueprintId&&c.parcelId===body.parcelId&&c.districtId===body.districtId:
             vote?c.proposalId===body.proposalId&&c.vote===body.vote:c.projectId===body.projectId));
         if(!current)return deny(res,409,'CONSTRUCTION_CHOICE_UNAVAILABLE');
         body.expectedVersion=expected;
       }
       if(body.expectedVersion!==expected)return deny(res,409,'STALE_VERSION');
       const housingNeed=proposal&&enableNeedDecisions&&runtime.layoutId===ACTIVE_LAYOUT_ID&&body.blueprintId===COTTAGE_BLUEPRINT_ID?
        projectHousingNeeds(world,activeLayout).find(need=>need.selected.kind==='BUILD')??null:undefined;
       const described=proposal?describeConstructionProposal(body,world,activeLayout,housingNeed):null,proposalId=described?.proposalId;
       const action=described?.action??(vote?describeConstructionVote(body,world):describeConstructionVolunteer(body,world,activeLayout));
       const receipt=world.npc(action.actorId).submit({idempotencyKey:body.idempotencyKey,expectedVersion:expected,action});
       return json(res,200,{ok:true,receipt:{duplicate:receipt.duplicate===true},...(proposalId?{proposalId}:{}),construction:projectConstruction(world,activeLayout),worldVersion:version()});
     }
     if(req.method==='POST'&&p==='/api/settlement/employment'){
       const body=await receive(req)??{};
       const {actorId,stallId,decision,proposalId,expectedVersion,idempotencyKey}=body;
       if(!isResident(actorId)||typeof stallId!=='string'||!Object.hasOwn(world.localMarketState()?.stalls??{},stallId)||
          !['PROPOSE','YES','NO','ACCEPT','END'].includes(decision)||!Number.isSafeInteger(expectedVersion)||expectedVersion<0||
          typeof idempotencyKey!=='string'||!/^retail-employment-[A-Za-z0-9_-]{8,90}$/.test(idempotencyKey))return deny(res,400,'INVALID_EMPLOYMENT_DECISION');
       if(expectedVersion!==version())return deny(res,409,'STALE_VERSION');
       const day=Math.floor(world.frame().simMinute/1440),summary=retailEmploymentSummary(stallId,day);
       const proposals=world.communityConsentState()?.proposals??{};
       const selected=typeof proposalId==='string'&&Object.hasOwn(proposals,proposalId)?proposals[proposalId]:null;
       let action;
       if(decision==='PROPOSE'){
         if(Object.values(proposals).some(p=>p.summary===summary&&p.status!=='REJECTED'))return deny(res,409,'EMPLOYMENT_PROPOSAL_EXISTS');
         action={type:'COMMUNITY_PROPOSE',actorId,proposalId:`retail-job-${expectedVersion}`,areaId:'courtyard-commons',summary};
       }else if(decision==='END'){
         if(world.localMarketState()?.stalls[stallId]?.employment?.endedAt!==null)return deny(res,400,'EMPLOYMENT_NOT_ACTIVE');
         action={type:'MARKET_END_SHIFT',actorId,stallId};
       }else{
         if(!selected||selected.summary!==summary)return deny(res,400,'EMPLOYMENT_PROPOSAL_UNAVAILABLE');
         action=decision==='ACCEPT'?{type:'MARKET_ACCEPT_EMPLOYMENT',actorId,stallId,proposalId}:
          {type:'COMMUNITY_VOTE',actorId,proposalId,vote:decision};
       }
       const receipt=world.npc(actorId).submit({expectedVersion,idempotencyKey,action});
       return json(res,200,{ok:true,receipt:{duplicate:receipt.duplicate===true},proposalId:action.proposalId??null,
         operations:projectSettlementOperations(world,activeLayout),worldVersion:version()});
     }
     if(req.method==='POST'&&p==='/api/settlement/market/volunteer'){
       const {actorId,stallId,choiceId,expectedVersion,idempotencyKey}=await receive(req)??{};
       const current=version();
       if(!Number.isSafeInteger(expectedVersion)||expectedVersion<0||expectedVersion>current||
          typeof idempotencyKey!=='string'||!/^market-volunteer-[A-Za-z0-9_-]{8,100}$/.test(idempotencyKey)||
          typeof choiceId!=='string'||choiceId.length>160||typeof actorId!=='string'||typeof stallId!=='string')
         return deny(res,400,'INVALID_MARKET_CHOICE');
       const available=listMarketVolunteerChoices(world,activeLayout,actorId).some(c=>c.id===choiceId&&c.stallId===stallId);
       if(!available&&expectedVersion===current)return deny(res,409,'MARKET_CHOICE_UNAVAILABLE');
       try{
         // The store checks for a previously committed key before checking its version.
         const receipt=world.npc(actorId).submit({idempotencyKey,expectedVersion:available?current:expectedVersion,
           action:{type:'MARKET_VOLUNTEER',actorId,stallId}});
         return json(res,200,{ok:true,receipt:{duplicate:receipt.duplicate===true},worldVersion:version()});
       }catch(error){
         if(!available&&error?.code==='STALE_WORLD')return deny(res,409,'MARKET_CHOICE_UNAVAILABLE');
         throw error;
       }
     }
     if(req.method==='POST'&&p==='/api/settlement/water-catchment'){
       const body=await receive(req);
       const {actorId,expectedVersion,idempotencyKey,decision,proposalId}=body??{};
       if(!Number.isSafeInteger(expectedVersion)||expectedVersion<0||typeof idempotencyKey!=='string'||
         !/^water-project-[A-Za-z0-9_-]{8,72}$/.test(idempotencyKey)||
         !['PROPOSE','YES','NO'].includes(decision)||!world.frame().residents.some(r=>r.id===actorId))
         return deny(res,400,'INVALID_WATER_PROJECT_DECISION');
       if(expectedVersion!==version())return deny(res,409,'STALE_VERSION');
       const current=projectWaterCatchment({water:world.waterState(),household:world.householdState(),consent:world.communityConsentState()});
       if(!current)return deny(res,400,'WATER_PROJECT_UNAVAILABLE');
       let action;
       if(decision==='PROPOSE'){
         if(!['AVAILABLE','REJECTED'].includes(current.state))return deny(res,400,'WATER_PROJECT_ALREADY_OPEN');
         action={type:'COMMUNITY_PROPOSE',actorId,proposalId:`water-catchment-${expectedVersion}`,
          areaId:'courtyard-commons',summary:WATER_CATCHMENT_SUMMARY};
       }else{
         if(current.state!=='PENDING'||proposalId!==current.proposal.id)return deny(res,400,'WATER_PROJECT_VOTE_UNAVAILABLE');
         action={type:'COMMUNITY_VOTE',actorId,proposalId,vote:decision};
       }
       world.npc(actorId).submit({idempotencyKey,expectedVersion,action});
       return json(res,200,currentStatus());
     }
     if(req.method==='POST'&&(p==='/api/marketplace/propose'||p==='/api/marketplace/vote')){
       const body=await receive(req);
       let action,blueprint;
       if(p==='/api/marketplace/propose'){
         const proposal=describeMarketProposal(body,world);action=proposal.action;blueprint=proposal.blueprint;
       }else action=describeMarketVote(body,world);
       if(body.expectedVersion!==version())return deny(res,409,'STALE_VERSION');
       const receipt=world.npc(action.actorId).submit({idempotencyKey:body.idempotencyKey,expectedVersion:body.expectedVersion,action});
       return json(res,200,{ok:true,receipt:{duplicate:receipt.duplicate===true},
         ...(blueprint?{proposalId:blueprint.id}:{}),projects:projectMarketProjects(world,activeLayout),
         worldVersion:version(),publication:'NOT_PUBLISHED_NO_CONSTRUCTION'});
     }
     if(req.method==='POST'&&p==='/api/life/open'){
       const body=await receive(req);
       if(!Number.isSafeInteger(body.expectedVersion)||body.expectedVersion<0||typeof body.idempotencyKey!=='string'||!/^life-open-[A-Za-z0-9_-]{8,72}$/.test(body.idempotencyKey))return deny(res,400,'INVALID_LIFE_OPEN');
       const receipt=world.openLife(body);
       return json(res,200,{ok:true,receipt:{duplicate:receipt.duplicate===true},world:currentStatus().world});
     }
     if(req.method==='POST'&&Object.hasOwn(ACTION_TESTS,p)){
       // Operator actions are real NPC actions, never system overrides or unfounded journal claims.
       const spec=ACTION_TESTS[p],body=await receive(req),action=body.action;
       if(!Number.isSafeInteger(body.expectedVersion)||body.expectedVersion<0||typeof body.idempotencyKey!=='string'||!spec.prefix.test(body.idempotencyKey)||
         !action||!isResident(action.actorId)||!spec.types.includes(action.type))return deny(res,400,'INVALID_ACTION');
       if(body.expectedVersion!==version())return deny(res,409,'STALE_VERSION');
       const receipt=world.npc(action.actorId).submit({idempotencyKey:body.idempotencyKey,expectedVersion:body.expectedVersion,action});
       return json(res,200,{ok:true,receipt:{duplicate:receipt.duplicate===true},world:currentStatus().world,
         ...(p==='/api/community/test-action'?{community:world.communityConsentState(),publication:'NOT_PUBLISHED'}:{})});
     }
     if(req.method==='POST'&&p==='/api/local/move'){
       const body=await receive(req);
       if(!isResident(body.personId)||!Number.isSafeInteger(body.x)||!Number.isSafeInteger(body.y)||
         body.x<0||body.y<0||body.x>=activeLayout.width||body.y>=activeLayout.height||!Number.isSafeInteger(body.expectedVersion)||body.expectedVersion<0)return deny(res,400,'INVALID_LOCAL_MOVE');
       if(body.expectedVersion!==version())return deny(res,409,'STALE_VERSION');
       world.npc(body.personId).submit({idempotencyKey:`sb_local_${seed}_${++requestCounter}${requestEpoch}`,expectedVersion:body.expectedVersion,action:{type:'MOVE_LOCAL',actorId:body.personId,x:body.x,y:body.y}});
       return json(res,200,currentStatus());
     }
     if(req.method==='POST'&&p==='/api/local/door'){
       const body=await receive(req);
       if(!isResident(body.personId)||!activeLayout.doors.some(d=>d.id===body.doorId)||typeof body.open!=='boolean'||!Number.isSafeInteger(body.expectedVersion)||body.expectedVersion<0)return deny(res,400,'INVALID_LOCAL_DOOR');
       if(body.expectedVersion!==version())return deny(res,409,'STALE_VERSION');
       world.npc(body.personId).submit({idempotencyKey:`sb_door_${seed}_${++requestCounter}${requestEpoch}`,expectedVersion:body.expectedVersion,action:{type:'USE_LOCAL_DOOR',actorId:body.personId,doorId:body.doorId,open:body.open}});
       return json(res,200,currentStatus());
     }
     if(req.method==='GET'&&p==='/api/accompany/options'){
       const personId=u.searchParams.get('personId');
       if(!isResident(personId))return deny(res,404,'UNKNOWN_NPC');
       return json(res,200,{ok:true,canAct:!observationOnly&&!offlineClockControl,...getAccompanimentOptions({world,layout:activeLayout,personId})});
     }
     if(req.method==='POST'&&p==='/api/accompany/choose'){
       const body=await receive(req);
       if(!isResident(body.personId)||typeof body.choiceId!=='string'||!Number.isSafeInteger(body.expectedVersion))return deny(res,400,'INVALID_ACCOMPANY_CHOOSE');
       const result=submitAccompanimentAction({world,layout:activeLayout,intents,personId:body.personId,choiceId:body.choiceId,target:body.target??null,expectedVersion:body.expectedVersion,observationOnly:observationOnly||offlineClockControl});
       return json(res,200,result);
     }
     if(req.method==='POST'&&p==='/api/accompany/speak'){
       const body=await receive(req,4096);
       if(!isResident(body.personId)||typeof body.text!=='string'||!Number.isSafeInteger(body.expectedVersion))return deny(res,400,'INVALID_ACCOMPANY_SPEECH');
       const result=submitAccompanimentSpeech({world,intents,personId:body.personId,sessionTraceId:body.sessionTraceId??null,text:body.text,expectedVersion:body.expectedVersion,idempotencyKey:body.idempotencyKey,observationOnly:observationOnly||offlineClockControl});
       return json(res,200,result);
     }
     // No world reset endpoint: the application owns one persistent world.
     return deny(res,404,'UNKNOWN_ENDPOINT');
   }catch(err){
     if(p==='/api/advance'&&!['INVALID_JSON','BODY_TOO_LARGE'].includes(err?.message))console.error('Advance rejected:',err?.stack??err?.code);
     const code=err?.message==='BODY_TOO_LARGE'?'BODY_TOO_LARGE':err?.message==='INVALID_JSON'?'INVALID_JSON':
       err?.code==='STALE_WORLD'?'STALE_VERSION':err?.code??'REQUEST_REJECTED';
     return deny(res,code==='BODY_TOO_LARGE'?413:['STALE_VERSION','IDEMPOTENCY_CONFLICT'].includes(code)?409:400,code);
   }
 });
 function scheduleTicker(){
   clearInterval(ticker);ticker=null;
   if(closed||autoTickMs<=0||offlineClockControl&&!clockRunning)return;
   ticker=setInterval(()=>{
     if(!clockRunning)return;
     try{advanceMinutes(offlineClockControl?1:clockSpeed);clockError=null;}
     catch(error){
       clockRunning=false;clockError='HOUSEHOLD_TICK_FAILED';console.error('Clock paused:',error);
       if(offlineClockControl)scheduleTicker();
     }
   },offlineClockControl?autoTickMs/clockSpeed:autoTickMs);
 }
 return {
   async start(){if(basketResearch)throw Error('BASKET_RESEARCH_OFFLINE_ONLY');if(closed||listenerPort!==null)throw new Error('Server already started or closed');try{await new Promise((resolve,reject)=>{
     server.once('error',reject);server.listen(port,'127.0.0.1',()=>{server.removeListener('error',reject);resolve();});
   });}catch(error){await this.stop();throw error;}listenerPort=server.address().port;
     scheduleTicker();
     return listenerPort},
   async backupAlpha(destination){
     // Only the offline, writer-reserved host may create a database backup.
     // Never expose this operation through an HTTP or actor port.
     if(!alphaHomeProfile||basketResearch||closed||listenerPort!==null)throw Error('ALPHA_BACKUP_REQUIRES_OFFLINE_HOST');
     const proof=world.verify();
     if(proof.ok===false)throw Error('ALPHA_BACKUP_VERIFICATION_FAILED');
     await writer.backupTo(destination);
     return proof;
   },
   async stop(){
     if(closed)return;
     closed=true;
     if(ticker){clearInterval(ticker);ticker=null;}
     let checkpoint=null,elapsedMs=0;
     try{
       await new Promise(resolve=>server.close(resolve));
       if(checkpointKey){
         const started=performance.now();
         checkpoint=core.refreshVerifiedCheckpoint(WORLD_ID);
         elapsedMs=Math.round(performance.now()-started);
       }
     }finally{core.close();writer.release();listenerPort=null;}
     return {checkpoint,elapsedMs};
   },
   expandMap(command){
     const receipt=world.expandMap(command);
     refreshActiveLayout();
     return receipt;
   },
   /** Read-only design followed by an explicit trusted in-process terrain commit.
    * Does not bypass building budgets, rights, NPC intent or public consent. */
   proposeCityTerrain(options){return proposeCityTerrain(world,options);},
   commitCityTerrain(proposal){
     const result=commitCityTerrain(world,proposal);
     refreshActiveLayout();
     return result;
   },
   /** Explicit trusted record of surveyed lots, not a building order. */
   registerCityTerrainSurvey(proposal){return registerCityTerrainSurvey(world,proposal);},
   marketDiagnostics(){return projectLocalMarket(world,world.localMarketState(),activeLayout);},
   performanceDiagnostics,
   propertyMovementRanges:()=>structuredClone(propertyMovementRanges),
   token,clockStatus,get world(){return world;},get seed(){return seed;},get scenarioId(){return scenarioId;},get intents(){return intents;},
   /** In-process host advance for deterministic integration tests; uses the same dispatch as /api/advance. */
   advance(minutes){if(closed)throw new Error('SERVER_CLOSED');advanceMinutes(minutes);return world.frame();}
 };
}

if(process.argv[1]&&fileURLToPath(import.meta.url)===resolve(process.argv[1])){
 console.error('DIRECT_ENGINE_START_DISABLED: use bash Starten.command (Studio), or --sandbox for an isolated verification.');
 process.exitCode=2;
}
