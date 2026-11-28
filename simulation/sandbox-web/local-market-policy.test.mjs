import {createFoodNeedsPort,createMarketPort} from './operational-world-ports.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {houseLayout} from './layout-registry.mjs';
import {layoutWithConstruction} from './construction-policy.mjs';
import {constructionSite,CONSTRUCTION_BLUEPRINTS,parcelById,buildingMarketSite} from '../dist/core/construction-catalog.js';
import {dispatchLocalMarket,listMarketVolunteerChoices,projectLocalMarket,projectMarketPurchase,rankMarketVolunteers} from './local-market-policy.mjs';
import {chooseNewTask} from './resident-task-arbiter.mjs';
import {dispatchFoodNeeds} from './need-decisions.mjs';

// Only a test fixture: real P07 geometry + route previews, with the WorldStore
// submission replaced by a recorder. No sale or construction is claimed here.
function fixture(){
 const recipe=CONSTRUCTION_BLUEPRINTS.find(row=>row.kind==='MARKET'),parcel=parcelById('hofmitte');
 const site=constructionSite(recipe,parcel);
 const building={id:'market-test',label:'Marktstand',blueprintId:recipe.id,
  parcelId:parcel.id,footprint:{x:parcel.x,y:parcel.y,w:recipe.w,h:recipe.h},
  wallTiles:site.wallTiles,doorId:'market-door',doorTile:site.doorTile,
  storage:{id:'market-storage',contextId:'park',title:'Lager',...site.storageTile}};
 const layout=layoutWithConstruction(houseLayout('P07').HOUSE_LAYOUT,[building]);
 const points=buildingMarketSite(building);
 const residents=[
  {id:'buyer',localTile:{x:43,y:40},localGoal:null,transit:null,activity:'WAIT'},
  {id:'seller',localTile:{x:44,y:41},localGoal:null,transit:null,activity:'WAIT'}
 ];
 const frame={simMinute:600,worldVersion:100,residents,localDoors:{'market-door':true}};
 const stall={stock:{bread:4,apple:4},received:{bread:4,apple:4},sold:{bread:0,apple:0},shift:null};
 const market={stalls:{[building.id]:stall},wallets:{buyer:{balanceCents:800,commissionCents:800,serviceCents:0,spentCents:0,sales:0,purchases:0}},recentSales:[]};
 const life={hunger:{buyer:70,seller:35},residents:{
  buyer:{inventory:{bread:0,apple:0}},seller:{inventory:{bread:0,apple:0}}},
  fridge:{x:38,y:5,contextId:'cafe',stock:{bread:4,apple:4}},supply:{task:null}};
 const care={needs:{buyer:{bladder:20,hygiene:90},seller:{bladder:20,hygiene:90}}};
 const submitted=[];
 const world={propertyState:()=>null,cottageState:()=>null,furnishingUserBusy:()=>false,workshopWorkerOnDuty:()=>false,civicGreenState:()=>null,frame:()=>frame,constructionState:()=>({structures:{[building.id]:building}}),
  localSpaceState:()=>({config:{width:layout.width,height:layout.height,blocked:layout.obstacles,zones:layout.regions,houseProfile:{layoutRevision:houseLayout("P07").HOUSE_LAYOUT.revision}}}),
  localMarketState:()=>market,lifeState:()=>life,careState:()=>care,
  waterState:()=>({task:null}),gardenState:()=>({job:null,stored:0,seeds:0,plots:[]}),
  livelihoodState:()=>({active:null,availableOffers:0}),householdState:()=>({balanceCents:30000}),
  marketWorkerOnDuty:id=>!!stall.shift&&stall.shift.personId===id,
  constructionWorkerOnDuty:()=>false,constructionWorkerBlock:()=>null,
  marketSellerPresent:()=>!!stall.shift&&stall.shift.openedAt!==null&&
   frame.simMinute<stall.shift.openedAt+90&&residents[1].localTile.x===points.seller.x&&
   residents[1].localTile.y===points.seller.y,
  npc:()=>({personality:()=>({traits:{initiative:5,curiosity:4,quietPreference:0}}),
   submit:({action})=>{submitted.push(action);return {ok:true};}})};
 return {world,frame,life,market,stall,layout,residents,points,submitted,building};
}

