/**
 * M1b.1: place-agnostic, deterministic initial personality for portable worlds.
 * This is a fictional trait allocation, not a biography or an inferred fact.
 * Legacy CharacterFoundation V1 is intentionally left untouched.
 */
import type {Person, WorldState} from './types.js';
import {WorldError} from './types.js';
import {canonical,clone} from './canonical.js';
import type {Trait} from './personality.js';

export const PORTABLE_TRAITS = Object.freeze([
  'initiative','disclosure','curiosity','persistence','quietPreference','uncertaintyTolerance'
] as const);
export type PortableTrait = typeof PORTABLE_TRAITS[number];
export type PortableTraitOverrides = Partial<Record<PortableTrait,number>>;
export interface PortablePersonalityInput {
  id:string;
  interests?:string[];
  traits?:PortableTraitOverrides;
}
export interface PortablePersonalityProfile {
  personId:string;
  traits:Record<PortableTrait,number>;
  /** Author-defined tags; no built-in profession, hobby, venue or culture vocabulary. */
  interests:string[];
}
export interface PortablePersonalityFoundation {
  schemaVersion:1;
  generatorVersion:1;
  generationSeed:number;
  profiles:PortablePersonalityProfile[];
}
function fail(detail:string):never {throw new WorldError('INVALID_CHARACTER',detail);}
export function validatePortableTags(input:unknown,label:string):string[] {
  if(!Array.isArray(input)||input.length>24)fail(`Invalid ${label}`);
  const tags:string[]=[];
  for(const t of input){
    if(typeof t!=='string'||t.length>64||!t.trim()||t!==t.trim()||/[\x00-\x1f\x7f]/u.test(t))fail(`Invalid ${label} tag`);
    tags.push(t);
  }
  if(new Set(tags).size!==tags.length)fail(`Duplicate ${label} tag`);
  return [...tags].sort();
}
function uint32(n:number):boolean{return Number.isSafeInteger(n)&&n>=0&&n<=0xffffffff;}
/** Stable per-person stream; adding another NPC does not reshuffle existing profiles. */
function stream(seed:number,id:string):()=>number {
  let x=(2166136261^seed)>>>0;
  for(let i=0;i<id.length;i++)x=Math.imul(x^id.charCodeAt(i),16777619)>>>0;
  return ()=>x=(Math.imul(x,1664525)+1013904223)>>>0;
}
export function generatePortablePersonalities(npcs:PortablePersonalityInput[],generationSeed=509):PortablePersonalityFoundation {
  return generateProfiles(npcs,generationSeed,2);
}
/** Domain V2 generator: permits a single NPC while preserving the per-ID stream. */
export function generateDomainPersonalities(npcs:PortablePersonalityInput[],generationSeed=509){
  return {...generateProfiles(npcs,generationSeed,1),generatorVersion:2 as const};
}
function generateProfiles(npcs:PortablePersonalityInput[],generationSeed:number,minimum:number):PortablePersonalityFoundation {
  if(!uint32(generationSeed)||!Array.isArray(npcs)||npcs.length<minimum||npcs.length>64)fail('Invalid portable generation input');
  if(new Set(npcs.map(n=>n.id)).size!==npcs.length||npcs.some(n=>!n||typeof n.id!=='string'||!n.id.trim()))fail('Invalid portable NPC IDs');
  const profiles=npcs.slice().sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0).map(n=>{
    const overrides=n.traits??{};
    if(!overrides||typeof overrides!=='object'||Array.isArray(overrides)||
       Object.keys(overrides).some(k=>!PORTABLE_TRAITS.includes(k as PortableTrait)))fail('Unsupported trait dimension');
    const rand=stream(generationSeed,n.id),traits={} as Record<PortableTrait,number>;
    for(const key of PORTABLE_TRAITS){
      const explicit=overrides[key];
      if(explicit!==undefined&&(!Number.isSafeInteger(explicit)||explicit<0||explicit>10))fail(`Invalid ${key} trait`);
      traits[key]=explicit??((rand()>>>8)%11);
    }
    return {personId:n.id,traits,interests:validatePortableTags(n.interests??[],`interests for ${n.id}`)};
  });
  return {schemaVersion:1,generatorVersion:1,generationSeed,profiles};
}
/** Validation is also run when reading/replaying a seed from disk. */
export function validatePortablePersonalities(f:PortablePersonalityFoundation,people:Person[]):void {
  if(!f||f.schemaVersion!==1||f.generatorVersion!==1||!uint32(f.generationSeed)||!Array.isArray(f.profiles))fail('Invalid portable personality foundation');
  const expected=people.filter(p=>p.kind==='NPC').map(p=>p.id).sort();
  if(canonical(f.profiles.map(p=>p?.personId).sort())!==canonical(expected))fail('Missing/duplicate/foreign portable profiles');
  for(const profile of f.profiles){
    if(!profile||canonical(Object.keys(profile).sort())!==canonical(['personId','traits','interests'].sort())||
       !profile.traits||canonical(Object.keys(profile.traits).sort())!==canonical([...PORTABLE_TRAITS].sort()))fail('Invalid portable profile shape');
    if(PORTABLE_TRAITS.some(t=>!Number.isSafeInteger(profile.traits[t])||profile.traits[t]<0||profile.traits[t]>10))fail('Invalid portable trait score');
    if(canonical(profile.interests)!==canonical(validatePortableTags(profile.interests,'interests')))fail('Unsorted interests');
  }
}
/** Host-only private read. Never include this in public world snapshots. */
export function portablePersonalityFor(state:WorldState,personId:string):PortablePersonalityProfile|undefined {
  const p=state.portablePersonalities?.profiles.find(x=>x.personId===personId);
  return p?clone(p):undefined;
}
export function validatePortablePersonalityState(state:WorldState):void {
  if(!state.portablePersonalities)return;
  validatePortablePersonalities(state.portablePersonalities,Object.values(state.people));
  if(!state.portablePlaceTags||Object.keys(state.portablePlaceTags).some(id=>!Object.hasOwn(state.locations,id)))fail('Invalid portable place tag map');
  for(const [id,tags] of Object.entries(state.portablePlaceTags)){
    if(canonical(tags)!==canonical(validatePortableTags(tags,`place ${id}`)))fail('Unsorted place tags');
  }
}
