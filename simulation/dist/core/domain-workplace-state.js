import { cottageMember } from './domain-cottage-state.js';
import { buildingWorkstations, COTTAGE_BLUEPRINT_ID } from './construction-catalog.js';
export const COMMISSION_COUNT = 6;
export const WORKSTATIONS = Object.freeze({
    ALW_MAIN_LAYOUT: Object.freeze({ x: 57, y: 11, w: 1, h: 2 }),
    ALW_OPEN_COMMONSPACE_PROPOSAL_P07: Object.freeze({ x: 72, y: 7, w: 1, h: 2 })
});
export function workDeskForRevision(revision) {
    return Object.prototype.hasOwnProperty.call(WORKSTATIONS, revision) ?
        WORKSTATIONS[revision] : null;
}
export function atSharedComputer(s, id) { const desk = workDeskForRevision(s.localSpace?.config.houseProfile?.layoutRevision ?? ''); const p = s.localSpace?.positions[id], t = p?.tile; return !!desk && !!t && !p?.goal && !s.scheduler.agents[id]?.transit && !cottageMember(s, id) && s.people[id]?.contextId === 'work' && p?.contextId === 'work' && t.x >= desk.x - 1 && t.x <= desk.x + desk.w && t.y >= desk.y - 1 && t.y <= desk.y + desk.h; }
export const atPhysicalDesk = (s, id) => {
    const revision = s.localSpace?.config.houseProfile?.layoutRevision;
    const desk = typeof revision === 'string' ? workDeskForRevision(revision) : null;
    if (!desk)
        return false;
    const pos = s.localSpace?.positions[id], agent = s.scheduler.agents[id];
    const tile = pos?.tile;
    if (!tile || pos.goal || agent?.transit)
        return false;
    const context = s.people[id]?.contextId;
    const cottage = cottageMember(s, id);
    const atSharedDesk = !cottage && context === 'work' && tile.x >= desk.x - 1 && tile.x <= desk.x + desk.w &&
        tile.y >= desk.y - 1 && tile.y <= desk.y + desk.h;
    const atBuiltStation = context === 'park' && buildingWorkstations(Object.values(s.construction?.structures ?? {}))
        .some(station => (cottage ? station.structureId === cottage.buildingId :
        s.construction.structures[station.structureId]?.blueprintId !== COTTAGE_BLUEPRINT_ID) &&
        tile.x === station.x && tile.y === station.y);
    return (atSharedDesk || atBuiltStation) && pos.contextId === context &&
        s.water?.task?.actorId !== id && (s.life?.schemaVersion === 2 ? s.life.supply?.task?.actorId : undefined) !== id &&
        s.houseCare?.session?.personId !== id;
};
