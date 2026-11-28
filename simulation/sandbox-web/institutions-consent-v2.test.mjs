import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createSandboxServer } from './server.mjs';
import { createLivingCore } from '../index.mjs';
import { makeHouseSeed } from './house-fixture.mjs';
import { projectLiveExpansion, checkInstitutionalSlotConflict } from './expansion-facade.mjs';
import { prepareGovernanceAction, applyGovernanceEvent, validateGovernance } from '../dist/core/domain-governance.js';

const TOKEN = 'institutions-consent-v2-test-token-123';

test('COMMUNITY_ARCHIVE_COMPLETED resolves 32-proposal deadlock for approved proposals and replays identically', async () => {
 const dir = mkdtempSync(join(tmpdir(), 'alw-consent-arch-'));
 const db = join(dir, 'world.sqlite');
 let app;
 try {
  app = createSandboxServer({ databaseFile: db, port: 0, token: TOKEN, layoutRevision: 'P07', enableGovernance: false, autoDevelopment: false });
  const w = app.world;
  const residents = w.frame().residents.map(r => r.id);
  const v = () => w.frame().worldVersion;

  // Create and approve 26 ordinary community proposals
  for (let i = 1; i <= 26; i++) {
   const pid = `prop-approved-${String(i).padStart(2, '0')}`;
   w.npc(residents[0]).submit({
    idempotencyKey: `prop-create-${pid}`, expectedVersion: v(),
    action: { type: 'COMMUNITY_PROPOSE', actorId: residents[0], proposalId: pid, areaId: 'courtyard-commons', summary: `Hofabsprache Nummer ${i} fuer den Alltag` }
   });
   for (const rid of residents) {
    w.npc(rid).submit({
     idempotencyKey: `prop-vote-${pid}-${rid}`, expectedVersion: v(),
     action: { type: 'COMMUNITY_VOTE', actorId: rid, proposalId: pid, vote: 'YES' }
    });
   }
  }
  assert.equal(Object.keys(w.communityConsentState().proposals).length, 26);

  // V1 COMMUNITY_ARCHIVE only archives REJECTED -> must still reject with COMMUNITY_ARCHIVE_NOT_READY
  assert.throws(() => w.communityControl({
   idempotencyKey: 'community-control-v1-try-01', expectedVersion: v(), action: { type: 'COMMUNITY_ARCHIVE' }
  }), /COMMUNITY_ARCHIVE_NOT_READY/);

  // New COMMUNITY_ARCHIVE_COMPLETED archives up to 16 completed unreferenced proposals
  w.communityControl({
   idempotencyKey: 'community-control-done-0001', expectedVersion: v(), action: { type: 'COMMUNITY_ARCHIVE_COMPLETED' }
  });
  const after = w.communityConsentState();
  assert.equal(Object.keys(after.proposals).length, 10);
  assert.equal(after.archived.count, 16);

  // Subsequent proposal succeeds without deadlock
  w.npc(residents[0]).submit({
   idempotencyKey: 'prop-create-after-archive', expectedVersion: v(),
   action: { type: 'COMMUNITY_PROPOSE', actorId: residents[0], proposalId: 'prop-after-archive', areaId: 'courtyard-commons', summary: 'Neue Hofabsprache nach Archivierung' }
  });
  assert.ok(w.communityConsentState().proposals['prop-after-archive']);

  const beforeHash = w.verify().stateHash;
  await app.stop();
  app = null;

  app = createSandboxServer({ databaseFile: db, port: 0, token: TOKEN, layoutRevision: 'P07', enableGovernance: false, autoDevelopment: false });
  assert.equal(app.world.verify().stateHash, beforeHash);
 } finally {
  if (app) await app.stop();
  rmSync(dir, { recursive: true, force: true });
 }
});

