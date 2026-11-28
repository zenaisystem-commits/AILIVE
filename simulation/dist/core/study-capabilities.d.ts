export declare const STUDY_CAPABILITIES_V1: readonly (Readonly<{
    id: "house-workbench";
    contextId: "work";
    label: "Werkbank";
    capability: "CRAFTING";
    topic: "alltag:interesse:werkbank";
}> | Readonly<{
    id: "house-pantry";
    contextId: "cafe";
    label: "Kühlschrank";
    capability: "FOOD_STORAGE";
    topic: "alltag:interesse:house-pantry";
}> | Readonly<{
    id: "house-reading";
    contextId: "work";
    label: "Leseplatz";
    capability: "READING_SPACE";
    topic: "alltag:interesse:house-reading";
}> | Readonly<{
    id: "yard-walk";
    contextId: "park";
    label: "Hof";
    capability: "OUTDOOR_EXPLORATION";
    topic: "alltag:interesse:yard-walk";
}>)[];
export declare const studyCapability: (id: string) => Readonly<{
    id: "house-workbench";
    contextId: "work";
    label: "Werkbank";
    capability: "CRAFTING";
    topic: "alltag:interesse:werkbank";
}> | Readonly<{
    id: "house-pantry";
    contextId: "cafe";
    label: "Kühlschrank";
    capability: "FOOD_STORAGE";
    topic: "alltag:interesse:house-pantry";
}> | Readonly<{
    id: "house-reading";
    contextId: "work";
    label: "Leseplatz";
    capability: "READING_SPACE";
    topic: "alltag:interesse:house-reading";
}> | Readonly<{
    id: "yard-walk";
    contextId: "park";
    label: "Hof";
    capability: "OUTDOOR_EXPLORATION";
    topic: "alltag:interesse:yard-walk";
}> | undefined;
interface StudyMemory {
    ownerId: string;
    kind: string;
    status: string;
    knowledgeType: string;
    outcome: string | null;
    sourceEventId: string;
    perceptionEventId: string | null;
    contextId: string;
    at: number;
    topic: string;
    entities?: readonly string[];
}
export declare function ownStudyEpisode(m: StudyMemory, personId: string, now: number): boolean;
export declare function structuredStudyDiscovery(m: StudyMemory, personId: string, now: number, objectId: string): {
    x: number;
    y: number;
} | null;
export declare function alreadyStudied(records: readonly StudyMemory[], personId: string, now: number, objectId: string, since: number): boolean;
/** A completed personal observation is a motive, not production permission. */
export declare function practiceStudyEvidence(records: readonly StudyMemory[], personId: string, now: number, objectId: string): StudyMemory | undefined;
export {};
