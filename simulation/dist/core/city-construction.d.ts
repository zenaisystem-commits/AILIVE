export { cityBuildProposal, parseCityBuildProposal } from './city-build-identity.js';
/**
 * One source of truth for construction sites on SURVEYED city lots.
 * City studio drawings do not provide buildable geometry or land rights.
 * A city build needs a unanimous, project-specific COMMUNITY proposal, an
 * independently verified supplier quote and the ordinary construction ledger.
 */
import type { CitySurveyLedger } from './domain-city-survey.js';
import type { BuildSite, ConstructionBlueprint } from './construction-catalog.js';
export interface CityBuildLot {
    districtId: string;
    parcelId: string;
    label: string;
    site: BuildSite;
}
export declare function cityBuildLots(surveys: CitySurveyLedger | undefined | null, recipe: Readonly<ConstructionBlueprint>): CityBuildLot[];
export declare function findCityBuildLot(surveys: CitySurveyLedger | undefined | null, recipe: Readonly<ConstructionBlueprint>, districtId: string, parcelId: string): CityBuildLot | null;
