import { parseCityBuildProposal } from './city-build-identity.js';
export const CONSTRUCTION_PARCELS = Object.freeze([
    {
        id: 'hofmitte',
        label: 'Hofmitte',
        x: 38,
        y: 35
    },
    {
        id: 'westplatz',
        label: 'Westplatz',
        x: 2,
        y: 35
    },
    {
        id: 'westgarten',
        label: 'Am Westgarten',
        x: 11,
        y: 35
    },
    {
        id: 'hofbogen',
        label: 'Hofbogen',
        x: 24,
        y: 35
    },
    {
        id: 'brunnenweg',
        label: 'Brunnenweg',
        x: 32,
        y: 35
    },
    {
        id: 'suedwiese',
        label: 'Südwiese',
        x: 46,
        y: 38
    },
    {
        id: 'osthof',
        label: 'Osthof',
        x: 52,
        y: 35
    },
    {
        id: 'ostgarten',
        label: 'Am Ostgarten',
        x: 60,
        y: 34
    },
    {
        id: 'wiesenrand',
        label: 'Wiesenrand',
        x: 68,
        y: 34
    }
].map((parcel)=>Object.freeze(parcel)));
const blueprint = (input)=>{
    const unitPriceCents = 1200;
    return Object.freeze({
        ...input,
        materials: Object.freeze(input.materials),
        services: Object.freeze(input.services),
        unitPriceCents,
        costCents: input.materials.planks * unitPriceCents,
        deliveryMinutes: 90
    });
};
export const CONSTRUCTION_BLUEPRINTS = Object.freeze([
    blueprint({
        id: 'yard-tool-shed-v1',
        code: 'lager',
        label: 'Gemeinschaftlicher Werkzeugschuppen',
        buildingLabel: 'Werkzeugschuppen',
        kind: 'STORAGE',
        services: [
            {
                kind: 'SHARED_STORAGE'
            }
        ],
        w: 4,
        h: 3,
        materials: {
            planks: 12
        },
        workMinutes: 180
    }),
    blueprint({
        id: 'neighborhood-workshop-v1',
        code: 'werkstatt',
        label: 'Gemeinschaftliche Werkstatt',
        buildingLabel: 'Werkstatt',
        kind: 'WORKSHOP',
        services: [
            {
                kind: 'SHARED_STORAGE'
            },
            {
                kind: 'PAID_WORK',
                dailyOffers: 1,
                offset: {
                    x: 3,
                    y: 2
                }
            }
        ],
        production: {
            recipeIds: [
                'assembly:candle-set'
            ],
            offset: {
                x: 3,
                y: 2
            }
        },
        w: 6,
        h: 4,
        materials: {
            planks: 16
        },
        workMinutes: 210
    }),
    blueprint({
        id: 'courtyard-market-stall-v1',
        code: 'markt',
        label: 'Gemeinschaftlicher Marktstand',
        buildingLabel: 'Marktstand',
        kind: 'MARKET',
        services: [
            {
                kind: 'SHARED_STORAGE'
            },
            {
                kind: 'FOOD_RETAIL',
                stockCapacity: 8,
                seller: {
                    x: 3,
                    y: 1
                },
                counter: {
                    x: 3,
                    y: 2
                },
                delivery: {
                    x: 2,
                    y: 1
                }
            }
        ],
        w: 5,
        h: 4,
        materials: {
            planks: 10
        },
        workMinutes: 150
    }),
    blueprint({
        id: 'neighborhood-seating-v1',
        code: 'sitzplatz',
        label: 'Öffentlicher Sitzplatz mit Holzbänken',
        buildingLabel: 'Gemeinsamer Sitzplatz',
        kind: 'PUBLIC_SPACE',
        civicStyle: 'GATHERING',
        services: [
            {
                kind: 'SHARED_STORAGE'
            }
        ],
        w: 5,
        h: 4,
        materials: {
            planks: 8
        },
        workMinutes: 120
    }),
    blueprint({
        id: 'neighborhood-pergola-v1',
        code: 'pergola',
        label: 'Offene Holzpergola als geschützter Treffpunkt',
        buildingLabel: 'Gemeinschaftliche Pergola',
        kind: 'PUBLIC_SPACE',
        civicStyle: 'SHELTER',
        services: [
            {
                kind: 'SHARED_STORAGE'
            }
        ],
        w: 6,
        h: 5,
        materials: {
            planks: 12
        },
        workMinutes: 165
    }),
    blueprint({
        id: 'courtyard-cottage-v1',
        code: 'wohnhaus',
        label: 'Kleines Wohnhaus mit eigenem Haushalt',
        buildingLabel: 'Kleines Wohnhaus',
        kind: 'RESIDENCE',
        services: [
            {
                kind: 'DWELLING'
            },
            {
                kind: 'PAID_WORK',
                dailyOffers: 1,
                offset: {
                    x: 4,
                    y: 1
                }
            }
        ],
        w: 6,
        h: 5,
        materials: {
            planks: 18
        },
        workMinutes: 210
    }),
    blueprint({
        id: 'neighborhood-grocery-v1',
        code: 'laden',
        label: 'Gemeinschaftlicher Lebensmittelladen',
        buildingLabel: 'Lebensmittelladen',
        kind: 'MARKET',
        services: [
            {
                kind: 'SHARED_STORAGE'
            },
            {
                kind: 'FOOD_RETAIL',
                stockCapacity: 16,
                seller: {
                    x: 4,
                    y: 1
                },
                counter: {
                    x: 4,
                    y: 2
                },
                delivery: {
                    x: 3,
                    y: 1
                }
            }
        ],
        w: 7,
        h: 5,
        materials: {
            planks: 18
        },
        workMinutes: 240
    })
]);
export const EXTENDED_BLUEPRINTS = Object.freeze([
    blueprint({
        id: 'town-hall-office-v1',
        code: 'rathaus',
        label: 'Rathaus mit Verwaltungsbüro',
        buildingLabel: 'Rathaus',
        kind: 'PUBLIC_SPACE',
        civicStyle: 'GATHERING',
        services: [
            {
                kind: 'SHARED_STORAGE'
            }
        ],
        w: 6,
        h: 5,
        materials: {
            planks: 14
        },
        workMinutes: 195
    }),
    blueprint({
        id: 'bakery-kitchen-v1',
        code: 'baeckerei',
        label: 'Gemeinschaftliche Backstube mit Verkaufstresen',
        buildingLabel: 'Backstube',
        kind: 'MARKET',
        services: [
            {
                kind: 'SHARED_STORAGE'
            },
            {
                kind: 'FOOD_RETAIL',
                stockCapacity: 12,
                seller: {
                    x: 3,
                    y: 1
                },
                counter: {
                    x: 3,
                    y: 2
                },
                delivery: {
                    x: 2,
                    y: 1
                }
            }
        ],
        w: 6,
        h: 5,
        materials: {
            planks: 16
        },
        workMinutes: 225
    })
]);
export const blueprintById = (id)=>CONSTRUCTION_BLUEPRINTS.find((candidate)=>candidate.id === id) ?? EXTENDED_BLUEPRINTS.find((candidate)=>candidate.id === id);
export const parcelById = (id)=>CONSTRUCTION_PARCELS.find((candidate)=>candidate.id === id);
export function constructionSite(recipe, parcel) {
    const { x, y } = parcel, { w, h } = recipe;
    const doorTile = {
        x: x + 1,
        y: y + h - 1
    }, wallTiles = [];
    if (recipe.kind === 'PUBLIC_SPACE') {
        if (recipe.civicStyle === 'SHELTER') {
            for (const tile of [
                {
                    x: x + 1,
                    y
                },
                {
                    x: x + w - 2,
                    y
                },
                {
                    x: x + 1,
                    y: y + h - 2
                },
                {
                    x: x + w - 2,
                    y: y + h - 2
                }
            ])wallTiles.push(tile);
        } else for(let tileX = x + 1; tileX < x + w - 1; tileX++)wallTiles.push({
            x: tileX,
            y
        });
    } else {
        for(let tileY = y; tileY < y + h; tileY++){
            for(let tileX = x; tileX < x + w; tileX++){
                const edge = tileY === y || tileY === y + h - 1 || tileX === x || tileX === x + w - 1;
                if (edge && (tileX !== doorTile.x || tileY !== doorTile.y)) wallTiles.push({
                    x: tileX,
                    y: tileY
                });
            }
        }
    }
    return {
        areaId: 'courtyard-commons',
        x,
        y,
        w,
        h,
        wallTiles,
        doorTile,
        storageTile: {
            x: x + 2,
            y: y + 1
        },
        workTile: {
            x: doorTile.x,
            y: doorTile.y + 1
        }
    };
}
const { areaId: _yard, ...firstSite } = constructionSite(CONSTRUCTION_BLUEPRINTS[0], CONSTRUCTION_PARCELS[0]);
export const YARD_SHED_BLUEPRINT_V1 = Object.freeze({
    ...CONSTRUCTION_BLUEPRINTS[0],
    ...firstSite
});
export const WORKSHOP_BLUEPRINT_ID = CONSTRUCTION_BLUEPRINTS[1].id;
export const MARKET_BLUEPRINT_ID = CONSTRUCTION_BLUEPRINTS[2].id;
export const COMMUNITY_SEATING_BLUEPRINT_ID = CONSTRUCTION_BLUEPRINTS[3].id;
export const COMMUNITY_PERGOLA_BLUEPRINT_ID = CONSTRUCTION_BLUEPRINTS[4].id;
export const PUBLIC_SPACE_BLUEPRINT_IDS = Object.freeze(CONSTRUCTION_BLUEPRINTS.filter((x)=>x.kind === 'PUBLIC_SPACE').map((x)=>x.id));
export const COTTAGE_BLUEPRINT_ID = CONSTRUCTION_BLUEPRINTS[5].id;
export const GROCERY_BLUEPRINT_ID = CONSTRUCTION_BLUEPRINTS[6].id;
export const FIRST_PARCEL_ID = 'hofmitte';
export const yardShedProposalSummary = (supplierProposalId)=>`Hoflager|v1|${supplierProposalId}`;
export const yardShedProposalId = (supplierProposalId)=>`build-${supplierProposalId.slice('trade-'.length)}`;
export function parseYardShedProposal(p) {
    if (!p || p.areaId !== 'courtyard-commons' || typeof p.summary !== 'string') return null;
    const m = /^Hoflager\|v1\|(trade-[a-f0-9]{24})$/.exec(p.summary);
    if (!m) return null;
    const supplierProposalId = m[1];
    if (p.id !== yardShedProposalId(supplierProposalId)) return null;
    return {
        proposalId: p.id,
        supplierProposalId,
        blueprintId: YARD_SHED_BLUEPRINT_V1.id
    };
}
export function constructionProposal(recipe, parcelId, supplierProposalId) {
    if (recipe.id === YARD_SHED_BLUEPRINT_V1.id && parcelId === FIRST_PARCEL_ID) return {
        proposalId: yardShedProposalId(supplierProposalId),
        summary: yardShedProposalSummary(supplierProposalId)
    };
    return {
        proposalId: `${yardShedProposalId(supplierProposalId)}-${recipe.code}-${parcelId}`,
        summary: `Bauvorhaben|v2|${recipe.id}|${parcelId}|${supplierProposalId}`
    };
}
export function parseConstructionProposal(p) {
    const city = parseCityBuildProposal(p);
    if (city && blueprintById(city.blueprintId)) return city;
    const original = parseYardShedProposal(p);
    if (original) return {
        ...original,
        parcelId: FIRST_PARCEL_ID,
        legacy: true
    };
    if (!p || p.areaId !== 'courtyard-commons' || typeof p.summary !== 'string') return null;
    const match = /^Bauvorhaben\|v2\|([a-z-]+-v1)\|([a-z]+)\|(trade-[a-f0-9]{24})$/.exec(p.summary);
    if (!match) return null;
    const [, blueprintId, parcelId, supplierProposalId] = match;
    const recipe = blueprintById(blueprintId);
    if (!recipe || !parcelById(parcelId)) return null;
    const expected = constructionProposal(recipe, parcelId, supplierProposalId);
    if (expected.proposalId !== p.id || expected.summary !== p.summary) return null;
    return {
        proposalId: expected.proposalId,
        supplierProposalId,
        blueprintId,
        parcelId,
        legacy: false
    };
}
export function cottageFixtures(building) {
    const tile = (x, y)=>({
            x: building.footprint.x + x,
            y: building.footprint.y + y
        });
    return {
        unit: {
            buildingId: building.id,
            roomId: `${building.id}-zimmer`,
            bedId: `${building.id}-bett`,
            doorId: building.doorId
        },
        bed: tile(1, 1),
        wardrobe: tile(3, 1),
        pantry: tile(2, 1),
        care: {
            id: `${building.id}-bad`,
            ...tile(0, 0),
            w: 6,
            h: 5,
            doorId: building.doorId,
            fixtures: {
                TOILET: tile(3, 2),
                SHOWER: tile(4, 2)
            }
        }
    };
}
export function buildingWorkstations(structures) {
    return structures.flatMap((building)=>(blueprintById(building.blueprintId)?.services ?? []).flatMap((service)=>service.kind === 'PAID_WORK' ? [
                {
                    structureId: building.id,
                    contextId: 'park',
                    dailyOffers: service.dailyOffers,
                    x: building.footprint.x + service.offset.x,
                    y: building.footprint.y + service.offset.y
                }
            ] : []));
}
export function buildingProductionStations(structures) {
    return structures.flatMap((structure)=>{
        const production = blueprintById(structure.blueprintId)?.production;
        if (!production || !structure.storage?.id) return [];
        return [
            {
                structureId: structure.id,
                storageId: structure.storage.id,
                contextId: 'park',
                x: structure.footprint.x + production.offset.x,
                y: structure.footprint.y + production.offset.y,
                recipeIds: [
                    ...production.recipeIds
                ]
            }
        ];
    });
}
export function buildingMarketSite(building) {
    const service = blueprintById(building.blueprintId)?.services.find((service)=>service.kind === 'FOOD_RETAIL');
    if (!service) return null;
    const tile = (offset)=>({
            x: building.footprint.x + offset.x,
            y: building.footprint.y + offset.y
        });
    return {
        contextId: 'park',
        stockCapacity: service.stockCapacity,
        seller: tile(service.seller),
        counter: tile(service.counter),
        delivery: tile(service.delivery)
    };
}
export function siteContains(site, tile) {
    return tile.x >= site.x && tile.x < site.x + site.w && tile.y >= site.y && tile.y < site.y + site.h;
}
export function sitesOverlap(a, b) {
    return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
}
