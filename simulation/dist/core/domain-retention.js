export const lifetimeMode = (s) => s.socialContacts?.schemaVersion === 7 && s.socialContacts.config.meetingPolicy.schemaVersion === 4;
export function contactBudgetUsed(s) {
    const l = s.socialContacts;
    if (!l)
        return 0;
    if (!lifetimeMode(s))
        return Object.keys(l.records).length;
    return Object.values(l.records).filter(r => r.status === 'INVITED' || r.status === 'ACCEPTED').length;
}
export function meetingBudgetUsed(s) {
    const l = s.socialContacts;
    if (l?.schemaVersion !== 7)
        return 0;
    if (!lifetimeMode(s))
        return Object.keys(l.meetings).length;
    return Object.values(l.meetings).filter(m => m.status === 'PROPOSED' || m.status === 'ACCEPTED').length;
}
/** A consumed periodic CONTACT_SEEK must be renewed in lifetime mode even
 * if all current slots are in use. Once they close the NPC can act again. */
export const keepContactSeek = (s) => lifetimeMode(s) || contactBudgetUsed(s) < (s.socialContacts?.config.maxRecords ?? 0);
