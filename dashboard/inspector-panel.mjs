/**
 * Modular Resident Inspector row builder extracted from dashboard/dashboard.js.
 * Pure projection of confirmed public snapshot & loaded journal events;
 * includes the AP07 causal "Warum jetzt?" trace and never mutates world state.
 */
import { formatSimTime, eventMinute, eventDescription, isRoutineEvent, residentWhySummary } from './semantics.mjs';

const CROP_NAMES = Object.freeze({
 lettuce: 'Pflücksalat', radish: 'Radieschen', carrot: 'Karotten', tomato: 'Tomaten',
 potato: 'Kartoffeln', pepper: 'Paprika', spinach: 'Spinat', cucumber: 'Gurken',
 onion: 'Zwiebeln', zucchini: 'Zucchini', peas: 'Erbsen', strawberry: 'Erdbeeren'
});

const TOOL_DIAGNOSIS = Object.freeze({
 REPLACE_BLADE: 'Kopfwechsel', REPLACE_HANDLE: 'Griffwechsel', REPLACE_PRUNER_BLADE: 'Klingenwechsel',
 PATCH: 'Flicken', CLEAN: 'Reinigung', TIGHTEN: 'Nachziehen', SHARPEN: 'Schärfen',
 LUBRICATE: 'Schmieren', IRREPARABLE: 'Nicht reparierbar'
});

const BLOCK_LABELS = Object.freeze({
 FOOD: 'Mahlzeit nötig', CARE: 'Körperpflege nötig', SLEEP: 'Schläft', REST_REQUIRED: 'Erholung nötig',
 ACTIVE_ROUTE: 'Unterwegs', NOT_AT_STATION: 'Arbeitsort noch nicht erreicht', WATER_TASK: 'Wassertransport',
 FOOD_SUPPLY_TASK: 'Lebensmitteltransport', PAID_WORK: 'Erwerbsarbeit', RECOVERY: 'Erholung',
 NO_ACTOR: 'Bewohner fehlt', IN_TRANSIT: 'Ortswechsel', COOKING: 'Kocht'
});

function lastMatch(list, pred) {
 if (!Array.isArray(list)) return undefined;
 for (let i = list.length - 1; i >= 0; i--) if (pred(list[i])) return list[i];
 return undefined;
}

