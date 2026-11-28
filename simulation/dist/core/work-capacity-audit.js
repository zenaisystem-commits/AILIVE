export function inspectWorkCalendarCapacity(order, commitments) {
    if (!Number.isSafeInteger(order.openedAt) || !Number.isSafeInteger(order.expiresAt) ||
        order.openedAt < 0 || order.expiresAt <= order.openedAt ||
        !Number.isSafeInteger(order.requiredWorkMinutes) || order.requiredWorkMinutes < 0) {
        throw new RangeError('Invalid bounded work order');
    }
    const intervals = commitments.filter(c => c.ownerId === order.personId && c.kind === 'SOCIAL' &&
        c.status === 'CONFIRMED' && Number.isSafeInteger(c.startsAt) && Number.isSafeInteger(c.endsAt))
        .map(c => [Math.max(order.openedAt, c.startsAt), Math.min(order.expiresAt, c.endsAt)])
        .filter(([a, b]) => a < b).sort((x, y) => x[0] - y[0] || x[1] - y[1]);
    let blocked = 0, start = -1, end = -1;
    for (const [a, b] of intervals) {
        if (start < 0) {
            start = a;
            end = b;
            continue;
        }
        if (a <= end)
            end = Math.max(end, b);
        else {
            blocked += end - start;
            start = a;
            end = b;
        }
    }
    if (start >= 0)
        blocked += end - start;
    const available = order.expiresAt - order.openedAt - blocked;
    const deficit = Math.max(0, order.requiredWorkMinutes - available);
    return { model: 'ACAS5A_CALENDAR_CAPACITY_V1', personId: order.personId, orderId: order.id,
        openedAt: order.openedAt, expiresAt: order.expiresAt, requiredWorkMinutes: order.requiredWorkMinutes,
        calendarBlockedMinutes: blocked, optimisticAvailableMinutes: available,
        minimumDeficitMinutes: deficit, structurallyImpossible: deficit > 0,
        limitations: 'CALENDAR_ONLY_UPPER_BOUND' };
}
