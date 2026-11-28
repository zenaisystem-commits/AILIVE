/** Character art is drawn in world units, with the foot position at the tile center. */
import {drawMeal} from './meal-art.mjs';
import {profileFor,hairPath} from './characters.mjs';

const ART_TILE=10;
const HEAD_Y=-13.35;
const FIGURE_TOP=-18.7;
const FIGURE_BOTTOM=4.8;
const hairShapes=new Map();

function shape(ctx,color,outline,path){
 ctx.beginPath();
 path();
 ctx.fillStyle=color;
 ctx.fill();
 if(outline){ctx.strokeStyle=outline;ctx.lineWidth=.48;ctx.stroke();}
}
function rounded(ctx,x,y,w,h,r,fill,outline=null){
 shape(ctx,fill,outline,()=>ctx.roundRect(x,y,w,h,Math.min(r,w/2,h/2)));
}
function ellipse(ctx,x,y,rx,ry,color,outline=null){
 shape(ctx,color,outline,()=>ctx.ellipse(x,y,rx,ry,0,0,Math.PI*2));
}
function line(ctx,color,width,...points){
 ctx.beginPath();ctx.strokeStyle=color;ctx.lineWidth=width;
 ctx.moveTo(...points[0]);
 for(const point of points.slice(1))ctx.lineTo(...point);
 ctx.stroke();
}

export function drawingPose(activity,moving){
 if(moving)return 'walk';
 if(activity==='REST')return 'rest';
 return 'idle';
}

export function figureScale(pixelsPerTile){
 return pixelsPerTile/ART_TILE;
}

/** Use the same transform for the artwork and its pointer target. */
export function figureHitbox(x,y,pixelsPerTile,pose='idle'){
 const scale=figureScale(pixelsPerTile);
 if(pose==='sleep')return {left:x-5.5*scale-2,right:x+5.5*scale+2,top:y-10*scale-2,bottom:y+10*scale+2};
 const radius=Math.max(6,(pose==='idle'||pose==='walk'?5.5:9.5)*scale);
 return {left:x-radius,right:x+radius,top:y+(pose==='build'?-22:FIGURE_TOP)*scale-2,bottom:y+(['garden','plant','harvest','unpack'].includes(pose)?9:FIGURE_BOTTOM)*scale+2};
}

function leg(ctx,x,stride,color,shoes,shade){
 const foot=x+stride*.28,knee=x+stride*.12;
 shape(ctx,color,'#282621',()=>{
  ctx.moveTo(x-1.1,-4.6);ctx.lineTo(x+1.1,-4.6);
  ctx.quadraticCurveTo(knee+1.35,-1,foot+1,2.3-stride);
  ctx.lineTo(foot-.9,2.3-stride);ctx.quadraticCurveTo(knee-1.5,-1,x-1.1,-4.6);ctx.closePath();
 });
 // Rounded boots with a distinct sole, heel and directional toe.
 rounded(ctx,foot-1.15,1.65-stride,2.46,1.95,.66,shoes,'#24221d');
 line(ctx,'#b3a293',.35,[foot-.91,3.28-stride],[foot+1.06,3.28-stride]);
 if(shade)line(ctx,'rgba(255,245,225,.33)',.41,[foot-.75,2.17-stride],[foot+.55,2.17-stride]);
}

function sleeve(ctx,{x,y,angle,top,skin,side,bright}){
 ctx.save();ctx.translate(x,y);ctx.rotate(angle);
 rounded(ctx,-1.02,-.78,2.04,5.5,.87,top,'#39312d');
 rounded(ctx,-.73,-.55,.42,4.8,.23,'rgba(255,250,218,.19)');
 ellipse(ctx,0,4.97,.82,.93,skin,'#68483d');
 ellipse(ctx,-.21,4.64,.32,.22,'rgba(255,247,226,.36)');
 if(bright)line(ctx,'rgba(255,247,225,.27)',.39,[-.56,.22],[-.6,3.55]);
 if(!side)line(ctx,'rgba(29,25,19,.42)',.36,[-.66,3.8],[.68,3.8]);
 ctx.restore();
}

