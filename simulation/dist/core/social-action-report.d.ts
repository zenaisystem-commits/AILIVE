import type { Change, DomainEvent, WorldState } from './types.js';
export interface HelpReportRequestV1 {
    contractVersion: 1;
    kind: 'HELP_REPORT_V1';
    speakerId: string;
    recipientId: string;
    sourceId: string;
    delivery: 'HOST_CONFIRMED_IN_PERSON';
}
export declare const SOCIAL_REPORT_EVENTS: Set<string>;
export declare function prepareSocialReportingEnable(s: WorldState): Change;
/** No replay-time dependence on the current time or external APIs. */
export declare function prepareSocialReport(s: WorldState, req: HelpReportRequestV1): Change;
/** D2 is a separate forward-only opt-in, not a modification to the original D1 contract. */
export interface HelpReportRelayRequestV1 {
    contractVersion: 1;
    kind: 'HELP_REPORT_RELAY_V1';
    speakerId: string;
    recipientId: string;
    sourceId: string;
    delivery: 'HOST_CONFIRMED_IN_PERSON';
}
export declare function prepareSocialRelayEnable(s: WorldState): Change;
export declare function prepareSocialRelay(s: WorldState, r: HelpReportRelayRequestV1): Change;
export declare function validateSocialReportEvent(s: WorldState, e: DomainEvent): void;
export declare function applySocialReportEvent(s: WorldState, e: DomainEvent): void;
export declare function validateSocialReportState(s: WorldState): void;
