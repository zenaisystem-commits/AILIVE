#!/usr/bin/env node
/** Static guard against accidental return to multiple named milestone worlds.
 * Persisted layout and event schema IDs remain untouched for replay.
 */
import {existsSync,readFileSync,readdirSync} from 'node:fs';
import {resolve,dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const read=p=>readFileSync(join(root,p),'utf8');
const errors=[];
const has=(path,needle,description)=>{
 if(!existsSync(join(root,path))||!read(path).includes(needle))errors.push(description);
};
has('simulation/sandbox-web/house-fixture.mjs',"export const WORLD_ID='ai-living-world-main'",'single canonical world ID changed');
has('simulation/sandbox-web/layout-registry.mjs',"export const ACTIVE_LAYOUT_ID='P07'",'active persisted schema changed');
has('simulation/sandbox-web/layout-registry.mjs',"export const LEGACY_LAYOUT_ID='P06'",'legacy persisted schema changed');
has('simulation/sandbox-web/layout-registry.mjs',"'./settlement-layout.mjs'",'functional active layout implementation missing');
has('launcher.mjs',"args.includes('--create-world')",'functional create-world switch missing');
has('launcher.mjs',"args.includes('--create-p07')",'legacy compatibility create switch missing');
has('launcher.mjs',"args.includes('--verify-world')",'functional verification switch missing');
has('launcher.mjs',"args.includes('--verify-p07')",'legacy compatibility verification switch missing');
has('dashboard/dashboard.js',"['Aktive Welt',mode]",'dashboard displays schema ID instead of world identity');
has('launcher.mjs','verification?null:joinOperation(root)','persistent launcher must use operation lease');
has('launcher.mjs','if(alphaStart)requireWorldReady(root)','direct Alpha start bypasses restore guard');
has('tools/alpha-operation.mjs','env:operationEnvironment(process.env,release)','operating manager must delegate lease');
has('tools/alpha-watchdog.mjs','joinOperation(options.root','watchdog must own or join lease');
has('tools/alpha-hosted.mjs','env:operationEnvironment(env,unlock)','hosted supervisor must join lease');
has('simulation/scripts/alpha-save-admin.mjs','operation=joinOperation(root)','save admin must use same lease');
has('simulation/sandbox-web/server.mjs','DIRECT_ENGINE_START_DISABLED','direct engine CLI must be closed');
has('simulation/sandbox-web/server.mjs','if(admission.error)return deny(res,admission.status,admission.error);','central HTTP admission must fail closed');
has('tools/alpha-dashboard-gateway.mjs','bridgeToken===token','hosted and operator credentials must remain distinct');
const scripts=JSON.parse(read('simulation/package.json')).scripts;
if(scripts.start)errors.push('duplicate npm start entrypoint');
if(new Set(Object.values(scripts)).size!==Object.keys(scripts).length)errors.push('duplicate npm script implementations');
if(readdirSync(root).filter(x=>/\.(?:command|sh|bat|cmd)$/i.test(x)).join(',')!=='Starten.command')errors.push('exactly one public root launcher required');
has('Starten.command','exec bash tools/commands/hosted.sh','hosted deployment must route via the single public launcher');
for(const name of ['Starten','Alpha_Starten','Alpha_Gemini','Alpha_Entwickeln','Alpha_Beobachten','Alpha_Entwickeln_Pruefen','Radium_Starten','Welt_Anlegen','Welt_Pruefen','Bau_Prueflauf']){
 if(existsSync(join(root,'tools/commands',name+'.sh')))errors.push('obsolete launcher restored: '+name);
}
has('launcher.mjs','...alphaHomeOptions(),alphaHomeProfile:ALPHA_HOME_ID','Alpha launcher no longer binds the canonical profile');
has('simulation/sandbox-web/alpha-home-save.mjs',"prepareProfileSave(root,'alpha-home-v1',alphaManifest())",'Alpha save no longer binds the canonical profile directory');
if(existsSync(join(root,'web-preview/frontend')))errors.push('duplicate standalone web frontend must not be reintroduced');
if(existsSync(join(root,'web-preview/backend/server.py'))){
 has('web-preview/backend/server.py','DASHBOARD_ROOT = PROJECT_ROOT / "dashboard"','hosted dashboard source diverged');
 has('web-preview/backend/server.py','RENDER_ROOT = PROJECT_ROOT / "render"','hosted renderer source diverged');
}
const overview=JSON.parse(read('architecture/overview.json'));
if(overview.schemaVersion!==2||overview.authority!=='architecture/blocks.json'||overview.runtimeProfiles!=='simulation/sandbox-web/alpha-home-profile.mjs'||overview.blocks||overview.root)errors.push('architecture overview must reference the canonical contract, not duplicate it');
for(const p of ['README.md','UEBERGABE.md','docs/AKTUELLER_STAND.md','docs/TECHNISCHE_REGELN.md',
 'Starten.command','tools/commands/hosted.sh','tools/commands/research-fixture.sh'])if(!existsSync(join(root,p)))errors.push(`missing ${p}`);
for(const p of ['P07_Erststart.command','P07_Prueflauf.command','simulation/sandbox-web/house-layout-proposal.mjs'])
 if(existsSync(join(root,p)))errors.push(`obsolete user-facing or implementation file still present: ${p}`);
const manifest=JSON.parse(read('HANDOFF_MANIFEST.json'));
if(manifest.canonicalWorldId!=='ai-living-world-main')errors.push('handoff canonical world ID changed');
if(manifest.qualityReport!=='docs/AKTUELLER_STAND.md')errors.push('stale handoff main report');
if(!Array.isArray(manifest.knownOpenGates)||!manifest.knownOpenGates.includes('eko_a0_a8_end_to_end_life_goal_effect'))
 errors.push('end-to-end Eko acceptance not tracked as open');
if(errors.length){console.error('PROJECT_CONTRACT_FAILED\n'+errors.join('\n'));process.exitCode=1;}
else console.log('Project contract OK: one world, stable layout schemas, clean entrypoints, active status and explicit open gates.');