function jacket(ctx,p,back,side,direction){
 const shoulder=side?2.8:3.45,waist=side?2.05:2.8;
 shape(ctx,p.top2,'#312e26',()=>{
  ctx.moveTo(-shoulder,-10.05);ctx.quadraticCurveTo(-1.7,-11.75,0,-11.25);
  ctx.quadraticCurveTo(1.9,-11.75,shoulder,-10.05);ctx.lineTo(waist,-4.28);
  ctx.quadraticCurveTo(0,-3.28,-waist,-4.27);ctx.closePath();
 });
 shape(ctx,p.top,null,()=>{
  ctx.moveTo(-shoulder+.45,-9.85);ctx.quadraticCurveTo(-1.3,-11.05,.05,-10.72);
  ctx.quadraticCurveTo(1.65,-10.97,shoulder-.61,-9.68);ctx.lineTo(waist-.58,-4.7);
  ctx.quadraticCurveTo(-.45,-4.12,-waist+.25,-4.85);ctx.closePath();
 });
 line(ctx,'rgba(255,246,225,.28)',.4,[-shoulder+.55,-9.65],[-shoulder+.98,-7.1]);
 const seam=side?direction*.85:-.12;
 if(!back){
  line(ctx,'rgba(39,30,24,.43)',.46,[seam,-10.14],[seam,-4.62]);
  if(p.outfit==='hoodie'){
   line(ctx,p.trim,.68,[-2.12,-10.6],[-1.19,-8.97],[1.24,-8.97],[2.12,-10.6]);
   line(ctx,'rgba(247,226,192,.6)',.31,[-1.12,-8.94],[-1.15,-7.4]);
   line(ctx,'rgba(247,226,192,.6)',.31,[1.03,-8.94],[1.03,-7.4]);
   rounded(ctx,-1.43,-6.14,2.86,1.35,.6,p.top2);
  }else if(p.outfit==='sweater'){
   line(ctx,p.trim,.78,[-2,-10.16],[-.7,-9.2],[.7,-9.2],[2,-10.16]);
   line(ctx,p.trim,.42,[-2.3,-5.4],[2.3,-5.4]);
  }else if(p.outfit==='cardigan'||p.outfit==='coat'){
   line(ctx,p.trim,.55,[seam-1.26,-10.50],[seam,-9.3],[seam+1.22,-10.50]);
   line(ctx,'rgba(36,24,20,.52)',.4,[seam-.4,-9.2],[seam-.4,-4.75]);
   if(p.detail==='buttons')for(const y of [-8.25,-6.95,-5.65])ellipse(ctx,.20,y,.20,.20,p.trim);
  }else{
   line(ctx,p.trim,.62,[seam-1.26,-10.50],[seam,-9.3],[seam+1.22,-10.50]);
   if(p.detail==='pocket')rounded(ctx,1.04,-7.86,1.05,.8,.17,p.top2);
  }
  line(ctx,'rgba(255,249,231,.34)',.4,[-waist+.58,-7.2],[-waist+1.52,-7.2]);
 }else line(ctx,'rgba(57,43,31,.36)',.43,[-waist,-8.48],[waist,-8.48]);
 if(p.scarf){
  rounded(ctx,-2.34,-11.15,4.68,1.4,.59,p.scarf,'#635134');
  if(!back)rounded(ctx,.88,-10.15,1.15,2.6,.32,p.scarf,'#635134');
 }
}

function head(ctx,p,back,side,direction){
 ctx.save();ctx.translate(side?direction*.73:0,HEAD_Y);
 const faceX=side?direction*.55:0;
 ellipse(ctx,faceX,.23,2.89,3.02,p.skin,'#3b2d24');
 if(!back){
  // A warmer, readable face at near zoom. Details stay under a tile in width.
  ellipse(ctx,faceX-.8,1.02,1.5,1.47,'rgba(255,239,208,.21)');
  ellipse(ctx,faceX+1.45,1.18,.68,.46,'rgba(181,77,74,.11)');
  if(!side)ellipse(ctx,faceX-1.35,1.18,.65,.43,'rgba(181,77,74,.11)');
  for(const x of side?[faceX+direction*.48]:[-1.05,1.05]){
   line(ctx,'#563a31',.38,[x-.44,-.25],[x+.46,-.3]);
   ellipse(ctx,x,.45,.42,.4,'#fbf0dd');
   ellipse(ctx,x+.08,.48,.23,.3,'#33332d');
   ellipse(ctx,x+.15,.37,.10,.12,'#ffffff');
   if(p.glasses)ellipse(ctx,x,.45,.75,.68,'rgba(238,234,202,.15)','#4b4039');
  }
  line(ctx,'rgba(125,79,58,.36)',.28,[faceX+.07,.83],[faceX-.07,1.23]);
  line(ctx,'rgba(122,60,62,.68)',.38,[faceX-.65,1.96],[faceX+.54,1.96]);
  if(p.glasses&&!side)line(ctx,'#504337',.35,[-.3,.40],[.3,.40]);
  if(p.detail==='earring')ellipse(ctx,side?faceX-2.5:-2.62,1.58,.28,.43,'#e2c38b','#806343');
  if(side)ellipse(ctx,faceX+direction*2.46,1.07,.45,.54,p.skin,'#5a3b2b');
 }
 const hairKey=p.hair+'-'+back;
 if(typeof Path2D==='function'){
  if(!hairShapes.has(hairKey))hairShapes.set(hairKey,new Path2D(hairPath(p.hair,back)));
  const hair=hairShapes.get(hairKey);
  ctx.save();
  if(side)ctx.translate(-direction*.55,0);
  ctx.fillStyle=p.hairColor;ctx.fill(hair);
  ctx.clip(hair);
  ellipse(ctx,-.93,-2.4,2.12,1.35,'rgba(253,222,171,.17)');
  line(ctx,'rgba(255,248,215,.14)',.35,[-2.8,-1.46],[-1.91,-2.4],[-.61,-2.83],[.62,-2.74]);
  // A few hairstyle highlights help distinguish otherwise very small faces.
  line(ctx,'rgba(255,238,192,.2)',.3,[-2.2,-1.1],[-1.05,-2.3],[.35,-2.7]);
  ctx.restore();
 }else ellipse(ctx,0,-1.32,3,1.87,p.hairColor);
 ctx.restore();
}

