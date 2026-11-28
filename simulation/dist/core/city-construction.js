export { cityBuildProposal, parseCityBuildProposal } from './city-build-identity.js';
import { constructionSite } from './construction-catalog.js';
export function cityBuildLots(surveys, recipe) {
    if (!surveys || surveys.schemaVersion !== 1)
        return [];
    const result = [];
    for (const district of Object.values(surveys.districts).sort((a, b) => a.districtId.localeCompare(b.districtId))) {
        if (district.status !== 'SURVEY_ONLY' || district.landRights !== 'UNASSIGNED' || district.buildings !== 'NOT_BUILT')
            continue;
        for (const parcel of district.parcels) {
            const requiredUse = recipe.kind === 'PUBLIC_SPACE' ? 'park' : 'building';
            if (parcel.type !== requiredUse || parcel.w < recipe.w + 2 || parcel.h < recipe.h + 2)
                continue;
            const anchor = { x: parcel.x + Math.floor((parcel.w - recipe.w) / 2), y: parcel.y + Math.floor((parcel.h - recipe.h) / 2) };
            const site = constructionSite(recipe, anchor);
            if (site.x < parcel.x || site.y < parcel.y || site.x + site.w > parcel.x + parcel.w ||
                site.y + site.h > parcel.y + parcel.h || site.workTile.y >= parcel.y + parcel.h)
                continue;
            result.push({ districtId: district.districtId, parcelId: parcel.id, label: `${district.districtId} · ${parcel.id}`, site });
        }
    }
    return result;
}
export function findCityBuildLot(surveys, recipe, districtId, parcelId) {
    return cityBuildLots(surveys, recipe).find(lot => lot.districtId === districtId && lot.parcelId === parcelId) ?? null;
}