test('3-tier institutions, founder URBAN_PLANNING/FINANCE scopes, office admin cases, and SQLite replay', async () => {
 const dir = mkdtempSync(join(tmpdir(), 'alw-inst-v2-'));
 const db = join(dir, 'world.sqlite');
 let core;
 try {
  core = createLivingCore({ databaseFile: db });
  const seed = { ...makeHouseSeed(17, 'delivery_delay', 4, 3, 'P07'), founderAuthorityVersion: 2 };
  const w = core.createWorld(seed);
  const residents = w.frame().residents.map(r => r.id);
  const [lea, ben, nora] = residents;
  const v = () => w.frame().worldVersion;
  const now = () => w.frame().simMinute;

  // 1. Tier 1: HABIT (immediate, binds only actor)
  w.npc(lea).submit({
   idempotencyKey: 'inst-habit-lea-01', expectedVersion: v(),
   action: { type: 'INSTITUTION_PROPOSE', actorId: lea, institutionId: 'habit-lea-morning', tier: 'HABIT', title: 'Morgendlicher Gartenrundgang', resourceId: 'garden', slots: [{ startMinute: 420, endMinute: 480, holderId: lea }] }
  });
  assert.equal(w.institutionsState().items['habit-lea-morning'].status, 'ACTIVE');

  // 2. Tier 2: LOCAL_AGREEMENT (requires all participants + affected owners)
  w.npc(lea).submit({
   idempotencyKey: 'inst-agree-wb-01', expectedVersion: v(),
   action: {
    type: 'INSTITUTION_PROPOSE', actorId: lea, institutionId: 'agree-workbench-slots', tier: 'LOCAL_AGREEMENT',
    title: 'Werkbank-Schichtplan Nord', participantIds: [lea, ben], affectedOwnerIds: [nora],
    resourceId: 'workbench', slots: [{ startMinute: 480, endMinute: 600, holderId: lea }], expiresAt: now() + 2880
   }
  });
  assert.equal(w.institutionsState().items['agree-workbench-slots'].status, 'PROPOSED');
  w.npc(ben).submit({ idempotencyKey: 'inst-consent-ben-01', expectedVersion: v(), action: { type: 'INSTITUTION_CONSENT', actorId: ben, institutionId: 'agree-workbench-slots' } });
  assert.equal(w.institutionsState().items['agree-workbench-slots'].status, 'PROPOSED', 'still awaiting affected owner consent');
  w.npc(nora).submit({ idempotencyKey: 'inst-consent-nora-01', expectedVersion: v(), action: { type: 'INSTITUTION_CONSENT', actorId: nora, institutionId: 'agree-workbench-slots' } });
  assert.equal(w.institutionsState().items['agree-workbench-slots'].status, 'ACTIVE');

  // Verify slot conflict helper sees active agreement
  const conflict = checkInstitutionalSlotConflict(Object.values(w.institutionsState().items), {
   resourceId: 'workbench', actorId: ben, simMinute: 500
  });
  assert.equal(conflict.conflict, true);
  assert.equal(conflict.holderId, lea);

  // 3. Tier 3: PUBLIC_RULE (founder mandate + owner consent required)
  w.npc(ben).submit({
   idempotencyKey: 'inst-pub-prop-01', expectedVersion: v(),
   action: {
    type: 'INSTITUTION_PROPOSE', actorId: ben, institutionId: 'rule-market-hours', tier: 'PUBLIC_RULE',
    title: 'Marktzeiten am Nordplatz', affectedOwnerIds: [nora], resourceId: 'market', expiresAt: now() + 4320
   }
  });
  assert.throws(() => w.npc(lea).submit({
   idempotencyKey: 'inst-pub-enact-fail-mandate', expectedVersion: v(),
   action: { type: 'INSTITUTION_ENACT_PUBLIC', actorId: lea, institutionId: 'rule-market-hours' }
  }), /FOUNDER_MANDATE_REQUIRED/);

  // Grant URBAN_PLANNING & FINANCE scopes
  w.npc(lea).submit({ idempotencyKey: 'mandate-urban-01', expectedVersion: v(), action: { type: 'FOUNDER_MANDATE_SET', actorId: lea, scope: 'URBAN_PLANNING', expiresAt: now() + 2880 } });
  w.npc(lea).submit({ idempotencyKey: 'mandate-finance-01', expectedVersion: v(), action: { type: 'FOUNDER_MANDATE_SET', actorId: lea, scope: 'FINANCE', expiresAt: now() + 2880 } });

  // Still blocked until affected owner consents
  assert.throws(() => w.npc(lea).submit({
   idempotencyKey: 'inst-pub-enact-fail-owner', expectedVersion: v(),
   action: { type: 'INSTITUTION_ENACT_PUBLIC', actorId: lea, institutionId: 'rule-market-hours' }
  }), /INSTITUTION_OWNER_CONSENT_REQUIRED/);

  w.npc(nora).submit({ idempotencyKey: 'inst-pub-consent-nora', expectedVersion: v(), action: { type: 'INSTITUTION_CONSENT', actorId: nora, institutionId: 'rule-market-hours' } });
  w.npc(lea).submit({ idempotencyKey: 'inst-pub-enact-ok', expectedVersion: v(), action: { type: 'INSTITUTION_ENACT_PUBLIC', actorId: lea, institutionId: 'rule-market-hours' } });
  assert.equal(w.institutionsState().items['rule-market-hours'].status, 'ACTIVE');

  // Verify live expansion projection reflects all 3 active institutions
  const exp = projectLiveExpansion(w.frame(), { institutions: w.institutionsState(), founderAuthority: w.founderAuthorityState() });
  assert.equal(exp.activeInstitutions, 3);

  // 4. Office admin case queue: non-mandated can prepare/review, only mandated founder can approve
  w.npc(ben).submit({ idempotencyKey: 'case-open-01', expectedVersion: v(), action: { type: 'OFFICE_CASE_OPEN', actorId: ben, caseId: 'case-east-park-01', kind: 'URBAN_PLANNING', summary: 'Ostpark-Erweiterung pruefen' } });
  w.npc(ben).submit({ idempotencyKey: 'case-review-01', expectedVersion: v(), action: { type: 'OFFICE_CASE_TRANSITION', actorId: ben, caseId: 'case-east-park-01', toStatus: 'REVIEW', note: 'Unterlagen vollstaendig' } });
  assert.throws(() => w.npc(ben).submit({
   idempotencyKey: 'case-approve-fail', expectedVersion: v(),
   action: { type: 'OFFICE_CASE_TRANSITION', actorId: ben, caseId: 'case-east-park-01', toStatus: 'APPROVED' }
  }), /FOUNDER_MANDATE_REQUIRED/);
  w.npc(lea).submit({ idempotencyKey: 'case-approve-ok', expectedVersion: v(), action: { type: 'OFFICE_CASE_TRANSITION', actorId: lea, caseId: 'case-east-park-01', toStatus: 'APPROVED', note: 'Freigegeben mit Mandat' } });
  w.npc(lea).submit({ idempotencyKey: 'case-exec-ok', expectedVersion: v(), action: { type: 'OFFICE_CASE_TRANSITION', actorId: lea, caseId: 'case-east-park-01', toStatus: 'EXECUTED' } });
  w.npc(ben).submit({ idempotencyKey: 'case-close-ok', expectedVersion: v(), action: { type: 'OFFICE_CASE_TRANSITION', actorId: ben, caseId: 'case-east-park-01', toStatus: 'CLOSED' } });
  assert.equal(w.officeWorkState().cases['case-east-park-01'].status, 'CLOSED');
  assert.equal(w.officeWorkState().cases['case-east-park-01'].decidedById, lea);

  // 5. FOUNDER_MAP_APPROVE unlocks MAP_EXPAND under founderAuthority
  w.npc(lea).submit({
   idempotencyKey: 'founder-map-approve-01', expectedVersion: v(),
   action: { type: 'FOUNDER_MAP_APPROVE', actorId: lea, width: 88, height: 45, contextId: 'park', expiresAt: now() + 1440 }
  });
  assert.equal(w.founderAuthorityState().mapApprovals.length, 1);

  const beforeHash = w.verify().stateHash;
  const worldId = w.frame().worldId;
  core.close();
  core = null;

  core = createLivingCore({ databaseFile: db });
  assert.equal(core.world(worldId, { domainContractVersion: 2 }).verify().stateHash, beforeHash);
 } finally {
  if (core) core.close();
  rmSync(dir, { recursive: true, force: true });
 }
});

