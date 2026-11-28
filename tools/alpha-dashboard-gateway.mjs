/** Supervisor-owned, loopback-only dashboard, with scoped clock access for offline play. */
import http from 'node:http';
import {timingSafeEqual} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {createOperationsView} from './alpha-operations-view.mjs';
const recovery=readFileSync(new URL('./alpha-recovery.html',import.meta.url));
const recoveryJs=readFileSync(new URL('./alpha-recovery.js',import.meta.url));
const auth=(value,token)=>{const a=Buffer.from(value??''),b=Buffer.from('Bearer '+token);return a.length===b.length&&timingSafeEqual(a,b);};
export async function createDashboardGateway({root,port=4242,token,gemini=false,bridgeToken=null,offlineClockControl=false}={}){
 if(!Number.isSafeInteger(port)||port<0||port>65535||typeof token!=='string'||token.length<16)throw Error('INVALID_DASHBOARD_SETTINGS');
 if(bridgeToken!==null&&(typeof bridgeToken!=='string'||bridgeToken.length<32||bridgeToken===token))throw Error('INVALID_BRIDGE_TOKEN');
 if(typeof offlineClockControl!=='boolean'||offlineClockControl&&(gemini||bridgeToken!==null))throw Error('INVALID_OFFLINE_CLOCK_MODE');
 let upstream=null,view=null,geminiStatus=null,bound,ended=false;
 const server=http.createServer((req,res)=>{
  const json=(status,data)=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify(data));};
  res.setHeader('Cache-Control','no-store');res.setHeader('X-Frame-Options','DENY');res.setHeader('Referrer-Policy','no-referrer');res.setHeader('X-Content-Type-Options','nosniff');
  const host=req.headers.host;
  if(![`127.0.0.1:${bound}`,`localhost:${bound}`].includes(host)||req.headers.origin&&req.headers.origin!==`http://${host}`)return json(403,{ok:false,error:'HOST_OR_ORIGIN_NOT_ALLOWED'});
  const clockWrite=offlineClockControl&&req.method==='POST'&&['/api/clock','/api/advance'].includes(req.url);
  if(req.method!=='GET'){
   if(!clockWrite)return json(403,{ok:false,error:'OBSERVATION_READ_ONLY'});
   if(req.headers.origin!=='http://'+host)return json(403,{ok:false,error:'ORIGIN_NOT_ALLOWED'});
   if(!auth(req.headers.authorization,token))return json(401,{ok:false,error:'OPERATOR_TOKEN_REQUIRED'});
  }
  if(!req.url?.startsWith('/')||req.url.startsWith('//')||/[\\#\x00-\x20\x7f]/.test(req.url))return json(400,{ok:false,error:'INVALID_PATH'});
  let path;try{path=new URL(req.url,`http://${host}`).pathname;}catch{return json(400,{ok:false,error:'INVALID_PATH'});}
  if(path!==req.url.split('?')[0]||path.includes('%'))return json(bridgeToken!==null?403:400,{ok:false,error:bridgeToken!==null?'PUBLIC_ENDPOINT_DENIED':'INVALID_PATH'});
  // Hosted bridge is a separate capability, never the operator token. No private route, even with it.
  if(bridgeToken!==null){
   if(!auth(req.headers.authorization,bridgeToken))return json(401,{ok:false,error:'BRIDGE_TOKEN_REQUIRED'});
   if(!/^\/api\/(?:state|clock|health|events(?:\?after=[0-9]{1,16})?)$/.test(req.url))return json(403,{ok:false,error:'PUBLIC_ENDPOINT_DENIED'});
  }
  if(path==='/api/alpha/operations'){
   if(!auth(req.headers.authorization,token))return json(401,{ok:false,error:'OPERATOR_TOKEN_REQUIRED'});
   if(!view)return json(503,{ok:false,error:'RUN_NOT_READY'});
   return json(200,{ok:true,operations:view()});
  }
  if(path==='/recovery.js'){res.writeHead(200,{'Content-Type':'text/javascript; charset=utf-8'});return res.end(recoveryJs);}
  const showRecovery=()=>{res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Content-Security-Policy':"default-src 'none'; script-src 'self'; style-src 'unsafe-inline'; connect-src 'self'; frame-ancestors 'none'"});res.end(recovery);};
  if(path==='/recovery'||(!upstream&&path==='/'))return showRecovery();
  if(!upstream)return json(503,{ok:false,error:ended?'SIMULATION_ENDED':'SIMULATION_NOT_READY'});
  const headers=clockWrite
   ?{authorization:'Bearer '+token,origin:'http://127.0.0.1:'+upstream}
   :bridgeToken===null&&auth(req.headers.authorization,token)?{authorization:req.headers.authorization}:{};
  const proxy=http.request({hostname:'127.0.0.1',port:upstream,path:req.url,method:req.method,headers},r=>{res.writeHead(r.statusCode??502,r.headers);r.pipe(res);});
  proxy.setTimeout(7500,()=>proxy.destroy());proxy.on('error',()=>{if(!res.headersSent)json(503,{ok:false,error:'SIMULATION_UNAVAILABLE'});else res.destroy();});res.on('close',()=>proxy.destroy());
  if(clockWrite){req.on('aborted',()=>proxy.destroy());req.pipe(proxy);}else proxy.end();
 });
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(port,'127.0.0.1',()=>{server.off('error',reject);resolve();});});bound=server.address().port;
 return {port:bound,attach(directory){view=createOperationsView({root,directory,gemini,geminiStatus:()=>geminiStatus});},ready(value){if(!ended&&Number.isSafeInteger(value)&&value>0&&value<65536&&value!==bound)upstream=value;},budget(value){if(value&&typeof value==='object')geminiStatus=value;},end(){ended=true;upstream=null;},close(){return new Promise(r=>{server.close(r);server.closeAllConnections();});}};
}
