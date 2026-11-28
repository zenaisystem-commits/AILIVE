/**
 * DEV81: deterministic, seed-based outside contacts (visiting traders and
 * entrepreneurial newcomers) beyond the three static canonical contacts.
 * Pure read model: it creates NO principal, NO money and NO world state.
 * A generated contact becomes a canonical visitor only after the usual
 * invitation / vote / room-offer chain, and any start capital must enter the
 * SFC ledger as a documented FISCAL_EXTERNAL_FLOW INFLOW.
 */

const GIVEN = Object.freeze(['Mara', 'Jon', 'Selin', 'Karl', 'Ida', 'Piet', 'Nele', 'Omar', 'Hanna', 'Luk', 'Rosa', 'Veit']);
const KINDS = Object.freeze([
 Object.freeze({ id: 'TRADER', label: 'Handelsreisende/r', capitalCents: [0, 0], goods: ['general', 'food', 'tools'] }),
 Object.freeze({ id: 'ENTREPRENEUR', label: 'Gründer/in', capitalCents: [4000, 12000], goods: ['building', 'furnishings', 'food'] })
]);

/** Small deterministic 32-bit PRNG (mulberry32). */
function rng(seed) {
 let a = seed >>> 0;
 return () => {
  a = (a + 0x6D2B79F5) >>> 0;
  let t = a;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
 };
}

export function generateSeedExternalContacts(seed, count = 6) {
 if (!Number.isSafeInteger(seed) || !Number.isSafeInteger(count) || count < 0 || count > GIVEN.length) {
  throw new RangeError('INVALID_CONTACT_GENERATION');
 }
 const next = rng(seed ^ 0x9E3779B9);
 const pool = [...GIVEN];
 const contacts = [];
 for (let i = 0; i < count; i++) {
  const name = pool.splice(Math.floor(next() * pool.length), 1)[0];
  const kind = KINDS[next() < 0.5 ? 0 : 1];
  const from = Math.floor(next() * 12) * 60 + 360; // 06:00..17:00 start
  const until = Math.min(1440, from + 180 + Math.floor(next() * 4) * 60);
  const [lo, hi] = kind.capitalCents;
  const capitalCents = hi ? lo + Math.floor(next() * ((hi - lo) / 100 + 1)) * 100 : 0;
  contacts.push({
   id: `${name.toLowerCase()}-${(seed >>> 0).toString(16).slice(-4)}`,
   name,
   kind: kind.id,
   label: kind.label,
   goods: [...kind.goods],
   availableFrom: from,
   availableUntil: until,
   startCapitalCents: capitalCents,
   capitalSource: capitalCents > 0 ? 'EXTERNAL_INFLOW_REQUIRED' : 'NONE',
   canonical: false
  });
 }
 return contacts;
}
