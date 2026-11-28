import test from 'node:test';
import assert from 'node:assert/strict';
import {gardenRecoveryRequired} from './vital-reaction-policy.mjs';
test('recovery reaction does not block conserved harvest or infer missing physiology',()=>{
 const w={activityAuditState:()=>({actors:{lea:{recoveryRequired:true}}})};
 assert.equal(gardenRecoveryRequired(w,'lea','PLANT'),true);
 assert.equal(gardenRecoveryRequired(w,'lea','DELIVER'),false);
 assert.equal(gardenRecoveryRequired(w,'unknown','PLANT'),false);
 assert.equal(gardenRecoveryRequired({},'lea','TEND'),false);
 assert.equal(gardenRecoveryRequired(w,'lea','TEND',{recoveryRequired:false}),false);
});
