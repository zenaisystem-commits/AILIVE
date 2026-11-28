/** Single HTTP admission boundary. No WorldStore, no execution privileges. */
import {timingSafeEqual} from 'node:crypto';
const PUBLIC_READS=new Set(['/api/city/surveys','/api/city/terrain-preview','/api/clock','/api/state','/api/expansion/diagnostics','/api/visitors','/api/scenarios','/api/events','/api/ai/status','/api/health']);
const ASSETS=new Set(['/','/sprites/Katalog.html','/dashboard.js','/dashboard.css','/semantics.mjs','/inspector-panel.mjs','/chronicle-panel.mjs','/accompaniment-panel.mjs','/minimap.mjs','/ambient-audio.mjs','/editor.js','/editor.css']);
const MIND_READS=new Set(['/api/cognition/perceive','/api/cognition/opportunities','/api/cognition/recall','/api/cognition/claims']);
const MIND_WRITES=new Set(['/api/cognition/heartbeat','/api/cognition/intent','/api/cognition/record']);
const MIND_SOCIAL_READS=new Set(['/api/cognition/social-ready','/api/cognition/social-relation','/api/cognition/conversation-history']);
const MIND_SOCIAL_WRITES=new Set(['/api/cognition/speak']);
const matches=(actual,expected)=>{
 if(typeof actual!=='string'||typeof expected!=='string')return false;
 const a=Buffer.from(actual),b=Buffer.from(expected);return a.length===b.length&&timingSafeEqual(a,b);
};
const reject=(status,error)=>({status,error});
export function admitHttpRequest({method,target,headers,port,token,mindToken=null,observationOnly=false,offlineClockControl=false,allowMindSocialDialogue=false}){
 const host=headers.host??'';
 if(![`127.0.0.1:${port}`,`localhost:${port}`].includes(host))return reject(403,'HOST_NOT_ALLOWED');
 if(headers.origin&&headers.origin!==`http://${host}`)return reject(403,'ORIGIN_NOT_ALLOWED');
 // Only canonical origin-form targets. URL normalization must never silently change a route.
 if(typeof target!=='string'||!target.startsWith('/')||target.startsWith('//')||/[\\#\x00-\x20\x7f]/.test(target))return reject(400,'INVALID_PATH');
 let url;try{url=new URL(target,`http://${host}`);}catch{return reject(400,'INVALID_PATH');}
 if(url.pathname!==target.split('?')[0]||url.pathname.includes('%'))return reject(400,'INVALID_PATH');
 const path=url.pathname;
 const bearer=headers.authorization?.match(/^Bearer\s+(.+)$/i)?.[1]??'';
 const role=matches(bearer,mindToken)?'mind':matches(bearer,token)?'operator':'anonymous';
 if(role==='mind'){
  const canRead=method==='GET'&&(MIND_READS.has(path)||(allowMindSocialDialogue&&MIND_SOCIAL_READS.has(path)));
  const canWrite=method==='POST'&&(MIND_WRITES.has(path)||(allowMindSocialDialogue&&MIND_SOCIAL_WRITES.has(path)));
  if(!(canRead||canWrite))return reject(403,'MIND_SCOPE_DENIED');
  return {url,path,role};
 }
 if(observationOnly&&method!=='GET'&&method!=='HEAD'){
  if(!offlineClockControl||method!=='POST'||!['/api/clock','/api/advance'].includes(target))return reject(403,'OBSERVATION_READ_ONLY');
  if(headers.origin!=='http://'+host)return reject(403,'ORIGIN_NOT_ALLOWED');
  if(role!=='operator')return reject(401,'OPERATOR_TOKEN_REQUIRED');
 }
 if(method==='GET'&&(PUBLIC_READS.has(path)||ASSETS.has(path)||/^\/(?:pbr|sprites|architecture|textures)\/[a-z0-9-]+\.png$/.test(path)||/^\/render\/[a-z0-9-]+\.mjs$/.test(path)))return {url,path,role};
 if(role!=='operator')return reject(401,'OPERATOR_TOKEN_REQUIRED');
 return {url,path,role};
}
