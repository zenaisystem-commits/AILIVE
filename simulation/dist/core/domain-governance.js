import { clone } from './canonical.js';
import { WorldError } from './types.js';
const TERM_MINUTES = 3 * 1440;
const VOTING_MINUTES = 720;
export const GOVERNANCE_EVENTS = [
    'GovernanceFoundedV1',
    'GovernanceRuleUpgradedV2',
    'GovernanceElectionOpenedV1',
    'GovernanceVoteCastV1',
    'GovernanceElectionClosedV1'
];
const fail = (code)=>{
    throw new WorldError(code, code);
};
const residents = (s)=>Object.keys(s.people).filter((id)=>s.people[id].kind === 'NPC').sort();
const minute = (n)=>Number.isSafeInteger(n) && n >= 0;
export function leadershipStyle(s) {
    const traits = s.personalities.profiles.find((p)=>p.personId === s.governance?.leaderId)?.traits;
    if (!traits) return null;
    const options = [
        {
            id: 'SUPPLY',
            score: traits.persistence + 10 - traits.uncertaintyTolerance
        },
        {
            id: 'BUILD',
            score: traits.initiative + traits.uncertaintyTolerance
        },
        {
            id: 'COMMUNITY',
            score: traits.curiosity + 10 - traits.quietPreference
        }
    ];
    return options.slice().sort((a, b)=>b.score - a.score)[0].id;
}
export function prepareGovernanceAction(s, a) {
    const g = s.governance;
    const now = s.simMinute;
    if (Object.keys(a).length !== (a.type === 'GOVERNANCE_VOTE' || a.type === 'GOVERNANCE_FOUND' ? 3 : 2)) fail('GOVERNANCE_INVALID_ACTION');
    if (a.type === 'GOVERNANCE_FOUND') {
        const voters = residents(s);
        if (g || a.actorId !== 'world' || !s.household || !String(s.localSpace?.config.houseProfile?.layoutRevision ?? '').endsWith('_P07') || voters.length < 2 || !minute(a.draw) || a.draw >= voters.length) fail('GOVERNANCE_FOUNDING_DENIED');
        const leaderId = voters[a.draw];
        return {
            type: 'GovernanceFoundedV1',
            actorId: null,
            affectedIds: [
                leaderId
            ],
            visibility: 'PUBLIC',
            payload: {
                draw: a.draw,
                leaderId
            }
        };
    }
    if (!g) throw new WorldError('GOVERNANCE_UNAVAILABLE', 'No settlement leadership');
    if (a.type === 'GOVERNANCE_UPGRADE_V2') {
        if (a.actorId !== 'world' || g.ruleVersion === 2 || g.election) fail('GOVERNANCE_UPGRADE_DENIED');
        return {
            type: 'GovernanceRuleUpgradedV2',
            actorId: null,
            affectedIds: [
                g.leaderId
            ],
            visibility: 'INTERNAL',
            payload: {
                ruleVersion: 2
            }
        };
    }
    if (a.type === 'GOVERNANCE_OPEN_ELECTION') {
        if (a.actorId !== 'world' || g.election || now < g.nextElectionAt) fail('GOVERNANCE_ELECTION_NOT_DUE');
        const election = {
            openedAt: now,
            closesAt: now + VOTING_MINUTES,
            electorate: residents(s),
            votes: {}
        };
        return {
            type: 'GovernanceElectionOpenedV1',
            actorId: null,
            affectedIds: election.electorate,
            visibility: 'PUBLIC',
            payload: {
                election
            }
        };
    }
    const election = g.election;
    if (!election) throw new WorldError('GOVERNANCE_NO_ELECTION', 'No open settlement election');
    if (a.type === 'GOVERNANCE_VOTE') {
        if (now >= election.closesAt || !election.electorate.includes(a.actorId) || !election.electorate.includes(a.candidateId) || Object.hasOwn(election.votes, a.actorId)) fail('GOVERNANCE_VOTE_DENIED');
        return {
            type: 'GovernanceVoteCastV1',
            actorId: a.actorId,
            affectedIds: [
                a.actorId
            ],
            visibility: 'PRIVATE',
            payload: {
                candidateId: a.candidateId
            }
        };
    }
    const ballots = Object.values(election.votes);
    if (a.actorId !== 'world' || now < election.closesAt && ballots.length !== election.electorate.length) fail('GOVERNANCE_ELECTION_STILL_OPEN');
    const counts = new Map(election.electorate.map((id)=>[
            id,
            0
        ]));
    for (const id of ballots)counts.set(id, counts.get(id) + 1);
    const ranked = election.electorate.slice().sort((a, b)=>counts.get(b) - counts.get(a) || Number(b === g.leaderId) - Number(a === g.leaderId));
    const topVotes = counts.get(ranked[0]) ?? 0;
    const quorum = ballots.length > election.electorate.length / 2;
    const winnerId = g.ruleVersion === 2 ? quorum && topVotes > ballots.length / 2 ? ranked[0] : null : quorum ? ranked[0] : null;
    const result = {
        closedAt: now,
        winnerId,
        turnout: ballots.length,
        electorateSize: election.electorate.length,
        ...g.ruleVersion === 2 ? {
            winnerVotes: topVotes
        } : {}
    };
    return {
        type: 'GovernanceElectionClosedV1',
        actorId: null,
        affectedIds: [
            winnerId ?? g.leaderId
        ],
        visibility: 'PUBLIC',
        payload: {
            result
        }
    };
}
export function applyGovernanceEvent(s, type, actorId, p) {
    if (type === 'GovernanceFoundedV1') {
        s.governance = {
            leaderId: p.leaderId,
            founderId: p.leaderId,
            appointedAt: s.simMinute,
            nextElectionAt: s.simMinute + TERM_MINUTES,
            mandate: 'FOUNDING',
            election: null,
            lastResult: null
        };
        return;
    }
    const g = s.governance;
    if (type === 'GovernanceRuleUpgradedV2') {
        g.ruleVersion = 2;
        return;
    }
    if (type === 'GovernanceElectionOpenedV1') g.election = clone(p.election);
    else if (type === 'GovernanceVoteCastV1') g.election.votes[actorId] = p.candidateId;
    else {
        const result = p.result;
        if (result.winnerId) {
            g.leaderId = result.winnerId;
            g.appointedAt = s.simMinute;
            g.mandate = 'ELECTED';
        }
        g.nextElectionAt = s.simMinute + TERM_MINUTES;
        g.lastResult = clone(result);
        g.election = null;
    }
}
export function validateGovernance(s) {
    const g = s.governance;
    if (!g) return;
    const e = g.election, r = g.lastResult;
    const v2ResultValid = !r || g.ruleVersion !== 2 || minute(r.winnerVotes ?? -1) && r.winnerVotes <= r.turnout && Boolean(r.winnerId) === (r.turnout > r.electorateSize / 2 && r.winnerVotes > r.turnout / 2);
    const v1ResultValid = !r || g.ruleVersion === 2 || r.winnerVotes === undefined && Boolean(r.winnerId) === r.turnout > r.electorateSize / 2;
    if (g.ruleVersion !== undefined && g.ruleVersion !== 1 && g.ruleVersion !== 2 || s.people[g.leaderId]?.kind !== 'NPC' || s.people[g.founderId]?.kind !== 'NPC' || !minute(g.appointedAt) || g.appointedAt > s.simMinute || ![
        'FOUNDING',
        'ELECTED'
    ].includes(g.mandate) || g.mandate === 'FOUNDING' && g.leaderId !== g.founderId || !minute(g.nextElectionAt) || g.nextElectionAt !== (r?.closedAt ?? g.appointedAt) + TERM_MINUTES || r && (!minute(r.closedAt) || r.closedAt > s.simMinute || !minute(r.turnout) || !minute(r.electorateSize) || r.electorateSize < 2 || r.turnout > r.electorateSize || !v1ResultValid || !v2ResultValid || r.winnerId !== null && (r.winnerId !== g.leaderId || r.closedAt !== g.appointedAt)) || e && (!minute(e.openedAt) || e.openedAt < g.nextElectionAt || e.openedAt > s.simMinute || e.closesAt !== e.openedAt + VOTING_MINUTES || e.electorate.length < 2 || e.electorate.join('|') !== [
        ...new Set(e.electorate)
    ].sort().join('|') || e.electorate.some((id)=>s.people[id]?.kind !== 'NPC') || Object.entries(e.votes).some(([id, v])=>!e.electorate.includes(id) || !e.electorate.includes(v)))) fail('GOVERNANCE_STATE_INVALID');
}
