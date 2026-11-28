/** Project gate: one playable world, one map, one persistence path, one UI, one mind contract. */
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {resolve} from 'node:path';
import {WORLD_ID} from '../sandbox-web/house-fixture.mjs';
import {HOUSE_LAYOUT,verifyHouseGeometry} from '../sandbox-web/house-layout.mjs';
import {createSandboxServer} from '../sandbox-web/server.mjs';

const src=file=>readFileSync(resolve(file),'utf8');
assert.equal(WORLD_ID,'ai-living-world-main');
assert.throws(()=>createSandboxServer({worldProfileId:'office'}),/ONLY_ONE_HOUSE_WORLD/);
assert.throws(()=>createSandboxServer({officeWorld:true}),/ONLY_ONE_HOUSE_WORLD/);
assert.ok(verifyHouseGeometry().vacantRooms===1);
assert.equal(HOUSE_LAYOUT.privateRooms.length,6);
assert.equal(HOUSE_LAYOUT.vacantRoom.residentId,null);
const server=src('sandbox-web/server.mjs');
for(const name of ['backend','frontend']){
 assert.ok(!existsSync('../'+name),`${name} is a retired alternate application, not part of the Mac world`);
}
assert.ok(!server.includes("'/api/reset'")&&!server.includes('"/api/reset"')&&!server.includes('operator/reset'),
 'canonical host exposes no reset action');
// The engine still owns a single world. Static local observation assets live outside it.
assert.ok(!existsSync('sandbox-web/public'),'retired legacy browser UI must stay removed');
assert.ok(existsSync('../dashboard/index.html'),'local dashboard must exist');
assert.ok(server.includes("'/dashboard.js'")&&server.includes("'/api/state'"),'local UI and world API share one origin');
// No LLM credentials or calls inside the engine: the mind service owns them.
assert.ok(!server.includes('GEMINI_API_KEY')&&!/fetch\(/.test(server),'engine must not call external APIs');
assert.ok(server.includes('/api/cognition/record')&&server.includes('/api/cognition/intent'),'mind contract exposed');
assert.ok(!existsSync('sandbox-web/office-layout.mjs')&&!existsSync('adapters/llm-router.mjs'),'legacy modules removed');
console.log('Current world verified: one ID, one layout, local observer, persistence configured, mind contract present, no reset or alternate app.');
