/**
 * Modular Chronicle feed renderer extracted from dashboard/dashboard.js.
 * Pure DOM projection of loaded public journal events; never mutates world state.
 */
import { formatSimTime, eventMinute, eventDescription, isRoutineEvent, eventCategory } from './semantics.mjs';

export function filterVisibleChronicleEvents(events = [], { showRoutine = false, eventFilter = 'ALL', residentFilter = '', searchQuery = '', limit = 48 } = {}) {
 const q = typeof searchQuery === 'string' ? searchQuery.trim().toLowerCase() : '';
 return (Array.isArray(events) ? events : [])
  .filter(e => {
   if (!showRoutine && isRoutineEvent(e)) return false;
   if (eventFilter !== 'ALL' && eventCategory(e) !== eventFilter) return false;
   if (residentFilter && e.personId !== residentFilter) return false;
   if (q) {
    const desc = (eventDescription(e) ?? '').toLowerCase();
    const who = String(e.personId ?? '').toLowerCase();
    const typ = String(e.type ?? '').toLowerCase();
    if (!desc.includes(q) && !who.includes(q) && !typ.includes(q)) return false;
   }
   return true;
  })
  .slice(-limit)
  .reverse();
}

export function renderChronicleFeed({
 box,
 events = [],
 snapshot = null,
 showRoutine = false,
 eventFilter = 'ALL',
 residentFilter = '',
 searchQuery = '',
 eventFeedInitialized = false,
 onSelectResident = () => {},
 onFocusBuilding = () => {}
} = {}) {
 if (!box) return;
 const visible = filterVisibleChronicleEvents(events, { showRoutine, eventFilter, residentFilter, searchQuery, limit: 48 });
 if (!visible.length) {
  const message = events.length
   ? 'Keine passenden Ereignisse im geladenen Zeitraum.'
   : eventFeedInitialized ? 'Noch keine öffentlichen Ereignisse aufgezeichnet.' : 'Chronik wird geladen …';
  if (box.firstElementChild?.className === 'event-empty') {
   if (box.firstElementChild.textContent !== message) box.firstElementChild.textContent = message;
   return;
  }
  const empty = document.createElement('div');
  empty.className = 'event-empty';
  empty.textContent = message;
  box.replaceChildren(empty);
  return;
 }
 const names = new Map((snapshot?.residents ?? []).map(resident => [resident.id, resident.name]));
 const sequences = new Set(visible.map(event => String(event.sequence)));
 const rows = new Map();
 for (const row of box.children) if (sequences.has(row.dataset.sequence)) rows.set(row.dataset.sequence, row);
 for (const row of [...box.children]) if (!sequences.has(row.dataset.sequence)) row.remove();
 for (const [index, event] of visible.entries()) {
  const name = names.get(event.personId);
  const building = snapshot?.house?.construction?.structures?.find(item => item.id === event.stallId);
  const actionable = !!(name || building), id = String(event.sequence);
  let row = rows.get(id);
  if (!row || (row.tagName === 'BUTTON') !== actionable) {
   const current = row;
   row = document.createElement(actionable ? 'button' : 'div');
   if (actionable) row.type = 'button';
   row.className = 'event';
   row.dataset.sequence = id;
   row.dataset.eventType = event.type ?? '';
   row.dataset.category = eventCategory(event);
   row.title = [`Journal #${id}`, event.type, name ? 'Bewohner auswählen' : building ? 'Gebäude zeigen' : ''].filter(Boolean).join(' · ');
   const time = document.createElement('span'), description = document.createElement('span');
   const minute = eventMinute(event);
   time.className = 'event-time';
   time.textContent = minute === null ? '–' : formatSimTime(minute, { includeDay: false });
   time.title = formatSimTime(minute);
   description.textContent = [name ?? event.personId, eventDescription(event)].filter(Boolean).join(' · ');
   row.append(time, description);
   if (actionable) row.addEventListener('click', () => {
    if (name) onSelectResident(event.personId);
    if (building) onFocusBuilding(building.id);
   });
   if (current) current.replaceWith(row);
  }
  if (box.children[index] !== row) box.insertBefore(row, box.children[index] ?? null);
 }
}
