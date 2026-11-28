import { opportunityKinds } from './social-opportunity-kinds.js';
export { opportunityKinds } from './social-opportunity-kinds.js';
/** P1.1 Social Origins: a trusted host attests opportunities and participant presence;
 * contact identity is materialized ONLY by a separately recorded encounter.
 * An unscheduled stranger's attendance is an explicit host attestation, not a
 * physics or location fact inferred by the model. No LLM or background ticks.
 */
import { clone } from './canonical.js';
import { WorldError } from './types.js';
import { canAdmitGuest, admitOpportunityGuest } from './population.js';
import { guestFor, edgeKey, GRAPH_LIMITS } from './social-graph.js';
const MAX_OPEN = 64, WINDOW = 180;
function check(ok, msg) { if (!ok)
    throw new WorldError('INVALID_SOCIAL_ORIGIN', msg); }
const obj = (v, keys) => {
    check(!!v && typeof v === 'object' && !Array.isArray(v) &&
        JSON.stringify(Object.keys(v).sort()) === JSON.stringify(keys.slice().sort()), 'Incorrect fields');
};
const validId = (v) => typeof v === 'string' && v.length >= 1 && v.length <= 100;
const int = (v, min, max) => Number.isSafeInteger(v) && Number(v) >= min && Number(v) <= max;
const unique = (v) => new Set(v).size === v.length;
const atLocation = (state, id, location) => {
    const a = state.scheduler.agents[id];
    return state.people[id]?.kind === 'NPC' && a && a.locationId === location && a.transit === null;
};
const known = (state, a, b) => state.relationships.some(t => t.fromId === a && t.toId === b && t.familiarity > 0) ||
    !!state.intelligence?.socialNetwork?.graph?.edges[edgeKey(a, b)] ||
    Object.values(state.intelligence?.socialNetwork?.graph?.histories ?? {}).some(h => h.personIds.includes(a) && h.personIds.includes(b));
const presentInOpportunity = (state, o, id) => state.people[id] ?
    o.participantIds.includes(id) && atLocation(state, id, o.locationId) :
    !!state.intelligence?.socialNetwork?.graph && !!o.guestIds?.includes(id) && guestFor(state, id)?.status === 'LOCAL' &&
        state.intelligence.socialNetwork.graph.presence[id]?.locationId === o.locationId;
