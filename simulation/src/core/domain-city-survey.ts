/** Canonical survey registry. A survey is NOT zoning, property, consent or construction. */
import type {DomainStateV2} from './domain-v2.js';
import type {Change} from './types.js';
import {WorldError} from './types.js';
import {clone} from './canonical.js';

export type SurveyUse='building'|'garden'|'park';
export interface SurveyParcel {id:string;type:SurveyUse;x:number;y:number;w:number;h:number;}
export interface CitySurvey {districtId:string;designHash:string;bounds:{x:number;y:number;w:number;h:number};parcels:SurveyParcel[];
 status:'SURVEY_ONLY';landRights:'UNASSIGNED';approval:'NOT_REQUESTED';buildings:'NOT_BUILT';}
export interface CitySurveyLedger {schemaVersion:1;districts:Record<string,CitySurvey>;}
export interface CitySurveyAction {type:'CITY_SURVEY';actorId:'world';districtId:string;designHash:string;
 bounds:CitySurvey['bounds'];parcels:SurveyParcel[];}
const deny=():never=>{throw new WorldError('CITY_SURVEY_INVALID','Invalid, overlapping or unauthorized city survey');};
const int=(v:unknown,min:number,max:number)=>Number.isSafeInteger(v)&&Number(v)>=min&&Number(v)<=max;
const keys=(v:unknown,expected:string[])=>!!v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).sort().join('|')===expected.sort().join('|');
const identifier=(v:unknown)=>typeof v==='string'&&/^[a-z][a-z0-9-]{0,63}$/.test(v);
const overlaps=(a:{x:number;y:number;w:number;h:number},b:{x:number;y:number;w:number;h:number})=>a.x<b.x+b.w&&b.x<a.x+a.w&&a.y<b.y+b.h&&b.y<a.y+a.h;
const inBounds=(small:{x:number;y:number;w:number;h:number},big:{x:number;y:number;w:number;h:number})=>
 small.x>=big.x&&small.y>=big.y&&small.x+small.w<=big.x+big.w&&small.y+small.h<=big.y+big.h;
function validateGeometry(s:DomainStateV2,d:CitySurvey,checkingLedger=false):void{
 const cfg=s.localSpace?.config;
 if(!cfg||cfg.schemaVersion<4)throw new WorldError('CITY_SURVEY_INVALID','No supported local world');
 if(!keys(d,['districtId','designHash','bounds','parcels','status','landRights','approval','buildings'])||
  !identifier(d.districtId)||typeof d.designHash!=='string'||!/^[a-f0-9]{24}$/.test(d.designHash)||
  d.status!=='SURVEY_ONLY'||d.landRights!=='UNASSIGNED'||d.approval!=='NOT_REQUESTED'||d.buildings!=='NOT_BUILT'||
  !keys(d.bounds,['x','y','w','h'])||!int(d.bounds.x,0,cfg.width-1)||!int(d.bounds.y,0,cfg.height-1)||
  !int(d.bounds.w,1,96)||!int(d.bounds.h,1,96)||!inBounds(d.bounds,{x:0,y:0,w:cfg.width,h:cfg.height})||
  !Array.isArray(d.parcels)||d.parcels.length<1||d.parcels.length>64)deny();
 const seen=new Set<string>();
 for(const p of d.parcels){
  if(!keys(p,['id','type','x','y','w','h'])||!identifier(p.id)||seen.has(p.id)||
   !['building','garden','park'].includes(p.type)||!int(p.x,0,cfg.width-1)||!int(p.y,0,cfg.height-1)||
   !int(p.w,1,96)||!int(p.h,1,96)||!inBounds(p,d.bounds))deny();
  seen.add(p.id);
 }
 for(let i=0;i<d.parcels.length;i++)for(let j=0;j<i;j++)if(overlaps(d.parcels[i],d.parcels[j]))deny();
 // All proposed LOT tiles must exist as public-area spatial context. A survey
 // cannot silently re-label rooms or another district. Boundary walls may
 // exist outside the individual lots and remain protected.
 for(const p of d.parcels)if(!cfg.zones.some(z=>z.contextId==='park'&&inBounds(p,z)))deny();
 if(!checkingLedger&&s.citySurveys?.districts[d.districtId])deny();
 for(const prior of Object.values(s.citySurveys?.districts??{})){
  if((!checkingLedger||prior!==d)&&overlaps(prior.bounds,d.bounds))deny();
 }
}
export function prepareCitySurvey(s:DomainStateV2,a:CitySurveyAction):Change{
 if(!keys(a,['type','actorId','districtId','designHash','bounds','parcels'])||a.type!=='CITY_SURVEY'||a.actorId!=='world')deny();
 const district:CitySurvey={districtId:a.districtId,designHash:a.designHash,bounds:clone(a.bounds),parcels:clone(a.parcels),
  status:'SURVEY_ONLY',landRights:'UNASSIGNED',approval:'NOT_REQUESTED',buildings:'NOT_BUILT'};
 validateGeometry(s,district);
 if(Object.keys(s.citySurveys?.districts??{}).length>=24)deny();
 return {type:'CityDistrictSurveyedV1',actorId:null,affectedIds:[],visibility:'INTERNAL',payload:{district}};
}
export function applyCitySurvey(s:DomainStateV2,district:CitySurvey):void{
 if(!s.citySurveys)s.citySurveys={schemaVersion:1,districts:{}};
 s.citySurveys.districts[district.districtId]=clone(district);
}
export function validateCitySurveys(s:DomainStateV2):void{
 if(!s.citySurveys)return;
 if(!keys(s.citySurveys,['schemaVersion','districts'])||s.citySurveys.schemaVersion!==1||
  !s.citySurveys.districts||typeof s.citySurveys.districts!=='object'||Array.isArray(s.citySurveys.districts)||
  Object.keys(s.citySurveys.districts).length>24)deny();
 const entries=Object.entries(s.citySurveys.districts);
 for(const [id,d] of entries){if(id!==d.districtId)deny();validateGeometry(s,d,true);}
 for(let i=0;i<entries.length;i++)for(let j=0;j<i;j++)if(overlaps(entries[i][1].bounds,entries[j][1].bounds))deny();
}