test('early voluntary shopping requires real wallet, stock, proximity and a capable seller',()=>{
 const f=fixture();
 f.life.hunger.buyer=55;
 assert.deepEqual(listMarketVolunteerChoices(f.world,f.layout),[]);
 f.life.hunger.buyer=56;
 assert.deepEqual(listMarketVolunteerChoices(f.world,f.layout).map(x=>x.personId),['seller'],
  'a resident can plan a portable meal before emergency hunger, if the route is worthwhile');
 f.life.hunger.buyer=70;
 assert.deepEqual(listMarketVolunteerChoices(f.world,f.layout).map(x=>x.personId),['seller']);
 f.market.wallets.buyer.balanceCents=0;
 assert.deepEqual(listMarketVolunteerChoices(f.world,f.layout),[]);
 f.market.wallets.buyer.balanceCents=800;
 f.residents[0].localTile={x:38,y:5};
 assert.deepEqual(listMarketVolunteerChoices(f.world,f.layout),[],
  'do not recruit staff when the free kitchen is closer');
 f.residents[0].localTile={x:43,y:40};
 f.residents[1].localGoal=f.points.counter;
 assert.deepEqual(listMarketVolunteerChoices(f.world,f.layout),[],
  'reserved counter is not a reachable buying position');
 f.residents[1].localGoal=null;
 f.residents[1].activity='REST';
 assert.deepEqual(listMarketVolunteerChoices(f.world,f.layout),[],
  'a busy seller is not a voluntary candidate');
});

test('P16 chooses one provisioning action from own stock, kitchen and market',()=>{
 const f=fixture(),[buyer,seller]=f.residents;
 f.life.hunger.buyer=80;
 f.stall.shift={personId:'seller',acceptedAt:590,openedAt:594};
 seller.localTile={...f.points.seller};
 buyer.localTile={...f.points.counter};
 buyer.contextId='park';
 assert.deepEqual(dispatchFoodNeeds(createFoodNeedsPort(f.world),f.layout),['buyer']);
 assert.deepEqual(f.submitted.splice(0),[{actorId:'buyer',type:'MARKET_BUY',stallId:f.building.id,food:'bread'}]);

 buyer.localTile={x:f.life.fridge.x,y:f.life.fridge.y};
 buyer.contextId=f.life.fridge.contextId;
 assert.deepEqual(dispatchFoodNeeds(createFoodNeedsPort(f.world),f.layout),['buyer']);
 assert.deepEqual(f.submitted.splice(0).map(action=>action.type),['LIFE_TAKE']);

 f.life.residents.buyer.inventory.bread=1;
 buyer.localTile={...f.points.counter};
 buyer.contextId='park';
 assert.deepEqual(dispatchFoodNeeds(createFoodNeedsPort(f.world),f.layout),['buyer']);
 assert.deepEqual(f.submitted.splice(0).map(action=>action.type),['LIFE_EAT']);

 f.world.careState=()=>({reservation:{personId:'buyer'}});
 assert.deepEqual(dispatchFoodNeeds(createFoodNeedsPort(f.world),f.layout),[]);
 assert.deepEqual(f.submitted,[]);
});

test('the same early purchase changes with the buyer’s own meal evidence and revises after a contrary outcome',()=>{
 const f=fixture(),[buyer,seller]=f.residents;
 f.stall.shift={personId:seller.id,acceptedAt:590,openedAt:594};
 seller.localTile={...f.points.seller};
 buyer.localTile={...f.points.counter};
 buyer.contextId='park';
 const choose=(experienceLearning=true)=>projectMarketPurchase(f.world,f.layout,buyer.id,f.life,{experienceLearning});
 const purchase=(experienceLearning=true)=>{
  f.submitted.length=0;
  dispatchFoodNeeds(createFoodNeedsPort(f.world),f.layout,{experienceLearning});
  return f.submitted.find(a=>a.type==='MARKET_BUY')?.food;
 };
 const meal=(id,minute,hungerAfter=53)=>({id,actorId:buyer.id,kind:'EAT',food:'apple',minute,hungerAfter});
 const a=meal('food-apple-one',520),b=meal('food-apple-two',565);
 for(const history of [[],[a],[a,{...b,actorId:seller.id}],[a,{...b,kind:'TAKE'}],
  [a,{...b,minute:a.minute}],[a,{...b,minute:601}]]){
  f.life.history=history;
  assert.equal(purchase(),'bread');
 }
 f.life.history=[a,b];
 assert.equal(purchase(false),'bread');
 assert.equal(choose(false).food,'bread');
 assert.equal(choose(false).experience,undefined);
 assert.equal(purchase(),'apple');
 assert.equal(choose().priceCents,120);
 assert.deepEqual(choose().experience.receipts.map(r=>r.id),[b.id,a.id]);
 f.life.history.push(meal('food-apple-unsatisfied',580,78));
 assert.equal(purchase(),'bread');
 f.life.history.push(meal('food-later-one',585),meal('food-later-two',590));
 assert.equal(purchase(),'apple');
 f.life.hunger.buyer=80;
 assert.equal(purchase(),'bread');
 f.life.hunger.buyer=70;
 f.stall.stock.apple=0;
 assert.equal(purchase(),'bread');
 f.market.wallets.buyer.balanceCents=0;
 assert.equal(choose(),null);
});

