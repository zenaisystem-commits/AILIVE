import { Change, WorldState } from './types.js';
import { socialExpirations } from './social.js';

/** Consequences of crossing a time boundary. These are not new autonomous player decisions. */
export function timeEffects(state: WorldState, toMinute: number): Change[] {
  const effects: Change[] = [];
  const privateEffect = (type: string, ids: string[], payload: Record<string, unknown>): Change =>
    ({type, actorId: null, affectedIds: ids, payload, visibility: 'PRIVATE'});
  effects.push(...socialExpirations(state, toMinute));
  for (const invitation of Object.values(state.invitations).sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0)) {
    if (invitation.status === 'PENDING' && invitation.expiresAt <= toMinute) {
      effects.push(privateEffect('InvitationExpired',[invitation.recipientId],{invitationId:invitation.id}));
    } else if ((invitation.recipientId === state.protagonistId || invitation.senderId === state.protagonistId) && invitation.status === 'ACCEPTED' && invitation.meetingAt <= toMinute) {
      // Attending a date or having a conversation is NOT implied by accepting an invitation.
      effects.push(privateEffect('InvitationUnplayed',[state.protagonistId],{invitationId:invitation.id}));
    }
  }
  for (const obligation of Object.values(state.obligations).sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0)) {
    if(obligation.ownerId===state.protagonistId && obligation.kind==='SOCIAL' &&
       obligation.status==='CONFIRMED' && obligation.endsAt<=toMinute) {
      effects.push(privateEffect('CommitmentUnplayed',[state.protagonistId],{obligationId:obligation.id}));
    }
  }
  return effects;
}
