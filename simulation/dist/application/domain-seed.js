import { clone } from '../core/canonical.js';
import { generateDomainPersonalities } from '../core/portable-personality.js';
import { validateDomainSeed } from '../core/domain-v2.js';
import { DEFAULT_DOMAIN_MEMORY } from '../core/domain-memory.js';
import { DEFAULT_DOMAIN_DECISION } from '../core/domain-decision.js';
import { DEFAULT_DOMAIN_PLANNING, DEFAULT_DOMAIN_PLANNING_V2, DEFAULT_DOMAIN_PLANNING_V3, DEFAULT_DOMAIN_PLANNING_V5 } from '../core/domain-planning.js';
import { DEFAULT_SOCIAL_COMMITMENTS, DEFAULT_SOCIAL_RESPONSE } from '../core/domain-commitments.js';
/** Explicit domain opt-in. No PLAYER, home/work placeholders or physical map. */
export function createDomainSeedV3(input) {
    if (!input || !Array.isArray(input.npcs) || input.contexts !== undefined && !Array.isArray(input.contexts))
        throw new TypeError('Invalid domain input');
    if (input.memory !== undefined && typeof input.memory !== 'boolean' && (!input.memory || typeof input.memory !== 'object' || Array.isArray(input.memory)))
        throw new TypeError('Invalid memory option');
    if (input.decision !== undefined && typeof input.decision !== 'boolean' && (!input.decision || typeof input.decision !== 'object' || Array.isArray(input.decision)))
        throw new TypeError('Invalid decision option');
    if (input.planning !== undefined && (!input.planning || typeof input.planning !== 'object' || Array.isArray(input.planning)))
        throw new TypeError('Invalid planning option');
    if (input.socialCommitments !== undefined && typeof input.socialCommitments !== 'boolean' && (!input.socialCommitments || typeof input.socialCommitments !== 'object' || Array.isArray(input.socialCommitments)))
        throw new TypeError('Invalid social option');
    if (input.socialContacts !== undefined && (!input.socialContacts || typeof input.socialContacts !== 'object' || Array.isArray(input.socialContacts)))
        throw new TypeError('Invalid contact option');
    if (input.socialVisits !== undefined && (!input.socialVisits || typeof input.socialVisits !== 'object' || Array.isArray(input.socialVisits)))
        throw new TypeError('Invalid visit option');
    if (input.localSpace !== undefined && (!input.localSpace || typeof input.localSpace !== 'object' || Array.isArray(input.localSpace)))
        throw new TypeError('Invalid local space');
    if (input.worldInteractions !== undefined && (!input.worldInteractions || typeof input.worldInteractions !== 'object' || Array.isArray(input.worldInteractions)))
        throw new TypeError('Invalid object interactions');
    const contexts = clone(input.contexts?.length ? input.contexts : [{ id: 'context', kind: 'LOGICAL' }]);
    const seed = { schemaVersion: 3, domainContractVersion: 2, rulesetVersion: 2, confirmedByUser: true,
        worldId: input.worldId, simMinute: input.simMinute ?? 0, contexts,
        people: input.npcs.map(p => ({ id: p.id, name: p.name, kind: 'NPC', contextId: p.contextId ?? contexts[0].id })),
        authority: { mode: 'HOST_BOUND_PRINCIPALS' }, personalities: generateDomainPersonalities(input.npcs, input.personalitySeed ?? 509),
        ...(input.founderAuthorityVersion !== undefined ? { founderAuthorityVersion: input.founderAuthorityVersion } : {}),
        ...(input.actionPack !== undefined ? { actionPack: clone(input.actionPack) } : {}),
        ...(input.memory ? { memory: { ...clone(DEFAULT_DOMAIN_MEMORY), ...(input.memory === true ? {} : clone(input.memory)) } } : {}),
        ...(input.decision ? { decision: { ...clone(DEFAULT_DOMAIN_DECISION), ...(input.decision === true ? {} : clone(input.decision)) } } : {}),
        ...(input.socialContacts ? { socialContacts: clone(input.socialContacts) } : {}),
        ...(input.socialVisits ? { socialVisits: clone(input.socialVisits) } : {}),
        ...(input.homeRecovery ? { homeRecovery: clone(input.homeRecovery) } : {}),
        ...(input.worldInteractions ? { worldInteractions: clone(input.worldInteractions) } : {}),
        ...(input.localSpace ? { localSpace: clone(input.localSpace) } : {}),
        ...(input.socialCommitments ? { socialCommitments: { ...clone(DEFAULT_SOCIAL_COMMITMENTS), ...(input.socialCommitments !== true && [2, 3, 4].includes(input.socialCommitments.ruleVersion ?? 0) ? { autoRespond: false, responsePolicy: clone(DEFAULT_SOCIAL_RESPONSE) } : {}), ...(input.socialCommitments === true ? {} : clone(input.socialCommitments)) } } : {}),
        ...(input.planning ? { planning: { ...clone(DEFAULT_DOMAIN_PLANNING), ...(input.planning.ruleVersion === 2 ? clone(DEFAULT_DOMAIN_PLANNING_V2) : {}), ...([3, 4].includes(input.planning.ruleVersion ?? 0) ? clone(DEFAULT_DOMAIN_PLANNING_V3) : {}), ...(input.planning.ruleVersion === 5 ? clone(DEFAULT_DOMAIN_PLANNING_V5) : {}), ...clone(input.planning) } } : {}) };
    validateDomainSeed(seed);
    return seed;
}