test('in the real P07 topology, a funded customer must travel to the counter before a buy action',()=>{
 const f=fixture();
 f.stall.shift={personId:'seller',acceptedAt:590,openedAt:594};
 f.residents[1].localTile={...f.points.seller};
 dispatchLocalMarket(f.world,f.layout,{allowNewShifts:false});
 assert.deepEqual(f.submitted,[{type:'MOVE_LOCAL',x:f.points.counter.x,y:f.points.counter.y,actorId:'buyer'}]);
 f.residents[0].localTile={...f.points.counter};
 f.submitted.length=0;
 dispatchLocalMarket(f.world,f.layout,{allowNewShifts:false});
 assert.deepEqual(f.submitted,[{type:'MARKET_BUY',stallId:f.building.id,food:'bread',actorId:'buyer'}]);
 f.submitted.length=0;
 f.frame.simMinute=684;
 dispatchLocalMarket(f.world,f.layout,{allowNewShifts:false});
 assert.deepEqual(f.submitted,[{type:'MARKET_END_SHIFT',stallId:f.building.id,actorId:'seller'}]);
});

test('market read model exposes only actual shift and receipt times',()=>{
 const f=fixture();
 f.stall.shift={personId:'seller',acceptedAt:590,openedAt:null};
 const waiting=projectLocalMarket(f.world).stands[0];
 assert.equal(waiting.status,'APPROACHING');
 assert.equal(waiting.shiftEndsAt,680); // accepted at 590, 90 minutes to arrive
 assert.equal(waiting.openedAt,null);
 assert.equal(waiting.lastSale,null);
});


test('read-only market demand explains the absence or presence of an actual possible buyer',()=>{
 const f=fixture();
 const demand=()=>projectLocalMarket(f.world,f.market,f.layout).stands[0].demand;
 assert.equal(demand().fundedResidents,1);
 assert.equal(demand().hungryFundedResidents,1);
 assert.equal(demand().reachableBuyers,1);
 f.life.hunger.buyer=50;
 assert.equal(demand().hungryFundedResidents,0);
 assert.match(demand().reason,/keinen|kein/i);
 f.life.hunger.buyer=70;
 f.market.wallets.buyer.balanceCents=0;
 assert.equal(demand().fundedResidents,0);
 assert.match(demand().reason,/Guthaben/);
 f.market.wallets.buyer.balanceCents=800;
 f.residents[0].localTile={x:38,y:5};
 assert.equal(demand().reachableBuyers,0);
 assert.match(demand().reason,/Kaufweg/);
 assert.equal(f.submitted.length,0,'projections never submit an action');
});


test('a funded buyer travels to the counter while the confirmed seller is still approaching',()=>{
 const f=fixture();
 f.stall.shift={personId:'seller',acceptedAt:590,openedAt:null};
 f.residents[1].localTile={...f.points.seller};
 dispatchLocalMarket(f.world,f.layout,{allowNewShifts:false});
 assert.deepEqual(f.submitted,[
  {type:'MARKET_START_SHIFT',stallId:f.building.id,actorId:'seller'},
  {type:'MOVE_LOCAL',x:f.points.counter.x,y:f.points.counter.y,actorId:'buyer'}
 ]);
 assert.deepEqual(f.market.recentSales,[],'approaching is not an actual sale');
 f.stall.shift.openedAt=600;
 f.residents[0].localTile={...f.points.counter};
 f.submitted.length=0;
 dispatchLocalMarket(f.world,f.layout,{allowNewShifts:false});
 assert.deepEqual(f.submitted,[
  {type:'MARKET_BUY',stallId:f.building.id,food:'bread',actorId:'buyer'}
 ]);
});

