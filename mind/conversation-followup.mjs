/** Read-only causal evidence for a voluntary action after a witnessed conversation.
 * No action suggestions, no rights, no private access to another actor's memories.
 * A valid citation proves hearing, not the truth or motive of what was said.
 */
const TALK_ID=/^talk-[1-9][0-9]*$/;
export function validateConversationHistory({personId,simMinute,utterances}){
 if(typeof personId!=='string'||!Number.isSafeInteger(simMinute)||!Array.isArray(utterances)||utterances.length>8)
  throw new Error('MIND_CONVERSATION_CONTEXT_INVALID');
 const ids=new Set();
 for(const line of utterances){
  if(!line||!TALK_ID.test(line.id)||ids.has(line.id)||
    (line.listenerId!==personId&&line.speakerId!==personId)||
    typeof line.speakerId!=='string'||typeof line.listenerId!=='string'||line.listenerId===line.speakerId||
    typeof line.sessionTraceId!=='string'||typeof line.text!=='string'||
    line.text.length<2||line.text.length>220||!Number.isSafeInteger(line.simMinute)||
    line.simMinute<0||line.simMinute>simMinute)
   throw new Error('MIND_CONVERSATION_CONTEXT_INVALID');
  ids.add(line.id);
 }
 return utterances;
}

/** Optional LLM declaration: one ID of a line personally HEARD, never one merely authored.
 * Invalid or stale references reject the model's entire action before world submission.
 */
export function checkHeardReference({reference,utterances,personId,simMinute}){
 if(reference===undefined||reference===null||reference==='')return {valid:true,turn:null};
 if(typeof reference!=='string'||!TALK_ID.test(reference))return {valid:false,turn:null};
 const turn=utterances.find(t=>t.id===reference&&t.listenerId===personId&&t.speakerId!==personId&&
   t.simMinute<=simMinute&&simMinute-t.simMinute<=2880);
 return {valid:!!turn,turn:turn??null};
}
