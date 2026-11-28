import test from 'node:test';
import assert from 'node:assert/strict';
import {validateConversationHistory,checkHeardReference} from './conversation-followup.mjs';
const turn={id:'talk-123',simMinute:100,speakerId:'lea',listenerId:'nora',sessionTraceId:'social-12345678',text:'Ich brauche Hilfe.'};
test('source must be personally heard, real-shaped and recent',()=>{
 const lines=validateConversationHistory({personId:'nora',simMinute:101,utterances:[turn]});
 assert.equal(checkHeardReference({reference:'talk-123',utterances:lines,personId:'nora',simMinute:101}).turn?.speakerId,'lea');
 assert.equal(checkHeardReference({reference:'talk-123',utterances:lines,personId:'lea',simMinute:101}).valid,false,'cannot cite ones own speech as heard evidence');
 assert.equal(checkHeardReference({reference:'talk-123',utterances:lines,personId:'mia',simMinute:101}).valid,false,'not another actors memory');
 assert.equal(checkHeardReference({reference:'talk-123',utterances:lines,personId:'nora',simMinute:3000}).valid,false,'old evidence is not silently current');
 assert.equal(checkHeardReference({reference:'talk-404',utterances:lines,personId:'nora',simMinute:101}).valid,false);
 assert.equal(checkHeardReference({reference:99,utterances:lines,personId:'nora',simMinute:101}).valid,false);
 assert.equal(checkHeardReference({reference:null,utterances:lines,personId:'nora',simMinute:101}).valid,true,'ordinary choice remains possible');
});
test('invalid, forged, duplicated, or future conversation histories fail closed',()=>{
 const view=utterances=>validateConversationHistory({personId:'nora',simMinute:101,utterances});
 assert.throws(()=>view([{...turn,listenerId:'mia'}]),/CONVERSATION_CONTEXT_INVALID/);
 assert.throws(()=>view([{...turn,simMinute:102}]),/CONVERSATION_CONTEXT_INVALID/);
 assert.throws(()=>view([turn,{...turn}]),/CONVERSATION_CONTEXT_INVALID/);
 assert.throws(()=>view([{...turn,text:'x'.repeat(221)}]),/CONVERSATION_CONTEXT_INVALID/);
 assert.throws(()=>view(Array.from({length:9},(_,i)=>({...turn,id:`talk-${i+1}`}))),/CONVERSATION_CONTEXT_INVALID/);
});
