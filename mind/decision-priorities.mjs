/** Read-only, bounded priority projection for ONE resident's existing mind choices.
 * No second planner, no world writes: the host still authorizes every action.
 * Private memory influences only elective ranking, never basic-need safety.
 */
const FOOD_KINDS = new Set(['EAT', 'PANTRY']);
const OPTIONAL_KINDS = new Set(['WORK', 'GARDEN', 'ROAM', 'REST', 'SOCIAL', 'TRADE_PROPOSE', 'TRADE_VOTE', 'TRADE_SEARCH',
  'CONSTRUCTION_PROPOSE', 'CONSTRUCTION_VOTE', 'CONSTRUCTION_VOLUNTEER', 'MARKET_VOLUNTEER']);
const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
const trait = (actor, key) => clamp(Number.isFinite(actor?.traits?.[key]) ? actor.traits[key] : 5, 0, 10);
const category = kind => ({WORK:'alltag:arbeit:bezahlt',GARDEN:'alltag:garten:ernte',EAT:'alltag:mahlzeit:',PANTRY:'alltag:mahlzeit:',
  CONSTRUCTION_VOLUNTEER:'alltag:bau:',MARKET_VOLUNTEER:'alltag:handel:verkauf'})[kind] ?? null;

export function rankResidentChoices({actor, choices = [], memories = [], outcomes = [], world = {}, simMinute = 0}) {
  if (!actor?.id || !Array.isArray(choices)) throw new TypeError('INVALID_DECISION_CONTEXT');
  const hunger = Number.isFinite(actor.hunger) ? clamp(actor.hunger, 0, 100) : 0;
  const canEat = choices.some(c => c.personId === actor.id && FOOD_KINDS.has(c.kind));
  // Life is still the authority. This guard only prevents an elective LLM proposal
  // when food is already feasible and hunger is approaching the host emergency threshold.
  const foodFirst = hunger >= 75 && canEat;
  const ranked = choices.filter(c => c.personId === actor.id &&
    (FOOD_KINDS.has(c.kind) || OPTIONAL_KINDS.has(c.kind)) && (!foodFirst || FOOD_KINDS.has(c.kind)))
    .map(c => {
      let score;
      const reasons = [];
      switch(c.kind){
        case 'EAT': case 'PANTRY':
          score = 45 + Math.max(0, hunger - 55) * 2;
          reasons.push(`Hunger ${hunger}/100`);
          break;
        case 'WORK':
          score = 33 + (Number.isFinite(world.balanceCents) ?
            (world.balanceCents <= 25000 ? 15 : world.balanceCents <= 45000 ? 8 : 0) : 0);
          reasons.push('verfügbarer Auftrag');
          break;
        case 'GARDEN':
          score = 30 + trait(actor, 'curiosity') / 2;
          reasons.push('Gartenarbeit möglich');
          break;
        case 'TRADE_PROPOSE':
          score = 19 + trait(actor, 'curiosity') + trait(actor, 'persistence') / 3;
          reasons.push('freiwilliger Kontaktvorschlag, noch kein Händler oder Bauprojekt');
          break;
        case 'TRADE_SEARCH':
          score = 26 + trait(actor, 'curiosity') / 2 + trait(actor, 'persistence') / 2;
          reasons.push('freier Suchbeginn nach Zustimmung; kein Lieferant belegt');
          break;
        case 'TRADE_VOTE':
          // YES and NO are deliberately not ranked by a predetermined political preference.
          score = 28 + trait(actor, 'disclosure') / 2;
          reasons.push('offene Gemeinschaftsentscheidung; Zustimmung und Ablehnung gleichberechtigt');
          break;
        case 'CONSTRUCTION_PROPOSE':
          score = 32 + trait(actor, 'initiative');
          reasons.push('konkreter Standort und gültiges Lieferantenangebot');
          {
            const need=world.construction?.needs?.find(entry=>entry.blueprintId===c.blueprintId);
            if(need){
              score+=Math.min(16,Math.round(need.score/4));
              reasons.push(need.label);
            }
          }
          break;
        case 'CONSTRUCTION_VOTE':
          score = 34 + trait(actor, 'disclosure') / 2;
          reasons.push('Gemeinschaft entscheidet über Standort, Kosten und Arbeitsaufwand');
          break;
        case 'CONSTRUCTION_VOLUNTEER':
          score = 35 + trait(actor, 'persistence') - Math.min(8, (c.steps??0)/8);
          reasons.push('Material liegt bereit, Bauplatz erreichbar');
          if(actor.role?.kind==='BUILDER'){
            score+=3;
            reasons.push('eigene bestätigte Baupraxis');
          }
          break;
        case 'MARKET_VOLUNTEER':
          score = 33 + trait(actor, 'initiative') + trait(actor, 'disclosure') / 2 - Math.min(8, (c.steps??0)/8);
          reasons.push('erreichbarer Marktstand mit Waren und möglichen Kunden');
          if(actor.marketExperience?.kind==='TRADER'){
            score+=3;
            reasons.push('eigene bestätigte Verkäufe');
          }
          break;
        case 'REST':
          score = 23 + trait(actor, 'quietPreference');
          reasons.push('Rückzug möglich');
          break;
        case 'SOCIAL':
          score = 25 + trait(actor, 'disclosure');
          reasons.push('Begegnung möglich');
          break;
        default:
          score = 20 + trait(actor, 'curiosity');
          reasons.push('Erkundung möglich');
      }
      const topic = category(c.kind);
      // Only owned, source-linked *experienced* events count as positive evidence;
      // reported rumors and inference do not become verified accomplishments.
      if(topic && memories.some(m => m?.kind === 'EPISODE' && m.knowledgeType === 'EXPERIENCED' &&
        typeof m.sourceEventId === 'string' && m.sourceEventId.length > 0 &&
        typeof m.topic === 'string' && m.topic.startsWith(topic) &&
        Number.isSafeInteger(m.at) && m.at <= simMinute && simMinute - m.at <= 2880)){
        score += 8;
        reasons.push('eigene bestätigte Erfahrung');
      }
      const recentFailure=Object.hasOwn(c,'recentOutcome')?['FAILED','EXPIRED'].includes(c.recentOutcome?.stage):
       outcomes.some(o => o?.personId === actor.id && o.kind === c.kind &&
        ['FAILED','EXPIRED'].includes(o.stage) && Number.isSafeInteger(o.updatedAt) &&
        o.updatedAt <= simMinute && simMinute - o.updatedAt <= 180);
      if(recentFailure&&!FOOD_KINDS.has(c.kind)){
        score -= 12;
        reasons.push('kürzlich gescheiterter Versuch');
      }
      return {...c, priority:clamp(Math.round(score), 0, 100), priorityReasons:reasons};
    });
  ranked.sort((a,b) => b.priority - a.priority || a.id.localeCompare(b.id));
  return {foodFirst,choices:ranked};
}
