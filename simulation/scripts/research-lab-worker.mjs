/** Fixed offline experiment runner. Only disposable copies, never an active world. */
import {createSandboxServer} from '../sandbox-web/server.mjs';
import {alphaHomeOptions,ALPHA_HOME_ID} from '../sandbox-web/alpha-home-profile.mjs';
import {readFileSync,lstatSync,realpathSync} from 'node:fs';
import {join,dirname,basename} from 'node:path';
import {tmpdir} from 'node:os';
import {createHash} from 'node:crypto';
const digest=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
function sample(app){
 const w=app.world,f=w.frame(),life=w.lifeState(),water=w.waterState(),audit=w.activityAuditState(),household=w.householdState();
 const actors=Object.fromEntries(Object.entries(audit.actors).sort(([a],[b])=>a.localeCompare(b)).map(([id,x])=>[id,{energy:x.energy??null,hunger:life?.hunger?.[id]??null,social:x.social??null,activity:x.activity??null,task:x.task??null}]));
 const food=life?.fridge?.stock;
 const eqCond=Object.values(w.propertyState?.()?.maintenance?.infrastructure?.equipment?.condition??{}).filter(Number.isFinite);
 const stands=Object.values(w.localMarketState?.()?.stalls??{});
 return {minute:f.simMinute,version:f.worldVersion,food:food?Object.values(food).reduce((a,b)=>a+b,0):null,water:water?.balance?.current??null,equipmentMin:eqCond.length?Math.min(...eqCond):null,marketOccupied:stands.filter(s=>!!s.staffId).length,actors,procurement:{pending:household?.pending??null,delay:household?.deliveryDelay??null,delivered:household?.delivered??null},stateHash:digest({frame:f,life,water,cognition:w.cognitionState()})};
}
async function run(dir,minutes,kind,control=null){
 const restart=kind==='restart';
 const delayEligible=kind==='delivery-delay'||kind==='scarcity';
 let intervention=delayEligible?{status:'not-applicable'}:(['equipment-wear','specialist-absence'].includes(kind)?{status:'observed',focus:kind}:null);
 const file=join(dir,'world.sqlite'),keyFile=join(dir,'.alw-world-checkpoint.key');
 for(const p of [dir,file,keyFile,join(dir,'alpha-home-profile.json')]){const s=lstatSync(p);if(realpathSync(p)!==p||s.uid!==process.getuid()||(s.isFile()&&s.nlink!==1))throw Error('UNSAFE_LAB_COPY');}
 const key=readFileSync(keyFile);if(key.length!==48)throw Error('INVALID_LAB_KEY');
 const open=()=>createSandboxServer({databaseFile:file,port:0,seed:17,checkpointKey:key,fastResume:false,...alphaHomeOptions(),alphaHomeProfile:ALPHA_HOME_ID});
 let app=open();const samples=[];try{
  samples.push(sample(app));const initialProof=app.world.verify();if(initialProof.ok===false)throw Error('LAB_VERIFICATION_FAILED');
  for(let i=1;i<=minutes;i++){
   if(delayEligible&&intervention?.status==='not-applicable'){
    const w=app.world,current=sample(app),h=w.householdState();
    if(current.stateHash!==control.samples[i-1].stateHash||JSON.stringify(current.procurement)!==JSON.stringify(control.samples[i-1].procurement))intervention={status:'diverged-before-intervention',minute:current.minute};
    else if(h?.pending&&!h.deliveryDelay&&h.pending.deliverAt>current.minute){
     const order=h.pending;w.householdControl({idempotencyKey:`household-control-lab-delay-${order.id}`,expectedVersion:current.version,action:{type:'HOUSEHOLD_DELAY_DELIVERY'}});
     const delay=w.householdState().deliveryDelay;if(delay?.orderId!==order.id||delay.deliverAfter!==order.deliverAt+60)throw Error('LAB_INTERVENTION_INVALID');
     intervention={status:'applied',minute:current.minute,orderId:order.id,food:order.food,quantity:order.quantity,originalDue:order.deliverAt,delayedDue:delay.deliverAfter};
    }
   }
   app.advance(1);samples.push(sample(app));if(restart&&i===Math.floor(minutes/2)){await app.stop();app=null;app=open();if(sample(app).stateHash!==samples.at(-1).stateHash)throw Error('LAB_RESTART_STATE_CHANGED');}}
  const proof=app.world.verify();if(proof.ok===false||proof.version!==samples.at(-1).version||samples.at(-1).minute!==samples[0].minute+minutes)throw Error('LAB_VERIFICATION_FAILED');
  return {samples,intervention,verifiedVersion:proof.version,restartAt:restart?samples[Math.floor(minutes/2)].minute:null};
 }finally{if(app)await app.stop();}
}
try{
 const [base,kind,raw,...rest]=process.argv.slice(2),minutes=Number(raw);
 const allowedKinds=['repeat','restart','delivery-delay','scarcity','equipment-wear','specialist-absence'];
 const allowedMinutes=[2,4,10,30,60,240];
 if(rest.length||!base||dirname(base)!==realpathSync(tmpdir())||!/^alw-research-lab-[A-Za-z0-9]+$/.test(basename(base))||realpathSync(base)!==base||!allowedKinds.includes(kind)||!allowedMinutes.includes(minutes))throw Error('INVALID_LAB_WORKER_REQUEST');
 const a=await run(join(base,'A'),minutes,'repeat'),b=await run(join(base,'B'),minutes,kind,a);
 process.stdout.write(JSON.stringify({a,b}));
}catch(e){process.stderr.write('Research lab worker failed.\n');process.exitCode=1;}
