import { WorldError } from './types.js';
const key = ({ x, y })=>`${x},${y}`;
const inRect = ({ x, y }, area)=>x >= area.x && x < area.x + area.w && y >= area.y && y < area.y + area.h;
const invalid = ()=>new WorldError('MAP_EXPANSION_INVALID', 'Invalid map bounds, context or passage');
export const MAX_MAP_TILES = 512;
function addedZones(config, { width, height, contextId }) {
    const zones = [];
    if (width > config.width) zones.push({
        contextId,
        x: config.width,
        y: 0,
        w: width - config.width,
        h: config.height
    });
    if (height > config.height) zones.push({
        contextId,
        x: 0,
        y: config.height,
        w: width,
        h: height - config.height
    });
    return zones;
}
export function prepareMapExpansion(s, a, legacy = false) {
    const config = s.localSpace?.config;
    if (!config || config.schemaVersion < 4 || s.worldGeometry || a.actorId !== 'world' || Object.keys(a).length !== 6 || typeof a.contextId !== 'string' || !Object.hasOwn(s.contexts, a.contextId) || s.contexts[a.contextId].kind !== 'SPATIAL' || !Number.isSafeInteger(a.width) || a.width < config.width || a.width > MAX_MAP_TILES || !Number.isSafeInteger(a.height) || a.height < config.height || a.height > MAX_MAP_TILES || a.width === config.width && a.height === config.height || !Array.isArray(a.passages) || !a.passages.length || a.passages.length > 32) throw invalid();
    if (addedZones(config, a).length + config.zones.length > 128) throw invalid();
    const blocked = new Set(config.blocked.map(key));
    const opened = new Set();
    for (const point of a.passages){
        if (!point || Object.keys(point).length !== 2 || !Number.isSafeInteger(point.x) || !Number.isSafeInteger(point.y)) throw invalid();
        const { x, y } = point;
        const onRight = a.width > config.width && x === config.width - 1 && y > 0 && y < config.height - 1;
        const onBottom = a.height > config.height && y === config.height - 1 && x > 0 && x < config.width - 1;
        const inside = {
            x: onRight ? x - 1 : x,
            y: onBottom ? y - 1 : y
        };
        if (!(onRight || onBottom) || !blocked.has(key(point)) || opened.has(key(point)) || blocked.has(key(inside)) || ![
            point,
            inside
        ].every((tile)=>config.zones.some((zone)=>inRect(tile, zone))) || config.privateRooms?.some((room)=>inRect(inside, room))) throw invalid();
        opened.add(key(point));
    }
    return {
        type: legacy ? 'MapBoundsExpandedV1' : 'MapBoundsExpandedV2',
        actorId: null,
        affectedIds: [],
        visibility: 'INTERNAL',
        payload: {
            width: a.width,
            height: a.height,
            contextId: a.contextId,
            passages: a.passages.map(({ x, y })=>({
                    x,
                    y
                }))
        }
    };
}
export function applyMapExpansion(config, expansion, sealFrontier = false) {
    const opened = new Set(expansion.passages.map(key));
    config.zones.push(...addedZones(config, expansion));
    if (!sealFrontier) {
        config.blocked = config.blocked.filter((tile)=>!opened.has(key(tile)));
        config.width = expansion.width;
        config.height = expansion.height;
        return;
    }
    const blockers = new Map(config.blocked.filter((tile)=>!opened.has(key(tile))).map((tile)=>[
            key(tile),
            tile
        ]));
    const add = (x, y)=>{
        const tile = {
            x,
            y
        };
        blockers.set(key(tile), tile);
    };
    for(let x = config.width; x < expansion.width; x++){
        add(x, 0);
        add(x, expansion.height - 1);
    }
    for(let y = config.height; y < expansion.height; y++){
        add(0, y);
        add(expansion.width - 1, y);
    }
    if (expansion.width > config.width) for(let y = 0; y < expansion.height; y++)add(expansion.width - 1, y);
    if (expansion.height > config.height) for(let x = 0; x < expansion.width; x++)add(x, expansion.height - 1);
    config.blocked = [
        ...blockers.values()
    ].sort((a, b)=>a.y - b.y || a.x - b.x);
    config.width = expansion.width;
    config.height = expansion.height;
}
