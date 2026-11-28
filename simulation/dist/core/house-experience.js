import { directSight } from './local-space-geometry.js';
export { STRUCTURED_LANDMARK_MARKER, landmarkEvidenceEntities, hasStructuredLandmarkEvidence, isStructuredLandmarkExperience } from './landmark-evidence.js';
import { studyCapability, structuredStudyDiscovery } from './study-capabilities.js';
export const INCIDENTAL_DISCOVERY_MARKER = 'discovery:incidental:v1';
/** Autonomy V3: a real local step can yield a private discovery, without a ROAM
 * intent. The existing context-entry memory takes precedence at zone boundaries.
 * No new movement, interaction permission, or knowledge of invisible objects. */
export function incidentalLandmarkExperience(e, s, before) {
    const local = s.localSpace;
    if (e.type !== 'LocalPositionAdvancedV2' || local?.config?.autonomy?.schemaVersion !== 3 || s.memory?.config.ruleVersion !== 4)
        return null;
    const p = e.payload, id = p.personId, old = before.localSpace?.positions[id], pos = local.positions[id];
    if (!['MOVED', 'ARRIVED'].includes(p.outcome) || p.enteredContextId || !old?.tile || !pos?.tile || old.contextId !== pos.contextId ||
        (old.tile.x === pos.tile.x && old.tile.y === pos.tile.y) || p.tile?.x !== pos.tile.x || p.tile?.y !== pos.tile.y ||
        s.people[id]?.kind !== 'NPC' || s.scheduler.agents[id]?.transit || !local.config.perception)
        return null;
    const records = s.memory.byNpc[id]?.records ?? [], t = pos.tile;
    const curiosity = s.personalities.profiles.find(x => x.personId === id)?.traits.curiosity ?? 5;
    const physicalRadius = local.config.perception.radiusTiles;
    const radius = Math.min(physicalRadius, 2 + Math.floor(Math.max(0, physicalRadius - 2) * curiosity / 10));
    const foreign = (m) => (local.config.privateRooms ?? []).some(r => r.personId !== id && m.x >= r.x && m.x < r.x + r.w && m.y >= r.y && m.y < r.y + r.h);
    if (foreign(t))
        return null;
    const distance = (m) => Math.abs(m.x - t.x) + Math.abs(m.y - t.y);
    const visible = local.config.autonomy.landmarks.filter(m => studyCapability(m.id)?.contextId === m.contextId && m.contextId === pos.contextId &&
        distance(m) <= radius && !foreign(m) && !records.some(r => structuredStudyDiscovery(r, id, s.simMinute, m.id)) && directSight(s, t, m))
        .sort((a, b) => distance(a) - distance(b) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)).slice(0, 3);
    if (!visible.length)
        return null;
    return { ownerId: id, topic: `alltag:erkundung:${t.x}:${t.y}`, summary: `Unterwegs bei (${t.x},${t.y}) im Bereich ${pos.contextId} bemerkt: ${visible.map(m => m.id).join(', ')}.`, importance: 48, valence: 8, landmarkIds: visible.map(m => m.id) };
}
export function householdExperience(e, s) {
    const p = e.payload;
    if (e.type === 'CognitionIntentChangedV1' && p.entry?.reason === 'EXPLORATION_ARRIVAL_V1' &&
        p.entry.kind === 'ROAM' && p.entry.stage === 'CONFIRMED') {
        const r = p.entry, t = r.target, local = s?.localSpace;
        const pos = local?.positions[r.personId];
        // Only seed-defined orientation points in the actual context, in sight.
        // No inventory, capabilities, ownership or other people's knowledge inferred.
        const visible = pos && local && s ? (local.config.autonomy?.landmarks ?? []).filter(m => m.contextId === pos.contextId && Math.abs(m.x - t.x) + Math.abs(m.y - t.y) <= (local.config.perception?.radiusTiles ?? 2) &&
            !(local.config.privateRooms ?? []).some(room => room.personId !== r.personId &&
                m.x >= room.x && m.x < room.x + room.w && m.y >= room.y && m.y < room.y + room.h) &&
            directSight(s, t, m)).sort((a, b) => (Math.abs(a.x - t.x) + Math.abs(a.y - t.y)) - (Math.abs(b.x - t.x) + Math.abs(b.y - t.y)) ||
            (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)).slice(0, 3) : [];
        const description = visible.length ? ` Sichtbare Orientierungspunkte: ${visible.map(m => m.id).join(', ')}.` : '';
        return { ownerId: r.personId, topic: `alltag:erkundung:${t.x}:${t.y}`,
            summary: `Ich war bei (${t.x},${t.y})${pos ? ` im Bereich ${pos.contextId}` : ''}.${description}`,
            importance: 48, valence: 8, landmarkIds: visible.map(m => m.id) };
    }
    if (e.type === 'CognitionIntentChangedV1' && p.entry?.kind === 'STUDY' && p.entry.stage === 'CONFIRMED' && p.entry.reason === 'STUDY_COMPLETED_V1') {
        if (p.entry.studyObjectId !== undefined) {
            const c = studyCapability(p.entry.studyObjectId);
            if (!c)
                return null;
            return { ownerId: p.entry.personId, topic: c.topic, summary: c.id === 'house-workbench' ? 'Ich habe mir die Werkbank aus eigenem Interesse drei Minuten lang genauer angesehen.' : `Ich habe mir das Objekt ${c.label} aus eigenem Interesse drei Minuten lang genauer angesehen.`, importance: 52, valence: 12, landmarkIds: [c.id] };
        }
        return { ownerId: p.entry.personId, topic: 'alltag:interesse:werkbank', summary: 'Ich habe mir die Werkbank aus eigenem Interesse drei Minuten lang genauer angesehen.', importance: 52, valence: 12, landmarkIds: ['house-workbench'] };
    }
    if (e.type === 'WorkshopCompletedV1' && p.receipt?.purpose === 'PRACTICE') {
        const r = p.receipt;
        return { ownerId: r.actorId, topic: `alltag:praxis:${r.recipeId}`, summary: `Ich habe freiwillig ${r.workedMinutes} Minuten an einem Werkstattrezept gearbeitet und ein Produkt fertiggestellt.`, importance: 62, valence: 18 };
    }
    if (e.type === 'WorkshopCancelledV1' && p.purpose === 'PRACTICE' && e.actorId) {
        return { ownerId: e.actorId, topic: `alltag:praxis:${p.recipeId}`, summary: `Ich habe meinen freiwilligen Werkstattversuch nach ${p.workedMinutes} Arbeitsminuten abgebrochen.`, importance: 45, valence: -6, outcome: 'FAILED' };
    }
    if (e.type === 'ResidentAdmittedV1') {
        return { ownerId: p.contactId, topic: 'alltag:einzug',
            summary: 'Ich habe das Zimmerangebot angenommen und bin am Haus angekommen.', importance: 85, valence: 30 };
    }
    if (e.type === 'ExternalVisitorAdvancedV2' && p.status === 'MET') {
        const contactId = String(p.visitId).split('-')[1];
        const contactName = contactId.charAt(0).toUpperCase() + contactId.slice(1);
        return e.affectedIds[0] ? { ownerId: e.affectedIds[0], topic: `alltag:besuch:${contactId}`,
            summary: `Ich habe ${contactName} im Hof persönlich getroffen.`, importance: 64, valence: 25 } : null;
    }
    if (e.type === 'ExternalVisitorPeerMetV1') {
        const contactName = String(p.contactId).charAt(0).toUpperCase() + String(p.contactId).slice(1);
        return { ownerId: p.residentId, topic: `alltag:besuch:${p.contactId}`,
            summary: `Ich habe ${contactName} draußen persönlich kennengelernt.`, importance: 66, valence: 22 };
    }
    if (e.type === 'ExternalVisitorRespondedV1' && p.status === 'DECLINED') {
        return e.affectedIds[0] ? { ownerId: e.affectedIds[0], topic: `alltag:besuch:absage`,
            summary: 'Mein eingeladener Kontakt hatte heute keine Zeit.', importance: 38, valence: -7 } : null;
    }
    if ((e.type === 'LifeFoodAidChangedV1' || e.type === 'LifeFoodOfferChangedV2') && p.entry?.kind === 'ACCEPT') {
        const r = p.entry;
        const helper = r.otherId;
        return { ownerId: r.actorId, topic: `alltag:essenshilfe:${helper}`,
            summary: `Ich habe von ${helper} Essen bekommen.`, importance: 55, valence: 20 };
    }
    if (e.type === 'LifeFoodChangedV1' && p.entry?.kind === 'EAT') {
        const r = p.entry;
        return { ownerId: r.actorId, topic: `alltag:mahlzeit:${r.food}`,
            summary: `Ich habe ${r.food === 'bread' ? 'Brot' : 'einen Apfel'} gegessen.`, importance: 35, valence: 12 };
    }
    if (e.type === 'GardenChangedV1' && p.record?.type === 'ATE') {
        return { ownerId: p.record.actorId, topic: 'alltag:mahlzeit:garten',
            summary: 'Ich habe etwas aus dem Garten gegessen.', importance: 35, valence: 12 };
    }
    if (e.type === 'GardenChangedV1' && p.record?.type === 'STORED') {
        const r = p.record;
        return { ownerId: r.actorId, topic: 'alltag:garten:ernte',
            summary: `Ich habe ${r.quantity} Einheiten Ernte im Vorrat verstaut.`, importance: 60, valence: 20 };
    }
    if (e.type === 'GardenChangedV2' && p.record?.type === 'SEED_SAVED') {
        return { ownerId: p.record.actorId, topic: 'alltag:garten:saatgut',
            summary: 'Ich habe aus einer Portion Gemüse Saatgut für eine neue Aussaat gewonnen.', importance: 50, valence: 10 };
    }
    if (e.type === 'WaterChangedV1' && p.entry?.kind === 'DEPOSITED') {
        const r = p.entry;
        return { ownerId: r.actorId, topic: 'alltag:wasser:geliefert',
            summary: `Ich habe ${r.quantity} Einheiten Wasser in den Haushaltstank gebracht.`, importance: 45, valence: 10 };
    }
    if (e.type === 'WaterCatchmentChangedV1' && p.installed === true && e.actorId) {
        return { ownerId: e.actorId, topic: 'alltag:wasser:regenwasserzulauf',
            summary: 'Ich habe den Regenwasserzulauf am Gemeinschaftsbrunnen fertig montiert.', importance: 65, valence: 20 };
    }
    if (e.type === 'LivelihoodCompletedV1' || e.type === 'LivelihoodCompletedV2') {
        const ownerId = e.affectedIds[0];
        return ownerId ? { ownerId, topic: 'alltag:arbeit:bezahlt',
            summary: 'Ich habe einen bezahlten Auftrag abgeschlossen.', importance: 55, valence: 18 } : null;
    }
    if (e.type === 'ConstructionCompletedV2' && e.affectedIds[0]) {
        return { ownerId: e.affectedIds[0], topic: 'alltag:bau:fertiggestellt',
            summary: `Ich war bei der Fertigstellung am Bauplatz. Gebäude: ${p.structure.label}.`,
            importance: 75, valence: 24 };
    }
    if (e.type === 'MarketSaleCompletedV1') {
        return { ownerId: p.receipt.sellerId, topic: 'alltag:handel:verkauf',
            summary: 'Ich habe am Marktstand einen Verkauf abgeschlossen.', importance: 48, valence: 14 };
    }
    return null;
}
