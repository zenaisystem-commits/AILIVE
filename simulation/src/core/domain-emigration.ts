/**
 * DEV81: Canonical voluntary resident emigration (RESIDENT_DEPART).
 * Preserves full journal & SQLite replay integrity, releases private housing
 * and beds back to eligibleHousingUnits, cancels no external claims silently,
 * records any withdrawn personal SFC wallet balance as EXTERNAL_OUTFLOW
 * (keeping total money strictly conserved), and prevents the last two
 * residents or active mandate/office/job holders from abandoning open work.
 */
import type { DomainStateV2 } from './domain-v2.js';
import type { Change } from './types.js';
import { WorldError } from './types.js';
import { clone } from './canonical.js';

export interface DepartedResidentV1 {
 personId: string;
 name: string;
 departedAt: number;
 reason: string;
 takenOutCents: number;
 personalAccountId: string | null;
 releasedOfferId: string | null;
 bedId: string | null;
 wardrobeId: string | null;
 kitId: string | null;
}

export interface EmigrationStateV1 {
 schemaVersion: 1;
 departed: Record<string, DepartedResidentV1>;
}

export type EmigrationAction = {
 type: 'RESIDENT_DEPART';
 actorId: string;
 reason: string;
};

const fail = (code: string): never => { throw new WorldError(code, code); };
const valid = (ok: unknown, code: string): void => { if (!ok) fail(code); };
const safeReason = (v: unknown): v is string =>
 typeof v === 'string' && v.trim().length >= 4 && v.length <= 120 && v.trim() === v && !/[\x00-\x1f\x7f<>]/.test(v);

/** Returns true if a resident is currently active OR documented as cleanly departed. */
export function isKnownResident(s: DomainStateV2, id: string | null | undefined): boolean {
 if (typeof id !== 'string' || !id) return false;
 return Boolean(s.people[id] || s.emigration?.departed?.[id]);
}

