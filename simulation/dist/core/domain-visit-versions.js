export function hasWorkTasks(c) { return !!c && c.ruleVersion >= 3; }
export function hasWorkChoice(c) { return !!c && c.ruleVersion >= 4; }
export function hasMeasuredRest(c) { return !!c && c.ruleVersion >= 5; }
export function hasWorkFairness(c) { return !!c && c.ruleVersion >= 6; }
export function hasSingleFairRelease(c) { return !!c && c.ruleVersion >= 7; }
export function hasTemporalConsistencyV8(c) { return !!c && c.ruleVersion >= 8; }
export function hasIndividualBehaviorV9(c) { return !!c && c.ruleVersion >= 9; }
