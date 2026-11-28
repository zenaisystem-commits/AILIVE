/** A live work lease suppresses competing optional actions, not urgent care. */
export function workshopOnDuty(s, actorId) {
    return Object.values(s.property?.workshop?.jobs ?? {}).some(job => job.actorId === actorId);
}