export function prepareEmigrationAction(s: DomainStateV2, a: EmigrationAction): Change {
 valid(a && typeof a === 'object' && Object.keys(a).sort().join('|') === 'actorId|reason|type', 'EMIGRATION_INVALID_ACTION');
 valid(typeof a.actorId === 'string' && s.people[a.actorId]?.kind === 'NPC', 'EMIGRATION_ACTOR_UNKNOWN');
 valid(safeReason(a.reason), 'EMIGRATION_REASON_INVALID');
 valid(!s.emigration?.departed?.[a.actorId], 'EMIGRATION_ALREADY_DEPARTED');
 const remainingCount = Object.keys(s.people).length - 1;
 valid(remainingCount >= 2, 'EMIGRATION_MIN_POPULATION');

 const id = a.actorId;
 valid(!s.founderAuthority?.founderIds.includes(id), 'EMIGRATION_FOUNDER_PROTECTED');
 valid(s.governance?.leaderId !== id && s.governance?.founderId !== id, 'EMIGRATION_LEADER_PROTECTED');
 valid(s.cottage?.residentId !== id, 'EMIGRATION_COTTAGE_RESIDENT_BUSY');

 // Actor must be idle and free of active work, care, transport, or held community property.
 const agent = s.scheduler.agents[id];
 valid(!s.scheduler.enabled || (!!agent && agent.activity === 'WAIT' && !agent.transit), 'EMIGRATION_ACTOR_BUSY');
 valid(!s.localSpace?.positions[id]?.goal, 'EMIGRATION_ACTOR_BUSY');
 valid(s.livelihood?.active?.actorId !== id, 'EMIGRATION_ACTOR_BUSY');
 valid((s.workshop as any)?.job?.actorId !== id && !((s.workshop as any)?.jobs ?? []).some((j: any) => j.actorId === id), 'EMIGRATION_ACTOR_BUSY');
 valid(s.garden?.job?.actorId !== id && !(s.garden?.advanced?.jobs ?? []).some((j: any) => j.actorId === id) && s.garden?.cooking?.session?.actorId !== id, 'EMIGRATION_ACTOR_BUSY');
 valid(s.civicGreen?.job?.actorId !== id, 'EMIGRATION_ACTOR_BUSY');
 valid(s.construction?.project?.workerId !== id, 'EMIGRATION_ACTOR_BUSY');
 valid(!s.water?.task || s.water.task.actorId !== id, 'EMIGRATION_ACTOR_BUSY');
 valid(s.life?.schemaVersion !== 2 || s.life.supply.task?.actorId !== id, 'EMIGRATION_ACTOR_BUSY');
 valid(!Object.values(s.officeWork?.leases ?? {}).some(l => l.personId === id), 'EMIGRATION_ACTOR_BUSY');
 valid(!Object.values(s.localMarket?.stalls ?? {}).some((st: any) => st.shift?.personId === id), 'EMIGRATION_ACTOR_BUSY');
 valid(!(s.localMarket?.wallets?.[id]?.balanceCents > 0), 'EMIGRATION_WALLET_NOT_SETTLED');
 valid(!(s.furnishings?.orders ?? []).some(o => o.use?.actorId === id || (o.actorId === id && o.deliveredAt === null)), 'EMIGRATION_ACTOR_BUSY');

 const care = s.houseCare as any;
 if (care) {
  if (care.schemaVersion === 2) {
   valid(!Object.values(care.rooms ?? {}).some((sl: any) => sl.reservation?.personId === id || sl.session?.personId === id), 'EMIGRATION_ACTOR_BUSY');
  } else {
   valid(care.reservation?.personId !== id && care.session?.personId !== id, 'EMIGRATION_ACTOR_BUSY');
  }
 }
 if (s.life?.residents?.[id]) {
  const inv = s.life.residents[id].inventory;
  valid(inv.bread === 0 && inv.apple === 0, 'EMIGRATION_FOOD_INVENTORY_NOT_EMPTY');
  valid(!Object.values(s.life.offers ?? {}).some(o => o.status === 'PENDING' && (o.from === id || o.to === id)), 'EMIGRATION_ACTOR_BUSY');
 }
 if (s.socialContacts?.records) {
  valid(!Object.values(s.socialContacts.records).some((r: any) => ['INVITED', 'ACCEPTED'].includes(r.status) && (r.initiatorId === id || r.recipientId === id)), 'EMIGRATION_ACTOR_BUSY');
 }
 if (s.socialCommitments?.records) {
  valid(!Object.values(s.socialCommitments.records).some((r: any) => ['PROPOSED', 'ACCEPTED'].includes(r.status) && (r.requesterId === id || r.promisorId === id)), 'EMIGRATION_ACTOR_BUSY');
 }
 if (s.property) {
  const wardrobeId = `wardrobe-${id}`;
  const kitId = `kit-${id}`;
  const blockedProp = Object.values(s.property.items).some(it =>
   (it.location.kind === 'CARRIED' && it.location.id === id) ||
   (it.location.kind === 'STORAGE' && it.location.id === wardrobeId && it.id !== kitId) ||
   (it.owner.kind === 'RESIDENT' && it.owner.id === id && it.id !== kitId && it.quantity > 0)
  );
  valid(!blockedProp && !(s.property.maintenance?.orders ?? []).some(o => o.actorId === id && !o.delivered) && s.property.maintenance?.job?.actorId !== id, 'EMIGRATION_PROPERTY_HELD');
 }
 valid(!s.cognition?.intentLedger?.pending?.[id], 'EMIGRATION_INTENT_PENDING');

 const occupiedOffer = s.residentialHousing?.offers.find(o => o.status === 'OCCUPIED' && o.contactId === id);
 const routine = s.homeRecovery?.routines.find(r => r.personId === id);
 const personalAccountId = s.fiscalLedger?.accounts?.[`personal:${id}`] ? `personal:${id}` : null;
 const takenOutCents = personalAccountId ? s.fiscalLedger!.accounts[personalAccountId].balanceCents : 0;

 const record: DepartedResidentV1 = {
  personId: id,
  name: s.people[id].name,
  departedAt: s.simMinute,
  reason: a.reason,
  takenOutCents,
  personalAccountId,
  releasedOfferId: occupiedOffer?.id ?? null,
  bedId: routine?.restLandmarkId ?? null,
  wardrobeId: s.property?.storages[`wardrobe-${id}`] ? `wardrobe-${id}` : null,
  kitId: s.property?.items[`kit-${id}`] ? `kit-${id}` : null
 };

 return {
  type: 'ResidentDepartedV1',
  actorId: id,
  affectedIds: [id],
  visibility: 'PUBLIC',
  payload: { record }
 };
}

