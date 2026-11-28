const neighbor = (a, b) => !!a && !!b && Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y)) <= 1;
const relationValue = (r, k) => Number.isFinite(r?.[k]) ? Number(r?.[k]) : 0;
const usable = (a) => !!a?.tile && !a.goal && !a.inTransit;
const safeList = (items) => Array.isArray(items) ? items : [];
function priorOfferRecently(giver, recipient, history) {
    return history.some(e => e.kind === 'OFFER' && e.actorId === giver.id && e.otherId === recipient.id &&
        e.minute <= giver.minute && e.minute >= giver.minute - 90);
}
/** A small, bounded preference learnt exclusively from accepted/declined real offers.
 * It is not a forged relationship mutation. Relationship values remain actor-owned.
 */
export function foodExperienceModifier(giverId, recipientId, history = []) {
    const relevant = history.filter(e => (e.kind === 'ACCEPT' || e.kind === 'DECLINE') &&
        e.actorId === recipientId && e.otherId === giverId).slice(-3);
    return Math.max(-30, Math.min(24, relevant.reduce((sum, e) => sum + (e.kind === 'ACCEPT' ? 8 : -15), 0)));
}
function candidates({ giver, recipients, history = [], offers = {} }, { threshold = 28, minimumHunger = 70 } = {}) {
    if (!usable(giver) || giver.hunger > 65 || Object.values(offers).some(o => o.from === giver.id && o.status === 'PENDING') ||
        Object.values(offers).filter(o => o.status === 'PENDING').length >= 3)
        return [];
    const options = [];
    for (const r of recipients) {
        if (r.id === giver.id || !usable(r) || !neighbor(giver.tile, r.tile) || r.hunger < minimumHunger ||
            priorOfferRecently(giver, r, safeList(history)))
            continue;
        const reluctance = Math.min(40, Math.max(0, -relationValue(r.relationship, 'inclination')) * .5);
        const score = (r.hunger - giver.hunger) + .45 * relationValue(r.relationship, 'inclination') +
            .20 * relationValue(r.relationship, 'familiarity') + .15 * relationValue(r.relationship, 'expectation') - reluctance +
            foodExperienceModifier(giver.id, r.id, history);
        if (score >= threshold)
            options.push({ recipientId: r.id, score: Math.round(score * 100) / 100, food: 'bread' });
    }
    options.sort((a, b) => b.score - a.score || a.recipientId.localeCompare(b.recipientId));
    return options;
}
/** Offer food the actor already owns; a recipient retains the right to decline. */
export function proposeFoodSharing(o) {
    const food = o.giver?.inventory?.bread > 0 ? 'bread' : o.giver?.inventory?.apple > 0 ? 'apple' : null;
    if (!food)
        return null;
    const idea = candidates(o)[0];
    return idea ? { ...idea, food } : null;
}
/** A *third* option: fetch food for somebody else, provided both are already
 * next to the shared fridge. The host must still submit LIFE_TAKE, followed by
 * a separate LIFE_OFFER and the recipient's independent LIFE_RESPOND.
 * There is deliberately no remote inventory transfer or pantry restocking.
 */
export function proposePantryAid(o) {
    const g = o.giver;
    if (!usable(g) || g.hunger > 55 || !neighbor(g.tile, o.fridge) ||
        (g.inventory?.bread ?? 0) + (g.inventory?.apple ?? 0) > 0)
        return null;
    const food = o.fridge.stock.bread > 0 ? 'bread' : o.fridge.stock.apple > 0 ? 'apple' : null;
    if (!food)
        return null;
    const idea = candidates(o, { threshold: 28, minimumHunger: 78 })[0];
    return idea ? { ...idea, food } : null;
}
export function respondToFoodOffer({ receiver, offer, giver, relationship, history = [] }) {
    if (!usable(receiver) || !usable(giver) || !neighbor(receiver.tile, giver.tile))
        return null;
    if (!offer || offer.status !== 'PENDING' || offer.to !== receiver.id || offer.from !== giver.id)
        return null;
    const count = (receiver.inventory?.bread ?? 0) + (receiver.inventory?.apple ?? 0);
    const trust = relationValue(relationship, 'inclination') * .5 + relationValue(relationship, 'expectation') * .3 +
        // The receiver can also remember grounded offers from this giver.
        foodExperienceModifier(giver.id, receiver.id, history);
    return receiver.hunger >= 65 && count < 4 && trust >= -28 ? 'ACCEPT' : 'DECLINE';
}
