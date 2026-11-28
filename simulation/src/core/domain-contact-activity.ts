/** Canonical domain contact activity; extracted without changing rules. */
import type {DomainStateV2} from './domain-v2.js';
export function contactBusy(s:DomainStateV2,actorId:string):boolean{
  return Object.values(s.socialContacts?.records??{}).some(r=>r.status==='ACCEPTED'&&
    (r.initiatorId===actorId||r.recipientId===actorId));
}
