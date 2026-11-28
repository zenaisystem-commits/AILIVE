/** Single-world identity guard for the application host.
 * SQLite access lives in the read-only metadata adapter, not in the game policy.
 */
import {inspectWorldMetadata} from '../adapters/world-metadata.mjs';
export function assertExclusiveWorldDatabase(databaseFile,expectedWorldId){
  inspectWorldMetadata(databaseFile,expectedWorldId);
}