test('Governance V2 requires strict candidate majority (> 50% of ballots) instead of turnout-only', () => {
 const people = Object.fromEntries(['a', 'b', 'c', 'd', 'e', 'f'].map(id => [id, { id, name: id, kind: 'NPC', contextId: 'yard' }]));
 const state = {
  simMinute: 10000,
  people,
  household: {},
  localSpace: { config: { houseProfile: { layoutRevision: 'ALW_P07' } } },
  governance: {
   ruleVersion: 2,
   leaderId: 'a',
   founderId: 'a',
   appointedAt: 0,
   nextElectionAt: 4320,
   mandate: 'FOUNDING',
   election: {
    openedAt: 9000,
    closesAt: 9720,
    electorate: ['a', 'b', 'c', 'd', 'e', 'f'],
    // 4 ballots (quorum > 3), split 2-2 -> NO strict majority!
    votes: { a: 'a', b: 'a', c: 'b', d: 'b' }
   },
   lastResult: null
  }
 };
 const tieChange = prepareGovernanceAction(state, { type: 'GOVERNANCE_CLOSE_ELECTION', actorId: 'world' });
 assert.equal(tieChange.payload.result.winnerId, null);
 assert.equal(tieChange.payload.result.winnerVotes, 2);
 applyGovernanceEvent(state, tieChange.type, null, tieChange.payload);
 validateGovernance(state);

 // Now 3 out of 4 votes for 'b' -> strict majority (> 2) elects 'b'
 state.simMinute = 20000;
 state.governance.election = {
  openedAt: 19000,
  closesAt: 19720,
  electorate: ['a', 'b', 'c', 'd', 'e', 'f'],
  votes: { a: 'b', b: 'b', c: 'b', d: 'a' }
 };
 const winChange = prepareGovernanceAction(state, { type: 'GOVERNANCE_CLOSE_ELECTION', actorId: 'world' });
 assert.equal(winChange.payload.result.winnerId, 'b');
 assert.equal(winChange.payload.result.winnerVotes, 3);
 applyGovernanceEvent(state, winChange.type, null, winChange.payload);
 assert.equal(state.governance.leaderId, 'b');
 validateGovernance(state);
});
