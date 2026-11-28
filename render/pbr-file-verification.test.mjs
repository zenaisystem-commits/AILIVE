import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {dirname,join} from 'node:path';
import {PBR_ACTIVE_FILES} from './pbr-skins.mjs';
test('all imported source PNGs match the externally validated PBR asset manifest',()=>{
 const dir=join(dirname(fileURLToPath(import.meta.url)),'pbr-library');
 const m=JSON.parse(readFileSync(join(dir,'manifest.json'),'utf8'));
 assert.equal(m.assets.length,37);assert.equal(new Set(m.assets.map(x=>x.file)).size,37);
 for(const a of m.assets){
  const b=readFileSync(join(dir,a.file));
  assert.equal(b.subarray(0,8).toString('hex'),'89504e470d0a1a0a',a.file);
  assert.equal(b.readUInt32BE(16),a.width,a.file);
  assert.equal(b.readUInt32BE(20),a.height,a.file);
  assert.equal(createHash('sha256').update(b).digest('hex'),a.sha256,a.file);
 }
 for(const a of PBR_ACTIVE_FILES)assert.ok(m.assets.some(x=>x.file===a),`Missing active asset ${a}`);
});