test('an imminent basic need prevents accepting an optional sales shift',()=>{
 const f=fixture();
 // A worker needs time to serve the actual funded buyer, not an entire
 // 90-minute shift; an urgent need still stops any new assignment.
 f.life.hunger.seller=71;
 assert.deepEqual(listMarketVolunteerChoices(f.world,f.layout).map(c=>c.personId),['seller']);
 f.life.hunger.seller=74;
 assert.deepEqual(listMarketVolunteerChoices(f.world,f.layout).map(c=>c.personId),['seller'],
  'a short feasible encounter must not be excluded by the 90-minute maximum');
 f.life.hunger.seller=77;
 assert.deepEqual(listMarketVolunteerChoices(f.world,f.layout),[],
  'do not accept a volunteer who will likely need food during the encounter');
 f.life.hunger.seller=35;
 f.world.careState().needs.seller.bladder=73;
 assert.deepEqual(listMarketVolunteerChoices(f.world,f.layout),[]);
 f.world.careState().needs.seller.bladder=20;
 f.world.careState().needs.seller.hygiene=43;
 assert.deepEqual(listMarketVolunteerChoices(f.world,f.layout),[]);
 f.world.careState().needs.seller.hygiene=90;
 assert.deepEqual(listMarketVolunteerChoices(f.world,f.layout).map(c=>c.personId),['seller']);
});


test('market diagnostics distinguish a reserved customer route from a blocked counter',()=>{
 const f=fixture();
 f.stall.shift={personId:'seller',acceptedAt:590,openedAt:null};
 f.residents[0].localGoal={...f.points.counter};
 let demand=projectLocalMarket(f.world,f.market,f.layout).stands[0].demand;
 assert.equal(demand.travelingBuyers,1);
 assert.equal(demand.reachableBuyers,0);
 assert.match(demand.reason,/Weg zur Theke/);
 f.residents[0].localGoal=null;
 f.residents[0].localTile={...f.points.counter};
 demand=projectLocalMarket(f.world,f.market,f.layout).stands[0].demand;
 assert.equal(demand.waitingBuyers,1);
 assert.match(demand.reason,/wartet an der Theke/);
});


test('an unfunded customer does not trigger route searches, and an apple-only balance still enables buying',()=>{
 const f=fixture();
 f.market.wallets.buyer.balanceCents=0;
 const noRoute={...f.layout,get obstacles(){throw new Error('UNFUNDED_BUYER_ROUTE_NOT_REQUIRED')}};
 assert.deepEqual(listMarketVolunteerChoices(f.world,noRoute),[]);
 f.market.wallets.buyer.balanceCents=120;
 assert.deepEqual(listMarketVolunteerChoices(f.world,f.layout).map(x=>x.personId),['seller']);
 f.stall.shift={personId:'seller',acceptedAt:590,openedAt:595};
 f.residents[1].localTile={...f.points.seller};
 dispatchLocalMarket(f.world,f.layout,{allowNewShifts:false});
 assert.deepEqual(f.submitted,[{type:'MOVE_LOCAL',x:f.points.counter.x,y:f.points.counter.y,actorId:'buyer'}]);
 f.residents[0].localTile={...f.points.counter};
 f.submitted.length=0;
 dispatchLocalMarket(f.world,f.layout,{allowNewShifts:false});
 assert.deepEqual(f.submitted,[{type:'MARKET_BUY',stallId:f.building.id,food:'apple',actorId:'buyer'}]);
});


test('market diagnostics do not mistake busy, traveling customers for blocked physical paths',()=>{
 const f=fixture();
 f.residents[0].localGoal={x:22,y:18};
 const demand=projectLocalMarket(f.world,f.market,f.layout).stands[0].demand;
 assert.equal(demand.hungryFundedResidents,1);
 assert.equal(demand.movingHungryResidents,1);
 assert.equal(demand.reachableBuyers,0);
 assert.match(demand.reason,/anderen Wegen unterwegs/);
});

