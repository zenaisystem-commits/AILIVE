/** M3d03-R1 recovery slice. Opt-in independent of social visits; no hidden clock, no new RNG.
 * Home beds are declared walkable local landmarks, not virtual teleport locations.
 */
import type { DomainStateV2, DomainSeedV3 } from './domain-v2.js';
export interface HomeRecoveryRoutine {
    personId: string;
    homeContextId: string;
    restLandmarkId: string;
    restStartMinute: number;
    restEndMinute: number;
}
export interface HomeRecoveryConfigV1 {
    schemaVersion: 1;
    energyPer30Minutes: number;
    dayRecoveryPer30Minutes: number;
    stressReliefPer30Minutes: number;
    seekEnergyBelow: number;
    resumeEnergyAt: number;
    routines: HomeRecoveryRoutine[];
}
export declare function validateHomeRecoveryConfig(c: HomeRecoveryConfigV1, seed: Pick<DomainSeedV3, 'people' | 'contexts' | 'localSpace'>): void;
export declare function ownRecovery(s: DomainStateV2, personId: string): HomeRecoveryRoutine | null;
export declare function inRestWindow(r: HomeRecoveryRoutine, at: number): boolean;
export declare function atOwnRestPoint(s: DomainStateV2, personId: string): boolean;
export declare function recoveryProtected(s: DomainStateV2, personId: string, at: number): boolean;
