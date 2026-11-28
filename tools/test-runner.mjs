#!/usr/bin/env node
/**
 * One-entry quality runner for the ACTIVE project archive, no GitHub or APIs.
 * Fast and full modes run bounded, isolated tests with durable local reports.
 * A long run is explicitly PARTIAL until every seed reaches its target.
 */
import {existsSync,lstatSync,mkdirSync,mkdtempSync,readFileSync,readdirSync,renameSync,writeFileSync,appendFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {randomUUID} from 'node:crypto';
import {join,resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {runBoundedProcess} from './test-process.mjs';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const reportDir=join(root,'test-reports');
const allowed=new Set(['quick','full','longrun','resilience']);
const help=`AI Living World – lokale Projektprüfungen
  node tools/test-runner.mjs --profile quick     Schnellprüfung (Standard)
  node tools/test-runner.mjs --profile full      Erweiterte Regression inkl. Welttests
  node tools/test-runner.mjs --profile longrun   Fortsetzbarer Welt-Langlauf
  Langlauf: --minutes 1440 --seeds 17,41,73 --steps 3
  --garden-cycle: optionaler 72h-Garten-Zielpilot (nachweisbare Vollkette erforderlich)
  --new-run erstellt für den Langlauf einen neuen, getrennten Test-Spielstand.
  Fortschritt, Logs und JSON-Ergebnis: test-reports/ (niemals Live-Spielstand).
`;
function readOption(name,fallback){
 const index=process.argv.indexOf('--'+name);
 if(index===-1)return fallback;
 if(!process.argv[index+1]||process.argv[index+1].startsWith('--'))throw Error('Missing --'+name);
 return process.argv[index+1];
}
function validInteger(value,min,max,name){
 const n=Number(value);
 if(!Number.isSafeInteger(n)||n<min||n>max)throw Error('Invalid '+name);
 return n;
}
function parseArgs(){
 const profile=readOption('profile','quick');
 if(!allowed.has(profile))throw Error('Unknown profile: '+profile);
 const allowedFlags=new Set(['--profile','--minutes','--seeds','--steps','--new-run','--garden-cycle','--help']);
 for(const arg of process.argv.slice(2))if(arg.startsWith('--')&&!allowedFlags.has(arg))throw Error('Unknown flag: '+arg);
 const minutes=validInteger(readOption('minutes','1440'),1,20160,'minutes');
 const steps=validInteger(readOption('steps','3'),1,100,'steps');
 const seedsText=readOption('seeds','17,41,73');
 const seeds=seedsText.split(',').map(x=>validInteger(x,0,1_000_000,'seeds'));
 if(!seeds.length||seeds.length>10||new Set(seeds).size!==seeds.length)throw Error('Invalid seed list');
 if(profile!=='longrun'&&process.argv.some(x=>['--minutes','--seeds','--steps','--new-run','--garden-cycle'].includes(x)))
   throw Error('Longrun options require --profile longrun');
 const gardenCycle=process.argv.includes('--garden-cycle');
 if(gardenCycle&&minutes<2880)throw Error('Garden cycle requires >=2880 simulated minutes');
 return {profile,minutes,steps,seeds,seedString:seeds.join(','),
  gardenCycle,newRun:process.argv.includes('--new-run')};
}
const step=(id,label,command,args,timeoutMs)=>({id,label,command,args,timeoutMs,expectTests:args.includes('--test')||args.some(a=>a.endsWith('.test.mjs'))||command==='npm'&&args.some(a=>a.startsWith('test:')&&!a.endsWith(':compare'))});
const suite=(id,label,dir,timeoutMs)=>step(id,label,process.execPath,['--test','--test-concurrency=2',...readdirSync(join(root,dir)).filter(n=>n.endsWith('.test.mjs')).sort().map(n=>`${dir}/${n}`)],timeoutMs);
const npm=(id,label,script,timeoutMs)=>step(id,label,'npm',['--prefix','simulation','run',script],timeoutMs);
const node=(id,label,script,timeoutMs)=>step(id,label,process.execPath,[script],timeoutMs);
function createPlan(profile){
 if(profile==='resilience'){
  const group=(id,label,files,timeout=60000)=>step(id,label,process.execPath,['--test','--test-concurrency=1',...files],timeout);
  return [
   group('fault-process','Prozessabsturz, Stillstand und Speicherplatz',['tools/alpha-watchdog.test.mjs','tools/alpha-hardening.test.mjs','tools/test-process.test.mjs']),
   group('fault-recovery','Unterbrochene Vorgänge und beschädigte Sicherungen',['tools/studio/recovery-center.test.mjs','tools/studio/auto-backup.test.mjs','tools/studio/menu-server.test.mjs'],180000),
   group('fault-provider','KI-Ausfälle, Budgets und sichere Zugangsdaten',['tools/studio/project-management.test.mjs','tools/studio/adaptive-agent.test.mjs','tools/developer-agent/alpha-research-agent.test.mjs','tools/alpha-local-settings.test.mjs']),
   group('fault-knowledge','Beschädigtes Agentenwissen und Wiederherstellungskonflikte',['tools/studio/research-backup.test.mjs','tools/studio/research-jobs.test.mjs'])
  ];
 }
 const fast=[
  node('fingerprint','Runtime-Fingerabdruck','tools/check-runtime-build.mjs',20_000),
  node('architecture','Architekturgrenzen','tools/check-architecture.mjs',20_000),
  node('architecture-contract-tests','Architektur-Kernvertrag und Gegenproben','tools/check-architecture.test.mjs',20_000),
  node('domain-rule-boundaries','Kanonische Regelbausteine und kompatible Exporte','simulation/tests/domain-rule-boundaries.test.mjs',20_000),
  node('dispatcher-ownership','Exklusive Entscheidungs-Einstiegspunkte','tools/check-dispatcher-contract.mjs',20_000),
  node('dispatcher-ownership-tests','Berechtigte und gesperrte Dispatcher-Imports','tools/check-dispatcher-contract.test.mjs',20_000),
  node('dispatch-gates','Aktivierungsrichtlinien und schreibfreie Schnittstellen','simulation/sandbox-web/dispatch-policy.test.mjs',20_000),
  node('scoped-authority','Gebundene Befugnisse, getrennte Weltports und verweigerte Fremdbefehle','simulation/sandbox-web/scoped-world-port.test.mjs',20_000),
  node('scoped-authority-check','Statische Zuständigkeitsgrenze und Missbrauchs-Gegenproben','tools/check-scoped-authority.test.mjs',20_000),
  node('decision-world-ports','Abgeschirmte Siedlungs- und Beschaffungszweige','simulation/sandbox-web/decision-world-ports.test.mjs',20_000),
  node('decision-port-check','Statische Siedlungs- und Beschaffungsgrenzen','tools/check-decision-ports.test.mjs',20_000),
  node('operational-ports','Markt, Bauausfuehrung und Lieferanten: eingeschraenkte Befugnisse','simulation/sandbox-web/operational-world-ports.test.mjs',20_000),
  step('supply-world-ports','Wasser, Eigentum, Lebensmittel und read-only Routenberater',process.execPath,['--test','simulation/sandbox-web/supply-world-ports.test.mjs','simulation/sandbox-web/purpose-route-ports.test.mjs','simulation/sandbox-web/active-purpose-ports.test.mjs'],45_000),
  node('meal-world-ports','Mahlzeiten, Kochen, soziale Hilfe und begrenzte Callbacks','simulation/sandbox-web/meal-world-ports.test.mjs',20_000),
  node('work-world-ports','Erwerbsarbeit, Garten, Wartung und Werkstatt','simulation/sandbox-web/work-world-ports.test.mjs',20_000),
  step('return-and-order-lifecycle','Werkzeugrückgabe, Dienstabbruch und Bestellstornierung',process.execPath,['--test','simulation/sandbox-web/maintenance.test.mjs','simulation/sandbox-web/market-renewal.test.mjs'],30_000),
  node('housing-world-ports','Einrichtung und Aufnahme: begrenzte Zuständigkeiten','simulation/sandbox-web/housing-world-ports.test.mjs',20_000),
  step('host-action-boundaries','Mind, Pflege, Wegunterbrechung, Absichtslebenszyklus und Planungskontext',process.execPath,['--test','simulation/sandbox-web/host-action-boundaries.test.mjs','simulation/sandbox-web/intent-food-lifecycle.test.mjs','simulation/sandbox-web/resident-goal-pilot.test.mjs'],45_000),
  step('intent-commit-recovery','Mind: Gesprächs-, Arbeits- und Gartenbelege nach SQLite-Neustart',process.execPath,['--test','simulation/sandbox-web/intent-work-lifecycle.test.mjs','simulation/sandbox-web/intent-garden-lifecycle.test.mjs','simulation/sandbox-web/social-dialogue.integration.test.mjs'],90_000),
  node('operational-check','Statische Grenzen der operativen Dispatcher','tools/check-operational-ports.test.mjs',20_000),
  step('world-animation','Weltgrafik, Zoom, Licht und Bewegung',process.execPath,['--test','render/motion.test.mjs','render/figures.test.mjs','render/scene-presentation.test.mjs','render/lighting-fx.test.mjs','simulation/sandbox-web/material-texture-route.test.mjs','simulation/sandbox-web/animation-projection.test.mjs','simulation/sandbox-web/animation-view.test.mjs'],20_000),
  node('furnishings','Einrichtung: Kauf, Rechte, Lieferung und Replay','simulation/sandbox-web/furnishing.test.mjs',120_000),
  node('furnishing-use','Einrichtung: Nutzung, Zeitnachweis und Unterbrechung','simulation/sandbox-web/furnishing-use.test.mjs',60_000),
  node('furnishing-physics','Einrichtung: Kollision, Raumzugang und sichere Platzierung','simulation/sandbox-web/furnishing-physics.test.mjs',60_000),
  node('crop-varieties','Nahrungsanbau: Sorten, Wachstum, Pflege und Ernte','simulation/sandbox-web/crop-varieties.test.mjs',20_000),
  node('operation-lease','Betriebssperre und historische Direktstarts','tools/operation-lock.test.mjs',30_000),
  node('project-contract','Einheitliche Weltbenennung und kompatible Einstiegspunkte','tools/check-project-contract.mjs',20_000),
  npm('world-contracts','Generische Orts-, Bau-, Lager-, Transport- und Arbeitsvertraege','test:world-contracts',50_000),
  node('retail-employment','Freiwillige Arbeit, Lohnreservierung und Geldbilanz','simulation/sandbox-web/retail-employment.test.mjs',30_000),
  node('settlement-operations','Gebaeude, Betrieb und realer Arbeitsvorrat','simulation/sandbox-web/settlement-operations.test.mjs',30_000),
  npm('city-terrain','Stadtterrain: Anschluss, Navigationsgrenzen und SQLite-Replay','test:city-terrain',30_000),
  npm('city-survey','Stadtteil- und Grundstücksregister: Journal, Rechte, Manipulation und Neustart','test:city-survey',30_000),
  npm('city-construction-contracts','Stadtgrundstücke: gültige Standorte, Identität und verweigerte Schreibrechte','test:city-construction:contracts',30_000),
  npm('city-autonomy-initiative','Bewohnerinitiative für reale Stadtgrundstücke ohne vorgegebenen Bauvorschlag','test:city-autonomy:initiative',45_000),
  npm('city-volunteer','Freiwillige Bauarbeit über lange Stadtwege ohne erfundene Routen','test:city-construction:volunteers',20_000),
  npm('civic-contracts','Öffentliche Freiflächen: Vermessung und Baurechte','test:city-civic:contracts',20_000),
  npm('civic-design','Öffentliche Gestaltungsvarianten: Persönlichkeit, Ressourcen und weitere Parks','test:city-civic:design',20_000),
  npm('city-green','Öffentliche Pflanzungen: knappe Samen, belegte Arbeit, Pflege, Wachstum und Verwelken','test:city-green:contracts',20_000),
  node('test-runner','Tests des Testläufers','tools/test-process.test.mjs',15_000),
  node('goal-shadow-contract','Zielbeobachtung und Neustartsicherheit','simulation/scripts/verify-goal-shadow.test.mjs',30_000),
  step('activity-coordination','AP06.5c: Aktivitaetskoordination, Wegursprung, Zweckbindung und Vergleich',process.execPath,['--test','simulation/sandbox-web/activity-coordination.test.mjs','simulation/sandbox-web/autonomy-stability.test.mjs','simulation/sandbox-web/task-recovery-policy.test.mjs','simulation/scripts/compare-purpose-audit.test.mjs','simulation/scripts/compare-stable-autonomy.test.mjs'],30_000),
  step('adaptive-supply-policy','DEV68f3b2: Adaptive Versorgung, Türabkürzungen, Aufgabenkontinuität und Reiseunterbrechung',process.execPath,['--test','simulation/sandbox-web/adaptive-supply.test.mjs','simulation/sandbox-web/task-liveness.test.mjs','simulation/sandbox-web/travel-interruption.test.mjs','simulation/scripts/supply-transport-evidence.test.mjs','simulation/scripts/supply-route-evidence.test.mjs','simulation/scripts/supply-site-survey.test.mjs','simulation/sandbox-web/infrastructure-profile.test.mjs','simulation/scripts/basket-welfare-evidence.test.mjs','simulation/scripts/task-feasibility-evidence.test.mjs','simulation/scripts/supply-selection-evidence.test.mjs','simulation/sandbox-web/task-feasibility.test.mjs','simulation/sandbox-web/biological-reserves.test.mjs','simulation/sandbox-web/predictive-supply-policy.test.mjs','simulation/sandbox-web/basket-supply.test.mjs','simulation/sandbox-web/basket-supply-policy.test.mjs'],120_000),
  step('incidental-perception','AP06.6: beiläufige Sicht, private Belege und SQLite-Kaltstart',process.execPath,['--test','simulation/sandbox-web/incidental-perception.test.mjs','simulation/scripts/compare-incidental-perception.test.mjs'],90_000),
  node('resident-interests','AP06.8: erfahrungsbasierte Interessen','simulation/sandbox-web/resident-interests.test.mjs',30_000),
  node('leisure-goals','AP06.7: freiwillige Erholung und bestätigte soziale Kontakte','simulation/sandbox-web/leisure-goals.test.mjs',30_000),
  node('activity-budget','AP06.4: Aktivitaetsbudget, schreibfreie Diagnostik und Abbruchbelege','simulation/scripts/activity-budget.test.mjs',30_000),
  step('financial-foresight','DEV68f3d1: Finanzvorschau und bestehende Budgetregeln',process.execPath,['--test','simulation/sandbox-web/financial-foresight.test.mjs','simulation/sandbox-web/financial-reaction-policy.test.mjs','simulation/sandbox-web/resource-awareness.test.mjs'],30_000),
  node('income-preference-pilot','DEV68f3d4: persönliche Einkommenspräferenz, kanonische Lohnaufteilung und Profilgrenzen','simulation/sandbox-web/income-preference.test.mjs',30_000),
  node('resource-scarcity-contract','DEV68f4b2: isolierte Ressourcenknappheit und Koordinationsprofil','simulation/scripts/verify-resource-scarcity.test.mjs',30_000),
  node('crisis-adaptation-contract','DEV68f4a: isolierte Lieferverzögerung und Interventionsgrenzen','simulation/scripts/verify-crisis-adaptation.test.mjs',30_000),
  node('autonomous-outage-contract','DEV68f4c2: autonome Ausfallbeobachtung und Messgrenzen','simulation/scripts/verify-autonomous-outage.test.mjs',30_000),
  node('practice-reflection','DEV68f5b: kontextgebundene Reflexion, Gegenbelege und Zeitabwertung','simulation/sandbox-web/practice-reflection.test.mjs',30_000),
  node('reflective-practice-pilot','DEV68f5b2: begrenzte eigene Reflexion bei freiwilliger Werkstattwahl','simulation/sandbox-web/reflective-practice-pilot.test.mjs',30_000),
  node('infrastructure-life-comparison','DEV68f5e2d: Zeitbudget, Versorgung und Wohlergehen im Vergleich','simulation/scripts/infrastructure-life-comparison.test.mjs',30_000),
  node('personal-supply-evidence','DEV68f5e3b: bestaetigte Lernabschluesse und Korbrueckgabe','simulation/scripts/personal-supply-evidence.test.mjs',30_000),
  node('integrated-life-evidence','DEV68f5e: lückenlose Zielplaner- und Aktivitätsbeobachtung','simulation/scripts/integrated-life-evidence.test.mjs',30_000),
  node('practice-longitudinal-evidence','DEV68f5c2: individuelle Verlaufsbelege ohne Kausalbehauptung','simulation/scripts/practice-longitudinal-evidence.test.mjs',30_000),
  node('social-food-aid-evidence','DEV68f5d: tatsächliche Nahrungshilfe und private Empfängererinnerung','simulation/sandbox-web/delivery-delay.test.mjs',90_000),
  node('contextual-social-reflection','DEV68f5d2: kontextgebundene revidierbare Erwartungen','simulation/sandbox-web/contextual-social-reflection.test.mjs',30_000),
  node('social-claim-credibility','DEV68f5d3: private Behauptungsherkunft ohne falsche Bestätigung','simulation/sandbox-web/social-claim-credibility.test.mjs',30_000),
  step('local-food-request','DEV69a2c: lokale Hilfsanfragen, freiwillige Ruecknahme, Archiv und Neustart',process.execPath,['--test','simulation/sandbox-web/local-food-request.test.mjs','simulation/sandbox-web/life-history-archive.test.mjs'],120_000),
  node('timed-food-offer','DEV69a2b: befristete freiwillige Angebote, Belege und Neustart','simulation/sandbox-web/timed-food-offer.test.mjs',120_000),
  node('physical-cooperation','DEV69a2: physische freiwillige Nahrungshilfe und Profilgrenzen','simulation/sandbox-web/physical-cooperation.test.mjs',90_000),
  node('voluntary-coordination','DEV69a: freiwillige autonome Vereinbarungen, Zustimmung und private Fristen','simulation/scripts/verify-voluntary-coordination.test.mjs',30_000),
  node('social-contact-preference','DEV68f5d4: private freiwillige Kontaktpraeferenz','simulation/sandbox-web/social-contact-preference.test.mjs',30_000),
  node('social-belief-correction','DEV68f5d3b: private ereignisbezogene Meinungskorrektur','simulation/sandbox-web/social-belief-correction.test.mjs',30_000),
  node('social-experience-evidence','DEV68f5d: private soziale Belege, Rollen und Kontext','simulation/sandbox-web/social-experience-evidence.test.mjs',30_000),
  node('individual-experience-evidence','DEV68f5a: eigene bestätigte Erfahrungen und Beleggrenzen','simulation/sandbox-web/individual-experience-evidence.test.mjs',30_000),
  node('combined-crisis-contract','DEV68f4d: kombinierte Krisen und Vergleichsgrenzen','simulation/scripts/verify-combined-crisis.test.mjs',30_000),
  node('maintenance-foresight','DEV68f4c3: Wartungsvorschau und gemeinsame Verfügbarkeitsprüfung','simulation/sandbox-web/maintenance-foresight.test.mjs',30_000),
  node('maintenance-trace','DEV68f4c3: Wartungsdiagnostik','simulation/scripts/verify-maintenance-foresight.test.mjs',30_000),
  node('financial-purchase-pilot','DEV68f3d3: isolierte Kaufpräferenz und kanonische Ausgabe','simulation/sandbox-web/financial-purchase-pilot.test.mjs',30_000),
  node('cashflow-evidence','DEV68f3d2: kanonische Finanzbelege, Storno, Auszahlung und Replay','simulation/scripts/cashflow-evidence.test.mjs',90_000),
  node('daily-task-planning','DEV68f3c3: Zeitliche Handlungsalternativen','simulation/sandbox-web/daily-task-planning.test.mjs',30_000),
  node('activity-recovery-evidence','DEV68f3c2: Aktivitaet und Erholungsbelege','simulation/scripts/activity-recovery-evidence.test.mjs',30_000),
  node('alpha-profile','Alpha: gemeinsames Profil und Spielstandvertrag','simulation/scripts/alpha-home-profile.test.mjs',20_000),
  node('basket-research-profile','Basket research: isolierte Pilot- und Kontrollwelt','simulation/scripts/basket-research-profile.test.mjs',60_000),
  node('alpha-hardening','Alpha: Erststart, Agentengrenzen und Prozessabschluss','tools/alpha-hardening.test.mjs',20_000),
  node('alpha-gateway','Alpha: lokales Gateway, Web-Bridge und Absturz/Neustart','tools/alpha-dashboard-gateway.test.mjs',90_000),
  node('alpha-watchdog','Alpha: externer Lebenslauf-Waechter','tools/alpha-watchdog.test.mjs',20_000),
  node('alpha-observation','Alpha: rotierende Beobachtung und Offline-Bericht','tools/alpha-observation.test.mjs',20_000),
  node('alpha-share-report','Alpha: datensparsamer Testbericht','tools/alpha-share-report.test.mjs',20_000),
  step('alpha-gemini-cost','Alpha: Gemini-Kosten, Datenisolation und Provider-Vertrag',process.execPath,['--test','mind/alpha-gemini-budget.test.mjs','tools/alpha-gemini.test.mjs','mind/provider-integration.test.mjs','mind/service.test.mjs'],30_000),
  suite('studio-suite','Studio: sämtliche Forschungs-, Labor-, Provider- und Bedienungstests','tools/studio',120_000),
  suite('developer-suite','Coding-Agent: sämtliche Sicherheits-, Budget- und Untersuchungstests','tools/developer-agent',90_000),
  step('alpha-operations','Alpha: Betriebsintegration, Einstellungen, Freigabe und Wiederherstellung',process.execPath,['--test','--test-concurrency=2','tools/alpha-release-manager.test.mjs','tools/alpha-local-settings.test.mjs','tools/alpha-operations-view.test.mjs','tools/alpha-life-assessment.test.mjs','tools/alpha-unified-start.test.mjs','tools/world-checkpoint-key.test.mjs'],90_000),
  node('alpha-launch','Alpha: echter Start, Inspector, Crash und Neustart','tools/alpha-launch.test.mjs',90_000),
  node('checkpoint-suffix','AP06.9e: signiertes Suffix, Bündelgrenzen und Manipulationsschutz','simulation/sandbox-web/checkpoint-suffix.test.mjs',90_000),
  node('local-validation-index','AP06.9c: Validierungsindizes, dynamische Hindernisse und exakte Task-Zuordnung','simulation/tests/local-validation-index.test.mjs',20_000),
  node('free-practice-smoke','AP06: freier Weltlauf, Diagnostik und Kaltstart','simulation/scripts/verify-free-practice.test.mjs',40_000),
  node('agency-ablation','Abgleich echter Entscheidungs-Gates, isolierte Welt, SQLite-Kaltstart','simulation/scripts/verify-agency-ablation.test.mjs',40_000),
  node('resident-exploration-unit','Eko: Neugier, eigene Ankunftsbelege und sichere Zielwahl','simulation/sandbox-web/resident-exploration.test.mjs',20_000),
  step('resident-exploration-e2e','Eko: freiwillige Erkundung und SQLite-Kaltstart (historische Regel V3)',process.execPath,['--test','--test-name-pattern=OPEN: six residents|memory V3','simulation/sandbox-web/resident-exploration.integration.test.mjs'],90_000),
  step('resident-exploration-v4','Eko: strukturierte Entdeckung, bezahlte und unbezahlte Handlung, Replay V4',process.execPath,['--test','--test-name-pattern=memory V4','simulation/sandbox-web/resident-exploration.integration.test.mjs'],90_000),
  node('meal-experience-e2e','Eko: reale Mahlzeiten, kausaler A/B-Vergleich und SQLite-Kaltstart','simulation/sandbox-web/meal-experience-e2e.test.mjs',60_000),
  npm('controller-unit','Controller und Mind: reine Regeln und kurze Tests','test:controller:unit',65_000),
  npm('controller-goals','Controller: reale persönliche Zielketten und SQLite-Replay','test:controller:goals',80_000),
  npm('controller-experiences','Controller: Mehrpersonenziele, Garten und Wahrnehmung','test:controller:experiences',80_000),
  npm('needs','Bedarfsentscheidungen für Essen und Wohnraum','test:needs',60_000),
  npm('foundations','Grundlagen und soziale Versorgung','test:foundations',45_000),
  npm('regression','Gedächtnis, Beziehungen und Planung','test:regression',45_000),
  npm('boundary','Domänengrenzen','verify:boundary',25_000),
  npm('world-shape','Weltidentität und Konfiguration','verify:world',25_000)
 ];
 if(profile==='quick')return fast;
 return [...fast,
  npm('typescript-build','TypeScript-Laufzeitbuild','build',90_000),
  node('built-fingerprint','Build-Fingerabdruck nach Kompilierung','tools/check-runtime-build.mjs',20_000),
  npm('world','Komplette Weltsuite (kontrolliert parallel)','test:world',180_000),
  npm('initial-world','Aktive Welt: Integration und Welttakt','test:initial-world',120_000),
  npm('map-expansion','Kartengrenzen, Navigation und Neustart','test:map-expansion',30_000),
  npm('city-construction-integration','Echter Stadtbau mit Zustimmung, Lieferungen, Arbeit und Replay','test:city-construction:integration',240_000),
  step('grocery-construction','Lebensmittelladen: bezahlte Baustoffe, Bauarbeit und Kaltstart',process.execPath,['--test','simulation/sandbox-web/grocery-construction.integration.test.mjs'],250_000),
  npm('city-autonomy-freerun','Autonome Stadt: freier Bauzyklus vom Bedarf bis Fertigstellung mit Kaltstart','test:city-autonomy:freerun',300_000),
  npm('civic-freerun','Autonomer Stadtplatz: zwei freie Bauzyklen, Zustimmungen, Kosten und Kaltstart','test:city-civic:freerun',610_000),
  npm('workshop-p15','Autonomer Werkstatt-Produktionszyklus inkl. SQLite-Neustart','test:workshop-initiative:p07',180_000),
  step('workshop-practice-v4','V4: persönliche Praxis, realer Bau, V1/V2-Lernvergleich und Kaltstart',process.execPath,['--test','simulation/sandbox-web/workshop-practice.integration.test.mjs'],240_000),
  step('house-practice-v4','V4: Haus-Werkbank, reale Logistik ohne Neubau und Kaltstart',process.execPath,['--test','simulation/sandbox-web/house-practice.integration.test.mjs'],180_000),
  npm('goal-shadow','Zielvergleich ohne KI-Steuerung','test:goal-shadow',90_000),
  npm('goal-pilot','Zielsteuerung: echte Mahlzeit gegen Offline-Basis','test:goal-pilot:compare',90_000),
  npm('garden-goal-pilot','Gartenziel mit echter Beetarbeit gegen Offline-Basis','test:garden-goal:compare',120_000),
  npm('multi-goal-pilot','Mehrpersonen-Ziele: belegte Handlungen gegen Offline-Basis','test:multi-goal:compare',120_000),
  npm('garden-cycle-resume','Gartenzyklus: Resume, Partial und unveraenderter Weltstand','test:garden-cycle:resume',60_000),
  npm('market','Markt und freiwillige Aufgaben','test:local-market',90_000),
  npm('market-integration','Echter lokaler Marktverkauf: Bau, Waren, Geld, Essen und SQLite-Kaltstart','test:local-market:integration',360_000),
  npm('runtime','Laufzeit- und Frame-Regressionen','test:runtime-smoke',60_000),
  npm('recovery','Aufgabenunterbrechung und Wiederaufnahme','test:task-recovery',75_000),
  npm('visits','Externe Besuchskontrakte','test:external-visits:fast',120_000),
  npm('residency','Aufnahme und Kandidaten','test:residency:fast',90_000),
  npm('housing','Wohneinheiten','test:housing:fast',90_000)
 ];
}
function atomicJSON(file,data){
 const temporary=file+'.'+randomUUID()+'.new';
 try{writeFileSync(temporary,JSON.stringify(data,null,2)+'\n',{flag:'wx'});renameSync(temporary,file);}finally{rmSync(temporary,{force:true});}
}
function safeTime(){return new Date().toISOString().replace(/[:.]/g,'-');}
function newFixture({minutes,seeds,seedString,newRun,gardenCycle}){
 const pointer=join(reportDir,gardenCycle?'garden-cycle-fixture.json':'longrun-fixture.json');
 if(existsSync(pointer)&&!newRun){
  const old=JSON.parse(readFileSync(pointer,'utf8'));
  if(old.minutes!==minutes||old.seedString!==seedString||Boolean(old.gardenCycle)!==gardenCycle)throw Error('Existing Langlauf has different settings; use --new-run to start a fresh fixture');
  if(!existsSync(old.stateDir))throw Error('Longrun test directory is missing; use --new-run (do not silently reset progress)');
  return {stateDir:old.stateDir,resume:true};
 }
 const parent=mkdtempSync(join(tmpdir(),'alw-qa-longrun-'));
 const stateDir=join(parent,'fixture');
 atomicJSON(pointer,{schemaVersion:1,createdAt:new Date().toISOString(),stateDir,minutes,seeds,seedString,gardenCycle});
 return {stateDir,resume:false};
}

async function main(){
 if(process.argv.includes('--help')){console.log(help);return;}
 const options=parseArgs();
 // All QA profiles use a fresh home and an explicit environment allowlist.
 // Never inherit provider keys, production world paths or shell/Node injection flags.
 {
  const keep=new Set(['PATH','LANG','LC_ALL','SYSTEMROOT','WINDIR','TMPDIR','TMP','TEMP']);
  const env=Object.fromEntries(Object.entries(process.env).filter(([k])=>keep.has(k)));
  const home=mkdtempSync(join(tmpdir(),'alw-qa-home-'));
  env.HOME=home;env.USERPROFILE=home;
  process.once('exit',()=>rmSync(home,{recursive:true,force:true}));
  options.testEnv=env;
 }
 mkdirSync(reportDir,{recursive:true});
 if(options.profile==='resilience'&&!lstatSync(reportDir).isDirectory())throw Error('UNSAFE_REPORT_DIRECTORY');
 const report={schemaVersion:1,profile:options.profile,startedAt:new Date().toISOString(),
  nodeVersion:process.version,project:'AILIVEA',status:'RUNNING',steps:[],
  warning:'PASS covers only the named profile. Full duration longruns are never implied by a quick or full run.'};
 const runTag=`${safeTime()}-${process.pid}-${options.profile}`;
 const logfile=join(reportDir,`${runTag}.log`);
 const reportFile=join(reportDir,`${runTag}.json`);
 const latestFile=join(reportDir,`latest-${options.profile}.json`);
 const save=()=>{atomicJSON(reportFile,report);atomicJSON(latestFile,report);};
 const plan=options.profile==='longrun'?[]:createPlan(options.profile);
 if(options.profile==='longrun'){
  const fixture=newFixture(options);
  report.fixture=fixture.stateDir;report.targets={minutes:options.minutes,seeds:options.seeds,gardenCycle:options.gardenCycle};
  const args=['simulation/scripts/verify-long-run.mjs','--layout','P07',
   '--minutes',String(options.minutes),'--seeds',options.seedString,
   '--chunk-minutes','60','--state-dir',fixture.stateDir,'--max-steps',String(options.steps),
   ...(options.gardenCycle?['--goal-pilot-people','mia,lea','--goal-pilot-goal','AUTO','--require-garden-cycle']:[]),
   ...(fixture.resume?['--resume']:[])];
  plan.push(step('longrun','Welt-Langlauf: begrenzte, fortsetzbare Prüfschritte',process.execPath,args,180_000));
 }
 let total=0;
 const saveProgress=()=>{
  report.elapsedMs=total;
  report.summary={executedSteps:report.steps.length,plannedSteps:plan.length,
   reportedTests:report.steps.reduce((n,s)=>n+(s.tests??0),0),
   reportedPassed:report.steps.reduce((n,s)=>n+(s.passed??0),0),
   reportedFailed:report.steps.reduce((n,s)=>n+(s.failed??0),0)};
  report.logfile=logfile;save();
 };
 saveProgress();
 for(const item of plan){
  console.log(`\n▶ ${item.label}`);
  appendFileSync(logfile,`\n### ${item.id}: ${item.label}\n`);
  const result=await runBoundedProcess(item.command,item.args,{cwd:root,timeoutMs:item.timeoutMs,env:options.testEnv,
    onOutput:chunk=>appendFileSync(logfile,chunk)});
  let status=result.exitCode===0?'PASS':'FAIL';
  // A green process exit cannot hide a failed or accidentally skipped TAP
  // suite. Static checks have no TAP counts; all named test steps must.
  if(status==='PASS'&&item.expectTests&&
     (result.counts.tests===null||result.counts.tests<1||
      result.counts.passed!==result.counts.tests||result.counts.failed!==0))status='FAIL';
  if(result.timedOut)status='TIMEOUT';
  if(result.interrupted)status='INTERRUPTED';
  if(options.profile==='longrun'&&status==='PASS'){
   if(/(?:^|\n)PASS: \d+ test seeds x \d+ simulation minutes;/m.test(result.tail))status='PASS';
   else if(/(?:^|\n)PARTIAL:/m.test(result.tail))status='PARTIAL';
   else status='FAIL';
  }
  total+=result.durationMs;
  report.steps.push({id:item.id,label:item.label,status,exitCode:result.exitCode,
   durationMs:result.durationMs,tests:result.counts.tests,passed:result.counts.passed,
   failed:result.counts.failed,timedOut:result.timedOut,interrupted:result.interrupted,
   ...(result.error?{error:result.error}:{})});
  console.log(`${status==='PASS'?'✓':status==='PARTIAL'?'◐':'✗'} ${status} · ${(result.durationMs/1000).toFixed(1)} s`+
   (result.counts.tests!==null?` · ${result.counts.passed}/${result.counts.tests} Tests`:''));
  if(status!=='PASS'){
   if(result.tail)console.error(result.tail.slice(-3000));
   report.status=status;break;
  }
  saveProgress();
 }
 if(report.status==='RUNNING')report.status='PASS';
 report.finishedAt=new Date().toISOString();saveProgress();
 console.log(`\nErgebnis: ${report.status} · ${(total/1000).toFixed(1)} s · ${reportFile}`);
 if(report.status==='PARTIAL'){
  console.log('Langlauf ist NICHT bestanden: erneut denselben Befehl für weitere geprüfte Schritte ausführen.');
  process.exitCode=2;
 }else if(report.status!=='PASS')process.exitCode=1;
}

try{await main();}catch(error){console.error(`TEST_RUNNER_FAILED: ${error.stack??error}`);process.exitCode=1;}
