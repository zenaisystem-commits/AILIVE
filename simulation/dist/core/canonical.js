// Deterministic JSON representation. Digesting uses SHA-256 in the trusted storage adapter.
// Sort ordinary object keys once, then let the native JSON serializer handle primitives.
// Numeric keys and sparse arrays use the historical serializer to preserve its exact bytes.
function historical(value) {
    if (value === null || typeof value !== 'object') {
        const result = JSON.stringify(value);
        if (result === undefined)
            throw new Error('Non-serializable value');
        return result;
    }
    if (Array.isArray(value))
        return '[' + value.map(historical).join(',') + ']';
    const obj = value;
    return '{' + Object.keys(obj).sort().map(k => JSON.stringify(k) + ':' + historical(obj[k])).join(',') + '}';
}
export function canonical(value) {
    let fallback = false;
    function ordered(v) {
        if (v === null || typeof v !== 'object') {
            if (v === undefined || typeof v === 'function' || typeof v === 'symbol')
                throw new Error('Non-serializable value');
            return v;
        }
        if (Array.isArray(v)) {
            const len = v.length;
            let changed = false;
            let out = null;
            for (let i = 0; i < len; i++) {
                const item = v[i];
                if (!(i in v)) {
                    fallback = true;
                    continue;
                }
                const next = ordered(item);
                if (next !== item && !changed) {
                    changed = true;
                    out = v.slice(0, i);
                }
                if (changed)
                    out.push(next);
            }
            return changed ? out : v;
        }
        const rec = v;
        const ks = Object.keys(rec);
        const len = ks.length;
        if (len === 0 || typeof rec.toJSON === 'function') {
            const out = Object.create(null);
            for (const k of ks.sort()) {
                if (/^d+$/.test(k))
                    fallback = true;
                out[k] = ordered(rec[k]);
            }
            return out;
        }
        let isSorted = true;
        for (let i = 0; i < len; i++) {
            const k = ks[i];
            const c0 = k.charCodeAt(0);
            if (c0 >= 48 && c0 <= 57 && /^\d+$/.test(k))
                fallback = true;
            if (i > 0 && ks[i - 1] > k)
                isSorted = false;
        }
        if (isSorted) {
            let changed = false;
            let out = null;
            for (let i = 0; i < len; i++) {
                const k = ks[i];
                const val = rec[k];
                const next = ordered(val);
                if (next !== val && !changed) {
                    changed = true;
                    out = Object.create(null);
                    for (let j = 0; j < i; j++)
                        out[ks[j]] = rec[ks[j]];
                }
                if (changed)
                    out[k] = next;
            }
            return changed ? out : v;
        }
        ks.sort();
        const out = Object.create(null);
        for (let i = 0; i < len; i++) {
            const k = ks[i];
            out[k] = ordered(rec[k]);
        }
        return out;
    }
    const sorted = ordered(value);
    return fallback ? historical(value) : JSON.stringify(sorted);
}
export function clone(value) { return JSON.parse(JSON.stringify(value)); }
