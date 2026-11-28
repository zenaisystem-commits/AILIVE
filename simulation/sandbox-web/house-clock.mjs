/** Advance the calendar and the household policies in a single commit per minute. */
export function advanceHouseMinutes({world,core,seed,dispatch},minutes){
 for(let i=0;i<minutes;i++){
  core.runHostTransaction(()=>{
   const current=world.frame();
   world.advance({
    idempotencyKey:`sb1_${seed}_minute_${current.simMinute+1}`,
    minutes:1,expectedVersion:current.worldVersion
   },{includeSnapshot:false});
   dispatch();
  });
 }
}
