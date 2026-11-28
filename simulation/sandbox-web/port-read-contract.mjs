/** Narrow, transport-independent read argument contracts for decision ports.
 * These contracts limit which queries a leaf can ask its host. They are not
 * domain validation, which remains in the canonical WorldStore.
 * A missing rule means zero arguments, never an unconstrained invocation.
 */
const opaqueId = value => typeof value === 'string' && value.length > 0 &&
  value.length <= 160 && /^[A-Za-z0-9_-]+$/.test(value);

const ONE_ACTOR = new Set([
  'furnishingUserBusy', 'marketWorkerOnDuty', 'constructionWorkerBlock', 'constructionWorkerOnDuty',
  'workshopWorkerOnDuty', 'marketSellerPresent'
]);

function permittedPortRead(method, args, housingPosition) {
  if (!Array.isArray(args)) return false;
  if (ONE_ACTOR.has(method)) return args.length === 1 && opaqueId(args[0]);
  if (method === 'furnishingState')
    return args.length === 1 && args[0] !== null && typeof args[0] === 'object' &&
      Object.getPrototypeOf(args[0]) === Object.prototype && Object.keys(args[0]).length === 1 && args[0].includeSpots === false;
  if (method === 'needsCottage')
    return args.length === 0 || args.length === 1 && opaqueId(args[0]);
  if (method === 'assessHousingPosition' && housingPosition)
    return args.length === 2 && opaqueId(args[0]) && opaqueId(args[1]);
  // All other registered reads are no-argument snapshots.
  return args.length === 0;
}

// The two dispatch families share the same read shapes; only settlement
// decisions may ask the two-identifier housing assessment query.
export const permittedDecisionRead = (method, args) => permittedPortRead(method, args, true);
export const permittedOperationalRead = (method, args) => permittedPortRead(method, args, false);
