/** ALW 0.6.9 / 0.8.0-alpha.2: opt-in, model-time-based protected recovery and V9 trait-aware WAIT drift.
 * Older socialVisits.ruleVersion:1..4 are exactly delegated to advanceNeeds.
 * No new event type and no host authority. No regeneration during travel,
 * active actions, social meetings or time spent outside one's own home.
 */
import { advanceNeeds } from './activity-policy.js';
import { dailyPhase } from './domain-daily-routine.js';
import { runningAction } from './domain-action-state.js';
import { effectiveDomainProfile } from './domain-effective-profile.js';
import { hasMeasuredRest, hasIndividualBehaviorV9 } from './domain-visit-versions.js';
import { ownRecovery, atOwnRestPoint, inRestWindow } from './domain-home-recovery.js';
export function accrueDomainNeeds(s, personId, agent, until) {
    // Independent M3d03-R1 recovery applies only to explicitly opted-in worlds.
    // Never silently change old world hashes or the visits V5–V10 recovery rules.
    const home = s.homeRecovery, own = ownRecovery(s, personId);
    if (home && own) {
        const canonical = s.scheduler.agents[personId];
        const eligible = agent.activity === 'WAIT' && !canonical?.transit && !runningAction(s, personId) &&
            !Object.values(s.socialContacts?.records ?? {}).some(c => c.status === 'ACCEPTED' &&
                (c.initiatorId === personId || c.recipientId === personId));
        const bed = eligible && atOwnRestPoint(s, personId);
        advanceNeeds(agent, until, eligible ? {
            energyPer30Minutes: home.energyPer30Minutes,
            restGainPer30Minutes: (start) => inRestWindow(own, start + 15) ? home.energyPer30Minutes : home.dayRecoveryPer30Minutes,
            stressReliefPer30Minutes: home.stressReliefPer30Minutes,
            // The protection is tied to the position *during* the preceding interval.
            isRestSpan: (start) => bed && (inRestWindow(own, start + 15) || agent.needs.energy < home.resumeEnergyAt),
            waitDrift: (needs) => ({ energyDelta: s.people[personId]?.contextId === own.homeContextId ? 0 : -1,
                socialDelta: -1, stressDelta: needs.social < 15 ? 1 : s.people[personId]?.contextId === own.homeContextId ? -1 : 0 })
        } : undefined);
        return;
    }
    const config = s.socialVisits?.config;
    if (!hasMeasuredRest(config)) {
        advanceNeeds(agent, until);
        return;
    }
    const routine = config.routines.find(x => x.personId === personId);
    const canonicalAgent = Object.hasOwn(s.scheduler.agents, personId) ? s.scheduler.agents[personId] : undefined;
    const atHome = !!routine && s.people[personId]?.contextId === routine.homeContextId;
    const waitEligible = agent.activity === 'WAIT' && !canonicalAgent?.transit && !runningAction(s, personId) &&
        !Object.values(s.socialContacts?.records ?? {}).some(x => x.status === 'ACCEPTED' && (x.initiatorId === personId || x.recipientId === personId));
    const restEligible = !!routine && atHome && waitEligible;
    if (!hasIndividualBehaviorV9(config)) {
        advanceNeeds(agent, until, restEligible ? {
            energyPer30Minutes: config.restRecovery.energyPer30Minutes,
            stressReliefPer30Minutes: config.restRecovery.stressReliefPer30Minutes,
            isRestSpan: (start) => dailyPhase(routine, start + 15) === 'REST'
        } : undefined);
        return;
    }
    const traits = effectiveDomainProfile(s, personId)?.traits;
    const quiet = traits?.quietPreference ?? 5, init = traits?.initiative ?? 5, disc = traits?.disclosure ?? 5;
    advanceNeeds(agent, until, waitEligible ? {
        energyPer30Minutes: config.restRecovery.energyPer30Minutes,
        stressReliefPer30Minutes: config.restRecovery.stressReliefPer30Minutes,
        isRestSpan: (start) => restEligible && dailyPhase(routine, start + 15) === 'REST',
        waitDrift: (needs) => {
            const introvertSolitude = quiet >= 7 && disc <= 4;
            const extrovertDrive = init >= 7 || (quiet <= 2 && disc >= 6);
            const socialDelta = introvertSolitude ? (atHome ? 0 : -1) : (extrovertDrive ? -2 : -1);
            const lonelyStress = extrovertDrive && needs.social < 20 ? 1 : 0;
            const quietUnwind = atHome && quiet >= 7 && needs.social >= 20 ? -2 : -1;
            return { energyDelta: -1, socialDelta, stressDelta: lonelyStress || quietUnwind };
        }
    } : undefined);
}
