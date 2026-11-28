export function contactBusy(s, actorId) {
    return Object.values(s.socialContacts?.records ?? {}).some(r => r.status === 'ACCEPTED' &&
        (r.initiatorId === actorId || r.recipientId === actorId));
}
