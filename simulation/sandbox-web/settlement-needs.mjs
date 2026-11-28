import {COTTAGE_BLUEPRINT_ID,MARKET_BLUEPRINT_ID,WORKSHOP_BLUEPRINT_ID,PUBLIC_SPACE_BLUEPRINT_IDS,CONSTRUCTION_BLUEPRINTS,blueprintById,YARD_SHED_BLUEPRINT_V1} from '../dist/core/construction-catalog.js';
import {constructionProjects} from '../dist/core/domain-construction.js';

/** Eligible public lots are derived from completed structures and surveyed
 * geometry; no planned artwork is treated as an occupied or owned lot. */
export function civicSpaceParcels(construction,citySurveys){
 const buildings=Object.values(construction?.structures??{});
 const inside=(foot,p)=>foot&&foot.x>=p.x&&foot.y>=p.y&&foot.x+foot.w<=p.x+p.w&&foot.y+foot.h<=p.y+p.h;
 const result=[];
 for(const d of Object.values(citySurveys?.districts??{})){
  if(d.status!=='SURVEY_ONLY'||d.landRights!=='UNASSIGNED'||d.buildings!=='NOT_BUILT')continue;
  const active=buildings.some(b=>!PUBLIC_SPACE_BLUEPRINT_IDS.includes(b.blueprintId)&&
   d.parcels.some(p=>p.type==='building'&&inside(b.footprint,p)));
  if(!active)continue;
  for(const p of d.parcels){
   if(p.type!=='park'||!CONSTRUCTION_BLUEPRINTS.some(r=>r.kind==='PUBLIC_SPACE'&&p.w>=r.w+2&&p.h>=r.h+2))continue;
   if(buildings.some(b=>PUBLIC_SPACE_BLUEPRINT_IDS.includes(b.blueprintId)&&inside(b.footprint,p)))continue;
   result.push({districtId:d.districtId,parcelId:p.id});
  }
 }
 return result.sort((a,b)=>a.districtId.localeCompare(b.districtId)||a.parcelId.localeCompare(b.parcelId));
}
export function civicSpaceDistricts(construction,citySurveys){
 return [...new Set(civicSpaceParcels(construction,citySurveys).map(p=>p.districtId))];
}
// Legacy public-space eligibility name remains a read-only alias.
export const civicSeatingDistricts=civicSpaceDistricts;

/** Stable, resident-specific choice between designs; never grants construction rights.
 * Civic alternatives occupy the same priority slots, so a personal taste
 * cannot reorder food, shelter or another materially more urgent need. */
export function rankCivicAlternatives(needs,traits={},construction=null){
 const quiet=Math.max(0,Math.min(10,Number(traits.quietPreference)||0));
 const curiosity=Math.max(0,Math.min(10,Number(traits.curiosity)||0));
 const civic=needs.filter(n=>blueprintById(n.blueprintId)?.kind==='PUBLIC_SPACE');
 // Existing civic architecture adds a bounded novelty incentive. A persistent
 // community should not automatically clone the leader's favorite in every park.
 const existing=Object.values(construction?.structures??{}).filter(b=>PUBLIC_SPACE_BLUEPRINT_IDS.includes(b.blueprintId));
 const count=id=>existing.filter(b=>b.blueprintId===id).length;
 civic.sort((a,b)=>{
  const fit=n=>(blueprintById(n.blueprintId)?.civicStyle==='SHELTER'?quiet+curiosity*.15:10-quiet)-12*count(n.blueprintId);
  return fit(b)-fit(a)||a.blueprintId.localeCompare(b.blueprintId);
 });
 let next=0;return needs.map(n=>blueprintById(n.blueprintId)?.kind==='PUBLIC_SPACE'?civic[next++]:n);
}

