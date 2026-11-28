import type { DomainStateV2 } from './domain-v2.js';
type Severity = 'WARNING' | 'CRITICAL';
export type BalanceStatus = 'HEALTHY' | 'WATCH' | 'CRITICAL';
export type BalanceCode = 'DOMAIN_INVARIANT_FAILED' | 'QUEUE_ORDER_VIOLATION' | 'QUEUE_PRESSURE' | 'VISIT_TIMER_MULTIPLICATION' | 'CONTACT_TIMER_MULTIPLICATION' | 'CONTACT_HISTORY_NEAR_LIMIT' | 'CONTACT_HISTORY_EXHAUSTED' | 'MEETING_HISTORY_NEAR_LIMIT' | 'MEETING_HISTORY_EXHAUSTED' | 'MEETING_ORPHAN_TIMER' | 'MEETING_CHECK_TIMER_MISMATCH' | 'MEETING_COMPLETION_WITHOUT_CONTACT' | 'MEETING_EVIDENCE_SOURCE_MISSING' | 'CONTACTS_STALLED_AT_CAPACITY' | 'MEETINGS_STALLED_AT_CAPACITY' | 'QUEUE_GROWTH' | 'CONTACT_CAPACITY_FORECAST' | 'MEETING_CAPACITY_FORECAST' | 'CONTACT_ACTIVE_NEAR_LIMIT' | 'CONTACT_ACTIVE_EXHAUSTED' | 'MEETING_ACTIVE_NEAR_LIMIT' | 'MEETING_ACTIVE_EXHAUSTED' | 'HISTORY_STATE_GROWTH';
export interface BalanceFinding {
    code: BalanceCode;
    severity: Severity;
    area: 'integrity' | 'scheduler' | 'contacts' | 'meetings' | 'trend';
    observed: number;
    threshold: number;
    /** Aggregate-only diagnostic; never a named NPC or a private inferred emotion. */
    detail: string;
}
export interface BalanceMetrics {
    population: number;
    queuedTasks: number;
    queuePerNpcMax: number;
    activeTransits: number;
    visitTimers: number;
    maxVisitTimersPerNpc: number;
    contactSeekTimers: number;
    maxContactSeekTimersPerNpc: number;
    contactRecords: number;
    contactCapacity: number;
    completedContacts: number;
    activeContacts: number;
    meetingRecords: number;
    meetingCapacity: number;
    completedMeetings: number;
    activeMeetings: number;
    /** Only present in opt-in lifetime policy 4; no physical archive/pruning yet. */
    capacityMode?: 'ACTIVE_ONLY';
}
export interface BalanceReport {
    schemaVersion: 1;
    worldId: string;
    worldVersion: number;
    simMinute: number;
    status: BalanceStatus;
    metrics: BalanceMetrics;
    findings: BalanceFinding[];
    /** This is a heuristic diagnostics report, not proof of behavioral realism. */
    deepValidationPerformed: boolean;
}
/** One immutable aggregate report from a previously verified world projection. */
export declare function analyzeDomainBalance(state: DomainStateV2, { deepValidation }?: {
    deepValidation?: boolean;
}): BalanceReport;
/** Compare already collected checkpoints; no hidden state or rate tuning. */
export declare function analyzeBalanceTrend(samples: readonly BalanceReport[]): BalanceFinding[];
export {};