export function buildResidentInspectorRows({
 snapshot,
 events = [],
 target,
 euros = { format: v => `${Number(v).toFixed(2)} €` },
 providerLabel = p => String(p ?? 'unbekannt'),
 describeFoodAid = () => 'Dokumentiert'
} = {}) {
 if (!snapshot || !target) return [];
 const tile = target.localTile;
 const life = snapshot.lifeSummary, inventory = life?.inventory?.[target.id];
 const role = snapshot.house?.construction?.roles?.find(row => row.personId === target.id);
 const market = snapshot.house?.market, wallet = market?.wallets?.[target.id];
 const meal = lastMatch(life?.recentMeals, x => x.actorId === target.id);
 const gardenMeal = lastMatch(snapshot.garden?.records, x => x.type === 'ATE' && x.actorId === target.id);
 const lastIntent = (snapshot.ai?.pending ?? []).find(x => x.personId === target.id) ??
  lastMatch(snapshot.ai?.recent, x => x.personId === target.id);
 const lastMindRecord = lastMatch(snapshot.cognition?.recent, x => x.personId === target.id && x.kind === 'INTENTION');

 const why = residentWhySummary(snapshot, events, target.id);
 const arbTrace = snapshot.expansion?.arbitrationTraces?.[target.id]?.trace ?? null;
 const items = [
  ...(why ? [
   ['Warum jetzt? (Belegspur)', why.headline],
   ...(arbTrace ? [['Arbiter-Bewertung', arbTrace]] : []),
   ['Bedürfnisdruck', why.pressures.length ? why.pressures.join(' · ') : 'Kein akuter öffentlicher Druck'],
   ...(why.blocker ? [['Letzte Blockade / Unterbrechung', `${formatSimTime(why.blocker.at)} · ${why.blocker.description}`]] : [])
  ] : []),
  ['ID', target.id],
  ['Kachel', tile ? `${tile.x} / ${tile.y} (Chunk ${Math.floor(tile.x/32)},${Math.floor(tile.y/32)})` : '–'],
  ['Hunger', life?.hunger?.[target.id] === undefined ? '–' : `${life.hunger[target.id]} / 100`],
  ['Eigenes Essen', inventory ? `Brot ${inventory.bread} · Obst ${inventory.apple}` : '–'],
  ['Gemeinsamer Kühlschrank', life?.fridge ? `Brot ${life.fridge.bread} · Obst ${life.fridge.apple}` : '–']
 ];

 const eq = snapshot.maintenance?.equipment;
 if (eq) {
  items.push([
   'Gemeinschaftsgeräte',
   `Werkbank ${eq.condition.workbench}/${eq.max} · Kochplatz ${eq.condition.stove}/${eq.max}` +
   `${eq.condition.pump === undefined ? '' : ` · Brunnenpumpe ${eq.condition.pump}/${eq.max}`}` +
   `${eq.condition.computer === undefined ? '' : ` · Computer ${eq.condition.computer}/${eq.max}`}`
  ]);
  if (eq.job?.actorId === target.id) {
   const eqLabel = eq.job.equipment === 'workbench' ? 'Werkbank' :
    eq.job.equipment === 'pump' ? 'Brunnenpumpe' :
    eq.job.equipment === 'computer' ? 'Computer' :
    eq.job.equipment.startsWith('door:') ? 'Tür ' + eq.job.equipment.slice(5) : 'Kochplatz';
   items.push(['Gerätewartung', `${eqLabel} · ${eq.job.worked}/${eq.job.duration} Min.`]);
  }
 }
 if (snapshot.maintenance?.communityProcurement?.length) {
  items.push([
   'Gemeinschaftliche Wartungsbeschaffung',
   snapshot.maintenance.communityProcurement.slice(-4).map(o =>
    `${(o.price / 100).toFixed(2)} € · ${{ ORDERED: 'Bestellt', AT_DEPOT: 'Abholbereit', COLLECTED: 'Abgeholt', CONSUMED: 'Verbraucht' }[o.status]} · ${o.actorId}`
   ).join(' / ')
  ]);
 }
 if (eq?.doorRepairs) {
  items.push(['Gebäudetüren', Object.entries(eq.condition).filter(([id]) => id.startsWith('door:')).map(([id, n]) => `${id.slice(5)} ${n}/${eq.max}`).join(' · ')]);
  items.push(['Türreparaturen', String(eq.doorRepairs.length)]);
 }
 if (snapshot.maintenance) {
  items.push([
   'Werkzeuge',
   (snapshot.maintenance.tools ?? []).filter(t => t.ownerId === target.id || t.carrierId === target.id)
    .map(t => `${t.title} ${t.remaining}/${t.max}${t.diagnosis ? ' · ' + (TOOL_DIAGNOSIS[t.diagnosis] ?? t.diagnosis) : ''}`)
    .join(' · ') || 'Keine eigenen / getragenen Werkzeuge'
  ]);
  const mjob = snapshot.maintenance.job;
  if (mjob?.actorId === target.id) {
   const kindLabel = mjob.kind === 'DIAGNOSE' ? 'Diagnose' : mjob.kind === 'REPAIR' ? 'Reparatur' : mjob.kind === 'RECYCLE' ? 'Demontage' : 'Herstellung';
   items.push(['Werkstatt', `${kindLabel}${mjob.output ? ' · ' + mjob.output : ''} · ${mjob.worked}/${mjob.duration ?? (mjob.kind === 'REPAIR' ? 8 : 12)} Min.`]);
  }
  if (snapshot.maintenance.trade?.some(c => c.ownerId === target.id || c.recipientId === target.id)) {
   items.push([
    'Werkzeughandel',
    snapshot.maintenance.trade.filter(c => c.ownerId === target.id || c.recipientId === target.id).slice(-4).map(c =>
     `${c.kind === 'SALE' ? 'Verkauf' : 'Leihe'} · ${snapshot.maintenance.tools.find(t => t.id === c.itemId)?.title ?? c.itemId} · ${{ OFFERED: 'Angeboten', CANCELLED: 'Abgelehnt / zurückgezogen', SOLD: 'Verkauft', BORROWED: 'Ausgeliehen', RETURNED: 'Zurückgegeben', OVERDUE: 'Rückgabe überfällig', EXPIRED: 'Abgelaufen' }[c.status] ?? c.status}${c.price ? ' · ' + (c.price / 100).toFixed(2) + ' €' : ''}`
    ).join(' / ')
   ]);
  }
  if (snapshot.maintenance.services?.some(c => c.clientId === target.id || c.workerId === target.id)) {
   items.push([
    'Werkstattaufträge',
    snapshot.maintenance.services.filter(c => c.clientId === target.id || c.workerId === target.id).slice(-4).map(c =>
     `${c.kind === 'REPAIR' ? 'Reparatur' : 'Fertigung'} · ${c.clientId === target.id ? 'Auftraggeber' : 'Ausführend'} · ${{ OFFERED: 'Angebot', ACTIVE: 'In Arbeit', READY: 'Fertig / Rückgabe offen', RETURN_DUE: 'Abgebrochen / Rückgabe offen', COMPLETED: 'Abgeschlossen', CANCELLED: 'Storniert', EXPIRED: 'Abgelaufen' }[c.status] ?? c.status} · ${(c.price / 100).toFixed(2)} €`
    ).join(' / ')
   ]);
  }
 }
 if (snapshot.cookingProgress?.actorId === target.id) {
  const cp = snapshot.cookingProgress;
  items.push(['Küchenarbeit', `${snapshot.gardenRecipes?.find(r => r.id === cp.recipeId)?.name ?? cp.recipeId} · ${cp.phase === 'PREPARE' ? 'Vorbereiten' : 'Kochen'} · ${cp.workedMinutes}/${cp.duration} Min.`]);
 }
 const gw = snapshot.gardenWork?.find(j => j.actorId === target.id);
 if (gw) {
  items.push(['Gartenarbeit', `${gw.plotId} · ${{ PLANT: 'Aussaat', TEND: 'Pflege', HARVEST: 'Ernte', DELIVER: 'Transport' }[gw.phase]} · ${gw.workedMinutes} Min.`]);
 }
 if (snapshot.taskLiveness) {
  items.push(['Auftragsschutz', snapshot.taskLiveness.continuity ? 'Aktiv · Erholung bleibt möglich' : 'Historischer Weltstand']);
  for (const j of (snapshot.taskLiveness.garden ?? []).filter(x => x.actorId === target.id)) {
   items.push(['Aufg.-Alter', `${j.ageMinutes} Sim-Min.`]);
   items.push(['Seit Arbeitsschritt', `${j.unobservedMinutes} Sim-Min.`]);
   items.push(['Aufgabenlage', (j.blocks ?? []).map(b => BLOCK_LABELS[b] ?? b).join(' · ') || 'Am Arbeitsort / keine bekannte Blockade']);
  }
  const sup = snapshot.taskLiveness.supply;
  if (sup?.actorId === target.id) {
   items.push(['Transport', `${sup.phase === 'COLLECT' ? 'Abholen' : 'Ausliefern'} · ${sup.food === 'bread' ? 'Brot' : 'Obst'} · ${sup.quantity} getragen`]);
   items.push(['Transportalter', `${sup.ageMinutes} Sim-Min.`]);
   items.push(['Seit Transportbeleg', `${sup.sinceMilestoneMinutes} Sim-Min.`]);
  }
 }
 if (snapshot.seedStock) {
  items.push(['Saatgut (frei / Bestand)', [...snapshot.seedStock.map(p => `${p.name} ${p.available}/${p.quantity}`), `unspezifisch frei: ${snapshot.genericSeeds}`].join(' · ')]);
 }
 items.push(['Gartenvorrat', snapshot.produceStock ? (snapshot.produceStock.map(p => `${p.name} ${p.quantity}`).join(' · ') || 'Leer') : `${snapshot.garden?.stored ?? 0} Portionen`]);
 if (snapshot.gardenRecipes) {
  items.push(['Rezepte mit vorhandenen Zutaten', snapshot.gardenRecipes.filter(r => r.available).map(r => r.name).join(' · ') || 'Noch keine vollständigen Zutaten']);
 }
 const mealText = gardenMeal && (!meal || gardenMeal.minute >= meal.minute)
  ? `${gardenMeal.recipeId ? (snapshot.gardenRecipes?.find(r => r.id === gardenMeal.recipeId)?.name ?? gardenMeal.recipeId) : gardenMeal.cropId ? (CROP_NAMES[gardenMeal.cropId] ?? 'Gemüse') : 'Gemüse'} · Sim ${gardenMeal.minute}`
  : meal ? `${meal.food === 'bread' ? 'Brot' : 'Obst'} · Sim ${meal.minute} · Hunger danach ${meal.hungerAfter}` : 'Noch keine dokumentiert';
 items.push(['Letzte bestätigte Mahlzeit', mealText]);
 items.push(['Letzte KI-Absicht', lastIntent ? `${lastIntent.kind} · ${lastIntent.result}${lastIntent.reason ? ` (${lastIntent.reason})` : ''}` : 'Keine dokumentiert']);
 items.push(['KI-Entscheidung & eigene Idee', lastMindRecord?.summary ?? 'Noch keine bestätigte KI-Antwort']);

 const citedTurnId = /^Gesprächsbezug (talk-[1-9][0-9]*)/.exec(lastMindRecord?.summary ?? '')?.[1];
 const citedTurn = citedTurnId ? (snapshot.cognition?.utterances ?? []).find(t => t.id === citedTurnId && t.listenerId === target.id) : null;
 if (citedTurn) items.push(['Angegebener Gesprächsbezug', `${snapshot.people?.find(p => p.id === citedTurn.speakerId)?.name ?? citedTurn.speakerId}: ${citedTurn.text}`]);
 if (lastMindRecord?.model) items.push(['Modellquelle', `${providerLabel(lastMindRecord.provider)} · ${lastMindRecord.model}`]);
 const ownDialogue = (snapshot.cognition?.utterances ?? []).filter(t => t.speakerId === target.id || t.listenerId === target.id).slice(-4);
 if (ownDialogue.length) items.push(['Gespräch zuletzt', ownDialogue.map(t => `${snapshot.people?.find(p => p.id === t.speakerId)?.name ?? t.speakerId}: ${t.text}`).join(' | ')]);
 const aid = lastMatch(life?.foodAid, item => item.requesterId === target.id || item.helperId === target.id);
 if (role) items.push(['Bauerfahrung', `${role.minutes} Arbeitsminuten · ${role.buildingsFinished} fertiggestellte Vorhaben`]);
 if (market) items.push(['Persönliches Guthaben', euros.format((wallet?.balanceCents ?? 0) / 100)]);
 if (wallet?.wageCents) items.push(['Arbeitslohn', euros.format(wallet.wageCents / 100)]);
 if (wallet?.sales) items.push(['Handelserfahrung', `${wallet.sales} Verkäufe · ${euros.format(wallet.serviceCents / 100)} verdient`]);
 if (aid) items.push(['Letzte Essenshilfe', describeFoodAid(aid)]);
 const evidence = lastMatch(events, event => event.personId === target.id && !isRoutineEvent(event));
 if (evidence) items.push(['Letzter öffentlicher Nachweis', `${formatSimTime(eventMinute(evidence))} · ${eventDescription(evidence)}`]);

 const exp = snapshot.expansion;
 if (exp?.marketPricing) {
  const b = exp.marketPricing.bread, a = exp.marketPricing.apple;
  const reg = r => ({ SCARCITY: 'Knappheit', BALANCED: 'Ausgeglichen', SURPLUS: 'Überschuss' }[r] ?? r);
  items.push(['Markt-Orientierungspreise', `Brot ${euros.format(b.priceCents / 100)} (${reg(b.regime)}) · Apfel ${euros.format(a.priceCents / 100)} (${reg(a.regime)})`]);
 }
 if (exp?.specialistCoverage?.market) {
  const cov = exp.specialistCoverage.market;
  const covText = cov.status === 'COVERED_BY_PRIMARY'
   ? `Besetzt (${cov.assigneeId})`
   : cov.status === 'SUBSTITUTE_RECOMMENDED'
    ? `Vertretung vorgeschlagen: ${cov.assigneeId}`
    : 'Unbesetzt (Engpass)';
  items.push(['Marktstand-Vertretung', covText]);
 }
 return items;
}