export function constructionNeeds(property,livelihood,construction,minute,life=null,housingNeeded=false,citySurveys=null){
 const buildings=Object.values(construction?.structures??{});
 const communalItems=Object.values(property?.items??{}).filter(item=>
  item.access!=='OWNER_ONLY'&&(item.location.kind==='CARRIED'||
   item.location.kind==='STORAGE'&&item.location.id==='house-cabinet'));
 const needs=[];
 // Civic need is tied to the same surveyed district as real completed work.
 const civicDistricts=civicSpaceDistricts(construction,citySurveys);
 if(civicDistricts.length){
  for(const recipe of CONSTRUCTION_BLUEPRINTS.filter(r=>r.kind==='PUBLIC_SPACE'))
   needs.push({blueprintId:recipe.id,score:52,
    label:`Ein bebauter Stadtteil könnte ${recipe.label.toLowerCase()} gebrauchen`});
 }
 if(housingNeeded)needs.push({blueprintId:COTTAGE_BLUEPRINT_ID,score:90,label:'Unterstützter Zuzug wartet auf ein freies Bett'});
 const additionalStorage=Object.values(property?.storages??{}).some(storage=>storage.kind==='SHED'&&storage.ownerKind==='COMMUNITY');
 if(!additionalStorage&&communalItems.length>=3)needs.push({blueprintId:YARD_SHED_BLUEPRINT_V1.id,score:communalItems.length*12,
  label:`${communalItems.length} gemeinsam genutzte Gegenstände im Haushaltsschrank oder in Benutzung`});
 const workshops=buildings.filter(b=>b.blueprintId===WORKSHOP_BLUEPRINT_ID).length;
 if(livelihood&&workshops===0){
  const recent=livelihood.completed.filter(job=>job.completedAt>=minute-1440);
  const overhead=recent.reduce((total,job)=>total+job.completedAt-job.acceptedAt-job.creditedMinutes,0);
  const outstanding=livelihood.availableOffers+(livelihood.active?1:0);
  if(recent.length>=2&&(overhead>=40||outstanding>=2))needs.push({
   blueprintId:WORKSHOP_BLUEPRINT_ID,score:25+Math.min(25,Math.floor(overhead/4))+4*outstanding,
   label:`${recent.length} erledigte Aufträge, ${outstanding} offen und ${overhead} Minuten außerhalb bestätigter Arbeit`
  });
 }
 if(life?.supply&&!buildings.some(building=>blueprintById(building.blueprintId)?.services.some(service=>service.kind==='FOOD_RETAIL'))){
  let pickup=null,deliveries=0,minutes=0;
  for(const receipt of life.supply.history){
   if(receipt.kind==='PICKED_UP')pickup=receipt;
   else if(receipt.kind==='DELIVERED'){
    if(pickup&&pickup.food===receipt.food&&pickup.actorId===receipt.actorId&&
       receipt.minute>=minute-1440&&!receipt.marketId){
     deliveries++;minutes+=receipt.minute-pickup.minute;
    }
    pickup=null;
   }
  }
  if(deliveries>=2&&minutes>=60)needs.push({blueprintId:MARKET_BLUEPRINT_ID,score:29+Math.min(36,Math.floor(minutes/4)),
   label:`${deliveries} Wege vom Hofdepot zur Küche in den letzten 24 Stunden · ${minutes} Minuten zwischen Abholung und Abgabe`});
 }
 return needs.sort((a,b)=>b.score-a.score||a.blueprintId.localeCompare(b.blueprintId));
}

export function constructionExperience(construction){
 const byResident=new Map();
 for(const project of constructionProjects(construction)){
  for(const [id,minutes] of Object.entries(project.crew??{})){
   if(!minutes)continue;
   const experience=byResident.get(id)??{personId:id,minutes:0,buildingsFinished:0};
   experience.minutes+=minutes;
   if(project.status==='COMPLETED')experience.buildingsFinished++;
   byResident.set(id,experience);
  }
 }
 return [...byResident.values()].sort((a,b)=>a.personId.localeCompare(b.personId));
}