test('a short free walk can inform staffing without advancing or redirecting its buyer',()=>{
 const f=fixture(),buyer=f.residents[0];
 buyer.localGoal={x:44,y:40,blockedSteps:0};
 assert.equal(projectLocalMarket(f.world,f.market,f.layout).stands[0].demand.reachableBuyers,0);
 assert.equal(rankMarketVolunteers(f.world,f.layout)[0]?.personId,'seller');
 f.life.supply.task={actorId:'buyer'};
 assert.deepEqual(rankMarketVolunteers(f.world,f.layout),[],'carriers are excluded from the forecast');
 assert.match(projectLocalMarket(f.world,f.market,f.layout).stands[0].demand.reason,/Tätigkeiten gebunden/);
 f.life.supply.task=null;
 buyer.localGoal.blockedSteps=1;
 assert.deepEqual(rankMarketVolunteers(f.world,f.layout),[],'a blocked goal is not an imminent arrival');
 buyer.localGoal.blockedSteps=0;
 f.world.npc=()=>({personality:()=>({traits:{initiative:5,curiosity:4,quietPreference:0}}),
  submit:({action})=>{
   f.submitted.push(action);
   if(action.type==='MARKET_VOLUNTEER')f.stall.shift={personId:action.actorId,acceptedAt:f.frame.simMinute,openedAt:null};
  }});
 dispatchLocalMarket(f.world,f.layout);
 assert.deepEqual(f.submitted.map(a=>a.type),['MARKET_VOLUNTEER']);
 buyer.localTile={x:buyer.localGoal.x,y:buyer.localGoal.y};
 buyer.localGoal=null;
 dispatchLocalMarket(f.world,f.layout,{allowNewShifts:false});
 assert.ok(f.submitted.some(a=>a.actorId==='buyer'&&a.type==='MOVE_LOCAL'&&
  a.x===f.points.counter.x&&a.y===f.points.counter.y));
 assert.deepEqual(f.market.recentSales,[]);
});

test('a normal autonomous tick volunteers an eligible seller and sends a funded buyer toward the counter',()=>{
 const f=fixture();
 const originalNpc=f.world.npc;
 f.world.npc=id=>({
  ...originalNpc(id),
  submit:({action})=>{
   f.submitted.push(action);
   // The fixture models only the accepted shift; stock, money and purchases
   // remain untouched. All actual sale effects belong to the WorldStore.
   if(action.type==='MARKET_VOLUNTEER')
    f.stall.shift={personId:id,acceptedAt:f.frame.simMinute,openedAt:null};
   return {ok:true};
  }
 });
 dispatchLocalMarket(f.world,f.layout);
 assert.deepEqual(f.submitted,[
  {type:'MARKET_VOLUNTEER',stallId:f.building.id,actorId:'seller'},
  {type:'MOVE_LOCAL',x:f.points.counter.x,y:f.points.counter.y,actorId:'buyer'}
 ]);
 assert.deepEqual(f.market.recentSales,[],'the shift and travel create no fake sale');
});


test('a single voluntary-task arbiter considers a real market opportunity before assigning garden or paid work',()=>{
 const f=fixture(),before=JSON.stringify(f.market);
 const candidate=rankMarketVolunteers(f.world,f.layout);
 assert.equal(candidate.length,1);
 assert.equal(candidate[0].personId,'seller');
 assert.equal(candidate[0].customerHunger,70);
 assert.deepEqual(chooseNewTask(f.world,f.layout),{
  kind:'MARKET',personId:'seller',reason:'FUNDED_CUSTOMER_NEAR_MARKET'
 });
 assert.equal(chooseNewTask(f.world,f.layout,{allowMarket:false}),null);
 assert.equal(JSON.stringify(f.market),before,'task selection is strictly read-only');
});

test('a live policy dispatch executes only the seller picked by the shared arbiter',()=>{
 const f=fixture();
 const decision=chooseNewTask(f.world,f.layout);
 f.world.npc=id=>({personality:()=>({traits:{initiative:5,curiosity:4,quietPreference:0}}),
  submit:({action})=>{
   f.submitted.push(action);
   if(action.type==='MARKET_VOLUNTEER')f.stall.shift={personId:id,acceptedAt:f.frame.simMinute,openedAt:null};
   return {ok:true};
  }});
 dispatchLocalMarket(f.world,f.layout,{allowNewShifts:decision?.kind==='MARKET',preferredSellerId:decision?.personId});
 assert.deepEqual(f.submitted.map(x=>x.type),['MARKET_VOLUNTEER','MOVE_LOCAL']);
 assert.deepEqual(f.market.recentSales,[], 'the policy may not synthesize sales');
});

test('an ongoing sales shift ends through a domain action when hunger becomes urgent',()=>{
 const f=fixture();
 f.stall.shift={personId:'seller',acceptedAt:590,openedAt:595};
 f.residents[1].localTile={...f.points.seller};
 f.life.hunger.seller=78;
 dispatchLocalMarket(f.world,f.layout,{allowNewShifts:false});
 assert.deepEqual(f.submitted[0],{type:'MARKET_END_SHIFT',stallId:f.building.id,actorId:'seller'});
 assert.deepEqual(f.market.recentSales,[]);
});

