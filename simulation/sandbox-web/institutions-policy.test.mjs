import test from 'node:test';
import assert from 'node:assert/strict';
import { INSTITUTION_TIERS, evaluateInstitutionalValidity, checkInstitutionalSlotConflict } from './institutions-policy.mjs';

test('three-tier institutional validity enforces participant consent and founder-origin authority', () => {
 const founders = ['lea', 'mia', 'tim', 'jonas', 'sarah', 'nora'];

 // Tier 1: Personal habit
 const habit = evaluateInstitutionalValidity({ tier: INSTITUTION_TIERS.HABIT, actorId: 'lea' }, { simMinute: 600 });
 assert.equal(habit.valid, true);
 assert.deepEqual(habit.bindingScope, ['lea']);

 // Tier 2: Local agreement requires all participants & affected owners
 const pending = evaluateInstitutionalValidity({
  id: 'wb-slots-1',
  tier: INSTITUTION_TIERS.LOCAL_AGREEMENT,
  participantIds: ['lea', 'tim'],
  consentedIds: ['lea'],
  expiresAt: 2000
 }, { simMinute: 600 });
 assert.equal(pending.valid, false);
 assert.equal(pending.status, 'AWAITING_CONSENT');
 assert.deepEqual(pending.missingConsentIds, ['tim']);

 const activeLocal = evaluateInstitutionalValidity({
  id: 'wb-slots-1',
  tier: INSTITUTION_TIERS.LOCAL_AGREEMENT,
  participantIds: ['lea', 'tim'],
  consentedIds: ['lea', 'tim'],
  expiresAt: 2000
 }, { simMinute: 600 });
 assert.equal(activeLocal.valid, true);

 // Expired agreement fails cleanly
 const expired = evaluateInstitutionalValidity({
  id: 'wb-slots-1',
  tier: INSTITUTION_TIERS.LOCAL_AGREEMENT,
  participantIds: ['lea', 'tim'],
  consentedIds: ['lea', 'tim'],
  expiresAt: 500
 }, { simMinute: 600 });
 assert.equal(expired.valid, false);
 assert.equal(expired.status, 'EXPIRED');

 // Tier 3: Non-founder cannot enact PUBLIC_RULE
 const nonFounderRule = evaluateInstitutionalValidity({
  id: 'pub-1',
  tier: INSTITUTION_TIERS.PUBLIC_RULE,
  authorizedById: 'emil'
 }, { simMinute: 600, founderOriginIds: founders, activeMandateHolderIds: ['emil', 'lea'] });
 assert.equal(nonFounderRule.valid, false);
 assert.ok(nonFounderRule.reasons.includes('FOUNDER_AUTHORITY_REQUIRED'));

 // Founder with active mandate succeeds
 const founderRule = evaluateInstitutionalValidity({
  id: 'pub-1',
  tier: INSTITUTION_TIERS.PUBLIC_RULE,
  authorizedById: 'lea'
 }, { simMinute: 600, founderOriginIds: founders, activeMandateHolderIds: ['lea'] });
 assert.equal(founderRule.valid, true);
 assert.equal(founderRule.bindingScope, 'PUBLIC');
});

test('checkInstitutionalSlotConflict detects active workbench slot holder and ignores expired agreements', () => {
 const agreements = [
  {
   id: 'wb-1',
   tier: INSTITUTION_TIERS.LOCAL_AGREEMENT,
   resourceId: 'workbench',
   participantIds: ['lea', 'tim'],
   consentedIds: ['lea', 'tim'],
   expiresAt: 2000,
   slots: [{ startMinute: 540, endMinute: 660, holderId: 'tim' }]
  }
 ];
 const hit = checkInstitutionalSlotConflict(agreements, { resourceId: 'workbench', actorId: 'lea', simMinute: 600 });
 assert.equal(hit.conflict, true);
 assert.equal(hit.holderId, 'tim');

 const ownSlot = checkInstitutionalSlotConflict(agreements, { resourceId: 'workbench', actorId: 'tim', simMinute: 600 });
 assert.equal(ownSlot.conflict, false);

 const afterExpiry = checkInstitutionalSlotConflict(agreements, { resourceId: 'workbench', actorId: 'lea', simMinute: 2040 });
 assert.equal(afterExpiry.conflict, false);
});