// Shared design registry: the renderer and preview generator consume the same list.
export const FIGURE_ACTIVITY_DESIGNS=Object.freeze([
 ['idle','Warten'],['walk','Gehen'],['eat','Essen'],['rest','Erholen'],
 ['train','Training'],['garden','Gartenarbeit'],['pump','Pumpen','canister'],['pour','Wasser abgeben','canister'],['desk','Schreibtisch'],
 ['craft','Handwerk'],['cook','Küchenarbeit'],['build','Hämmern'],['study','Untersuchen'],['social','Gespräch'],
 ['plant','Säen'],['harvest','Ernten'],['unpack','Aufstellen'],['assemble','Kerzenset'],
 ['walk','Möbelpaket','parcel'],['walk','Werkzeugkiste','property-toolbox'],['walk','Glas','property-jar'],['walk','Kerze','property-candle'],['walk','Kerzenset','property-candle-set'],['walk','Seife','property-soap'],['walk','Verbandskasten','property-first-aid'],['walk','Persönliche Tasche','property-kit'],['sleep','Schlafen'],['walk','Lebensmittel','basket'],['market','Markt'],['care','Körperpflege']
].map(([pose,label,carry=null])=>Object.freeze({pose,label,carry})));
const POSES=new Set(FIGURE_ACTIVITY_DESIGNS.map(x=>x.pose).filter(x=>x!=='walk'));
export function resolveFigurePose({pose,activity,moving,building,localGoal,transit,meal=false}){
 if(moving||localGoal||transit)return moving?'walk':'idle';
 if(building)return 'build';
 if(meal&&(!pose||pose==='idle'))return 'eat';
 return POSES.has(pose)?pose:activity==='REST'?'rest':'idle';
}
/** Choreography in art units. Elbows and hands are independent joint targets,
 * not rigid sleeves rotating around a shoulder. No simulation state is changed. */
