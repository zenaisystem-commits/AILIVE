/** ACAS-4a groundwork: generic, READ-ONLY shift-backed work-role proposals.
 * This does not authorize actions, create a job ledger, or imply occupational skills.
 * A committed V2 WorkOrder and its executor must be introduced in a later release.
 */
import type {WorldState} from './types.js';

export const WORK_ROLE_CATALOG_VERSION=2 as const;
export type WorkRoleV2=Readonly<{
  contractVersion:2;roleId:'workplace_staff.v2';personId:string;
  workplaceId:string;sourceShiftId:string;authorization:'SEEDED_SHIFT_ASSIGNMENT';
}>;
export type WorkOrderProposalV2=Readonly<{
  contractVersion:2;templateId:'workplace_closing_check.v2';proposalId:string;
  personId:string;workplaceId:string;sourceShiftId:string;shiftDay:number;
  earliestAt:number;expiresAt:number;requiredWorkMinutes:40;
  // This is an immutable suggestion, NOT persisted or executed as work.
  status:'PROPOSED_ONLY';
}>;
const validMinute=(n:number)=>Number.isSafeInteger(n)&&n>=0;
const alphaCompare=(a:string,b:string)=>a<b?-1:a>b?1:0;

/** Authorized roles come only from trusted, seeded, recurring SHIFT obligations.
 * The Person.job display string is deliberately not an authorization token.
 */
export function inspectWorkRoles(s:Readonly<WorldState>,personId:string):readonly WorkRoleV2[]{
  const p=s.people[personId],a=s.scheduler.agents[personId];
  if(!s.scheduler.enabled||!p||p.kind!=='NPC'||!a||a.personId!==personId||
     !s.locations[p.workId])return [];
  return Object.values(s.obligations)
    .filter(o=>o.ownerId===personId&&o.kind==='SHIFT'&&o.origin==='SEED'&&
      o.locationId===p.workId&&o.endsAt>o.startsAt&&validMinute(o.startsAt)&&validMinute(o.endsAt))
    .sort((x,y)=>alphaCompare(x.id,y.id))
    .map(o=>({contractVersion:2,roleId:'workplace_staff.v2',personId,
      workplaceId:o.locationId,sourceShiftId:o.id,authorization:'SEEDED_SHIFT_ASSIGNMENT'}));
}
/** Build bounded, deterministic future opportunities for an arbitrary authorized
 * NPC. The caller decides when and whether to create a canonical work order.
 */
export function proposeWorkOrdersV2(s:Readonly<WorldState>,personId:string,shiftDay:number):readonly WorkOrderProposalV2[]{
  if(!Number.isSafeInteger(shiftDay)||shiftDay<0||shiftDay>365)throw new RangeError('shiftDay must be 0..365');
  return inspectWorkRoles(s,personId).flatMap(role=>{
    const o=s.obligations[role.sourceShiftId];
    const earliestAt=o.endsAt+shiftDay*1440,expiresAt=earliestAt+480;
    if(!Number.isSafeInteger(expiresAt)||expiresAt<=s.simMinute)return [];
    return [{contractVersion:2,templateId:'workplace_closing_check.v2',
      proposalId:`work-order:v2:${personId}:${role.sourceShiftId}:${shiftDay}`,
      personId,workplaceId:role.workplaceId,sourceShiftId:role.sourceShiftId,
      shiftDay,earliestAt,expiresAt,requiredWorkMinutes:40,status:'PROPOSED_ONLY'}];
  });
}

/** ACAS-4b: versioned workplace templates. Bindings describe places, NEVER named people.
 * They can later be read from a trusted, versioned world-definition catalog.
 * Existing V2 proposals remain frozen to preserve historical replays.
 */
export type WorkProfileV3=Readonly<{
  id:string; description:string; requiredWorkMinutes:60|90|120|150|180;
  deadlineMinutes:180|300|360|420|480;maxChunkMinutes:30;
}>;
export const WORK_PROFILES_V3:Readonly<Record<string,WorkProfileV3>>=Object.freeze({
  grounds: Object.freeze({id:'grounds_maintenance.v3',description:'Grounds maintenance',requiredWorkMinutes:60,deadlineMinutes:180,maxChunkMinutes:30}),
  inventory: Object.freeze({id:'stock_inventory.v3',description:'Inventory and preparation',requiredWorkMinutes:90,deadlineMinutes:300,maxChunkMinutes:30}),
  shelving: Object.freeze({id:'collection_sorting.v3',description:'Collection sorting',requiredWorkMinutes:120,deadlineMinutes:360,maxChunkMinutes:30}),
  workspace: Object.freeze({id:'workspace_preparation.v3',description:'Shared workspace preparation',requiredWorkMinutes:120,deadlineMinutes:360,maxChunkMinutes:30}),
  servicing: Object.freeze({id:'equipment_servicing.v3',description:'Equipment servicing',requiredWorkMinutes:150,deadlineMinutes:480,maxChunkMinutes:30}),
  event: Object.freeze({id:'venue_preparation.v3',description:'Venue preparation',requiredWorkMinutes:180,deadlineMinutes:420,maxChunkMinutes:30}),
});
/** World-definition fixtures: mapping is workplace-scoped, never NPC-scoped. */
export const WORKPLACE_PROFILE_V3:Readonly<Record<string,keyof typeof WORK_PROFILES_V3>>=Object.freeze({
  cafe:'inventory',bookstore:'inventory',workshop:'servicing',park:'grounds',
  cowork:'workspace',hall:'event',library:'shelving',
});
export type WorkOrderProposalV3=Readonly<{
  contractVersion:3;templateId:string;proposalId:string;personId:string;workplaceId:string;
  sourceShiftId:string;shiftDay:number;earliestAt:number;expiresAt:number;
  requiredWorkMinutes:number;maxChunkMinutes:30;status:'PROPOSED_ONLY';
}>;
/** No artificial 365-day cap. Overflow or absent authorization rejects proposals. */
export function proposeWorkOrdersV3(s:Readonly<WorldState>,personId:string,shiftDay:number):readonly WorkOrderProposalV3[]{
  if(!Number.isSafeInteger(shiftDay)||shiftDay<0)throw new RangeError('shiftDay must be a nonnegative safe integer');
  return inspectWorkRoles(s,personId).flatMap(role=>{
    const binding=WORKPLACE_PROFILE_V3[role.workplaceId];
    const profile=binding?WORK_PROFILES_V3[binding]:undefined;
    const shift=s.obligations[role.sourceShiftId];
    if(!profile||!shift)return [];
    const earliestAt=shift.endsAt+shiftDay*1440;
    const expiresAt=earliestAt+profile.deadlineMinutes;
    if(!validMinute(earliestAt)||!validMinute(expiresAt)||expiresAt<=s.simMinute)return [];
    return [{contractVersion:3,templateId:profile.id,
      proposalId:`work-order:v3:${personId}:${role.sourceShiftId}:${shiftDay}`,
      personId,workplaceId:role.workplaceId,sourceShiftId:role.sourceShiftId,shiftDay,
      earliestAt,expiresAt,requiredWorkMinutes:profile.requiredWorkMinutes,
      maxChunkMinutes:profile.maxChunkMinutes,status:'PROPOSED_ONLY'}];
  });
}
