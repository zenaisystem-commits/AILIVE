export const ASSEMBLY_RECIPES = Object.freeze([
    Object.freeze({
        id: 'assembly:candle-set',
        label: 'Kerzenset zusammenstellen',
        workMinutes: 6,
        practiceStudyObjectId: 'house-workbench',
        inputs: Object.freeze({
            candle: 2
        }),
        output: Object.freeze({
            kind: 'candle-set',
            title: 'Kerzenset',
            unit: 'Set',
            quantity: 1
        })
    }),
    Object.freeze({
        id: 'assembly:soap-pack',
        label: 'Seifenpaket bündeln',
        workMinutes: 5,
        practiceStudyObjectId: 'house-workbench',
        inputs: Object.freeze({
            soap: 2
        }),
        output: Object.freeze({
            kind: 'soap-pack',
            title: 'Seifenpaket',
            unit: 'Paket',
            quantity: 1
        })
    }),
    Object.freeze({
        id: 'assembly:repair-kit',
        label: 'Alltags-Reparaturset packen',
        workMinutes: 8,
        practiceStudyObjectId: 'house-workbench',
        inputs: Object.freeze({
            candle: 1,
            soap: 1
        }),
        output: Object.freeze({
            kind: 'repair-kit',
            title: 'Reparaturset',
            unit: 'Set',
            quantity: 1
        })
    }),
    Object.freeze({
        id: 'assembly:home-decor-set',
        label: 'Wohnset arrangieren',
        workMinutes: 10,
        practiceStudyObjectId: 'house-workbench',
        inputs: Object.freeze({
            'candle-set': 1,
            soap: 1
        }),
        output: Object.freeze({
            kind: 'home-decor-set',
            title: 'Wohnset',
            unit: 'Set',
            quantity: 1
        })
    })
]);
export const assemblyRecipeById = (id)=>ASSEMBLY_RECIPES.find((x)=>x.id === id);
export const PRACTICE_POLICY_V2 = Object.freeze({
    maxCompleted: 3,
    cooldownMinutes: 180,
    maxSavingsMinutes: 1
});
export const GUIDED_PRACTICE_POLICY_V1 = Object.freeze({
    minMentorReceipts: 3,
    mentorSavingsMinutes: 1
});
export function practiceProgress(receipts, actorId, recipeId, now) {
    const prior = receipts.filter((r)=>r.actorId === actorId && r.recipeId === recipeId && r.purpose === 'PRACTICE' && r.minute <= now);
    const completed = new Set(prior.map((r)=>r.id)).size;
    const last = prior.reduce((m, r)=>Math.max(m, r.minute), -Infinity);
    return {
        completed,
        eligible: completed < PRACTICE_POLICY_V2.maxCompleted && now - last >= PRACTICE_POLICY_V2.cooldownMinutes,
        requiredMinutes: Math.max(1, (assemblyRecipeById(recipeId)?.workMinutes ?? 1) - Math.min(completed, PRACTICE_POLICY_V2.maxSavingsMinutes))
    };
}
export function guidedPracticeProgress(receipts, actorId, recipeId, now, { presentPeerIds = [] } = {}) {
    const base = practiceProgress(receipts, actorId, recipeId, now);
    const mentorId = [
        ...presentPeerIds
    ].filter((id)=>id !== actorId).sort().find((peerId)=>{
        const peerCount = new Set(receipts.filter((r)=>r.actorId === peerId && r.recipeId === recipeId && r.minute <= now).map((r)=>r.id)).size;
        return peerCount >= GUIDED_PRACTICE_POLICY_V1.minMentorReceipts;
    }) ?? null;
    const guidedBonus = mentorId ? GUIDED_PRACTICE_POLICY_V1.mentorSavingsMinutes : 0;
    return {
        ...base,
        mentorId,
        guided: mentorId !== null,
        requiredMinutes: Math.max(1, base.requiredMinutes - guidedBonus)
    };
}