export function poseMotion(pose,now,motion=true,id=''){
 const offset=[...String(id)].reduce((a,c)=>(a*31+c.charCodeAt(0))%997,0)/997*6.28;
 const wave=period=>motion?Math.sin(now/period+offset):0;
 const slow=wave(420),fast=wave(150),beat=(fast+1)/2;
 const base={left:.12,right:-.13,bob:slow*.09,seat:0,lean:0,squash:1,arms:null};
 // Each joint array is [elbow x,y, hand x,y] relative to its shoulder.
 const action=(bob,seat,lean,squash,left,right)=>({...base,bob,seat,lean,squash,arms:[left,right]});
 switch(pose){
  case 'idle':return {...base,bob:wave(680)*.16,squash:1+wave(680)*.011};
  case 'build':return action(.45+beat*.6,0,-.12+beat*.25,1,[-.8,2.6,1.5,4.3],[1.9,1.5-3.8*beat,3.7-1.9*beat,3.8-8.4*beat]);
  case 'eat':return action(.7,0,.06,1,[-.3,3.4,2.0,4.6],[.5,2.7,-2.4,-2.3+6.5*(1+slow)/2]);
  case 'pump':return action(1.9+beat*1.4,.55,-.24+beat*.24,.84,[-.8,2,2.8,2.4+2.7*beat],[1,2,-2.6,2.4+2.7*beat]);
  case 'pour':return action(.9,0,-.22+slow*.07,.95,[-.2,2.8,3.0,3.3],[1.8,2.2,2.9,3.5]);
  case 'garden':return action(4.7+beat*.6,1,.38+fast*.08,.66,[-1.6,2.4,-2.5,5.4],[1.2,2.5,2.5+fast*.9,6.8]);
  case 'plant':return action(5.5+slow*.4,1,.30,.65,[-1.4,3.0,-2.6,6.8],[.4,3.0,-.6+fast*.8,7.4+beat*.8]);
  case 'harvest':return action(3.2+beat*1.5,.8,.30+beat*.12,.78,[-.8,2.7,1.2,5.5],[1.1,3.1,2.5,7.5-5.0*beat]);
  case 'unpack':return action(2.0+beat*2.5,.8,-.18+beat*.42,.82,[-1,2.8,1.2,5.8+beat*1.4],[1,2.8,-1.2,5.8+beat*1.4]);
  case 'assemble':return action(1.5,.2,.18,.90,[-.7,2.6,2.1,4.8],[1.0,2.5,-2.0+slow*.7,2.2+beat*2.6]);
  case 'desk':return action(3.9,1,.15,.85,[-1.1,2.1,1.2,5.8+fast*.65],[1.1,2.1,-1.2,5.8+wave(195)*.65]);
  case 'cook':return action(.6+beat*.35,0,.13,1,[-.5,2.8,2.2,4.2],[1.3,2.7,-1.4+slow*2.0,3.8+beat*.7]);
  case 'craft':return action(1.4+fast*.25,.25,-.15,.91,[-.2,3,2.5,4.1],[2,2.6,-.8+fast*2,4.1]);
  case 'market':return action(.3,0,.04,1,[-1.2,2,-2.3,3.2],[1.5,2.1,3.8+slow*.9,1.6]);
  case 'study':return action(1.1,0,.22+slow*.07,.90,[-1,2.7,-1.5,5],[1,2.7,-2.1,-1.3+slow*.4]);
  case 'social':return action(0,0,slow*.1,1,[-1.9,1.7,-3.2,1.8+slow*1.6],[2.1,1.6,3.5,1.3+wave(330)*1.8]);
  case 'train':return action(1.4+beat*1.2,0,.08+slow*.10,.92+beat*.08,[-1.8,2.8,-2.4,5.0-5.7*beat],[1.8,2.8,2.4,5.0-5.7*beat]);
  case 'rest':return action(5.3+slow*.14,1,-.12,.97,[-.4,3.3,1.1,5.1],[.4,3.3,-1.1,5.1]);
  // Private care stays deliberately discreet; no invented bathing equipment.
  case 'care':return action(.4,0,0,1,[-.4,2.8,1.1,4.2],[.4,2.8,-1.1,4.2]);
  default:return base;
 }
}
export function constructionGesture(stage){return stage==='foundation'?'garden':stage==='floor'?'craft':stage==='materials'?'craft':stage==='finishing'||stage==='handover'?'craft':'build';}
/** Short presentation-only blend; never blend sleep, motion, or new props into an invented location. */
export function blendPoseMotion(pose,now,motion,id,transition){
 const target=poseMotion(pose,now,motion,id);
 if(!motion||!transition||transition.from==='sleep'||transition.from==='walk'||pose==='walk'||pose==='sleep')return target;
 const f=Math.max(0,Math.min(1,(now-transition.at)/160)),t=f*f*(3-2*f);
 const prior=poseMotion(transition.from,transition.at,false,id),mix=(a,b)=>a+(b-a)*t;
 const neutral=[[-.1,2.5,-.3,5],[.1,2.5,.3,5]];
 return {...target,...Object.fromEntries(['left','right','bob','seat','lean','squash'].map(k=>[k,mix(prior[k],target[k])])),arms:target.arms||f<1&&prior.arms?(target.arms??neutral).map((a,i)=>a.map((v,j)=>mix((prior.arms??neutral)[i][j],v))):null};
}
function articulatedArm(ctx,x,y,joints,top,skin){
 const [ex,ey,hx,hy]=joints,elbow=[x+ex,y+ey],hand=[x+hx,y+hy];
 line(ctx,'#39312d',2.25,[x,y],elbow,hand);
 line(ctx,top,1.64,[x,y],elbow,hand);
 ellipse(ctx,...hand,.82,.91,skin,'#68483d');
 return hand;
}
function actionObject(ctx,kind,left,right,now,motion,carry,recipeId){
 const [x,y]=right;
 ctx.save();
 if(kind==='build'){
  // raised hammer vs low hand saw vs ground-reaching spade
  line(ctx,'#795335',.95,[x,y],[x+.9,y-4.2]);
  rounded(ctx,x-1.0,y-5.1,4.0,1.6,.3,'#b3c2c6','#39474a');
 }else if(kind==='craft'){
  shape(ctx,'#b8c7cc','#424e53',()=>{ctx.moveTo(x,y-.55);ctx.lineTo(x+4.0,y-1.1);ctx.lineTo(x+3.5,y+1.1);ctx.lineTo(x+.2,y+1.5);ctx.closePath();});
  rounded(ctx,x-1.2,y-.8,1.9,1.65,.35,'#98613a','#61452c');
 }else if(kind==='garden'){
  line(ctx,'#865a32',.9,[x,y-2.1],[x+.5,y+4.0]);
  shape(ctx,'#b6c2b9','#3f5146',()=>{ctx.moveTo(x-1,y+3.6);ctx.lineTo(x+2,y+3.6);ctx.lineTo(x+1.9,y+5.1);ctx.lineTo(x+.5,y+6.1);ctx.lineTo(x-1,y+5.1);ctx.closePath();});
 }else if(kind==='assemble'){
  rounded(ctx,left[0]-.6,left[1]-1.7,1.2,3.1,.2,'#e4d3a6','#75634c');
  rounded(ctx,x-.55,y-1.9,1.1,3.2,.2,'#cdbf91','#75634c');
  line(ctx,'#5c4b3e',.4,[x,y-1.9],[x,y-2.55]);
 }else if(kind==='plant'){
  for(const i of [-1,0,1])ellipse(ctx,x+i*.55,y+1.5+Math.abs(i)*.3,.25,.38,'#d8b36c');
 }else if(kind==='harvest'){
  ellipse(ctx,left[0],left[1]+1.4,2.3,1.4,'#a47a4b','#644731');
  ellipse(ctx,x,y+.15,1.15,1.05,'#a2bd63','#485c32');line(ctx,'#486537',.5,[x,y-1],[x+.65,y-2.1]);
 }else if(kind==='unpack'){
  rounded(ctx,(left[0]+x)/2-2.2,Math.max(left[1],y)+.2,4.4,2.5,.2,'#b98a58','#61452c');
  line(ctx,'#e8c28b',.6,[(left[0]+x)/2-2,Math.max(left[1],y)+.2],[(left[0]+x)/2,Math.max(left[1],y)-1.6],[(left[0]+x)/2+2,Math.max(left[1],y)+.2]);
 }else if(kind==='eat'){
  // Food and dish are visual shorthand for the confirmed meal, not inventory.
  if(!drawMeal(ctx,recipeId,left[0],left[1]+.55,2))ellipse(ctx,left[0],left[1]+.55,2.0,.9,'#eee2bf','#796647');
  ellipse(ctx,x,y-.35,.9,.75,'#e4aa5e','#805b37');
 }else if(kind==='pour'&&carry==='canister'){
  // Only a confirmed canister is displayed. Tilt follows the actual grip.
  ctx.translate(x,y);ctx.rotate(-.68);rounded(ctx,-1.5,-.6,3,3.8,.4,'#7897a0','#384d55');line(ctx,'#40565e',.65,[-.7,-.6],[-.7,-1.4],[.6,-1.4],[.6,-.6]);
 }
 ctx.restore();
}
/** Standalone sprites for real property-ledger objects. Local origin at object center. */
export const PROPERTY_ASSET_KINDS=Object.freeze(['property-trowel','property-pruners','property-hammer','property-screwdriver','property-handle','property-blade','property-repairkit','property-oil','property-abrasive','property-prunerblade','property-woodblank','property-steelblank','property-hammerhead','property-drivershaft','property-fiber','property-basket','property-toolbox','property-jar','property-candle','property-candle-set','property-soap','property-first-aid','property-kit']);
export function drawPropertyAsset(ctx,kind,x=0,y=0,scale=1){
 if(!PROPERTY_ASSET_KINDS.includes(kind))return false;
 ctx.save();ctx.translate(x,y);ctx.scale(scale,scale);
 if(kind==='property-trowel'||kind==='property-blade'){
  if(kind==='property-trowel'){rounded(ctx,-.45,-3.2,.9,2.5,.25,'#465a60','#273236');line(ctx,'#a0a9aa',.55,[0,-.8],[0,.1]);}
  rounded(ctx,-1.1,-.1,2.2,2.6,.6,'#9aa9ad','#34464d');line(ctx,'#cdd9db',.32,[0,.1],[0,1.85]);
 }else if(kind==='property-pruners'){
  line(ctx,'#a54f40',.85,[-1.4,2],[0,.1],[1.5,2]);line(ctx,'#a5b0b4',.85,[0,.1],[-.8,-2.1],[.1,-2.8]);line(ctx,'#d4dedf',.85,[0,.1],[1.1,-1.8]);ellipse(ctx,0,.05,.38,.38,'#414a4d');
 }else if(kind==='property-hammer'){
  rounded(ctx,-.4,-.85,.8,3.65,.2,'#9a6b42','#514036');rounded(ctx,-1.65,-1.9,3.3,1.2,.18,'#82929b','#35454c');
 }else if(kind==='property-screwdriver'){
  rounded(ctx,-.65,.1,1.3,2.5,.3,'#b16842','#643b2a');line(ctx,'#a6b8bf',.5,[0,.1],[0,-2.7]);
 }else if(kind==='property-handle'){
  rounded(ctx,-.45,-2.6,.9,5.1,.25,'#9a6b42','#514036');line(ctx,'#c7a47a',.3,[-.2,-2],[-.2,2]);
 }else if(kind==='property-oil'){
  rounded(ctx,-.8,-1.25,1.6,3,.25,'#c9a35c','#66553d');rounded(ctx,-.4,-2,.8,.85,.15,'#394952');line(ctx,'#d9e0e1',.3,[0,-2],[.6,-2.6]);
 }else if(kind==='property-abrasive'){
  rounded(ctx,-1.6,-.9,3.2,1.8,.25,'#66747a','#34424a');line(ctx,'#b7c3c4',.25,[-1,-.45],[1,.45]);
 }else if(kind==='property-prunerblade'){
  line(ctx,'#acbfc6',.95,[-1.1,1],[0,-.2],[.9,-2]);ellipse(ctx,-1.1,1,.35,.35,'#53636a');
 }else if(kind==='property-woodblank'){
  rounded(ctx,-1.1,-2.7,2.2,5.4,.2,'#b98e62','#594536');line(ctx,'#795739',.25,[-.5,-2],[-.5,2]);line(ctx,'#d7b187',.25,[.4,-2],[.4,2]);
 }else if(kind==='property-steelblank'||kind==='property-hammerhead'){
  rounded(ctx,-1.8,-.9,3.6,1.8,.18,'#8a9aa3','#35454c');line(ctx,'#c8d5d8',.25,[-1.4,-.5],[1.4,-.5]);if(kind==='property-hammerhead')ellipse(ctx,0,0,.4,.55,'#35454c');
 }else if(kind==='property-drivershaft'){
  line(ctx,'#b6c4ca',.7,[0,-2.7],[0,2.7]);line(ctx,'#485a64',.35,[-.4,-2.7],[.4,-2.7]);
 }else if(kind==='property-fiber'||kind==='property-basket'){
  rounded(ctx,-1.8,-1.5,3.6,3,.45,'#a88b5d','#665139');for(let z=-1;z<=1;z++)line(ctx,'#d2b78b',.25,[-1.5,z],[1.5,z]);if(kind==='property-basket')line(ctx,'#665139',.45,[-1.6,0],[-1,-2.2],[1,-2.2],[1.6,0]);
 }else if(kind==='property-repairkit'){
  rounded(ctx,-1.9,-1.3,3.8,2.6,.25,'#a08e76','#594d3e');rounded(ctx,-1.9,-1.3,3.8,.7,.15,'#576e73');line(ctx,'#cfcbc1',.4,[-.7,.3],[.7,.3]);
 }else if(kind==='property-toolbox'){
  rounded(ctx,-2.7,-1.4,5.4,3.2,.3,'#444c51','#20272b');rounded(ctx,-2.7,-1.4,5.4,1.1,.25,'#b75f42','#293139');
  line(ctx,'#a4a9ac',.65,[-.8,-1.5],[-.8,-2.3],[.8,-2.3],[.8,-1.5]);rounded(ctx,-.35,-.35,.7,.65,.1,'#b7c2c6');
 }else if(kind==='property-jar'){
  rounded(ctx,-1.3,-1.5,2.6,3.3,.5,'#c1afa0','#584746');rounded(ctx,-1.12,-.4,2.24,1.65,.25,'#853c4c');rounded(ctx,-1.4,-1.7,2.8,.6,.15,'#737e80','#303b3e');
  line(ctx,'#e6d6c6',.35,[-.8,-.8],[-.8,.65]);
 }else if(kind==='property-candle'||kind==='property-candle-set'){
  if(kind==='property-candle-set')rounded(ctx,-2.5,-.7,5,2.6,.25,'#9c7558','#5a483b');
  for(const offset of kind==='property-candle-set'?[-1,1]:[0]){rounded(ctx,offset-.65,-2,1.3,3.4,.2,'#dfd0af','#786c59');ellipse(ctx,offset,-2,.65,.24,'#f4e9cf');line(ctx,'#4b4338',.35,[offset,-2],[offset,-2.5]);}
 }else if(kind==='property-soap'){
  rounded(ctx,-2,-1.2,4,2.4,.65,'#8caaa8','#4b6665');rounded(ctx,-1.55,-.85,3.1,1.55,.5,'#d5ded4');line(ctx,'#889e95',.3,[-.8,-.05],[.8,-.05]);
 }else if(kind==='property-first-aid'){
  rounded(ctx,-2.6,-1.65,5.2,3.3,.45,'#e3e0d5','#545d5b');line(ctx,'#a84e43',.6,[0,-.85],[0,.85]);line(ctx,'#a84e43',.6,[-.85,0],[.85,0]);line(ctx,'#59676a',.55,[-.7,-1.65],[-.7,-2.1],[.7,-2.1],[.7,-1.65]);
 }else{
  rounded(ctx,-2.25,-1.6,4.5,3.5,.65,'#546c78','#34434b');line(ctx,'#c8b18a',.4,[-1.6,-.65],[1.6,-.65]);line(ctx,'#34434b',.6,[-.7,-1.6],[-.7,-2.2],[.7,-2.2],[.7,-1.6]);
 }
 ctx.restore();return true;
}
function carriedProp(ctx,kind,pose){
 if(drawPropertyAsset(ctx,kind,2.9,-5.1,.88))return;
 if(kind==='parcel'){
  rounded(ctx,-2.8,-7.6,5.6,4.1,.25,'#c49a69','#67492e');
  rounded(ctx,-.55,-7.6,1.1,4.1,.1,'#e6c28f');
  line(ctx,'#806343',.35,[-2.4,-6.8],[2.4,-6.8]);
 }else if(kind==='basket'){
  rounded(ctx,-2.25,-6.9,4.5,3,.55,'#a47a4b','#644731');
  for(const x of [-1.5,-.5,.5,1.5])line(ctx,'#d4b17c',.35,[x,-6.5],[x,-4.3]);
  line(ctx,'#68472b',.55,[-1.5,-6.9],[-1,-8],[1,-8],[1.5,-6.9]);
 }else if(kind==='canister'){
  ctx.save();ctx.translate(3.1,-4.6);if(pose==='pour')ctx.rotate(.8);
  rounded(ctx,-1.4,-1.6,2.8,3.7,.45,'#7897a0','#384d55');
  line(ctx,'#40565e',.55,[-.6,-1.6],[-.6,-2.4],[.6,-2.4],[.6,-1.6]);
  rounded(ctx,.6,-1.9,.75,.5,.15,'#d7c296');ctx.restore();
 }
}
function sleepingFigure(ctx,p,now,motion,bedHead){
 // Body stays centered on the confirmed tile; no visual teleport onto a bed.
 ctx.save();if(bedHead==='s')ctx.rotate(Math.PI);
 const breath=motion?Math.sin(now/650)*.12:0;
 rounded(ctx,-3.25,-5.2,6.5,13.6,.9,p.top2,'#39312d');
 rounded(ctx,-2.9,-3.8,5.8,11.4+breath,1.2,p.top,'#39312d');
 rounded(ctx,-2.7,-9.5,5.4,5.1,1.8,p.skin,'#3b2d24');
 rounded(ctx,-2.8,-9.5,5.6,1.75,.75,p.hairColor);
 line(ctx,'#634333',.38,[-1.8,-6.7],[-.55,-6.7]);line(ctx,'#634333',.38,[.55,-6.7],[1.8,-6.7]);
 line(ctx,'rgba(255,255,255,.22)',.45,[-2.1,-.5],[2.1,-.5]);
 ctx.restore();
}
export function drawFigure(ctx,{id,name,color,activity,moving=false,facing='s',x,y,base=10,
 selected=false,showLabel=true,now=0,phase=null,building=false,motion=true,pose:requestedPose,carry=null,bedHead='n',buildPhase=null,transition=null,recipeId=null,rim=null}){
 const p=profileFor(id,color);
 const pose=resolveFigurePose({pose:requestedPose,activity,moving,building});
 const back=facing==='n',side=facing==='e'||facing==='w';
 const direction=facing==='w'?-1:1;
 const stride=moving&&motion?Math.sin(phase??now/105)*1.8:0;
 const gesture=pose==='build'?constructionGesture(buildPhase):pose;
 const anim=blendPoseMotion(gesture,now,motion,id,transition);
 const scale=figureScale(base);
 ctx.save();ctx.translate(x,y);ctx.scale(scale,scale);
 ctx.lineCap='round';ctx.lineJoin='round';
 if(selected)ellipse(ctx,0,2.6,5.8,2.65,'rgba(239,192,112,.2)','#f3c783');
 if(pose==='sleep')sleepingFigure(ctx,p,now,motion,bedHead);
 else{
 ellipse(ctx,.43,2.78,4.7,1.78,'rgba(22,17,14,.19)');
 ellipse(ctx,.27,2.67,3.1,1.05,'rgba(22,17,14,.20)');
 const halfStance=side?1.13:1.49;
 const seat=anim.seat;
 // Bent knees remain anchored at the actual tile; lowered hips do not move the feet.
 ctx.save();ctx.translate(0,1.6*seat);ctx.scale(1,1-.43*seat);
 leg(ctx,-halfStance-seat*.85,stride*(1-seat),p.pants,p.shoes,!back);leg(ctx,halfStance+seat*.85,-stride*(1-seat),p.pants,p.shoes,!back);ctx.restore();
 ctx.translate(0,Math.abs(stride)*-.25+anim.bob);
 ctx.translate(0,-4.7);ctx.rotate(anim.lean*(side?direction:1));ctx.scale(1,anim.squash);ctx.translate(0,4.7);
 const armX=side?2.49:3.46;
 if(anim.arms&&carry!=='basket'&&carry!=='parcel'&&!(carry==='canister'&&pose==='walk')){
  jacket(ctx,p,back,side,direction);
  if(!back)head(ctx,p,back,side,direction);
  const l=articulatedArm(ctx,-armX,-9.64,anim.arms[0],p.top2,p.skin),r=articulatedArm(ctx,armX,-9.6,anim.arms[1],side?p.top2:p.top,p.skin);
  actionObject(ctx,gesture,l,r,now,motion,carry,recipeId);
 }else{
  const left=(carry==='basket'||carry==='parcel')?-.65:anim.left+stride*.24,right=(carry==='basket'||carry==='parcel')?.65:carry==='canister'&&pose==='walk'?.12:anim.right-stride*.24;
  sleeve(ctx,{x:-armX,y:-9.64,angle:left,top:p.top2,skin:p.skin,side,bright:false});
  jacket(ctx,p,back,side,direction);
  sleeve(ctx,{x:armX,y:-9.6,angle:right,top:side?p.top2:p.top,skin:p.skin,side,bright:true});
 }
 if(gesture!=='pour')carriedProp(ctx,carry,pose);
 if(back||!anim.arms||carry==='basket'||carry==='parcel'||(carry==='canister'&&pose==='walk'))head(ctx,p,back,side,direction);
 if(rim){
  const side=rim.side,colour=`rgba(${rim.color.join(',')},${rim.alpha})`;
  ctx.strokeStyle=colour;ctx.lineWidth=.55;ctx.beginPath();
  ctx.moveTo(side*1.25,-16.25);ctx.quadraticCurveTo(side*3.1,-15.65,side*3.05,-13.85);
  ctx.moveTo(side*2.05,-10.8);ctx.quadraticCurveTo(side*3.05,-10.5,side*3.55,-9.55);ctx.stroke();
 }
 }
 ctx.restore();

 if(showLabel){
  const fontSize=Math.max(10,Math.min(15,base*.65+4));
  const label=String(name??id).split(' ')[0];
  const labelY=y+FIGURE_BOTTOM*scale+fontSize/2+2;
  ctx.save();
  ctx.font=`650 ${fontSize}px system-ui`;ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.lineWidth=2.65;ctx.lineJoin='round';ctx.strokeStyle='rgba(24,28,23,.96)';
  ctx.strokeText(label,x,labelY);
  ctx.fillStyle='#fffaed';ctx.fillText(label,x,labelY);
  ctx.restore();
 }
}
