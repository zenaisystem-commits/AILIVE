import {canonical} from '../dist/core/canonical.js';

/**
 * Private optimization for trusted, copy-on-write Domain V2 scheduler commits.
 *
 * This is deliberately NOT a general purpose cached serializer: arbitrary
 * objects, legacy worlds and untrusted reducers must still use canonical().
 * Cached references are deeply frozen after commit so a future reducer cannot
 * silently mutate an already serialized subtree (it fails instead of writing
 * a mismatching state hash). Its WeakMap lives for ONE runUntil invocation.
 */
export function canonicalSchedulerState(state, cache) {
  if (state?.domainContractVersion !== 2 || !cache || typeof state !== 'object') {
    return canonical(state);
  }
  const fields = Object.keys(state).sort();
  // Top-level Domain V2 field names are non-numeric strings. Fail closed if a
  // new schema introduces integer-like property names.
  if (fields.some(key => /^(0|[1-9]\d*)$/.test(key))) return canonical(state);
  const parts = [];
  for (const key of fields) {
    const value = state[key];
    let encoded;
    if (value !== null && typeof value === 'object') {
      encoded = cache.get(value);
      if (encoded === undefined) {
        if (key === 'memory' && value.byNpc && typeof value.byNpc === 'object') {
          const memoryParts = [];
          for (const mk of Object.keys(value).sort()) {
            let inner;
            if (mk === 'byNpc') {
              inner = cache.get(value.byNpc);
              if (inner === undefined) {
                const npcParts = [];
                for (const id of Object.keys(value.byNpc).sort()) {
                  const npc = value.byNpc[id];
                  let npcJSON = npc && typeof npc === 'object' ? cache.get(npc) : undefined;
                  if (npcJSON === undefined) {
                    npcJSON = canonical(npc);
                    if (npc && typeof npc === 'object') cache.set(npc, npcJSON);
                  }
                  npcParts.push(JSON.stringify(id) + ':' + npcJSON);
                }
                inner = '{' + npcParts.join(',') + '}';
                cache.set(value.byNpc, inner);
              }
            } else {
              inner = canonical(value[mk]);
            }
            memoryParts.push(JSON.stringify(mk) + ':' + inner);
          }
          encoded = '{' + memoryParts.join(',') + '}';
        } else {
          encoded = canonical(value);
        }
        cache.set(value, encoded);
      }
    } else {
      encoded = canonical(value);
    }
    parts.push(JSON.stringify(key) + ':' + encoded);
  }
  return '{' + parts.join(',') + '}';
}

/** Prevent cache invalidation by accidental in-place mutation of shared COW refs. */
export function freezeSchedulerState(value) {
  if (!value || typeof value !== 'object' || Object.isFrozen(value)) return value;
  for (const key of Object.keys(value)) freezeSchedulerState(value[key]);
  return Object.freeze(value);
}
