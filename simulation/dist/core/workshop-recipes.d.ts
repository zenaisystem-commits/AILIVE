/** One catalogue for crafting recipes. These are declarations, not rights. */
export interface AssemblyRecipe {
    id: string;
    label: string;
    workMinutes: number;
    practiceStudyObjectId?: string;
    inputs: Readonly<Record<string, number>>;
    output: Readonly<{
        kind: string;
        title: string;
        unit: string;
        quantity: number;
    }>;
}
export declare const ASSEMBLY_RECIPES: Readonly<AssemblyRecipe[]>;
export declare const assemblyRecipeById: (id: string) => AssemblyRecipe | undefined;
/** V2 pilot: bounded voluntary repetition. Prior canonical completions, not
 * memory text or caller-provided skill, determine the fixed duration at start.
 * Keep V1 historical orders unchanged. */
export declare const PRACTICE_POLICY_V2: Readonly<{
    maxCompleted: 3;
    cooldownMinutes: 180;
    maxSavingsMinutes: 1;
}>;
interface PracticeCompletion {
    id: string;
    actorId: string;
    recipeId: string;
    minute: number;
    purpose?: string;
}
export declare function practiceProgress(receipts: readonly PracticeCompletion[], actorId: string, recipeId: string, now: number): {
    completed: number;
    eligible: boolean;
    requiredMinutes: number;
};
export {};
