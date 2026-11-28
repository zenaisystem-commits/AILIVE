import { clone } from './canonical.js';
import { WorldError } from './types.js';
import { directSight } from './local-space-geometry.js';
const fail = (message)=>{
    throw new WorldError('INVALID_CLAIM_REVIEW', message);
};
const record = (x)=>!!x && typeof x === 'object' && !Array.isArray(x);
const sameKeys = (x, keys)=>Object.keys(x).sort().join('|') === keys.sort().join('|');
const validTime = (n, max)=>Number.isSafeInteger(n) && Number(n) >= 0 && Number(n) <= max;
const identity = (s, id)=>Object.hasOwn(s.people, id) || Boolean(s.emigration?.departed?.[id]);
export function pendingClaimReview(s, personId) {
    const space = s.localSpace;
    if ((space?.config.schemaVersion ?? 0) < 9 || !space?.claimReactions?.[personId]) return null;
    const done = new Set(space.claimReactions[personId].reviewed.map((x)=>x.claimEventId));
    return space.socialClaims?.[personId]?.received.find((x)=>!done.has(x.eventId)) ?? null;
}
export function scheduleClaimReview(s, personId) {
    if ((s.localSpace?.config.schemaVersion ?? 0) < 9 || !s.scheduler.enabled || !pendingClaimReview(s, personId) || s.queue.some((t)=>t.kind === 'SOCIAL_CLAIM_REVIEW' && t.personId === personId)) return;
    const task = {
        id: s.scheduler.nextTaskId++,
        at: s.simMinute + 1,
        priority: 3,
        personId,
        kind: 'SOCIAL_CLAIM_REVIEW'
    };
    s.queue.push(task);
    s.queue.sort((a, b)=>a.at - b.at || a.priority - b.priority || a.id - b.id);
}
function canAsk(s, personId, sourceId) {
    const space = s.localSpace, a = space.positions[personId], b = space.positions[sourceId];
    const x = s.scheduler.agents[personId], y = s.scheduler.agents[sourceId];
    return !!a?.tile && !!b?.tile && !a.goal && !b.goal && a.contextId === b.contextId && x?.activity === 'WAIT' && y?.activity === 'WAIT' && !x.transit && !y.transit && Math.max(Math.abs(a.tile.x - b.tile.x), Math.abs(a.tile.y - b.tile.y)) <= 2 && directSight(s, a.tile, b.tile);
}
export function nextClaimReview(s) {
    const task = s.queue[0];
    if (task?.kind !== 'SOCIAL_CLAIM_REVIEW' || (s.localSpace?.config.schemaVersion ?? 0) < 9) return fail('Missing authorized review task');
    const claim = pendingClaimReview(s, task.personId);
    if (!claim) return fail('Orphaned review task');
    const possible = canAsk(s, task.personId, claim.speakerId);
    const { score, stance } = claim.assessment;
    let choice, reason;
    if (claim.topic === 'KIND_ACT') {
        choice = 'KEEP_PRIVATE';
        reason = 'POSITIVE_REPORT';
    } else if (stance === 'LEAN_DOUBT') {
        choice = 'KEEP_PRIVATE';
        reason = 'LOW_CONFIDENCE';
    } else if (stance === 'UNDECIDED') {
        choice = possible ? 'ASK_FOR_EVIDENCE' : 'VERIFY_LATER';
        reason = possible ? 'UNCERTAIN_AND_COPRESENT' : 'UNCERTAIN_BUT_SEPARATED';
    } else {
        choice = 'VERIFY_LATER';
        reason = 'CAUTIOUS_VERIFICATION';
    }
    const next = s.queue.slice(1);
    const outstanding = s.localSpace.socialClaims[task.personId].received.filter((x)=>x.eventId !== claim.eventId && !s.localSpace.claimReactions[task.personId].reviewed.some((y)=>y.claimEventId === x.eventId));
    const follow = outstanding.length ? {
        id: s.scheduler.nextTaskId,
        at: task.at + 1,
        priority: 3,
        personId: task.personId,
        kind: 'SOCIAL_CLAIM_REVIEW'
    } : null;
    return {
        type: 'SocialClaimReactionResolvedV1',
        actorId: null,
        affectedIds: choice === 'ASK_FOR_EVIDENCE' ? [
            task.personId,
            claim.speakerId
        ] : [
            task.personId
        ],
        visibility: 'PRIVATE',
        payload: {
            contractVersion: 1,
            taskId: task.id,
            at: task.at,
            personId: task.personId,
            claimEventId: claim.eventId,
            speakerId: claim.speakerId,
            subjectId: claim.subjectId,
            topic: claim.topic,
            choice,
            questionAsked: choice === 'ASK_FOR_EVIDENCE',
            reason,
            sourceScore: score,
            sourceStance: stance,
            follow
        }
    };
}
export function applyClaimReview(s, e) {
    const p = e.payload;
    const receipt = {
        eventId: e.eventId,
        claimEventId: p.claimEventId,
        at: p.at,
        speakerId: p.speakerId,
        subjectId: p.subjectId,
        topic: p.topic,
        choice: p.choice,
        questionAsked: p.questionAsked,
        reason: p.reason,
        sourceScore: p.sourceScore,
        sourceStance: p.sourceStance
    };
    const list = s.localSpace.claimReactions[p.personId].reviewed;
    list.push(receipt);
    if (list.length > 64) list.shift();
    if (p.questionAsked) {
        const incoming = s.localSpace.claimReactions[p.speakerId].questionsReceived;
        incoming.push({
            eventId: e.eventId,
            at: p.at,
            askedBy: p.personId,
            claimEventId: p.claimEventId,
            subjectId: p.subjectId,
            topic: p.topic
        });
        if (incoming.length > 64) incoming.shift();
    }
    s.simMinute = p.at;
    s.queue.shift();
    s.scheduler.processedTasks++;
    if (p.follow) {
        s.queue.push(p.follow);
        s.scheduler.nextTaskId++;
    }
    s.queue.sort((a, b)=>a.at - b.at || a.priority - b.priority || a.id - b.id);
}
export function ownClaimReactions(s, personId) {
    if (!identity(s, personId)) fail('Unknown NPC');
    return (s.localSpace?.config.schemaVersion ?? 0) >= 9 ? clone(s.localSpace.claimReactions[personId]) : null;
}
export function validateClaimReactions(s) {
    const l = s.localSpace, all = l.claimReactions;
    if (!all || Object.keys(all).sort().join('|') !== Object.keys(s.people).sort().join('|')) fail('Missing private reaction registers');
    for (const [owner, ledger] of Object.entries(all)){
        if (!record(ledger) || !sameKeys(ledger, [
            'reviewed',
            'questionsReceived'
        ]) || !Array.isArray(ledger.reviewed) || !Array.isArray(ledger.questionsReceived) || ledger.reviewed.length > 64 || ledger.questionsReceived.length > 64) fail('Malformed reaction register');
        const keys = new Set();
        for (const r of ledger.reviewed){
            const source = l.socialClaims?.[owner]?.received.find((x)=>x.eventId === r.claimEventId);
            if (!record(r) || !sameKeys(r, [
                'eventId',
                'claimEventId',
                'at',
                'speakerId',
                'subjectId',
                'topic',
                'choice',
                'questionAsked',
                'reason',
                'sourceScore',
                'sourceStance'
            ]) || typeof r.eventId !== 'string' || !r.eventId.startsWith(s.worldId + ':') || typeof r.claimEventId !== 'string' || keys.has(r.claimEventId) || !source || !validTime(r.at, s.simMinute) || r.at < source.at || r.speakerId !== source.speakerId || r.subjectId !== source.subjectId || r.topic !== source.topic || ![
                'ASK_FOR_EVIDENCE',
                'VERIFY_LATER',
                'KEEP_PRIVATE'
            ].includes(r.choice) || r.questionAsked !== (r.choice === 'ASK_FOR_EVIDENCE') || ![
                'UNCERTAIN_AND_COPRESENT',
                'UNCERTAIN_BUT_SEPARATED',
                'CAUTIOUS_VERIFICATION',
                'LOW_CONFIDENCE',
                'POSITIVE_REPORT'
            ].includes(r.reason) || r.sourceScore !== source.assessment.score || r.sourceStance !== source.assessment.stance) fail('Invalid private reaction evidence');
            keys.add(r.claimEventId);
        }
        for (const q of ledger.questionsReceived){
            if (!record(q) || !sameKeys(q, [
                'eventId',
                'at',
                'askedBy',
                'claimEventId',
                'subjectId',
                'topic'
            ]) || typeof q.eventId !== 'string' || !q.eventId.startsWith(s.worldId + ':') || !validTime(q.at, s.simMinute) || !identity(s, q.askedBy) || q.askedBy === owner || typeof q.claimEventId !== 'string' || !q.claimEventId.startsWith(s.worldId + ':') || !identity(s, q.subjectId) || typeof q.topic !== 'string') fail('Malformed incoming question');
        }
        const tasks = s.queue.filter((t)=>t.kind === 'SOCIAL_CLAIM_REVIEW' && t.personId === owner);
        const pending = pendingClaimReview(s, owner);
        if (tasks.length > 1 || (pending ? tasks.length !== 1 : tasks.length !== 0)) fail('Missing/duplicate claim review task');
    }
}
