import test from 'node:test';
import assert from 'node:assert/strict';
import {GROCERY_BLUEPRINT_ID,buildingMarketSite} from '../dist/core/construction-catalog.js';
import {prepareMarketAction,applyMarketEvent,openBuildingMarket,validateLocalMarket,accrueRetailPayroll,retailEmploymentOffers} from '../dist/core/domain-local-market.js';
import {marketPayrollEscrow,marketWalletTotal,retailEmploymentSummary,RETAIL_MAX_PAYROLL_CENTS,RETAIL_WAGE_CENTS_PER_MINUTE} from '../dist/core/local-market-state.js';
import {communityReserve} from '../dist/core/domain-furnishings.js';
const id='laden-osthof',proposalId='employment-fixture';
function fixture(){
 const building={id,blueprintId:GROCERY_BLUEPRINT_ID,footprint:{x:46,y:35,w:7,h:5}},site=buildingMarketSite(building);
 const people=Object.fromEntries(['seller','buyer'].map(x=>[x,{kind:'NPC',contextId:'park'}]));
 const positions={seller:{tile:{x:45,y:35},goal:null,contextId:'park'},buyer:{tile:site.counter,goal:null,contextId:'park'}};
 const s={version:10,simMinute:600,people,scheduler:{agents:Object.fromEntries(Object.keys(people).map(x=>[x,{activity:'WAIT',transit:null}]))},
  localSpace:{positions},construction:{structures:{[id]:building}},household:{balanceCents:10000,pricesCents:{bread:225,apple:120}},
  livelihood:{earnedCents:2400},life:{schemaVersion:2,residents:Object.fromEntries(Object.keys(people).map(x=>[x,{inventory:{bread:0,apple:0},hungerBase:20,atMinute:600}])),supply:{delivered:{bread:4,apple:0},task:null}},
  communityConsent:{proposals:{[proposalId]:{id:proposalId,status:'APPROVED',summary:retailEmploymentSummary(id,0),electorate:Object.keys(people),votes:{seller:'YES',buyer:'YES'}}}}};
 openBuildingMarket(s,building);s.localMarket.stalls[id].stock.bread=4;s.localMarket.stalls[id].received.bread=4;
 s.localMarket.wallets.buyer={balanceCents:800,commissionCents:800,serviceCents:0,spentCents:0,sales:0,purchases:0};
 return {s,site,stall:s.localMarket.stalls[id]};
}
const accept=(actorId='seller')=>({type:'MARKET_ACCEPT_EMPLOYMENT',actorId,stallId:id,proposalId});
function commit(s,a){const event=prepareMarketAction(s,a);applyMarketEvent(s,event.type,event.payload);s.version++;validateLocalMarket(s);return event;}
const total=s=>s.household.balanceCents+marketPayrollEscrow(s.localMarket)+marketWalletTotal(s.localMarket);
function tick(s,minutes=1){const before=structuredClone(s);s.simMinute+=minutes;accrueRetailPayroll(before,s);validateLocalMarket(s);return before;}
const command=(type,actorId='seller')=>({type,actorId,stallId:id});
test('funded paid retail contract: one acceptance, actual attendance, sale bonus, early end/refund and no new money',()=>{
 const {s,site,stall}=fixture(),initial=total(s);assert.equal(retailEmploymentOffers(s)[0].status,'READY');
 const e=commit(s,accept());assert.equal(e.type,'MarketEmploymentAcceptedV1');assert.equal(marketPayrollEscrow(s.localMarket),RETAIL_MAX_PAYROLL_CENTS);
 assert.equal(total(s),initial);assert.equal(retailEmploymentOffers(s)[0].status,'USED');
 assert.throws(()=>prepareMarketAction(s,accept('buyer')),/MARKET_EMPLOYMENT_ALREADY_USED/);
 tick(s,1);assert.equal(stall.employment.paidMinutes,0);assert.equal(s.localMarket.wallets.seller,undefined);
 assert.throws(()=>prepareMarketAction(s,command('MARKET_START_SHIFT')),/MARKET_SHIFT_CANNOT_OPEN/);
 s.localSpace.positions.seller.tile=site.seller;commit(s,command('MARKET_START_SHIFT'));
 const before=tick(s);assert.equal(before.localMarket.stalls[id].employment.paidMinutes,0);
 assert.equal(stall.employment.paidMinutes,1);assert.equal(s.localMarket.wallets.seller.wageCents,15);
 commit(s,{...command('MARKET_BUY','buyer'),food:'bread'});assert.equal(s.localMarket.wallets.seller.serviceCents,25);
 tick(s,3);assert.equal(stall.employment.paidMinutes,1,'no bulk clock jump wages');
 s.localSpace.positions.seller.goal={x:47,y:38};tick(s);assert.equal(stall.employment.paidMinutes,1);
 s.localSpace.positions.seller.goal=null;tick(s);assert.equal(stall.employment.paidMinutes,2);
 assert.equal(total(s),initial);assert.throws(()=>prepareMarketAction(s,command('MARKET_END_SHIFT','buyer')),/MARKET_SHIFT_NOT_OWNED/);
 const end=commit(s,command('MARKET_END_SHIFT'));assert.equal(end.type,'MarketEmploymentEndedV1');assert.equal(end.payload.refundCents,1320);
 assert.equal(stall.shift,null);assert.equal(stall.employment.reservedCents,0);assert.equal(s.localMarket.wallets.seller.balanceCents,55);assert.equal(total(s),initial);
 assert.throws(()=>prepareMarketAction(s,accept()),/MARKET_EMPLOYMENT_ALREADY_USED/);
});
test('retail payroll fails closed for missing consent, incomplete electorate, wrong terms, empty stock and insufficient reserve',()=>{
 const {s,stall}=fixture(),proposal=s.communityConsent.proposals[proposalId];
 for(const status of ['PENDING','REJECTED']){proposal.status=status;assert.throws(()=>prepareMarketAction(s,accept()),/MARKET_EMPLOYMENT_NOT_AUTHORIZED/);}
 proposal.status='APPROVED';proposal.votes.buyer='NO';assert.throws(()=>prepareMarketAction(s,accept()),/MARKET_EMPLOYMENT_NOT_AUTHORIZED/);
 proposal.votes.buyer='YES';proposal.summary=retailEmploymentSummary(id,1);assert.throws(()=>prepareMarketAction(s,accept()),/MARKET_EMPLOYMENT_NOT_AUTHORIZED/);
 proposal.summary=retailEmploymentSummary(id,0);stall.stock.bread=0;assert.throws(()=>prepareMarketAction(s,accept()),/MARKET_SHIFT_UNAVAILABLE/);stall.stock.bread=4;
 s.household.balanceCents=communityReserve(s)+RETAIL_MAX_PAYROLL_CENTS-1;assert.equal(retailEmploymentOffers(s)[0].status,'INSUFFICIENT_FUNDS');
 assert.throws(()=>prepareMarketAction(s,accept()),/MARKET_PAYROLL_FUNDS/);
});
test('wage cap, no work during hunger or other activity, and a new day requires fresh consent',()=>{
 const {s,site,stall}=fixture();commit(s,accept());s.localSpace.positions.seller.tile=site.seller;commit(s,command('MARKET_START_SHIFT'));
 s.life.residents.seller.hungerBase=90;tick(s);assert.equal(stall.employment.paidMinutes,0);s.life.residents.seller.hungerBase=20;
 for(let i=0;i<100;i++)tick(s);
 assert.equal(stall.employment.paidMinutes,89);assert.equal(s.localMarket.wallets.seller.wageCents,89*RETAIL_WAGE_CENTS_PER_MINUTE);
 commit(s,command('MARKET_END_SHIFT'));s.simMinute=1440;assert.throws(()=>prepareMarketAction(s,accept()),/MARKET_EMPLOYMENT_NOT_AUTHORIZED/);
 s.communityConsent.proposals[proposalId].summary=retailEmploymentSummary(id,1);commit(s,accept());assert.equal(stall.employment.totalPaidCents,1335);
 const broken=structuredClone(s);broken.localMarket.wallets.seller.wageCents++;assert.throws(()=>validateLocalMarket(broken),/MARKET_WALLET_INVALID/);
});
