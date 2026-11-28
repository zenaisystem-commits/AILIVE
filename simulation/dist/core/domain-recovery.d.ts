import type { DomainStateV2, DomainAgent } from './domain-v2.js';
export declare function accrueDomainNeeds(s: DomainStateV2, personId: string, agent: Pick<DomainAgent, 'activity' | 'updatedAt' | 'needs'>, until: number): void;
