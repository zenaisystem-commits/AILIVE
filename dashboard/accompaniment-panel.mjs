/**
 * DEV82: Player Accompaniment UI module (actor-scoped legal proposals only).
 * Pure browser projection + operator POST dispatcher to /api/accompany/*.
 */
export function filterAccompanyChoices(choices = []) {
 if (!Array.isArray(choices)) return [];
 const kindOrder = { EAT: 0, PANTRY: 1, CARE: 2, WORK: 3, GARDEN: 4, STUDY: 5, SOCIAL: 6, ROAM: 7, REST: 8 };
 return [...choices]
  .filter(c => c && typeof c.id === 'string' && typeof c.kind === 'string')
  .sort((a, b) => (kindOrder[a.kind] ?? 99) - (kindOrder[b.kind] ?? 99) || String(a.id).localeCompare(String(b.id)))
  .slice(0, 10);
}

export function renderAccompanyState({ container, statusEl, data, busy = false, onChoose = () => {}, onSpeak = () => {} } = {}) {
 if (!container) return;
 container.replaceChildren();
 if (!data) {
  if (statusEl) statusEl.textContent = 'Begleitmodus pausiert.';
  return;
 }
 if (data.pendingIntent) {
  const p = data.pendingIntent;
  if (statusEl) statusEl.textContent = `Aktive Absicht: ${p.kind} (${p.stage}) · ${p.reason ?? ''}`;
 } else {
  const n = (data.choices ?? []).length;
  if (statusEl) statusEl.textContent = n ? `${n} legale Optionen für ${data.name ?? data.personId} verfügbar.` : `Aktuell keine freien Handlungsoptionen für ${data.name ?? data.personId}.`;
 }
 const chips = filterAccompanyChoices(data.choices);
 for (const choice of chips) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'chip accompany-chip';
  btn.disabled = busy;
  btn.dataset.choiceId = choice.id;
  btn.textContent = choice.label ?? choice.kind;
  btn.title = `${choice.kind}${choice.reason ? ' · ' + choice.reason : ''}`;
  btn.addEventListener('click', () => onChoose(choice));
  container.append(btn);
 }
 if (data.socialTurn) {
  const row = document.createElement('div');
  row.className = 'accompany-speech-row';
  const input = document.createElement('input');
  input.type = 'text';
  input.placeholder = `Antwort als ${data.name ?? data.personId} eingeben …`;
  input.maxLength = 200;
  input.disabled = busy;
  const send = document.createElement('button');
  send.type = 'button';
  send.className = 'primary';
  send.textContent = 'Sagen';
  send.disabled = busy;
  send.addEventListener('click', () => {
   const txt = input.value.trim();
   if (txt.length >= 2) { onSpeak(data.socialTurn.sessionTraceId, txt); input.value = ''; }
  });
  row.append(input, send);
  container.append(row);
 }
}
