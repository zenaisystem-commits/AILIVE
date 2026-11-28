/** Canonical social opportunity kinds; extracted without changing rules. */
import type {WorldState} from './types.js';
export const opportunityKinds=(state:WorldState):string[]=>['PARTY','WORKPLACE','FRIEND_INTRO','PUBLIC',...(state.intelligence?.socialNetwork?.graph?['SHOPPING','NEIGHBORHOOD','SHARED_HOBBY','PUBLIC_EVENT','SCHOOL_REUNION','FAMILY_CONNECTION','STRANGER_CONVERSATION']:[])];