export function applyEmigrationEvent(s: DomainStateV2, p: Record<string, any>): void {
 if (!s.emigration) s.emigration = { schemaVersion: 1, departed: {} };
 const r = clone(p.record as DepartedResidentV1);
 const id = r.personId;
 s.emigration.departed[id] = r;

 if (r.releasedOfferId && s.residentialHousing) {
  const offer = s.residentialHousing.offers.find(o => o.id === r.releasedOfferId);
  if (offer) {
   offer.status = 'RELEASED';
   offer.releasedAt = r.departedAt;
  }
 }

 if (r.personalAccountId && r.takenOutCents > 0 && s.fiscalLedger?.accounts?.[r.personalAccountId]) {
  s.fiscalLedger.accounts[r.personalAccountId].balanceCents -= r.takenOutCents;
  s.fiscalLedger.externalOutflowsCents += r.takenOutCents;
  s.fiscalLedger.transfers.push({
   id: `fisc-depart-${id}-${r.departedAt}`,
   kind: 'EXTERNAL_OUTFLOW',
   from: r.personalAccountId,
   to: null,
   amountCents: r.takenOutCents,
   purpose: `Wegzug: ${r.reason}`.slice(0, 120),
   minute: r.departedAt
  });
  if (s.fiscalLedger.transfers.length > 512) {
   s.fiscalLedger.transfers.shift();
   s.fiscalLedger.archivedTransfers = (s.fiscalLedger.archivedTransfers ?? 0) + 1;
  }
 }

 delete s.people[id];
 s.personalities.profiles = s.personalities.profiles.filter(pr => pr.personId !== id);
 if (s.actions) delete s.actions.actorValues[id];
 if (s.memory) {
  delete s.memory.byNpc[id];
  if (s.memory.development) delete s.memory.development[id];
 }
 if (s.homeRecovery) {
  s.homeRecovery.routines = s.homeRecovery.routines.filter(rt => rt.personId !== id);
 }
 if (s.life) delete s.life.residents[id];
 if (s.houseCare) delete (s.houseCare as any).residents[id];
 if (s.property) {
  if (r.wardrobeId) delete s.property.storages[r.wardrobeId];
  if (r.kitId) delete s.property.items[r.kitId];
 }
 delete s.scheduler.agents[id];
 s.queue = s.queue.filter(t => t.personId !== id);

 const l = s.localSpace;
 if (l) {
  l.config.spawns = l.config.spawns.filter(sp => sp.personId !== id);
  if (l.config.privateRooms) l.config.privateRooms = l.config.privateRooms.filter(rm => rm.personId !== id);
  if (r.bedId && l.config.autonomy?.landmarks) {
   l.config.autonomy.landmarks = l.config.autonomy.landmarks.filter(m => m.id !== r.bedId);
  }
  const wardrobes = (l.config.houseProfile as any)?.wardrobes;
  if (wardrobes && Object.prototype.hasOwnProperty.call(wardrobes, id)) delete wardrobes[id];
  delete l.positions[id];
  if (l.navigationFailures) delete l.navigationFailures[id];
  if (l.perceptions) {
   delete l.perceptions[id];
   for (const rec of Object.values(l.perceptions)) {
    rec.visibleIds = rec.visibleIds.filter(x => x !== id);
    if (rec.lastSeen && Object.prototype.hasOwnProperty.call(rec.lastSeen, id)) delete rec.lastSeen[id];
    if (rec.lastTargetId === id) rec.lastTargetId = null;
    if (rec.search && rec.search.subjectId === id) rec.search = null;
   }
  }
  if (l.moods) delete l.moods[id];
  if (l.socialClaims) delete l.socialClaims[id];
  if (l.locationReports) delete l.locationReports[id];
  if (l.claimReactions) delete l.claimReactions[id];
 }
}

export function validateEmigration(s: DomainStateV2): void {
 const em = s.emigration;
 if (em === undefined) return;
 valid(!!em && typeof em === 'object' && !Array.isArray(em) && em.schemaVersion === 1 &&
  Object.keys(em).sort().join('|') === 'departed|schemaVersion' &&
  !!em.departed && typeof em.departed === 'object' && !Array.isArray(em.departed) &&
  Object.keys(em.departed).length <= 64, 'EMIGRATION_STATE_INVALID');
 valid(Object.keys(s.people).length >= 2, 'EMIGRATION_MIN_POPULATION');
 for (const [key, r] of Object.entries(em.departed)) {
  valid(!!r && typeof r === 'object' && key === r.personId && !s.people[key] &&
   typeof r.name === 'string' && r.name.length > 0 &&
   Number.isSafeInteger(r.departedAt) && r.departedAt >= 0 && r.departedAt <= s.simMinute &&
   safeReason(r.reason) && Number.isSafeInteger(r.takenOutCents) && r.takenOutCents >= 0, 'EMIGRATION_STATE_INVALID');
 }
}
