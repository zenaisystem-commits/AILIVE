/** Canonical survey registry. A survey is NOT zoning, property, consent or construction. */
import type { DomainStateV2 } from './domain-v2.js';
import type { Change } from './types.js';
export type SurveyUse = 'building' | 'garden' | 'park';
export interface SurveyParcel {
    id: string;
    type: SurveyUse;
    x: number;
    y: number;
    w: number;
    h: number;
}
export interface CitySurvey {
    districtId: string;
    designHash: string;
    bounds: {
        x: number;
        y: number;
        w: number;
        h: number;
    };
    parcels: SurveyParcel[];
    status: 'SURVEY_ONLY';
    landRights: 'UNASSIGNED';
    approval: 'NOT_REQUESTED';
    buildings: 'NOT_BUILT';
}
export interface CitySurveyLedger {
    schemaVersion: 1;
    districts: Record<string, CitySurvey>;
}
export interface CitySurveyAction {
    type: 'CITY_SURVEY';
    actorId: 'world';
    districtId: string;
    designHash: string;
    bounds: CitySurvey['bounds'];
    parcels: SurveyParcel[];
}
export declare function prepareCitySurvey(s: DomainStateV2, a: CitySurveyAction): Change;
export declare function applyCitySurvey(s: DomainStateV2, district: CitySurvey): void;
export declare function validateCitySurveys(s: DomainStateV2): void;
