/** Private projection view, not the full audit archive. */
export function recentActionExecutions(s) {
    const a = s.actions;
    return !a ? [] : a.schemaVersion === 2 || a.schemaVersion === 3 ? [...a.recent, ...Object.values(a.active)] : Object.values(a.executions);
}
