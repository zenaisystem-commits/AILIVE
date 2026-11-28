/** Bounded offline research evidence. No world references or decision authority. */
export function selectionReason(row){
 if(row.deferred==='CARE_WINDOW')return 'CARE_WINDOW_DEFERRED';
 if(row.selected===null)return row.ordered.length?'ALL_ASSIGNMENTS_REJECTED':'NO_REACHABLE_VOLUNTEER';
 if(row.ordered[0]?.id!==row.selected)return 'FIRST_ASSIGNMENT_REJECTED';
 if(row.ordered.length===1)return 'SOLE_REACHABLE_VOLUNTEER';
 if(!row.predictive)return row.emergency?'EMERGENCY_BASELINE':'BASELINE_POLICY';
 if(row.ordered.some(r=>r.priority===null))return 'UNKNOWN_FORECAST_BASELINE';
 if(row.baseline[0]!==row.selected)return 'PREDICTIVE_CHANGED_FIRST';
 if(row.ordered.slice(1).some(r=>JSON.stringify(r.priority)===JSON.stringify(row.ordered[0].priority)))return 'TOP_PRIORITY_TIE_BASELINE';
 return 'PREDICTIVE_AGREES_WITH_BASELINE';
}
export function createSupplySelectionEvidence({limit=128}={}){
 if(!Number.isSafeInteger(limit)||limit<1||limit>2048)throw TypeError('INVALID_SELECTION_EVIDENCE_LIMIT');
 let total=0,assignmentCount=0;const reasons={},excluded={},assignments=[],unassigned=[];
 return {observe(row){
  const reason=selectionReason(row);total++;reasons[reason]=(reasons[reason]??0)+1;
  for(const x of row.exclusions)excluded[x.reason]=(excluded[x.reason]??0)+1;
  const rows=row.selected===null?unassigned:assignments;
  if(row.selected!==null)assignmentCount++;
  if(rows.length<limit)rows.push(structuredClone({...row,reason}));
 },report(){return structuredClone({total,assignmentCount,reasons,excluded,assignments,unassigned,omittedAssignments:assignmentCount-assignments.length,omittedUnassigned:total-assignmentCount-unassigned.length,method:'first decisive eligibility exclusion; actual route-filtered order and canonical assignment outcome; diagnostic only'})}};
}
