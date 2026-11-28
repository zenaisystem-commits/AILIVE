import {clone} from '../core/canonical.js';
import {validateSeed} from '../core/seed.js';
import type {Seed,Person,Location,Group,Relationship,Obligation} from '../core/types.js';
import {generatePortablePersonalities,validatePortableTags} from '../core/portable-personality.js';
import type {PortableTraitOverrides} from '../core/portable-personality.js';
import type {VenueCapability,VenueDefinitionV1} from '../core/venue-capabilities.js';

/** Portable v2 fixture: not a second simulation engine or a new event ruleset. */
export interface PortableNpcInput {
  id:string; name:string; job?:string; homeId?:string; workId?:string;
  goals?:string[]; tension?:string; interests?:string[]; traits?:PortableTraitOverrides;
}
export interface PortablePlaceInput {
  id:string; name:string; connectedPlaceIds?:string[];
  /** Arbitrary setting vocabulary: e.g. "crafting", "metal", "guild", "nature". */
  tags?:string[];
  /** Behaviors arise from declared capabilities, not from the location name/ID. */
  capabilities?:VenueCapability[];
  opensAt?:number; closesAt?:number;
}
export interface PortableWorldInput {
  worldId:string; simMinute?:number; observerId?:string; personalitySeed?:number;
  /** New worlds learn by default. False creates the earlier static M1b profile. */
  adaptiveMemory?:boolean;
  npcs:PortableNpcInput[]; places:PortablePlaceInput[];
  groups?:Group[]; relationships?:Relationship[];
  obligations?:Obligation[];
}
/**
 * Caller supplies actual geography, characters and ties: no Berlin-specific content.
 * A silent, host-owned observer preserves PLAYER consent boundaries of ruleset v1.
 * Portable v2 deliberately does not activate legacy fixture-specific personalities.
 */
export function createPortableSeedV2(input:PortableWorldInput):Seed {
  if(!input || !Array.isArray(input.npcs) || !Array.isArray(input.places) || !input.places.length) {
    throw new TypeError('Portable world requires NPCs and locations');
  }
  if(input.adaptiveMemory!==undefined&&typeof input.adaptiveMemory!=='boolean')throw new TypeError('adaptiveMemory must be boolean');
  const places:Location[]=input.places.map(p=>({id:p.id,name:p.name,connections:[...(p.connectedPlaceIds??[])]}));
  const base=places[0].id,observerId=input.observerId??'observer';
  const portablePlaceTags=Object.fromEntries(input.places.map(p=>[p.id,validatePortableTags(p.tags??[],`place ${p.id}`)]));
  // No default venue. An unnamed location is NOT automatically a social venue.
  const declaredVenues:VenueDefinitionV1[]=input.places.filter(p=>p.capabilities!==undefined).map(p=>({
    locationId:p.id,capabilities:[...p.capabilities!].sort(),opensAt:p.opensAt??0,closesAt:p.closesAt??1439
  }));
  const people:Person[]=input.npcs.map(p=>({id:p.id,name:p.name,kind:'NPC',job:p.job??'Freie Tätigkeit',
    homeId:p.homeId??base,workId:p.workId??base,goals:p.goals??['Alltag gestalten','Soziale Kontakte pflegen'],
    tension:p.tension??'Eigene Wünsche und Verpflichtungen',detail:'FOCUS'}));
  people.push({id:observerId,name:'Fiktiver Beobachter',kind:'PLAYER',job:'Observer',homeId:base,workId:base,
    goals:['Welt beobachten','Autonomie der NPCs respektieren'],tension:'Keine angenommene Biografie',detail:'PLAYER'});
  const seed:Seed={schemaVersion:2,rulesetVersion:1,worldId:input.worldId,confirmedByUser:true,
    simMinute:input.simMinute??0,protagonistId:observerId,
    forbiddenPlayerHistory:['FAMILY','ROMANCE','PARENTHOOD'],
    people,locations:places,groups:clone(input.groups??[]),relationships:clone(input.relationships??[]),
    obligations:clone(input.obligations??[]),sources:[],claims:[],
    portablePersonalities:generatePortablePersonalities(input.npcs,input.personalitySeed??509),
    ...(input.adaptiveMemory===false?{}:{portableMemory:{schemaVersion:1 as const,ruleVersion:1 as const}}),
    portablePlaceTags,
    ...(declaredVenues.length?{portableVenues:declaredVenues}:{})};
  validateSeed(seed);
  return seed;
}
