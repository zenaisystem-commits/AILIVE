/** Read-only preflight of the canonical SQLite world registry.
 * No schema changes, migrations, transactions or mutation methods are exported.
 * The authoritative WorldStore performs full hash/replay verification after this gate.
 */
import {existsSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';

export function inspectWorldMetadata(databaseFile,expectedWorldId,{requireSeed=false}={}){
  if(databaseFile===':memory:'||!existsSync(databaseFile))return null;
  const db=new DatabaseSync(databaseFile,{readOnly:true});
  try{
    const table=db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='worlds'").get();
    if(!table)throw new Error('WORLD_DATABASE_SCHEMA_MISMATCH: existing file has no world registry');
    const ids=db.prepare('SELECT world_id FROM worlds LIMIT 2').all().map(row=>row.world_id);
    if(ids.some(id=>id!==expectedWorldId)||ids.length>1)
      throw new Error('WORLD_IDENTITY_CONFLICT: existing journal belongs to another world; migration required, no data modified');
    if(!requireSeed)return {worldIds:ids};
    if(!ids.includes(expectedWorldId))
      throw new Error('WORLD_SEED_UNAVAILABLE: existing database contains no household; no world created');
    const seedTable=db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='initial_packages'").get();
    if(!seedTable)throw new Error('WORLD_SEED_UNAVAILABLE: existing journal has no seed record');
    const row=db.prepare('SELECT seed_json FROM initial_packages WHERE world_id=?').get(expectedWorldId);
    if(typeof row?.seed_json!=='string')throw new Error('WORLD_SEED_UNAVAILABLE: existing journal has no seed record');
    return {worldIds:ids,seedJson:row.seed_json};
  }finally{db.close();}
}
