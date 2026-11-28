export function activeExecutions(s) {
    const a = s.actions;
    if (!a)
        return [];
    return a.schemaVersion === 2 || a.schemaVersion === 3 ? Object.values(a.active) : Object.values(a.executions).filter(e => e.status === 'RUNNING');
}
export function runningAction(s, actorId) {
    return activeExecutions(s).find(e => e.actorId === actorId);
}
