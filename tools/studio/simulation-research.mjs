/** Local, read-only triage. No provider, world, or process access. Findings are drafts, not diagnoses. */
const technical=new Set(['NO_PROGRESS_OBSERVED','SLOW_SIMULATION_OBSERVED','CLOCK_ERROR','HEARTBEAT_TIMEOUT','NO_SIMULATION_PROGRESS','STARTUP_TIMEOUT','SHUTDOWN_TIMEOUT','HEARTBEAT_REGRESSION','CHILD_EXIT_ERROR','UNEXPECTED_CLEAN_EXIT','EXIT_BEFORE_READY','OBSERVATION_NOT_CLOSED','RECORDING_ERROR','SHUTDOWN_ERROR','HOST_ERROR','FINAL_STATE_UNVERIFIED','LOW_DISK_SPACE','STORAGE_WARNING','STORAGE_PROBE_ERROR','WATCHDOG_RECORDING_ERROR','WATCHDOG_STATUS_ERROR']);
const life=new Set(['SAMPLED_REST_WITHOUT_ENERGY_GAIN','LOW_ENERGY','HIGH_HUNGER','EMPTY_PANTRY','EMPTY_WATER']);
const number=v=>Number.isFinite(v)&&v>=0;
export function simulationFindings(run){
 const findings=[];
 const add=(title,kind,priority,notes,nextStep,source={runId:run.id,type:'run',code:null,minute:null})=>findings.push({source,fields:{title,kind,priority,status:'open',notes,reproduction:`Quelle: ${run.id}. Stichproben und kanonisches Journal getrennt prüfen.`,nextStep,outcome:''}});
 if(run.status==='UNVERIFIED')add('Nicht verifizierter Laufabschluss','bug','high','Der Abschluss ist nicht bestätigt. Das beweist weder Datenverlust noch einen Fehler im Bewohnerverhalten.','Watchdog, Abschlussbericht und Checkpoint vergleichen; Wiederanlauf isoliert reproduzieren.');
 if(run.truncated)add('Begrenzte Beobachtungsdaten','observation','normal','Die Aggregation ist begrenzt. Fehlende Daten dürfen nicht als fehlerfreie Zeit interpretiert werden.','Abdeckung und ausgelassene Daten überprüfen, bevor Schlussfolgerungen gezogen werden.');
 const warnings=new Map();for(const w of run.warnings??[])if(technical.has(w.code)||life.has(w.code))warnings.set(w.code,w);
 for(const w of warnings.values()){
  const tech=technical.has(w.code);
  add(`${tech?'Technischen Hinweis':'Lebenssignal'} prüfen: ${w.code}`,tech?'bug':'observation',tech?'high':'normal',`Letzter angezeigter Hinweis ${w.code}, Weltminute ${w.minute??'unbekannt'}. ${tech?'Technischer Verdacht, keine bestätigte Ursache.':'Lebenssignal, kein Programmierfehlernachweis.'}`,tech?'Zeitverlauf, Journal und betroffene technische Komponente untersuchen.':'Entscheidungen, verfügbare Ressourcen und spätere Erholung im Journal nachvollziehen. Keine Weltregeln vorschnell ändern.',{runId:run.id,type:'warning',code:w.code,minute:w.minute});
 }
 if(run.reportPresent&&number(run.samples)&&run.samples>0){
  if(run.pantryMin===0&&!warnings.has('EMPTY_PANTRY'))add('Leerer Lebensmittelvorrat beobachtet','observation','normal','Mindestens eine Stichprobe zeigte einen leeren Vorrat. Dauer und Ursache sind unbekannt.','Beschaffung, Verbrauch und spätere Versorgung untersuchen.');
  if(run.waterMin===0&&!warnings.has('EMPTY_WATER'))add('Leerer Wasservorrat beobachtet','observation','normal','Mindestens eine Stichprobe zeigte einen leeren Wasservorrat. Dauer und Ursache sind unbekannt.','Verbrauch, Nachfüllmöglichkeiten und Entscheidungen untersuchen.');
  const windows=(run.daily??[]).filter(d=>number(d.samples)&&d.samples>0);
  for(const [key,label] of [['pantry','Lebensmittel'],['water','Wasser']]){
   const zero=windows.filter(d=>d[key]===0);
   if(zero.length>=2)add(`Wiederkehrende Nullbestände: ${label}`,'observation','normal',`In ${zero.length} von ${windows.length} angezeigten Stichprobenfenstern wurde ein Nullbestand gemessen. Keine Aussage über Dauer, vollständige Abdeckung oder Ursache.`, 'Prüfen, ob unabhängige Versorgungsengpässe oder ein zusammenhängender Verlauf vorliegen; Journal und Handlungen vergleichen.');
  }
 }
 return findings;
}