export function prepareOriginsEnable(state) {
    check(state.intelligence?.socialNetwork && !state.intelligence.socialNetwork.origins, 'P1.0 opt-in required, P1.1 already enabled');
    return { type: 'SocialOriginsEnabled', actorId: null, affectedIds: [], visibility: 'INTERNAL', payload: { schemaVersion: 1 } };
}
export function prepareOpportunity(state, r) {
    obj(r, ['kind', 'locationId', 'participantIds', 'sketchIds', 'ambientCount', 'facilitatorId', ...(r.guestIds !== undefined ? ['guestIds'] : []), ...(r.historyId !== undefined ? ['historyId'] : []), ...(r.witnessEventId !== undefined ? ['witnessEventId'] : [])]);
    const net = state.intelligence?.socialNetwork, origins = net?.origins;
    check(origins && opportunityKinds(state).includes(r.kind) &&
        validId(r.locationId) && !!state.locations[r.locationId], 'P1.1 and a valid venue required');
    check(Array.isArray(r.participantIds) && r.participantIds.length + (r.guestIds?.length ?? 0) > 0 && r.participantIds.length <= 12 &&
        r.participantIds.every(id => validId(id) && atLocation(state, id, r.locationId)) && unique(r.participantIds), 'Participants must be distinct, present, active NPCs');
    check((r.guestIds === undefined && r.historyId === undefined) || net.graph, 'P1.2 fields need opt-in');
    if (r.guestIds !== undefined)
        check(Array.isArray(r.guestIds) && r.guestIds.length <= 20 && unique(r.guestIds) && r.guestIds.every(id => validId(id) && guestFor(state, id)?.status === 'LOCAL'), 'Unknown/nonlocal guest attendee');
    if (r.witnessEventId !== undefined) {
        const w = net.witnesses?.records[r.witnessEventId];
        check(w && w.at === state.simMinute && w.locationId === r.locationId &&
            r.participantIds.length === 1 && r.participantIds[0] === w.witnessId &&
            r.guestIds?.length === 1 && r.guestIds[0] === w.guestId &&
            r.ambientCount === 0 && r.sketchIds.length === 0 && r.facilitatorId === null && r.kind === 'PUBLIC', 'Observed opportunity needs an exact same-minute witness and original attendees');
    }
    if (net.graph)
        for (const id of r.guestIds ?? []) {
            const previous = net.graph.presence[id];
            check(!previous || previous.at !== state.simMinute || previous.locationId === r.locationId, 'Guest cannot attend two venues at the same time');
        }
    check(Array.isArray(r.sketchIds) && r.sketchIds.length <= 20 && unique(r.sketchIds) &&
        r.sketchIds.every(id => validId(id) && net.sketches[id]?.status === 'DRAFT'), 'Unknown/unavailable candidate');
    check(int(r.ambientCount, 0, 30) && (r.ambientCount + r.sketchIds.length > 0 || !!net.graph && r.participantIds.length + (r.guestIds?.length ?? 0) >= 2), 'No encounterable attendees');
    check(r.facilitatorId === null || [...r.participantIds, ...r.guestIds ?? []].includes(r.facilitatorId), 'Facilitator must attend');
    if (r.historyId !== undefined) {
        const h = net.graph?.histories[r.historyId];
        const attendees = [...r.participantIds, ...r.guestIds ?? [], ...r.sketchIds];
        check(h && h.at <= state.simMinute && h.personIds.every(id => attendees.includes(id)), 'Shared history must already exist and concern these attendees');
    }
    if (['SCHOOL_REUNION', 'FAMILY_CONNECTION'].includes(r.kind)) {
        const h = net.graph?.histories[r.historyId ?? ''];
        check(h && h.kind === (r.kind === 'SCHOOL_REUNION' ? 'SCHOOL' : 'FAMILY') && r.ambientCount === 0 &&
            r.sketchIds.every(id => h.personIds.includes(id)), 'School/family requires preconfirmed identity-specific history; no anonymous relatives');
    }
    if (r.kind === 'SHOPPING')
        check(['bookstore'].includes(r.locationId), 'Shopping needs an existing shop');
    if (['PUBLIC_EVENT', 'STRANGER_CONVERSATION'].includes(r.kind))
        check(r.locationId !== 'apartment', 'Public encounters need a public venue');
    if (r.kind === 'NEIGHBORHOOD')
        check(['apartment', 'park'].includes(r.locationId), 'Neighborhood needs homes or the local park');
    if (r.kind === 'SHARED_HOBBY')
        check(['park', 'library', 'workshop', 'hall'].includes(r.locationId), 'Hobby needs a suitable venue');
    if (net.graph && r.kind === 'FRIEND_INTRO') {
        const facilitator = r.facilitatorId;
        const knowsTarget = (target) => !!facilitator && (!!net.graph.edges[edgeKey(facilitator, target)] ||
            Object.values(net.graph.histories).some(h => h.personIds.includes(facilitator) && h.personIds.includes(target)));
        check([...(r.guestIds ?? []), ...r.sketchIds].filter(id => id !== facilitator).length > 0 && [...(r.guestIds ?? []), ...r.sketchIds].filter(id => id !== facilitator).every(knowsTarget), 'Introducer must already know the lightweight attendees');
    }
    if (r.kind === 'FRIEND_INTRO') {
        check(r.facilitatorId !== null && [...r.participantIds, ...r.guestIds ?? []].some(id => id !== r.facilitatorId &&
            (net.graph ? known(state, id, r.facilitatorId) : state.relationships.some(t => t.fromId === id && t.toId === r.facilitatorId && t.familiarity > 0))), 'Friend introduction needs a real pre-existing link to the facilitator');
    }
    if (r.kind === 'WORKPLACE')
        check(r.participantIds.some(id => state.scheduler.agents[id].activity === 'WORK'), 'A workplace opportunity needs an on-duty participant');
    if (r.kind === 'PARTY')
        check(['hall', 'cafe'].includes(r.locationId), 'Party needs a supported venue');
    check(Object.values(origins.opportunities).filter(o => state.simMinute <= o.expiresAt).length < MAX_OPEN, 'Too many simultaneous opportunities');
    return { type: 'SocialOpportunityOpened', actorId: null, affectedIds: r.participantIds.slice(), visibility: 'INTERNAL', payload: { request: clone(r) } };
}
const targetKey = (t) => t.kind === 'SKETCH' ? `sketch:${t.id}` : `ambient:${t.seat}`;
export function prepareContactRecognition(state, r) {
    obj(r, ['opportunityId', 'actorId', 'target', 'reaction', 'introducedById']);
    const net = state.intelligence?.socialNetwork, origin = net?.origins?.opportunities[r.opportunityId];
    check(origin && state.simMinute >= origin.at && state.simMinute <= origin.expiresAt, 'Unknown or expired opportunity');
    check(validId(r.actorId) && presentInOpportunity(state, origin, r.actorId), 'Contact needs a co-present original participant');
    check(!!r.target && typeof r.target === 'object' && !Array.isArray(r.target), 'Invalid target');
    if (r.target.kind === 'SKETCH') {
        obj(r.target, ['kind', 'id']);
        check(origin.sketchIds.includes(r.target.id) && net.sketches[r.target.id]?.status === 'DRAFT', 'Candidate not attested or already introduced');
    }
    else if (r.target.kind === 'AMBIENT') {
        obj(r.target, ['kind', 'seat']);
        check(int(r.target.seat, 0, origin.ambientCount - 1), 'No such attested anonymous attendee');
    }
    else
        check(false, 'Unknown encounter target');
    check(!origin.usedTargets.includes(targetKey(r.target)), 'Encounter already registered for this attendee');
    check(['AUTO', 'POSITIVE', 'NEUTRAL', 'NEGATIVE'].includes(r.reaction), 'Invalid reaction');
    check(r.introducedById === null || [...origin.participantIds, ...origin.guestIds ?? []].includes(r.introducedById) &&
        r.introducedById !== r.actorId, 'Introducer must be a distinct attendee');
    if (origin.kind === 'FRIEND_INTRO')
        check(r.introducedById === origin.facilitatorId, 'Friend introduction must name the known facilitator');
    if (net.graph && origin.kind === 'FRIEND_INTRO') {
        const id = r.target.kind === 'SKETCH' ? r.target.id : null;
        check(id && Object.values(net.graph.histories).some(h => h.personIds.includes(origin.facilitatorId) && h.personIds.includes(id)), 'Introducer needs a preconfirmed history with this new person');
    }
    if (origin.historyId && ['SCHOOL_REUNION', 'FAMILY_CONNECTION'].includes(origin.kind)) {
        const h = net.graph.histories[origin.historyId];
        check(r.target.kind === 'SKETCH' && h.personIds.includes(r.actorId) && h.personIds.includes(r.target.id), 'Shared past must match the actual pair');
    }
    if (net.graph)
        check(Object.keys(net.graph.edges).length + 2 <= GRAPH_LIMITS.edges, 'Social graph capacity reached');
    check(canAdmitGuest(state), 'Population capacity reached');
    return { type: 'SocialContactRecognized', actorId: null, affectedIds: state.people[r.actorId] ? [r.actorId] : [], visibility: 'INTERNAL', payload: { request: clone(r) } };
}
export function applySocialOrigin(state, e) {
    const net = state.intelligence.socialNetwork;
    if (e.type === 'SocialOriginsEnabled') {
        net.origins = { schemaVersion: 1, opportunities: {}, registeredCount: 0 };
        return;
    }
    const origins = net.origins;
    if (e.type === 'SocialOpportunityOpened') {
        // Only prune closed/expired opportunities. The eventlog and guest provenance
        // keep the original evidence even after this hot projection is discarded.
        for (const [id, o] of Object.entries(origins.opportunities))
            if (o.expiresAt < state.simMinute)
                delete origins.opportunities[id];
        const r = e.payload.request;
        origins.opportunities[e.eventId] = { ...clone(r), eventId: e.eventId, at: state.simMinute,
            expiresAt: state.simMinute + WINDOW, usedTargets: [] };
        if (net.graph)
            for (const id of r.guestIds ?? [])
                net.graph.presence[id] = { at: state.simMinute, locationId: r.locationId };
    }
    else if (e.type === 'SocialContactRecognized') {
        const r = e.payload.request, o = origins.opportunities[r.opportunityId];
        o.usedTargets.push(targetKey(r.target));
        admitOpportunityGuest(state, e, o, r);
        origins.registeredCount++;
    }
}
export function validateOrigins(state) {
    const origins = state.intelligence?.socialNetwork?.origins;
    if (!origins)
        return;
    check(origins.schemaVersion === 1 && int(origins.registeredCount, 0, Number.MAX_SAFE_INTEGER) &&
        Object.keys(origins.opportunities).length <= MAX_OPEN, 'Invalid origins projection');
    for (const [id, o] of Object.entries(origins.opportunities))
        check(id === o.eventId &&
            id.startsWith(state.worldId + ':') && int(o.at, 0, state.simMinute) && o.expiresAt === o.at + WINDOW &&
            !!state.locations[o.locationId] && opportunityKinds(state).includes(o.kind) &&
            Array.isArray(o.participantIds) && o.participantIds.length + (o.guestIds?.length ?? 0) >= 1 && o.participantIds.length <= 12 && unique(o.participantIds) &&
            o.participantIds.every(pid => state.people[pid]?.kind === 'NPC') && Array.isArray(o.sketchIds) && unique(o.sketchIds) &&
            o.sketchIds.length <= 20 && int(o.ambientCount, 0, 30) && Array.isArray(o.usedTargets) && unique(o.usedTargets) &&
            o.usedTargets.every(x => o.sketchIds.some(id => x === `sketch:${id}`) ||
                (x.startsWith('ambient:') && int(Number(x.slice(8)), 0, o.ambientCount - 1) &&
                    x === `ambient:${Number(x.slice(8))}`)), 'Invalid opportunity projection');
    for (const o of Object.values(origins.opportunities)) {
        if (o.guestIds !== undefined)
            check(!!state.intelligence.socialNetwork.graph && Array.isArray(o.guestIds) && o.guestIds.length <= 20 && unique(o.guestIds) && o.guestIds.every(id => !!guestFor(state, id)), 'Invalid guest attendance');
        if (o.historyId !== undefined)
            check(!!state.intelligence.socialNetwork.graph?.histories[o.historyId], 'Invalid history source');
        if (o.graphResolved !== undefined)
            check(o.graphResolved === true && !!state.intelligence.socialNetwork.graph, 'Invalid resolution flag');
    }
    // Validate that surviving P1.1 guests are anchored to their original event.
    for (const g of [...Object.values(state.intelligence.socialNetwork.population?.guests ?? {}),
        ...Object.values(state.intelligence.socialNetwork.population?.archived ?? {})])
        if (g.introduction) {
            check(g.sourceEventId.startsWith(state.worldId + ':') &&
                g.introduction.opportunityEventId.startsWith(state.worldId + ':') &&
                g.introduction.evidence === 'HOST_ATTESTED', 'Invalid persisted encounter evidence');
        }
}
/** Never expose other people's encounters or personal reactions on a person-bound port. */
export function originView(state, personId) {
    const net = state.intelligence?.socialNetwork;
    check(net?.origins && state.people[personId]?.kind === 'NPC', 'Origin view requires an enabled NPC identity');
    const all = [...Object.values(net.population?.guests ?? {}), ...Object.values(net.population?.archived ?? {})];
    return { schemaVersion: 1, personId, contacts: all.filter(g => (g.metById === personId || !!net.graph?.edges[edgeKey(personId, g.id)]) && g.introduction).map(g => {
            const edge = net.graph?.edges[edgeKey(personId, g.id)];
            // The later observer sees their own meeting source, never the first
            // observer's private introduction or its facilitator.
            return g.metById === personId ? {
                id: g.id, name: g.name, firstMetAt: g.firstMetAt, locationId: edge?.firstLocationId ?? g.locationId,
                sourceEventId: g.sourceEventId, origin: clone(g.introduction), sentences: net.graph ? ['Wir haben uns bei einer belegten Begegnung kennengelernt.'] : clone(g.sentences)
            } : { id: g.id, name: g.name, firstMetAt: edge.firstAt, locationId: edge.firstLocationId,
                sourceEventId: edge.sourceEventId, origin: { opportunityEventId: edge.sourceOpportunityId,
                    opportunityKind: edge.sourceKind, introducedById: null, evidence: 'HOST_ATTESTED', targetKey: `guest:${g.id}` }, sentences: ['Wir haben uns bei einer belegten Begegnung kennengelernt.'] };
        }).sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0) };
}
