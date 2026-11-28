/** ACAS-5a observational, read-only calendar capacity bound for V3 work.
 * This is NOT an action provider and never writes to WorldState. Remaining
 * capacity is an optimistic upper bound: travel, rest, fatigue, new duties and
 * actual decisions can reduce it further. It cannot certify completion.
 */
import type {Obligation} from './types.js';

export type WorkCapacityV1 = Readonly<{
  model:'ACAS5A_CALENDAR_CAPACITY_V1';personId:string;orderId:string;
  openedAt:number;expiresAt:number;requiredWorkMinutes:number;
  calendarBlockedMinutes:number;optimisticAvailableMinutes:number;
  minimumDeficitMinutes:number;structurallyImpossible:boolean;
  limitations:'CALENDAR_ONLY_UPPER_BOUND';
}>;

export function inspectWorkCalendarCapacity(order:Readonly<{
  id:string;personId:string;openedAt:number;expiresAt:number;requiredWorkMinutes:number
}>, commitments:readonly Readonly<Pick<Obligation,'ownerId'|'kind'|'status'|'startsAt'|'endsAt'>>[]):WorkCapacityV1 {
  if(!Number.isSafeInteger(order.openedAt)||!Number.isSafeInteger(order.expiresAt)||
    order.openedAt<0||order.expiresAt<=order.openedAt||
    !Number.isSafeInteger(order.requiredWorkMinutes)||order.requiredWorkMinutes<0){
    throw new RangeError('Invalid bounded work order');
  }
  const intervals=commitments.filter(c=>c.ownerId===order.personId&&c.kind==='SOCIAL'&&
      c.status==='CONFIRMED'&&Number.isSafeInteger(c.startsAt)&&Number.isSafeInteger(c.endsAt))
    .map(c=>[Math.max(order.openedAt,c.startsAt),Math.min(order.expiresAt,c.endsAt)] as const)
    .filter(([a,b])=>a<b).sort((x,y)=>x[0]-y[0]||x[1]-y[1]);
  let blocked=0,start=-1,end=-1;
  for(const [a,b] of intervals){
    if(start<0){start=a;end=b;continue;}
    if(a<=end)end=Math.max(end,b);
    else{blocked+=end-start;start=a;end=b;}
  }
  if(start>=0)blocked+=end-start;
  const available=order.expiresAt-order.openedAt-blocked;
  const deficit=Math.max(0,order.requiredWorkMinutes-available);
  return {model:'ACAS5A_CALENDAR_CAPACITY_V1',personId:order.personId,orderId:order.id,
    openedAt:order.openedAt,expiresAt:order.expiresAt,requiredWorkMinutes:order.requiredWorkMinutes,
    calendarBlockedMinutes:blocked,optimisticAvailableMinutes:available,
    minimumDeficitMinutes:deficit,structurallyImpossible:deficit>0,
    limitations:'CALENDAR_ONLY_UPPER_BOUND'};
}
