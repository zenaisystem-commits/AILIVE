/** Deterministic, zero-LLM light-contact identity.
 * Historic contract: numeric tendencies first; three readable sentences summarize
 * essence, social behavior, motive, weakness, contradiction and growth potential.
 * This is a fictional initial bias, NOT an inferred private biography or fact.
 */
export type ContactTrait='sociability'|'initiative'|'spontaneity'|'adventure'|'reliability'|'trust'|'conflictResponse'|'sensitivity';
export interface ContactBlueprint {
  schemaVersion:1;generatorVersion:1|2;
  traits:Record<ContactTrait,number>;
  facets:{essence:string;social:string;drive:string;weakness:string;contradiction:string;growth:string};
  summary:string[];
}
const fold=(seed:number,text:string)=>{
  let h=(2166136261^seed)>>>0;
  for(let i=0;i<text.length;i++)h=Math.imul(h^text.charCodeAt(i),16777619)>>>0;
  return h;
};
const pick=(x:number,options:readonly string[])=>options[x%options.length];
export function generateContactBlueprint(seed:number,id:string,authorSentences:string[]=[],generatorVersion:1|2=1):ContactBlueprint {
  let x=fold(seed,id);
  const rand=()=>{x=(Math.imul(x,1664525)+1013904223)>>>0;return x>>>8;};
  // Preserve V1 allocations on replay. V2 allocates independent dimensions.
  const traits={} as Record<ContactTrait,number>;
  if(generatorVersion===2){
    for(const k of ['sociability','initiative','spontaneity','adventure','reliability','trust','conflictResponse','sensitivity'] as ContactTrait[])traits[k]=rand()%11;
  }else for(const [a,b] of [['sociability','sensitivity'],['initiative','trust'],['spontaneity','reliability'],['adventure','conflictResponse']] as [ContactTrait,ContactTrait][]){
    const first=2+rand()%9;traits[a]=first;traits[b]=Math.max(0,Math.min(10,12-first));
  }
  // Only narrow, explicit lexical hints from an AUTHOR's own fictional sketch.
  // Unrecognized sentences remain descriptive; never create world history.
  const text=authorSentences.join(' ').toLowerCase();
  if(/\b(zurückhaltend|schüchtern|introvertiert)\b/u.test(text))traits.sociability=Math.min(traits.sociability,3);
  else if(/\b(gesellig|kontaktfreudig|extrovertiert)\b/u.test(text))traits.sociability=Math.max(traits.sociability,8);
  if(/\b(verlässlich|zuverlässig|pünktlich)\b/u.test(text))traits.reliability=Math.max(traits.reliability,8);
  if(/\b(spontan|impulsiv)\b/u.test(text))traits.spontaneity=Math.max(traits.spontaneity,7);
  // V2 has a shared initial allocation cap, never fixed opposing pairs.
  // Author hints are preserved; reduce only unhinted dimensions if necessary.
  if(generatorVersion===2){
    const adjustable:ContactTrait[]=['adventure','sensitivity','trust','conflictResponse','initiative'];
    while(Object.values(traits).reduce((a,b)=>a+b,0)>64){
      const k=adjustable.slice().sort((a,b)=>traits[b]-traits[a]||adjustable.indexOf(a)-adjustable.indexOf(b))[0];
      traits[k]--;
    }
  }
  const facets={
    essence:pick(rand(),['Beobachtet sorgfältig','Denkt praktisch','Hat viele Ideen','Sucht klare Strukturen']),
    social:traits.sociability>=7?'Sucht gern Kontakt':traits.sociability<=3?'Braucht Zeit, um aufzutauen':'Ist mit Menschen selektiv',
    drive:traits.adventure>=6?'Ist neugierig auf Unbekanntes':'Schätzt vertraute Dinge',
    weakness:traits.sensitivity>=6?'Ist empfindlich bei Zurückweisung':'Zeigt Gefühle nicht immer offen',
    contradiction:traits.spontaneity>=7&&traits.reliability<=5?'Kann spontan wirken, ist aber nicht immer verbindlich':
      traits.sociability>=7&&traits.sensitivity>=6?'Ist offen, braucht aber nach viel Nähe Ruhe':'Hat widersprüchliche Bedürfnisse nach Nähe und Freiraum',
    growth:traits.trust<5?'Kann mit guten Erfahrungen langsam Vertrauen entwickeln':'Kann lernen, Grenzen klarer zu setzen'
  };
  return {schemaVersion:1,generatorVersion,traits,facets,
    summary:[`${facets.essence}. ${facets.social}.`,`${facets.drive}. ${facets.weakness}.`,`${facets.contradiction}. ${facets.growth}.`]};
}
export function initialContactReaction(blueprint:ContactBlueprint,actorId:string,sourceSeed:number,meetingOrdinal:number):'POSITIVE'|'NEUTRAL'|'NEGATIVE'{
  const jitter=fold(sourceSeed,`${actorId}:${meetingOrdinal}`)%9-4;
  const raw=blueprint.traits.trust+blueprint.traits.sociability-
    blueprint.traits.conflictResponse+jitter;
  return raw>=12?'POSITIVE':raw<=4?'NEGATIVE':'NEUTRAL';
}
export function validateContactBlueprint(b:ContactBlueprint):boolean {
  const keys=['sociability','initiative','spontaneity','adventure','reliability','trust','conflictResponse','sensitivity'];
  return b?.schemaVersion===1&&[1,2].includes(b.generatorVersion)&&b.traits!==null&&
    JSON.stringify(Object.keys(b.traits).sort())===JSON.stringify(keys.sort())&&
    Object.values(b.traits).every(v=>Number.isSafeInteger(v)&&v>=0&&v<=10)&&
    (b.generatorVersion===1||Object.values(b.traits).reduce((a,b)=>a+b,0)<=64)&&
    b.facets&&['essence','social','drive','weakness','contradiction','growth'].every(k=>
      typeof b.facets[k as keyof typeof b.facets]==='string'&&b.facets[k as keyof typeof b.facets].length>=5)&&
    b.summary.length===3&&b.summary.every(s=>typeof s==='string'&&s.length>15&&s.length<300);
}