test('short encounters still respect forecast toilet and hygiene needs',()=>{
 const f=fixture();
 f.world.careState().needs.seller.bladder=82;
 assert.deepEqual(listMarketVolunteerChoices(f.world,f.layout),[]);
 f.world.careState().needs.seller.bladder=20;
 f.world.careState().needs.seller.hygiene=45;
 assert.deepEqual(listMarketVolunteerChoices(f.world,f.layout),[]);
});


test('market staffing diagnosis separates missing buyers, protected rest, and voluntary staff',()=>{
 const f=fixture();
 const staffing=()=>projectLocalMarket(f.world,f.market,f.layout).stands[0].demand.staffing;
 assert.equal(staffing().status,'VOLUNTEER_POSSIBLE');
 assert.equal(staffing().possibleStaff,1);
 assert.equal(staffing().willingStaff,1);
 f.life.hunger.buyer=55;
 assert.equal(staffing().status,'NO_BUYER_READY');
 f.life.hunger.buyer=70;
 f.residents[1].localGoal={x:40,y:30};
 assert.equal(staffing().status,'ACTIVE_ROUTE_OR_TASK');
 f.residents[1].localGoal=null;
 f.world.constructionWorkerBlock=id=>id==='seller'?'REST':null;
 assert.equal(staffing().status,'REST_OR_RECOVERY');
 assert.deepEqual(f.submitted,[],'a diagnosis is not a world action');
});


test('market dispatch uses the same opt-in learning gate, only at the counter',()=>{
 const f=fixture(),[buyer,seller]=f.residents;
 f.stall.shift={personId:seller.id,acceptedAt:590,openedAt:594};
 seller.localTile={...f.points.seller};
 buyer.localTile={...f.points.counter};buyer.contextId='park';
 f.life.history=[{id:'food-one',actorId:buyer.id,kind:'EAT',food:'apple',minute:520,hungerAfter:55},
  {id:'food-two',actorId:buyer.id,kind:'EAT',food:'apple',minute:565,hungerAfter:55}];
 const buy=options=>{
  f.submitted.length=0;
  dispatchLocalMarket(f.world,f.layout,{allowNewShifts:false,...options});
  return f.submitted.find(a=>a.type==='MARKET_BUY')?.food;
 };
 assert.equal(buy({}),'bread');
 assert.equal(buy({experienceLearning:false}),'bread');
 assert.equal(buy({experienceLearning:true}),'apple');
 f.life.hunger.buyer=80;assert.equal(buy({experienceLearning:true}),'bread');
 f.life.hunger.buyer=70;f.stall.stock.apple=0;assert.equal(buy({experienceLearning:true}),'bread');
 f.stall.stock.apple=4;f.market.wallets.buyer.balanceCents=0;assert.equal(buy({experienceLearning:true}),undefined);
 assert.throws(()=>buy({experienceLearning:'yes'}),/INVALID_MEAL_LEARNING_MODE/);
 assert.throws(()=>projectMarketPurchase(f.world,f.layout,buyer.id,f.life,{experienceLearning:1}),/INVALID_MEAL_LEARNING_MODE/);
});


test('market routes bind seller and buyer to real market stations, not arbitrary tiles',()=>{
 const f=fixture(),[buyer,seller]=f.residents;
 const market=createMarketPort(f.world),needs=createFoodNeedsPort(f.world);
 const move=(port,actor,t)=>port.npc(actor).submit({expectedVersion:f.frame.worldVersion,idempotencyKey:'purpose-market-test-123',action:{actorId:actor,type:'MOVE_LOCAL',...t}});
 const invalid={code:'OPERATIONAL_COMMAND_INVALID'};
 assert.throws(()=>move(market,'buyer',f.points.counter),invalid,'without an accepted shift no purchase route');
 f.stall.shift={personId:'seller',acceptedAt:590,openedAt:null};
 assert.equal(move(market,'seller',f.points.seller).ok,true);
 assert.equal(move(market,'buyer',f.points.counter).ok,true);
 assert.equal(move(needs,'buyer',f.points.counter).ok,true);
 assert.throws(()=>move(market,'seller',f.points.counter),invalid);
 assert.throws(()=>move(needs,'seller',f.points.seller),invalid);
 assert.throws(()=>move(market,'buyer',{x:20,y:9}),invalid);
 f.market.wallets.buyer.balanceCents=0;
 assert.throws(()=>move(needs,'buyer',f.points.counter),invalid);
 assert.equal(f.submitted.length,3);
});
