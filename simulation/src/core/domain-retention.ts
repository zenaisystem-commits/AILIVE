/**
 * Opt-in V7 meeting policy 4: long-running activity limits apply to OPEN
 * operations only. Terminal records remain in the canonical ledger so that
 * event IDs, verification, private history and legacy replay stay intact.
 * This is NOT physical archival or state compaction.
 */
import type {DomainStateV2} from './domain-v2.js';

export const lifetimeMode=(s:DomainStateV2):boolean=>
  s.socialContacts?.schemaVersion===7&&s.socialContacts.config.meetingPolicy.schemaVersion===4;

export function contactBudgetUsed(s:DomainStateV2):number {
  const l=s.socialContacts;if(!l)return 0;
  if(!lifetimeMode(s))return Object.keys(l.records).length;
  return Object.values(l.records).filter(r=>r.status==='INVITED'||r.status==='ACCEPTED').length;
}

export function meetingBudgetUsed(s:DomainStateV2):number {
  const l=s.socialContacts;
  if(l?.schemaVersion!==7)return 0;
  if(!lifetimeMode(s))return Object.keys(l.meetings).length;
  return Object.values(l.meetings).filter(m=>m.status==='PROPOSED'||m.status==='ACCEPTED').length;
}

/** A consumed periodic CONTACT_SEEK must be renewed in lifetime mode even
 * if all current slots are in use. Once they close the NPC can act again. */
export const keepContactSeek=(s:DomainStateV2):boolean=>
  lifetimeMode(s)||contactBudgetUsed(s)<(s.socialContacts?.config.maxRecords??0);
