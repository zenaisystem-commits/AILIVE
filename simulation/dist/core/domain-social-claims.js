import { isKnownResident } from './domain-emigration.js';
import { clone } from './canonical.js';
import { WorldError } from './types.js';
import { ownRelationship } from './domain-contacts.js';
import { directSight } from './local-space-geometry.js';
import { effectiveDomainProfile } from './domain-effective-profile.js';
import { scheduleClaimReview } from './domain-claim-reactions.js';
export const CLAIM_TOPICS = [
    'BROKEN_PROMISE',
    'HIDDEN_RELATIONSHIP',
    'KIND_ACT',
    'UNFAIR_TREATMENT'
];
const rec = (x)=>!!x && typeof x === 'object' && !Array.isArray(x);
const exact = (v, k)=>Object.keys(v).every((x)=>k.includes(x));
const bound = (n, min = -100, max = 100)=>Math.max(min, Math.min(max, n));
const integer = (n, lo = 0, hi = Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(n) && Number(n) >= lo && Number(n) <= hi;
const topicValid = (x)=>CLAIM_TOPICS.includes(x);
const adverse = (x)=>x !== 'KIND_ACT';
function fail(code, reason) {
    throw new WorldError(code, reason);
}
function connection(s, ownerId, otherId) {
    const c = s.socialContacts;
    const r = c && c.schemaVersion >= 2 ? ownRelationship(s, ownerId, otherId) : null;
    const e = c?.schemaVersion === 7 ? c.relationshipEvidence[ownerId]?.[otherId] : undefined;
    return {
        inclination: r?.inclination ?? 0,
        expectation: r?.expectation ?? 0,
        familiarity: r?.familiarity ?? 0,
        trust: e?.trust ?? 0,
        disposition: e?.disposition ?? 0
    };
}
export function appraiseClaim(s, receiverId, speakerId, subjectId, topic, chainLength) {
    const speaker = connection(s, receiverId, speakerId), subject = connection(s, receiverId, subjectId);
    const profile = effectiveDomainProfile(s, receiverId) ?? s.personalities.profiles.find((p)=>p.personId === receiverId);
    const uncertaintyTolerance = profile?.traits.uncertaintyTolerance ?? 5;
    const mood = s.localSpace?.moods?.[receiverId]?.valence ?? 0;
    const sign = adverse(topic) ? -1 : 1;
    const terms = {
        sourceRelationship: bound(Math.round(speaker.inclination * .19 + speaker.expectation * .12 + speaker.familiarity * .08), -24, 24),
        subjectRelationship: bound(Math.round(sign * (subject.inclination * .19 + subject.expectation * .08 + subject.disposition * .10)), -26, 26),
        sourceExperience: bound(Math.round(speaker.trust * .25 + speaker.disposition * .12), -22, 22),
        evidence: chainLength > 1 ? -18 : -10,
        uncertainty: 0,
        mood: bound(Math.trunc(mood / 18), -5, 5)
    };
    const unadjusted = 50 + Object.values(terms).reduce((a, b)=>a + b, 0);
    terms.uncertainty = bound(Math.round((50 - unadjusted) * (uncertaintyTolerance - 5) / 16), -10, 10);
    const score = bound(unadjusted + terms.uncertainty, 0, 100);
    const stance = score >= 68 ? 'LEAN_BELIEVE' : score <= 30 ? 'LEAN_DOUBT' : 'UNDECIDED';
    return {
        score,
        stance,
        status: 'UNVERIFIED',
        terms,
        consideredResponse: stance === 'UNDECIDED' ? 'ASK_FOR_EVIDENCE' : stance === 'LEAN_BELIEVE' ? 'VERIFY_LATER' : 'KEEP_PRIVATE'
    };
}
export function prepareSocialClaimAction(s, a) {
    if ((s.localSpace?.config.schemaVersion ?? 0) < 7) fail('FEATURE_NOT_ENABLED', 'M3d social claims require opt-in local-space V7');
    if (!rec(a) || ![
        'TELL_CLAIM',
        'RELAY_CLAIM'
    ].includes(a.type) || !exact(a, a.type === 'TELL_CLAIM' ? [
        'type',
        'actorId',
        'recipientId',
        'subjectId',
        'topic',
        'commitmentRef'
    ] : [
        'type',
        'actorId',
        'recipientId',
        'claimId'
    ])) fail('INVALID_SOCIAL_CLAIM', 'Invalid speech act');
    if (!s.people[a.actorId] || !s.people[a.recipientId] || a.actorId === a.recipientId) fail('INVALID_SOCIAL_CLAIM', 'Unknown/identical speaker and listener');
    const l = s.localSpace, at = s.simMinute, actor = l.positions[a.actorId], other = l.positions[a.recipientId];
    if (!s.scheduler.enabled || s.scheduler.agents[a.actorId]?.activity !== 'WAIT' || s.scheduler.agents[a.recipientId]?.activity !== 'WAIT') fail('ACTION_BUSY', 'Speech requires non-travelling participants free of other activities');
    if (!actor?.tile || !other?.tile || actor.goal !== null || other.goal !== null || actor.contextId !== other.contextId || Math.max(Math.abs(actor.tile.x - other.tile.x), Math.abs(actor.tile.y - other.tile.y)) > 2 || !directSight(s, actor.tile, other.tile)) fail('NOT_COPRESENT', 'Speech requires stationary participants in short, unobstructed hearing range');
    let topic, subjectId, originEventId = null, sourceEventId = null, chain, commitmentRef;
    if (a.type === 'TELL_CLAIM') {
        if (!topicValid(a.topic) || !s.people[a.subjectId] || a.subjectId === a.recipientId || a.subjectId === a.actorId && a.commitmentRef === undefined) fail('INVALID_SOCIAL_CLAIM', 'Claim must name a distinct fictional subject');
        topic = a.topic;
        subjectId = a.subjectId;
        chain = [
            a.actorId
        ];
        if (a.commitmentRef !== undefined) {
            const ref = a.commitmentRef;
            const own = typeof ref === 'string' && ref.length <= 128 && Object.values(s.socialCommitments?.records ?? {}).find((r)=>(r.requesterId === a.actorId || r.promisorId === a.actorId) && r.proposedEventId === ref && r.promisorId === subjectId && r.acceptedAt !== null && [
                    'FULFILLED',
                    'MISSED'
                ].includes(r.status));
            if (l.config.schemaVersion < 9 || topic !== 'BROKEN_PROMISE' || !own) fail('NO_PERSONAL_EVIDENCE', 'Incident reference requires an own resolved accepted agreement');
            commitmentRef = ref;
        }
        if (l.socialClaims[a.recipientId].received.some((x)=>x.speakerId === a.actorId && x.subjectId === subjectId && x.topic === topic && at - x.at < 60)) fail('CLAIM_COOLDOWN', 'The same speaker cannot repeat this accusation within 60 model minutes');
    } else {
        if (typeof a.claimId !== 'string' || a.claimId.length > 128) fail('INVALID_SOCIAL_CLAIM', 'Invalid own claim reference');
        const previous = l.socialClaims[a.actorId].received.find((x)=>x.eventId === a.claimId);
        if (!previous) fail('NO_PERSONAL_EVIDENCE', 'Cannot relay a claim the speaker has not personally received');
        if (previous.chain.length >= 4 || previous.chain.includes(a.recipientId) || previous.subjectId === a.recipientId) fail('CIRCULAR_CLAIM', 'No recursive/unbounded rumor chain');
        if (l.socialClaims[a.recipientId].received.some((x)=>x.originEventId === previous.originEventId)) fail('DUPLICATE_CLAIM', 'Listener already has this origin');
        topic = previous.topic;
        subjectId = previous.subjectId;
        originEventId = previous.originEventId;
        sourceEventId = previous.eventId;
        chain = [
            ...previous.chain,
            a.actorId
        ];
        commitmentRef = previous.commitmentRef;
    }
    if (l.socialClaims[a.actorId].spoken.filter((x)=>at - x.at < 60).length >= 6) fail('CLAIM_RATE_LIMIT', 'Speaker reached the bounded hourly speech budget');
    const assessment = appraiseClaim(s, a.recipientId, a.actorId, subjectId, topic, chain.length);
    return {
        type: 'SocialClaimSharedV1',
        actorId: a.actorId,
        affectedIds: [
            a.actorId,
            a.recipientId
        ],
        visibility: 'PRIVATE',
        payload: {
            contractVersion: 1,
            action: clone(a),
            at,
            topic,
            subjectId,
            originEventId,
            sourceEventId,
            chain,
            assessment,
            ...commitmentRef === undefined ? {} : {
                commitmentRef
            }
        }
    };
}
export function applySocialClaimChange(s, e) {
    const p = e.payload, speaker = e.actorId, listener = p.action.recipientId;
    const originEventId = p.originEventId ?? e.eventId, statement = {
        eventId: e.eventId,
        originEventId,
        sourceEventId: p.sourceEventId,
        at: p.at,
        speakerId: speaker,
        subjectId: p.subjectId,
        topic: p.topic,
        chain: clone(p.chain),
        assessment: clone(p.assessment),
        ...p.commitmentRef === undefined ? {} : {
            commitmentRef: p.commitmentRef
        }
    };
    const ledger = s.localSpace.socialClaims;
    ledger[listener].received.push(statement);
    if (ledger[listener].received.length > 64) {
        const removed = ledger[listener].received.shift();
        if (s.localSpace.config.schemaVersion >= 9) {
            const reactions = s.localSpace.claimReactions[listener].reviewed;
            s.localSpace.claimReactions[listener].reviewed = reactions.filter((r)=>r.claimEventId !== removed.eventId);
        }
    }
    ledger[speaker].spoken.push({
        eventId: e.eventId,
        at: p.at,
        recipientId: listener,
        subjectId: p.subjectId,
        topic: p.topic,
        originEventId,
        sourceEventId: p.sourceEventId,
        ...p.commitmentRef === undefined ? {} : {
            commitmentRef: p.commitmentRef
        }
    });
    if (ledger[speaker].spoken.length > 64) ledger[speaker].spoken.shift();
    if (s.localSpace.config.schemaVersion >= 9) scheduleClaimReview(s, listener);
}
export function ownSocialClaims(s, ownerId) {
    if (!s.people[ownerId]) fail('UNKNOWN_PERSON', 'Unknown NPC');
    const l = s.localSpace;
    if ((l?.config.schemaVersion ?? 0) < 7) return null;
    return clone(l.socialClaims[ownerId]);
}
function validIncidentRef(s, r) {
    const ref = r.commitmentRef;
    return ref === undefined || (s.localSpace?.config.schemaVersion ?? 0) >= 9 && r.topic === 'BROKEN_PROMISE' && typeof ref === 'string' && ref.length <= 128 && ref.startsWith(s.worldId + ':') && /^[1-9][0-9]*$/.test(ref.slice(s.worldId.length + 1));
}
export function validateSocialClaims(s) {
    const all = s.localSpace?.socialClaims;
    if (!all || Object.keys(all).sort().join('|') !== Object.keys(s.people).sort().join('|')) fail('INVALID_SOCIAL_CLAIM', 'Missing individual speech registers');
    for (const [ownerId, ledger] of Object.entries(all)){
        if (!rec(ledger) || !exact(ledger, [
            'received',
            'spoken'
        ]) || !Array.isArray(ledger.received) || !Array.isArray(ledger.spoken) || ledger.received.length > 64 || ledger.spoken.length > 64) fail('INVALID_SOCIAL_CLAIM', 'Invalid personal speech register');
        for (const r of ledger.received){
            if (!rec(r) || !exact(r, [
                'eventId',
                'originEventId',
                'sourceEventId',
                'at',
                'speakerId',
                'subjectId',
                'topic',
                'chain',
                'assessment',
                'commitmentRef'
            ]) || typeof r.eventId !== 'string' || r.eventId.length > 128 || typeof r.originEventId !== 'string' || r.originEventId.length > 128 || !(r.sourceEventId === null || typeof r.sourceEventId === 'string' && r.sourceEventId.length <= 128) || !integer(r.at, 0, s.simMinute) || !isKnownResident(s, r.speakerId) || r.speakerId === ownerId || !isKnownResident(s, r.subjectId) || !topicValid(r.topic) || !validIncidentRef(s, r) || !Array.isArray(r.chain) || r.chain.length < 1 || r.chain.length > 4 || r.chain.at(-1) !== r.speakerId || r.chain.includes(ownerId) || new Set(r.chain).size !== r.chain.length || r.chain.some((id)=>!isKnownResident(s, id)) || !rec(r.assessment) || !exact(r.assessment, [
                'score',
                'stance',
                'status',
                'terms',
                'consideredResponse'
            ]) || !integer(r.assessment.score, 0, 100) || ![
                'LEAN_BELIEVE',
                'UNDECIDED',
                'LEAN_DOUBT'
            ].includes(r.assessment.stance) || r.assessment.status !== 'UNVERIFIED' || ![
                'ASK_FOR_EVIDENCE',
                'VERIFY_LATER',
                'KEEP_PRIVATE'
            ].includes(r.assessment.consideredResponse) || !rec(r.assessment.terms) || !exact(r.assessment.terms, [
                'sourceRelationship',
                'subjectRelationship',
                'sourceExperience',
                'evidence',
                'uncertainty',
                'mood'
            ]) || Object.keys(r.assessment.terms).length !== 6 || Object.values(r.assessment.terms).some((v)=>!integer(v, -100, 100))) fail('INVALID_SOCIAL_CLAIM', 'Invalid received private evidence');
        }
        for (const r of ledger.spoken){
            if (!rec(r) || !exact(r, [
                'eventId',
                'at',
                'recipientId',
                'subjectId',
                'topic',
                'originEventId',
                'sourceEventId',
                'commitmentRef'
            ]) || typeof r.eventId !== 'string' || r.eventId.length > 128 || !integer(r.at, 0, s.simMinute) || !isKnownResident(s, r.recipientId) || r.recipientId === ownerId || !isKnownResident(s, r.subjectId) || !topicValid(r.topic) || !validIncidentRef(s, r) || typeof r.originEventId !== 'string' || r.originEventId.length > 128 || !(r.sourceEventId === null || typeof r.sourceEventId === 'string' && r.sourceEventId.length <= 128)) fail('INVALID_SOCIAL_CLAIM', 'Invalid outgoing speech receipt');
        }
    }
}
