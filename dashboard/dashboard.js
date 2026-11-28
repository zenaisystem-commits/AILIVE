import {drawCrop} from './render/crop-art.mjs';
import {drawPurchasedFurnishing,drawPlacedFurnishings} from './render/furniture-art.mjs';
import {formatSimTime,eventMinute,eventDescription,isRoutineEvent,roomShortLabel,fitLabel,activityLabel,constructionPauseLabel,eventCategory,alphaIntentLabel,alphaStageLabel,alphaContactLabel,alphaActivityLabel,alphaViewState,acceptsResidentDossier,socialNetworkProjection,buildResearchHandoff,decisionRecords,movementHeatmapProjection,seasonWeatherLabel} from './semantics.mjs';
import {buildResidentInspectorRows} from './inspector-panel.mjs';
import {renderChronicleFeed} from './chronicle-panel.mjs';
import {renderAccompanyState} from './accompaniment-panel.mjs';
import {renderMinimap} from './minimap.mjs';
import {createAmbientAudio} from './ambient-audio.mjs';
import {buildModel2,drawStatic2,drawLightMask,drawLightSources} from './render/architecture.mjs';
import {drawCityDesign} from './render/city-design.mjs';
import {createCityAtlas,appendCityDistrict,drawCityAtlas} from './render/city-atlas.mjs';
import {drawFigure,figureHitbox,resolveFigurePose,constructionGesture} from './render/figures.mjs';
import {observeMotion,sampleMotion,motionBlocker} from './render/motion.mjs';
import {preloadSpriteAssets} from './render/sprite-assets.mjs';
import {preloadPbrSkins} from './render/pbr-skins.mjs';
import {preloadArchitectureSkins} from './render/architecture-skin.mjs';
import {preloadFloorTexture,preloadAdditionalFloorTextures} from './render/material-textures.mjs';
import {overviewDensity,createSceneRaster} from './render/scene-raster.mjs';
import {ambientTime,drawDoorLeaves,lampIntensity,steamSource,drawSteam} from './render/scene-motion.mjs';
import {setLampDoors,figureRim} from './render/lighting-fx.mjs';
import {daylight} from './render/lighting.mjs';
import * as fx from './render/world-fx.mjs';
const emit=(name,detail)=>window.dispatchEvent(new CustomEvent(name,{detail}));
const $=id=>document.getElementById(id);
for(const el of document.querySelectorAll('button,input,canvas,select'))if(!el.dataset.testid&&el.id)el.dataset.testid=el.id;
const pageConfig=new URLSearchParams(location.search);
let publicObserver=pageConfig.get('public')==='1';
const studioSection=!publicObserver&&['development','diagnostics','system'].includes(pageConfig.get('studio'))?pageConfig.get('studio'):'world';
// Only a numeric loopback port, never a credential or arbitrary URL. Same-tab storage stays scoped to the menu origin.
const menuPort=pageConfig.get('menu');
const studioRun=/^run-[A-Za-z0-9]{1,40}$/.test(pageConfig.get('run')??'')?pageConfig.get('run'):null;
if(!publicObserver&&location.hostname==='127.0.0.1'&&/^\d{1,5}$/.test(menuPort??'')&&Number(menuPort)>0&&Number(menuPort)<=65535&&Number(menuPort)!==Number(location.port)){const link=$('studioMenuLink');link.href='http://127.0.0.1:'+Number(menuPort)+'/#world';link.hidden=false;document.querySelector('[data-testid=brand-link]').href='/?studio=world&menu='+Number(menuPort)+(studioRun?'&run='+studioRun:'');}
const API_BASE=pageConfig.get('api')||location.origin;
let token=publicObserver?'':sessionStorage.getItem('alw-token')||'',snapshot=null,selected=null,selectedThing=null,showHeatmap=false;
$('settingsBtn').hidden=publicObserver;
// Alpha launcher passes a local operator credential in the fragment only;
// remove it before polling or navigation. Never send it as a URL query.
const bootToken=new URLSearchParams(location.hash.slice(1)).get('operator');
if(bootToken!==null){history.replaceState(null,'',location.pathname+location.search);if(!publicObserver&&bootToken.length>=16){token=bootToken;sessionStorage.setItem('alw-token',token);}}
const positions=new Map(),guestPositions=new Map(),residentRows=new Map();
let offset={x:0,y:0},zoom=1,drag=null,clock=null,lastEventCursor=0,events=[],hitboxes=[],showRoutine=false;
let constructionFocus=false,designCamera=null,designBusy=false;
let focusedBuildingId=null,followingPersonId=null,eventFilter='ALL',eventFeedInitialized=false,eventResident='',eventSearch='';
let pollTimer,activePoll,refreshQueued=false,clockBusy=false,connected=false;
let showMinimap=false,accompanyingPersonId=null,accompanyData=null,accompanyBusy=false,accompanyVersion=-1;
const ambientAudio=createAmbientAudio();
let alphaDeveloperView=false;
let viewport={width:1200,height:675,dpr:1};
let hoverLabel=null,lastSceneTransform=null;
let urlCamera=new URLSearchParams(location.search).get('view');
const cameraAreas={community:{x:33,y:2,w:45,h:23},private:{x:2,y:2,w:25,h:16}};
const reduceMotion=window.matchMedia('(prefers-reduced-motion: reduce)');
// City atelier is an isolated proposal editor. No construction or world mutation.
let citySeed=21,cityAtlas=createCityAtlas({seed:citySeed}),cityPlan=cityAtlas.districts[0];
function renderCityAtelier(){
 const preview=$('cityPreview'),ctx=preview.getContext('2d');
 cityPlan=cityAtlas.districts[cityAtlas.districts.length-1];
 ctx.clearRect(0,0,preview.width,preview.height);
 ctx.save();ctx.scale(preview.width/(cityPlan.width*10),preview.height/(cityPlan.height*10));
 drawCityDesign(ctx,cityPlan,{tile:10});ctx.restore();
 $('cityStats').textContent=`${cityPlan.buildings.length} unterschiedliche Gebäude · ${cityPlan.green.length} Bäume · ${cityPlan.parcels.filter(p=>p.type!=='building').length} Freiflächen · Stadtteil ${cityAtlas.districts.length} (nicht gebaut)`;
 const atlasCanvas=$('cityAtlasPreview'),atlasCtx=atlasCanvas.getContext('2d');
 drawCityAtlas(atlasCtx,cityAtlas,{width:atlasCanvas.width,height:atlasCanvas.height});
 $('cityAtlasStats').textContent=`${cityAtlas.districts.length} Stadtteil${cityAtlas.districts.length===1?'':'e'} · ${cityAtlas.connections.length} geplante Straßenverbindung${cityAtlas.connections.length===1?'':'en'} · Entwurfsnummer ${citySeed} · keine Änderung an der aktiven Welt`;
}
function resetCityAtelier(){
 cityAtlas=createCityAtlas({seed:citySeed,style:$('cityStyle').value,density:Number($('cityDensity').value)});
 renderCityAtelier();
}
function drawSurveyLedger(districts,realization){
 const canvas=$('citySurveyPreview');canvas.hidden=!districts.length;
 if(!districts.length)return;
 const ctx=canvas.getContext('2d'),w=canvas.width,h=canvas.height;
 ctx.clearRect(0,0,w,h);ctx.fillStyle='#34473c';ctx.fillRect(0,0,w,h);
 const minX=Math.min(...districts.map(d=>d.bounds.x)),minY=Math.min(...districts.map(d=>d.bounds.y));
 const maxX=Math.max(...districts.map(d=>d.bounds.x+d.bounds.w)),maxY=Math.max(...districts.map(d=>d.bounds.y+d.bounds.h));
 const scale=Math.min((w-40)/(maxX-minX),(h-40)/(maxY-minY));
 const offX=(w-(maxX-minX)*scale)/2,offY=(h-(maxY-minY)*scale)/2;
 const toX=x=>offX+(x-minX)*scale,toY=y=>offY+(y-minY)*scale;
 const palette={building:'#b7a18b',garden:'#719f70',park:'#528c72'};
 for(const d of districts){
  const b=d.bounds;ctx.fillStyle='#456354';ctx.fillRect(toX(b.x),toY(b.y),b.w*scale,b.h*scale);
  for(const p of d.parcels){ctx.fillStyle=palette[p.type]??'#8a987e';ctx.fillRect(toX(p.x),toY(p.y),p.w*scale,p.h*scale);
   ctx.strokeStyle='rgba(13,36,29,.56)';ctx.lineWidth=1;ctx.strokeRect(toX(p.x),toY(p.y),p.w*scale,p.h*scale);}
  for(const parcel of d.parcels){
   const entry=realization?.districts?.[d.districtId]?.parcels?.[parcel.id];
   if(entry?.status==='BUILT'&&entry.evidence?.footprint){
    const f=entry.evidence.footprint;
    ctx.fillStyle='#e5c78f';ctx.fillRect(toX(f.x),toY(f.y),f.w*scale,f.h*scale);
    ctx.strokeStyle='#453b2a';ctx.lineWidth=2;ctx.strokeRect(toX(f.x),toY(f.y),f.w*scale,f.h*scale);
   }else if(entry?.status==='IN_PROGRESS'){
    ctx.strokeStyle='#e8bd7a';ctx.lineWidth=2;ctx.strokeRect(toX(parcel.x),toY(parcel.y),parcel.w*scale,parcel.h*scale);
   }
  }
  ctx.strokeStyle='#e6c789';ctx.lineWidth=2;ctx.setLineDash([7,4]);ctx.strokeRect(toX(b.x),toY(b.y),b.w*scale,b.h*scale);ctx.setLineDash([]);
  ctx.font='12px system-ui';ctx.fillStyle='#fff4db';ctx.fillText(d.districtId,toX(b.x)+4,toY(b.y)+14);
 }
}
async function refreshCitySurveys(){
 try{
  const result=await request('/api/city/surveys');
  const districts=Object.values(result.ledger.districts??{}),lots=districts.flatMap(d=>d.parcels);
  drawSurveyLedger(districts,result.realization);
  const built=result.realization?.built??0,working=result.realization?.working??0;
  $('citySurveyStatus').textContent=`Vermessen: ${districts.length} Stadtteile · ${lots.length} Grundstücke · `+
   `${built} wirklich gebaut · ${working} im Bau · weitere Gebäude sind nur Entwürfe · Vermessung allein verleiht keine Eigentums- oder Baurechte`;
 }catch(error){$('citySurveyStatus').textContent=`Vermessungsregister derzeit nicht lesbar: ${error.message}`;}
}
$('cityStudio').addEventListener('toggle',()=>{if($('cityStudio').open){renderCityAtelier();refreshCitySurveys();}});
$('cityGenerate').addEventListener('click',()=>{citySeed++;resetCityAtelier();});
$('cityAddDistrict').addEventListener('click',()=>{
 try {cityAtlas=appendCityDistrict(cityAtlas,{style:$('cityStyle').value,density:Number($('cityDensity').value)});renderCityAtelier();}
 catch(e){$('cityAtlasStats').textContent=`Kein weiterer Stadtteil möglich: ${e.message}`;}
});
$('cityExportPlan').addEventListener('click',()=>{
 const blob=new Blob([JSON.stringify(cityAtlas,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob);
 const a=document.createElement('a');a.href=url;a.download=`ai-living-world-stadtentwurf-${citySeed}.json`;a.click();
 setTimeout(()=>URL.revokeObjectURL(url),1500);
});
$('cityTerrainCheck').addEventListener('click',async()=>{
 const status=$('cityTerrainStatus'),canvas=$('cityTerrainPreview');
 status.textContent='Prüfe den tatsächlichen Weltzustand …';canvas.hidden=true;
 try{
  const query=new URLSearchParams({direction:$('cityTerrainDirection').value,
   style:$('cityStyle').value,density:$('cityDensity').value,seed:String(citySeed),extent:'28'});
  const result=await request(`/api/city/terrain-preview?${query}`);
  if(!result.proposal){status.textContent=`Aktuell keine sichere Erweiterung: ${result.reason} · nichts gebaut`;return;}
  const p=result.proposal,ctx=canvas.getContext('2d');
  ctx.clearRect(0,0,canvas.width,canvas.height);
  ctx.save();ctx.scale(canvas.width/(p.plan.width*10),canvas.height/(p.plan.height*10));
  drawCityDesign(ctx,p.plan,{tile:10});ctx.restore();canvas.hidden=false;
  status.textContent=`Anschluss prüfbar bei (${p.command.passages[0].x}, ${p.command.passages[0].y}) · `+
   `${p.oldBounds.width}×${p.oldBounds.height} auf ${p.command.width}×${p.command.height} Kacheln · `+
   `${p.plan.buildings.length} Hausentwürfe, noch 0 gebaut · ausschließlich Vorschau`;
 }catch(e){status.textContent=`Weltanschluss nicht abrufbar: ${e.message}`;}
});
$('cityStyle').addEventListener('change',resetCityAtelier);
$('cityDensity').addEventListener('change',resetCityAtelier);
$('cityBomCheck')?.addEventListener('click',async()=>{
 const status=$('cityBomStatus');
 if(!requireToken()){if(status)status.textContent='Für die Stückliste ist lokaler Operator-Zugriff erforderlich.';return;}
 if(status)status.textContent='Berechne unverbindliche Stückliste …';
 try{
  const design={id:`atelier-${citySeed}`,width:cityPlan.width,height:cityPlan.height,parcels:(cityPlan.parcels??[]).filter(p=>p.type==='building').map(p=>({id:p.id,kind:'residential',footprint:{x:p.x,y:p.y,w:p.w,h:p.h}}))};
  const res=await request('/api/city/compile-plan','POST',{design,origin:{x:80,y:0}});
  const t=res.plan.totals;
  if(status)status.textContent=`Stückliste (unverbindlich): ${t.wood} Holz · ${t.stone} Stein · ${t.laborMinutes} Min. Arbeit · Chunks: ${res.plan.chunksTouched.join(', ')}`;
 }catch(e){if(status)status.textContent=`Stückliste nicht verfügbar: ${actionError(e)}`;}
});

const canvas=$('world'),ctx=canvas.getContext('2d');
const staticCanvas=document.createElement('canvas'),staticCtx=staticCanvas.getContext('2d');
const lightCanvas=document.createElement('canvas'),lightCtx=lightCanvas.getContext('2d');
const glowCanvas=document.createElement('canvas'),glowCtx=glowCanvas.getContext('2d');
let model=null,sceneKey='',lightKey='',frameScheduled=false;
async function request(path,method='GET',body,operatorToken=token){
 if(publicObserver&&method!=='GET')throw Error('OBSERVATION_READ_ONLY');
 const url=new URL(path,API_BASE);
 const headers={...(!publicObserver&&url.origin===location.origin&&operatorToken?{Authorization:`Bearer ${operatorToken}`}:{}),...(body===undefined?{}:{'Content-Type':'application/json'})};
 const res=await fetch(url,{method,headers,credentials:'omit',signal:AbortSignal.timeout(8000),
  ...(body===undefined?{}:{body:JSON.stringify(body)})});
 const data=await res.json();
 if(!res.ok||!data.ok)throw Error(data.error??'REQUEST_FAILED');
 return data;
}
function setText(element,value){
 const content=String(value??'–');
 if(element.textContent!==content)element.textContent=content;
}
function val(id,value){setText($(id),value);}
function notice(id,message=''){$(id).hidden=!message;val(id,message);}
function actionError(error){
 return ({
  OBSERVATION_READ_ONLY:'Diese Ansicht ist ausschließlich zum Beobachten freigegeben.',
  PUBLIC_ENDPOINT_DENIED:'Diese Detaildaten sind nur im lokalen Betrieb verfügbar.',
  OPERATOR_TOKEN_REQUIRED:'Der Operator-Token ist ungültig. Prüfe den Token aus dem Startterminal.',
  STALE_VERSION:'Die Welt ist weitergelaufen. Versuche die Aktion erneut.',
  CLOCK_MUST_BE_PAUSED:'Pausiere die Simulation, um eine einzelne Minute vorzurücken.',
  CLOCK_UNAVAILABLE:'Die Spielzeit ist zurzeit nicht steuerbar. Prüfe den Weltstatus.',
  HOUSEHOLD_TICK_FAILED:'Die Simulationsuhr wurde nach einem Fehler angehalten.',
  TimeoutError:'Die Simulation hat zu lange gebraucht. Versuche es erneut.'
 })[error.name==='TimeoutError'?error.name:error.message]??error.message;
}
const tabs=Array.from(document.querySelectorAll('.rail-tabs [role="tab"]'));
function selectTab(tab,focus=false){
 for(const item of tabs){
  const active=item===tab;
  item.setAttribute('aria-selected',String(active));
  item.tabIndex=active?0:-1;
  $(item.getAttribute('aria-controls')).hidden=!active;
 }
 if(focus)tab.focus();
}
for(const [index,tab] of tabs.entries()){
 tab.addEventListener('click',()=>selectTab(tab));
 tab.addEventListener('keydown',event=>{
  const target=({ArrowLeft:(index+tabs.length-1)%tabs.length,ArrowRight:(index+1)%tabs.length,
   Home:0,End:tabs.length-1})[event.key];
  if(target===undefined)return;
  event.preventDefault();
  selectTab(tabs[target],true);
 });
}
function text(t,x,y,size=12,color='#cad6da'){ctx.font=`${size}px system-ui`;ctx.fillStyle=color;ctx.fillText(t,x,y)}
function syncCanvasSize(){
 const bounds=canvas.getBoundingClientRect();
 if(bounds.width<=0||bounds.height<=0)return;
 // Keep hitboxes, pointer input and world transforms in CSS pixels at every DPR.
 const dpr=Math.min(2,Math.max(1,window.devicePixelRatio||1));
 const width=Math.round(bounds.width*dpr),height=Math.round(bounds.height*dpr);
 viewport={width:bounds.width,height:bounds.height,dpr};
 if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height;}
 ctx.setTransform(canvas.width/bounds.width,0,0,canvas.height/bounds.height,0,0);
 requestRender();
}
function drawRoomPlaque(room,base,tx,ty,muted=false){
 if(base<10)return;
 const size=Math.max(11,Math.min(14,base*.86));
 ctx.font=`600 ${size}px system-ui`;
 const label=fitLabel(ctx,roomShortLabel(room),Math.max(0,room.w*base-18));
 if(!label)return;
 const width=ctx.measureText(label).width+18;
 const height=size+12;
 const cx=tx+(room.x+room.w/2)*base;
 const top=ty+room.y*base+Math.min(8,base*.4);
 const r=Math.min(10,height/2);
 ctx.save();
 ctx.shadowColor='rgba(0,0,0,.35)';ctx.shadowBlur=10;ctx.shadowOffsetY=4;
 ctx.fillStyle=muted?'rgba(24,18,12,.76)':'rgba(21,17,14,.88)';
 ctx.beginPath();ctx.moveTo(cx-width/2+r,top);ctx.arcTo(cx+width/2,top,cx+width/2,top+height,r);ctx.arcTo(cx+width/2,top+height,cx-width/2,top+height,r);ctx.arcTo(cx-width/2,top+height,cx-width/2,top,r);ctx.arcTo(cx-width/2,top,cx+width/2,top,r);ctx.closePath();ctx.fill();
 ctx.shadowColor='transparent';
 ctx.strokeStyle=muted?'rgba(255,222,175,.16)':'rgba(255,223,173,.22)';ctx.lineWidth=1;ctx.stroke();
 ctx.fillStyle='#f7efe2';ctx.textBaseline='middle';ctx.textAlign='center';
 ctx.fillText(label,cx,top+height/2+.5);
 ctx.restore();
 ctx.textAlign='start';ctx.textBaseline='alphabetic';
}
const doorTracks=new Map();
let staticDirty=true,litRooms=new Set(),seenLayout=null,lastLayoutKey='';
const detailRaster=createSceneRaster({
 makeCanvas:()=>document.createElement('canvas'),
 paint:(context,view)=>drawStatic2(context,model,{view,lod:'near',includeDoors:false}),
 schedule:fn=>typeof requestIdleCallback==='function'?requestIdleCallback(fn,{timeout:180}):setTimeout(fn,24),
 cancel:id=>typeof cancelIdleCallback==='function'?cancelIdleCallback(id):clearTimeout(id),
 onReady:()=>requestRender()
});
function sizeLayer(surface,context,layout,density){
 surface.width=Math.max(1,Math.floor(layout.width*density));surface.height=Math.max(1,Math.floor(layout.height*density));
 context.setTransform(surface.width/(layout.width*10),0,0,surface.height/(layout.height*10),0,0);
}
function ensureScene(layout){
 if(seenLayout!==layout){
  seenLayout=layout;
  const structures=(layout.structures??[]).map(s=>[s.id,s.blueprintId,s.footprint,s.wallTiles,s.storageTile,
   s.greenBed&&[s.greenBed.x,s.greenBed.y,s.greenBed.stage]]);
  lastLayoutKey=JSON.stringify([layout.revision,layout.layoutHash,layout.width,layout.height,structures]);
 }
 if(!model||sceneKey!==lastLayoutKey){
  model=buildModel2(layout);sceneKey=lastLayoutKey;staticDirty=true;lightKey='';doorTracks.clear();
  const density=overviewDensity(layout);
  sizeLayer(lightCanvas,lightCtx,layout,density);sizeLayer(glowCanvas,glowCtx,layout,density);
 }
 if(!staticDirty)return;
 const density=overviewDensity(layout);
 sizeLayer(staticCanvas,staticCtx,layout,density);
 drawStatic2(staticCtx,model,{lod:'near',includeDoors:false});
 detailRaster.reset(layout);staticDirty=false;
}
function ensureLighting(simMinute,dl,doors){
 const next=new Set();
 for(const r of snapshot?.residents??[])if(r.localTile)next.add(roomOfResident(r.localTile.x,r.localTile.y));
 next.delete('');
 const key=JSON.stringify([simMinute,[...next].sort(),doors]);
 if(key===lightKey)return;
 litRooms=next;setLampDoors(model,doors);
 const w=model.layout.width*10,h=model.layout.height*10;
 lightCtx.clearRect(0,0,w,h);glowCtx.clearRect(0,0,w,h);
 drawLightMask(lightCtx,model,dl,litRooms);drawLightSources(glowCtx,model,dl,litRooms);
 lightKey=key;
}
function roomOfResident(x,y){
 if(!model)return '';
 for(const r of model.rooms)if(x>=r.x&&x<r.x+r.w&&y>=r.y&&y<r.y+r.h)return r.id;
 const E=model.env;if(x>=E.x&&x<E.x+E.w&&y>=E.y&&y<E.y+E.h)return 'hall';
 return '';
}
let urgentFrame=false,lastFrame=0;
function requestRender(urgent=true){
 urgentFrame=urgentFrame||urgent;
 if(frameScheduled)return;
 frameScheduled=true;
 requestAnimationFrame(now=>{frameScheduled=false;
  // Ambient-only frames are capped at ~28 fps; interaction and movement stay at display rate.
  if(!urgentFrame&&now-lastFrame<1000/28){requestRender(false);return;}
  urgentFrame=false;draw();});
}
function displayedConstruction(world){
 const build=world?.house?.construction;
 const project=build?.project;
 const pending=build?.proposals.findLast(p=>p.proposalId!==project?.proposalId&&p.offerValid!==false&&['PENDING','APPROVED'].includes(p.status));
 if(project&&project.status!=='CANCELLED'&&(project.status!=='COMPLETED'||!pending))return {project,entry:project};
 return {project:null,entry:pending??build?.proposals.at(-1)??null};
}
function drawConstructionOutline(site,base,tx,ty,status){
 const x=tx+site.x*base,y=ty+site.y*base,w=site.w*base,h=site.h*base;
 ctx.save();
 ctx.lineWidth=2;
 ctx.strokeStyle='#ffd19a';
 ctx.setLineDash([5,4]);
 ctx.strokeRect(x,y,w,h);
 ctx.fillStyle='rgba(255,192,117,.20)';
 ctx.fillRect(x,y,w,h);
 if(site.workTile&&['ASSIGNED','WORKING','PAUSED'].includes(status)){
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.arc(tx+(site.workTile.x+.5)*base,ty+(site.workTile.y+.5)*base,Math.max(4,base*.38),0,Math.PI*2);
  ctx.stroke();
 }
 ctx.restore();
}
let cam=null,camSnap=true;
const mealAnimations=new Map(),poseTransitions=new Map();
function poseTransition(id,pose,now,enabled){
 const old=poseTransitions.get(id);
 if(!enabled||!old){poseTransitions.set(id,{pose,from:pose,at:now});return null;}
 if(old.pose!==pose){const next={pose,from:old.pose,at:now};poseTransitions.set(id,next);return next;}
 return now-old.at<160?old:null;
}
function updateMealAnimations(previous,next,enabled){
 if(!enabled||!previous){mealAnimations.clear();return;}
 const mealKey=m=>JSON.stringify([m.actorId,m.food,m.minute,m.hungerAfter]);
 const prior=new Set((previous.lifeSummary?.recentMeals??[]).map(mealKey));
 for(const meal of next.lifeSummary?.recentMeals??[]){
  if(!prior.has(mealKey(meal))&&meal.minute===next.simMinute&&typeof meal.actorId==='string')mealAnimations.set(meal.actorId,{until:performance.now()+2200,minute:next.simMinute});
 }
 const previousGarden=new Set((previous.garden?.records??[]).filter(r=>r.type==='ATE').map(r=>r.id));
 for(const r of next.garden?.records??[])if(r.type==='ATE'&&r.minute===next.simMinute&&!previousGarden.has(r.id))mealAnimations.set(r.actorId,{until:performance.now()+2200,minute:r.minute,recipeId:r.recipeId});
 for(const [id,entry] of mealAnimations)if(entry.minute!==next.simMinute||entry.until<performance.now()||!next.residents.some(r=>r.id===id))mealAnimations.delete(id);
}
function visualPose(a,moving,now){
 const view=snapshot.animation?.[a.id];
 const meal=mealAnimations.get(a.id);
 const building=fx.buildingWorker(snapshot.house?.construction?.project,a,moving);
 return resolveFigurePose({pose:view?.pose,activity:a.activity,moving,building,localGoal:a.localGoal,transit:a.transit,meal:!!meal&&meal.minute===snapshot.simMinute&&now<meal.until&&connected&&clock?.running===true});
}

function figureTiles(now){
 const list=[];let moving=false;
 for(const a of snapshot.residents??[]){
  const pos=sampleMotion(positions.get(a.id),now,{snap:reduceMotion.matches||!connected||clock?.running===false});if(!pos)continue;
  moving=moving||pos.moving;list.push({a,...pos});
 }
 return {list,moving};
}
function draw(){
 const w=viewport.width,h=viewport.height,now=performance.now();ctx.clearRect(0,0,w,h);
 const motion=!reduceMotion.matches;
 const actionMotion=motion&&connected&&clock?.running===true;
 const L=snapshot?.localLayout;
 if(!L){ctx.fillStyle='#16201a';ctx.fillRect(0,0,w,h);text(snapshot?'Kartendaten noch nicht verfügbar':'Verbinde mit der Welt …',25,35,16);return;}
 const doors=snapshot.localNavigation?.doors,dl=daylight(snapshot.simMinute),ambient=ambientTime(now);
 ensureScene(L);
 ensureLighting(snapshot.simMinute,dl,doors);
 const build=displayedConstruction(snapshot).entry;
 const site=build?.site;
 const buildVisual=fx.constructionVisual(snapshot.house?.construction?.project);
 const focused=snapshot.house?.construction?.structures.find(building=>building.id===focusedBuildingId)?.footprint??
  (constructionFocus?site:null);
 const figures=figureTiles(now);
 const followed=followingPersonId?figures.list.find(f=>f.a.id===followingPersonId):null;
 const area=designCamera??(followed?{x:followed.x-11,y:followed.y-7,w:22,h:14}:
  focused?{x:focused.x-10,y:focused.y-6,w:focused.w+20,h:focused.h+12}:
  (Object.hasOwn(cameraAreas,urlCamera)?cameraAreas[urlCamera]:{x:0,y:0,w:L.width,h:L.height}));
 const inset=Math.min(56,w*.07);
 const target={base:Math.min((w-inset)/area.w,(h-inset)/area.h)*zoom};
 target.tx=(w-area.w*target.base)/2-area.x*target.base+offset.x;target.ty=(h-area.h*target.base)/2-area.y*target.base+offset.y;
 // Eased camera: zoom, focus and follow glide instead of jumping. Dragging stays 1:1.
 const dt=Math.min(64,now-lastFrame);lastFrame=now;let camMoving=false;
 if(!cam||camSnap||!motion)cam={...target};
 else{
  const k=1-Math.exp(-dt/105);
  cam.base+=(target.base-cam.base)*k;cam.tx+=(target.tx-cam.tx)*k;cam.ty+=(target.ty-cam.ty)*k;
  if(Math.abs(target.base-cam.base)<.004&&Math.abs(target.tx-cam.tx)<.4&&Math.abs(target.ty-cam.ty)<.4)cam={...target};else camMoving=true;
 }
 camSnap=false;
 const {base,tx,ty}=cam;
 const mapWidth=L.width*base,mapHeight=L.height*base;
 lastSceneTransform={base,tx,ty,mapWidth,mapHeight,layout:L};
 const scene={w,h,base,tx,ty,mapWidth,mapHeight,layout:L,now,daylight:dl,motion,weather:snapshot.expansion?.weather??null};
 fx.drawBackdrop(ctx,scene);
 fx.drawMapGround(ctx,scene);
 ctx.imageSmoothingQuality='high';
 ctx.drawImage(staticCanvas,tx,ty,mapWidth,mapHeight);
 detailRaster.draw(ctx,{base,tx,ty,w,h,zoom,dpr:viewport.dpr});
 ctx.save();ctx.translate(tx,ty);ctx.scale(base/10,base/10);
 drawDoorLeaves(ctx,model,doors,doorTracks,ambient,actionMotion,{x:-tx/base,y:-ty/base,w:w/base,h:h/base});ctx.restore();
 fx.drawMapEdge(ctx,scene);
 {
  const waterInHouse=snapshot.settlementCapacity?.utilityWater?.readyInHouse;
  if(Number.isFinite(waterInHouse)){
   const lvl=Math.max(0,Math.min(1,waterInHouse/80));
   for(const f of L.furniture??[]){
    if(f.kind!=='tank')continue;
    const bx=tx+f.x*base,by=ty+f.y*base,bw=f.w*base,bh=f.h*base,pad=Math.max(1.5,base*.22);
    if(bw<=pad*2||bh<=pad*2)continue;
    ctx.save();ctx.fillStyle='#6CCBFF';ctx.globalAlpha=.74;
    ctx.fillRect(bx+pad,by+pad+(bh-pad*2)*(1-lvl),bw-pad*2,(bh-pad*2)*lvl);
    ctx.restore();
   }
  }
 }
 for(const plant of snapshot.gardenPlants??[]){const bed=L.furniture?.find(f=>f.id===plant.id);if(bed)drawCrop(ctx,plant,{x:tx+bed.x*base,y:ty+bed.y*base,w:bed.w*base,h:bed.h*base});}
 drawFurnishings(base,tx,ty);
 if(site&&build.status!=='COMPLETED'&&build.status!=='REJECTED'&&build.status!=='CANCELLED')
  drawConstructionOutline(site,base,tx,ty,build.status);
 fx.drawConstructionProgress(ctx,snapshot.house?.construction?.project,{...scene,motion:actionMotion,activeWorker:figures.list.some(f=>fx.buildingWorker(snapshot.house?.construction?.project,f.a,f.moving))});
 if(selectedThing?.rect)fx.drawAreaHighlight(ctx,selectedThing.rect,{...scene,kind:'selected'});
 if(hoverLabel?.rect&&hoverLabel.type!=='room'&&hoverLabel.id!==selectedThing?.id)fx.drawAreaHighlight(ctx,hoverLabel.rect,{...scene,kind:'hover'});
 if(showHeatmap)fx.drawMovementHeatmap(ctx,movementHeatmapProjection(events,{personId:selected??''}),{base,tx,ty});
 hitboxes=[];
 const figureLocations=figures.list.map(f=>({...f,cx:tx+(f.x+.5)*base,cy:ty+(f.y+.5)*base}));
 // Back-to-front order keeps people in the correct visual layer.
 figureLocations.sort((a,b)=>a.y-b.y);
 const chosen=figureLocations.find(f=>f.a.id===selected);
 if(chosen)fx.drawRouteHint(ctx,{from:chosen,goal:chosen.a.localGoal,base,tx,ty,now,motion});
 for(const f of figureLocations){
  const {a,cx,cy,moving,facing,phase}=f;
  const building=fx.buildingWorker(snapshot.house?.construction?.project,a,moving);
  const workSite=snapshot.house?.construction?.project?.site;
  const workFacing=building&&workSite?(workSite.y<a.localTile.y?'n':facing):facing;
  const pose=visualPose(a,moving,now),carry=snapshot.animation?.[a.id]?.carry;
  const gesture=pose==='build'?constructionGesture(buildVisual?.stage):pose;
  const transition=poseTransition(a.id,gesture,now,actionMotion);
  const bed=pose==='sleep'?(L.furniture??[]).find(f=>f.kind==='bed'&&f.owner===a.id&&a.localTile.x>=f.x&&a.localTile.x<f.x+f.w&&a.localTile.y>=f.y&&a.localTile.y<f.y+f.h):null;
  hitboxes.push({id:a.id,...figureHitbox(cx,cy,base,pose)});
  if(pose!=='sleep')fx.drawContactShadow(ctx,cx,cy,base,dl);
  if(a.id===selected)fx.drawGroundRing(ctx,cx,cy,base,{now,kind:a.id===followingPersonId?'follow':'selected',motion});
  else if(hoverLabel?.type==='person'&&hoverLabel.id===a.id)fx.drawGroundRing(ctx,cx,cy,base,{now,kind:'hover',motion});
  drawFigure(ctx,{id:a.id,name:a.name,activity:a.activity,moving,facing:workFacing,x:cx,y:cy,base,selected:false,showLabel:false,now:ambient,phase,building,pose,carry,rim:figureRim(model,dl,litRooms,f.x+.5,f.y+.5),bedHead:bed?.head,buildPhase:buildVisual?.stage,transition,motion:actionMotion,recipeId:mealAnimations.get(a.id)?.recipeId});
 }
 // Guests are separate, restricted non-resident actors with journaled tiles.
 const guests=[];let guestsMoving=false;
 for(const guest of snapshot.externalVisitors??[]){
  if(!guest.tile||guest.status==='LEFT')continue;
  const pos=sampleMotion(guestPositions.get(guest.id),now,{snap:reduceMotion.matches||!connected||clock?.running===false});
  if(!pos)continue;guestsMoving=guestsMoving||pos.moving;
  const cx=tx+(pos.x+.5)*base,cy=ty+(pos.y+.5)*base;
  hitboxes.push({id:guest.contactId,guest:true,name:guest.name,tile:guest.tile,...figureHitbox(cx,cy,base,'idle')});
  fx.drawContactShadow(ctx,cx,cy,base,dl);
  drawFigure(ctx,{id:guest.contactId,name:guest.name,activity:guest.status==='WALKING_IN'||guest.status==='WALKING_OUT'?'TRAVEL':'WAIT',moving:pos.moving,
    facing:pos.facing,x:cx,y:cy,base,selected:false,showLabel:false,now:ambient,phase:pos.phase,motion:actionMotion,rim:figureRim(model,dl,litRooms,pos.x+.5,pos.y+.5)});
  guests.push({guest,cx,cy});
 }
 // Lighting dims both the architecture and figures, without masking labels and controls.
 if(actionMotion)for(const {a,moving} of figureLocations){
  if(moving)continue;
  const source=steamSource(snapshot,a);if(source)drawSteam(ctx,source,scene,ambient);
 }
 ctx.save();ctx.globalCompositeOperation='multiply';ctx.drawImage(lightCanvas,tx,ty,mapWidth,mapHeight);
 ctx.globalCompositeOperation='lighter';
 ctx.globalAlpha=dl.lamps ? .97*lampIntensity(ambient,actionMotion) : 1;
 ctx.drawImage(glowCanvas,tx,ty,mapWidth,mapHeight);ctx.restore();
 for(const stand of snapshot.house?.market?.stands??[]){
  const building=L.structures.find(b=>b.id===stand.id);
  if(!building)continue;
  fx.drawMarketGoods(ctx,{tx,ty,base,structure:building,stand});
  const {x,y,w:bw}=building.footprint;
  ctx.beginPath();
  ctx.arc(tx+(x+bw-.45)*base,ty+(y+.45)*base,Math.max(3,Math.min(6,base*.34)),0,2*Math.PI);
  ctx.fillStyle=stand.status==='OPEN'?'#7fb46a':stand.status==='APPROACHING'?'#e0a84a':'#7c766b';
  ctx.fill();ctx.lineWidth=1.5;ctx.strokeStyle='#1c211b';ctx.stroke();
 }
 fx.drawAtmosphere(ctx,scene);
 if(snapshot.expansion?.weather)fx.drawWeatherAtmosphere(ctx,snapshot.expansion.weather,{w,h,now,motion});
 if(motion)fx.drawMotes(ctx,scene);
 {
  const placed=[];
  const utterances=snapshot.cognition?.utterances??[];
  for(const {a,cx,cy,moving} of figureLocations){
   fx.drawActivityGlyph(ctx,{cx,cy,base,activity:({sleep:'REST',rest:'REST',build:'WORK',craft:'WORK',cook:'WORK',desk:'WORK',garden:'WORK',pump:'WORK',pour:'WORK',market:'WORK',eat:'ACTION',study:'ACTION',social:'LEISURE',care:'ACTION'})[visualPose(a,moving,now)]??a.activity,now,motion:actionMotion});
   const hunger=snapshot.lifeSummary?.hunger?.[a.id],vitals=dossierVitals?.[a.id];
   if(Number.isFinite(hunger)&&hunger>=78)fx.drawStatusBadge(ctx,{cx,cy,base,kind:'hunger'});
   else if(Number.isFinite(vitals?.energy)&&vitals.energy<=30)fx.drawStatusBadge(ctx,{cx,cy,base,kind:'energy'});
   const latestUtterance=utterances.findLast(u=>u.speakerId===a.id&&snapshot.simMinute-u.simMinute<=3);
   if(latestUtterance)fx.drawSpeechBubble(ctx,{cx,cy,base,text:latestUtterance.text});
   const hovered=hoverLabel?.type==='person'&&hoverLabel.id===a.id;
   if(base>=7&&(a.id===selected||hovered))fx.drawNamePlate(ctx,{cx,cy,base,name:a.name,activity:a.activity,selected:a.id===selected,hovered,placed});
   else fx.drawPersonDot(ctx,cx,cy,base,snapshot.people.find(p=>p.id===a.id)?.color??'#c7be98');
  }
  for(const {guest,cx,cy} of guests){
   if(base>=7)fx.drawNamePlate(ctx,{cx,cy,base,name:guest.name,guest:true,placed});
   else fx.drawPersonDot(ctx,cx,cy,base,'#e5ba78');
  }
 }
 if(showMinimap&&$('minimapCanvas')){
  renderMinimap($('minimapCanvas'),{snapshot,selectedId:selected,viewportBounds:{x:-tx/base,y:-ty/base,w:w/base,h:h/base}});
 }
 ambientAudio.update({dark:dl.dark,weather:snapshot.expansion?.weather?.weather??'CLEAR'});
 const pulsing=fx.drawPulses(ctx,{base,tx,ty,now,locate:id=>figureLocations.find(f=>f.a.id===id)});
 const selectedResident=(snapshot.residents??[]).find(r=>r.id===selected);
 const hover=hoverLabel&&hoverLabel.type==='room'?(L.floors??[]).find(r=>r.id===hoverLabel.id):null;
 const selectedRoom=selectedResident?.localTile?(L.floors??[]).find(r=>selectedResident.localTile.x>=r.x&&selectedResident.localTile.x<r.x+r.w&&selectedResident.localTile.y>=r.y&&selectedResident.localTile.y<r.y+r.h):null;
 if(selectedRoom)drawRoomPlaque(selectedRoom,base,tx,ty,true);
 if(hover&&hover.id!==selectedRoom?.id)drawRoomPlaque(hover,base,tx,ty,false);
 if(hoverLabel&&hoverLabel.text&&hoverLabel.type!=='room'&&hoverLabel.type!=='person')drawHoverPill(hoverLabel.text,hoverLabel.x,hoverLabel.y);
 const zoomText=`${Math.round(zoom*100)} %`;if($('zoomLevel').textContent!==zoomText)$('zoomLevel').textContent=zoomText;
 if(motion&&!document.hidden)requestRender(figures.moving||guestsMoving||camMoving||pulsing||!!drag);
}
function drawHoverPill(textValue,x,y){
 const size=13;ctx.save();ctx.font=`600 ${size}px "Instrument Sans",system-ui`;textValue=fitLabel(ctx,textValue,viewport.width-38);
 const width=ctx.measureText(textValue).width+18,height=size+12,r=Math.min(10,height/2),left=Math.max(10,Math.min(viewport.width-width-10,x+14)),top=Math.max(10,Math.min(viewport.height-height-10,y+18));
 ctx.shadowColor='rgba(0,0,0,.35)';ctx.shadowBlur=10;ctx.shadowOffsetY=4;ctx.fillStyle='rgba(21,17,14,.92)';ctx.beginPath();ctx.moveTo(left+r,top);ctx.arcTo(left+width,top,left+width,top+height,r);ctx.arcTo(left+width,top+height,left,top+height,r);ctx.arcTo(left,top+height,left,top,r);ctx.arcTo(left,top,left+width,top,r);ctx.closePath();ctx.fill();ctx.shadowColor='transparent';ctx.strokeStyle='rgba(255,223,173,.22)';ctx.lineWidth=1;ctx.stroke();ctx.fillStyle='#f7efe2';ctx.textBaseline='middle';ctx.textAlign='center';ctx.fillText(textValue,left+width/2,top+height/2+.5);ctx.restore();ctx.textAlign='start';ctx.textBaseline='alphabetic';
}

function renderExternalVisitors(world){
 const visitors=world.externalVisitors??[];
 const active=visitors.find(v=>!['LEFT','DECLINED'].includes(v.status));
 const last=visitors.at(-1);
 const peerNames=(active?Object.keys(active.peerMeetings??{}):[]).map(id=>world.residents.find(r=>r.id===id)?.name??id);
 $('visitorOverview').textContent=active?`${active.name}: ${({INVITED:'eingeladen, Antwort ausstehend',ACCEPTED:'hat zugesagt und ist noch unterwegs',WALKING_IN:'läuft durch den Hof',WAITING:'wartet im Hof auf eine Begegnung',MET:'hat den Gastgeber getroffen',WALKING_OUT:'tritt die Heimreise an'})[active.status]??active.status} · Gastgeber: ${world.residents.find(r=>r.id===active.inviterId)?.name??active.inviterId}${peerNames.length?` · weitere Begegnungen: ${peerNames.join(', ')}`:''}`:
  last?last.status==='DECLINED'?`Letzte Einladung: ${last.name} hat abgesagt (${last.answerReason==='CONTACT_HAS_OTHER_PLANS'?'andere Pläne':last.answerReason??'ohne Begründung'}).`:`Letzter Besuch: ${last.name} · ${last.metAt===null?'kein persönliches Treffen bestätigt':'Treffen bestätigt'} · abgereist`:'Noch kein externer Besuch bestätigt.';
 const select=$('visitorContact');
 const ids=(world.visitorContacts??[]).map(c=>c.id).join('|');
 if(select.dataset.contacts!==ids){select.replaceChildren();
  for(const contact of world.visitorContacts??[]){const option=document.createElement('option');option.value=contact.id;option.textContent=`${contact.name} · kennt ${world.residents.find(r=>r.id===contact.knownBy)?.name??contact.knownBy}`;select.append(option);}
  select.dataset.contacts=ids;
 }
 $('visitorInvite').disabled=!!active||(visitors.length>=12)||!select.options.length;
}
$('visitorInvite').addEventListener('click',async()=>{
 if(!requireToken())return;
 notice('visitorInviteError');
 const contact=snapshot?.visitorContacts?.find(c=>c.id===$('visitorContact').value);
 if(!contact){notice('visitorInviteError','Kein bekannter Kontakt ausgewählt.');return;}
 try{
  $('visitorInvite').disabled=true;
  await request('/api/visitors/invite','POST',{actorId:contact.knownBy,contactId:contact.id,expectedVersion:snapshot.version,
   idempotencyKey:`visitor-invite-${crypto.randomUUID()}`});
  await poll();
 }catch(error){notice('visitorInviteError',actionError(error));}
 finally{if(snapshot)renderExternalVisitors(snapshot);}
});
function updateMovement(world,{snap=false,feed=[]}={}){
 const now=performance.now(),blocked=motionBlocker(world.localLayout,world.localNavigation?.doors);
 const immediate=snap||reduceMotion.matches||document.hidden||clock?.running===false;
 const update=(map,rows,tileOf,history)=>{
  const ids=new Set();
  for(const a of rows){const tile=tileOf(a);if(!tile)continue;ids.add(a.id);
   const track=observeMotion(map.get(a.id),tile,now,{snap:immediate,blocked,confirmed:history(a)});
   if(track)map.set(a.id,track);else map.delete(a.id);
  }
  for(const id of map.keys())if(!ids.has(id))map.delete(id);
 };
 update(positions,world.residents??[],a=>a.localTile,a=>feed.filter(e=>e.personId===a.id&&e.type==='LocalPositionAdvancedV2'&&['MOVED','ARRIVED'].includes(e.outcome)).map(e=>e.tile));
 update(guestPositions,(world.externalVisitors??[]).filter(g=>!['LEFT','DECLINED'].includes(g.status)),g=>g.tile,()=>[]);
}
function centerOn(rect){setCamera({room:{x:rect.x,y:rect.y,w:rect.w,h:rect.h}});}
function centerOnPerson(id){
 const tile=snapshot?.residents?.find(person=>person.id===id)?.localTile;
 if(tile)centerOn({x:tile.x-13,y:tile.y-8,w:27,h:17});
}
function selectThing(thing,center=false){
 selected=null;selectedThing=thing;$('personEvidence').open=false;clearAlphaEvidence();
 if(followingPersonId)setCamera();
 selectTab($('residentTab'));renderResidents();showInspector();
 if(center&&thing?.rect)centerOn({x:thing.rect.x-9,y:thing.rect.y-6,w:thing.rect.w+18,h:thing.rect.h+12});
 emit('alw:select',{thing});requestRender();
}
function deselect(){
 if(selected===null&&!selectedThing)return;
 selected=null;selectedThing=null;accompanyingPersonId=null;accompanyData=null;$('personEvidence').open=false;clearAlphaEvidence();
 if(followingPersonId)setCamera();
 renderResidents();showInspector();emit('alw:select',{});requestRender();
}
function selectResident(id,center=false){
 if(selected!==id){clearAlphaEvidence();if(accompanyingPersonId&&accompanyingPersonId!==id){accompanyingPersonId=null;accompanyData=null;}}
 selected=id;selectedThing=null;
 $('personEvidence').open=true;
 selectTab($('residentTab'));
 renderResidents();
 showInspector();
 if(!publicObserver&&snapshot?.alphaHomeProfile&&token){$('secEvidence').open=true;void $('alphaEvidenceRefresh').onclick?.();}
 if(center&&followingPersonId!==id)centerOnPerson(id);
 residentRows.get(id)?.button.scrollIntoView({block:'nearest'});
 emit('alw:select',{personId:id});
 requestRender();
}
function residentRow(resident){
 const button=document.createElement('button'),avatar=document.createElement('canvas'),body=document.createElement('span');
 const name=document.createElement('span'),activity=document.createElement('span'),need=document.createElement('span');
 const hunger=document.createElement('progress'),needLabel=document.createElement('span');
 button.type='button';button.className='resident';button.dataset.testid=`resident-${resident.id}`;
 const personColor=snapshot.people.find(person=>person.id===resident.id)?.color??'#aebfa0';
 avatar.className='avatar';avatar.width=74;avatar.height=74;avatar.setAttribute('aria-hidden','true');
 const portrait=avatar.getContext('2d');portrait.scale(2,2);
 portrait.fillStyle='#272c24';portrait.fillRect(0,0,37,37);
 portrait.globalAlpha=.23;portrait.fillStyle=personColor;portrait.fillRect(0,0,37,37);portrait.globalAlpha=1;
 drawFigure(portrait,{id:resident.id,name:resident.name,color:personColor,activity:resident.activity,x:18.5,y:28,base:12.6,showLabel:false});
 name.className='rname';activity.className='resident-activity';need.className='resident-need';
 needLabel.textContent='Hunger';hunger.max=100;hunger.setAttribute('aria-label','Hunger');
 need.append(needLabel,hunger);body.append(name,activity);button.append(avatar,body,need);
 button.addEventListener('click',()=>selectResident(resident.id,true));
 return {button,name,activity,need,hunger};
}
function renderResidents(){
 const residents=snapshot?.residents??[], ids=new Set(residents.map(resident=>resident.id));
 for(const [id,row] of residentRows){
  if(ids.has(id))continue;
  row.button.remove();residentRows.delete(id);positions.delete(id);mealAnimations.delete(id);poseTransitions.delete(id);
 }
 $('residentEmpty').hidden=residents.length>0;
 if(snapshot&&!residents.length)val('residentEmpty','Es sind keine Bewohner anwesend.');
 for(const resident of residents){
  let row=residentRows.get(resident.id);
  if(!row){
   row=residentRow(resident);residentRows.set(resident.id,row);$('residents').append(row.button);
  }
  const hunger=snapshot.lifeSummary?.hunger?.[resident.id];
  const roles=[...(snapshot.house?.construction?.roles??[]),...(snapshot.house?.market?.roles??[])]
   .filter(role=>role.personId===resident.id).map(role=>role.label);
  const atMarket=snapshot.house?.market?.stands.find(stand=>stand.staffId===resident.id&&stand.status==='OPEN');
  row.button.setAttribute('aria-pressed',String(resident.id===selected));
  setText(row.name,resident.name);
  setText(row.activity,[atMarket?'Am Marktstand':activityLabel(resident.activity),...roles].join(' · '));
  row.need.hidden=!Number.isFinite(hunger);
  if(!row.need.hidden){
   row.hunger.value=hunger;
   row.need.title=`Hunger ${hunger} von 100`;
   row.need.dataset.high=String(hunger>=78);
   row.button.style.setProperty('--state',fx.activityColor(resident.activity));
  }
 }
}
function showInspector(){showInspectorCore();emit('alw:inspector',{personId:selected,thing:selectedThing});}
function showInspectorCore(){
 const target=snapshot?.residents?.find(resident=>resident.id===selected);
 $('personActions').hidden=$('personEvidence').hidden=!target;
 $('alphaEvidence').hidden=publicObserver||!target||!snapshot.alphaHomeProfile;
 $('inspectInventory').hidden=publicObserver;
 if(!target){
  val('inspectorTitle','Personendetails');
  val('inspector','Wähle eine Person auf der Karte oder in der Liste.');
  return;
 }
 const following=followingPersonId===target.id;
 $('followPerson').setAttribute('aria-pressed',String(following));
 val('followPerson',following?'Folgen beenden':'Person folgen');
 const canAccompany=!publicObserver&&!!token&&!clock?.observationOnly;
 const activeAccompany=canAccompany&&accompanyingPersonId===target.id;
 $('accompanyToggle').hidden=!canAccompany;
 $('accompanyToggle').setAttribute('aria-pressed',String(activeAccompany));
 val('accompanyToggle',activeAccompany?'Begleitung beenden':'Begleiten');
 $('accompanyPanel').hidden=!activeAccompany;
 if(!activeAccompany){notice('accompanyError');renderAccompanyState({container:$('accompanyChoices'),statusEl:$('accompanyStatus'),data:null});}
 val('inspectorTitle',target.name);
 const tile=target.localTile,room=tile&&snapshot.localLayout?.floors?.find(r=>tile.x>=r.x&&tile.x<r.x+r.w&&tile.y>=r.y&&tile.y<r.y+r.h);
 const place=room?.title??(target.contextId==='street'?'Hof':snapshot.places?.find(item=>item.id===target.contextId)?.title??'Ort nicht bezeichnet');
 val('inspector',[activityLabel(target.activity),place].filter(Boolean).join(' · '));
 const items=buildResidentInspectorRows({snapshot,events,target,euros,providerLabel,describeFoodAid});
 const details=$('inspectorDetails'),key=JSON.stringify(items);
 if(details.dataset.items===key)return;
 details.dataset.items=key;
 details.replaceChildren(...items.map(([label,value])=>{
  const row=document.createElement('div'),term=document.createElement('dt'),description=document.createElement('dd');
  term.textContent=label;description.textContent=value??'–';row.append(term,description);return row;
 }));
}
const dossierVitals={};
let alphaEvidenceRequest=0;
function clearAlphaEvidence(){
 alphaEvidenceRequest++;$('alphaEvidenceDetails').replaceChildren();
 val('alphaEvidenceStatus','Noch nicht abgerufen.');
 $('alphaEvidenceRefresh').disabled=false;
}
/** Private, focal network: lives only inside the authorized dossier DOM. */
function residentNetwork(data,actor,make){
 const people=snapshot?.residents??[],nodes=socialNetworkProjection(data,people,actor);
 const owner=people.find(p=>p.id===actor)?.name??'Bewohner';
 const root=make('div','social-network');
 const intro=make('p','subtext','Gerichtete Sicht: '+owner+' → andere Bewohner.');
 const legend=make('p','social-legend','Durchgezogen: belegte Einschätzung · gestrichelt: unbekannt · Zahlen: abgeschlossene Begegnungen');
 const graph=make('div','social-graph'),buttons=make('div','social-pairs'),detail=make('div','social-detail');
 const pager=make('div','social-pager');
 let page=0,chosen=nodes[0]?.id??null;
 const size=6,svgNS='http://www.w3.org/2000/svg';
 const shape=(tag,attrs)=>{const n=document.createElementNS(svgNS,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));return n;};
 const button=(label,cls,fn)=>{const b=make('button',cls,label);b.type='button';b.onclick=fn;return b;};
 function details(){
  const n=nodes.find(x=>x.id===chosen);detail.replaceChildren();if(!n){detail.append(make('p','subtext','Keine weiteren Bewohner verfügbar.'));return;}
  detail.append(make('strong','',owner+' → '+n.name));
  detail.append(make('p','',n.known?`Vertrautheit ${n.familiarity}/100 · Neigung ${n.inclination>0?'+':''}${n.inclination} (−100 bis +100) · ${n.encounters??'–'} abgeschlossene Begegnungen`:'Keine belegte Beziehungseinschätzung. Unbekannt bedeutet nicht neutral.'));
  detail.append(make('small','subtext','Kontaktverlauf · begrenzter Dossier-Ausschnitt, keine Gesamtstatistik'));
  if(!n.history.length)detail.append(make('p','subtext','Keine Kontakte im geladenen Ausschnitt.'));
  for(const c of n.history)detail.append(make('div','social-contact',`${formatSimTime(c.at)} · ${c.direction==='OUTGOING'?'Eigene Einladung':'Einladung erhalten'} · ${alphaContactLabel(c.status)}`));
  const open=button('Dossier von '+n.name+' öffnen','ghost',()=>{selectResident(n.id,true);});detail.append(open);
  for(const b of root.querySelectorAll('[data-partner]'))b.setAttribute('aria-pressed',String(b.dataset.partner===chosen));
 }
 function draw(){
  graph.replaceChildren();buttons.replaceChildren();pager.replaceChildren();
  const visible=nodes.slice(page*size,(page+1)*size);
  const svg=shape('svg',{viewBox:'0 0 300 220','aria-hidden':'true',preserveAspectRatio:'none'});
  const center=make('div','social-center',owner);graph.append(svg,center);
  for(const [i,n] of visible.entries()){
   const theta=-Math.PI/2+i*Math.PI*2/visible.length,x=150+105*Math.cos(theta),y=110+74*Math.sin(theta);
   const line=shape('line',{x1:150,y1:110,x2:x,y2:y,class:n.known?'social-known':'social-unknown'});svg.append(line);
   const b=button(n.name+' · '+(n.encounters??'–'),'social-node',()=>{chosen=n.id;details();});b.dataset.partner=n.id;b.style.left=(x/3)+'%';b.style.top=(y/2.2)+'%';b.title=n.known?'Gerichtete Beziehungseinschätzung':'Keine belegte Beziehungseinschätzung';graph.append(b);
   const row=button(n.name+' · '+(n.known?'belegt':'unbekannt'),'social-pair',()=>{chosen=n.id;details();});row.dataset.partner=n.id;buttons.append(row);
  }
  if(nodes.length>size){const prev=button('Zurück','ghost',()=>{page--;chosen=nodes[page*size]?.id;draw();});prev.disabled=page===0;const next=button('Weiter','ghost',()=>{page++;chosen=nodes[page*size]?.id;draw();});next.disabled=(page+1)*size>=nodes.length;pager.append(prev,make('span','subtext',`${page+1} / ${Math.ceil(nodes.length/size)}`),next);}
  details();
 }
 root.append(intro,graph,legend,pager,buttons,detail);draw();return root;
}
const alphaInterestLabels={'house-workbench':'Handwerk','house-pantry':'Lebensmittellagerung','house-reading':'Lesen','yard-walk':'Umgebung'};
$('alphaEvidenceRefresh').onclick=async()=>{
 if(!selected||!snapshot?.alphaHomeProfile||!requireToken())return;
 const actor=selected,requestId=++alphaEvidenceRequest,worldId=snapshot.id,requestToken=token;
 $('alphaEvidenceRefresh').disabled=true;val('alphaEvidenceStatus','Lade bestätigte Erfahrungen …');
 $('alphaEvidenceDetails').replaceChildren();
 try{
  const data=await request('/api/alpha/resident?personId='+encodeURIComponent(actor));
  if(!acceptsResidentDossier({requestId,currentRequest:alphaEvidenceRequest,actor,selected,worldId,world:snapshot,publicObserver,tokenMatches:token===requestToken,data}))return;
  dossierVitals[actor]={energy:data.energy,bladder:data.bladder,hygiene:data.hygiene,mood:data.mood};
  emit('alw:inspector',{personId:selected,thing:selectedThing});
  const decisions=decisionRecords(data,actor);
  const entry=(label,value,detail)=>({label,value,detail});
  const timed=e=>formatSimTime(e.at);
  const moodVal=Number.isFinite(data.mood?.valence)?`Valenz ${data.mood.valence>0?'+':''}${data.mood.valence}`:(typeof data.mood?.state==='string'?data.mood.state:null);
  const traitSummary=data.traits&&typeof data.traits==='object'?Object.entries(data.traits).map(([k,v])=>`${k}: ${v}`).join(' · '):null;
  const groups=[
   ['Zustand & Absicht','Registrierte Absichten sind keine abgeschlossenen Handlungen.',[
    entry('Bestätigte Aktivität',alphaActivityLabel(data.activity)),
    entry('Energie',Number.isFinite(data.energy)?`${data.energy}/100`:'Unbekannt'),
    ...(Number.isFinite(data.hygiene)?[entry('Hygiene',`${data.hygiene}/100`)]:[]),
    ...(Number.isFinite(data.bladder)?[entry('Harndrang',`${data.bladder}/100`)]:[]),
    ...(moodVal?[entry('Stimmung',moodVal)]:[]),
    ...(traitSummary?[entry('Charakterprofil',traitSummary)]:[]),
    entry('Registrierte Absicht',decisions.pending?`${decisions.pending.kind} · ${decisions.pending.status}`:'Keine im geladenen Stand',decisions.pending?`${formatSimTime(decisions.pending.at)} · ${decisions.pending.reason}`:null)]],
   ['Entscheidungen & Ergebnisse','Bis zu 12 eigenständige Protokolleinträge. Der Grund beschreibt den protokollierten Status, nicht die vollständige Motivation. Keine verknüpfte Ursachenkette.',[]],
   ['Erinnerungen','Bestätigte Erinnerungen · maximal 12 aus der vorhandenen Erinnerungsabfrage.',(data.memories??[]).map(m=>entry(timed(m),m.summary,m.topic??null))],
   ['Interessen & Praxis','Einfluss und Belege sind keine erfundenen Persönlichkeitswerte.',[...Object.entries(data.interests??{}).map(([id,i])=>entry(alphaInterestLabels[id]??i.capability,`${i.influence>0?'+':''}${i.influence} · ${i.evidenceCount} Belege`)),...(data.practice??[]).map(r=>entry('Bestätigte freiwillige Praxis',`${r.recipeId} · ${r.workedMinutes} Min.`))]],
   ['Beziehungen & Kontakte','Einseitige Einschätzung dieser Person; keine gegenseitige Beziehungsaussage.',[]]
  ];
  const make=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n;};
  $('alphaEvidenceDetails').replaceChildren(...groups.map(([title,scope,rows],i)=>{
   const group=make('details','dossier-group');group.open=i===0;group.append(make('summary','',title),make('p','subtext',scope));
   if(i===4){group.append(residentNetwork(data,actor,make));return group;}
   if(i===1){const list=make('div','dossier-records');
    if(!decisions.records.length)list.append(make('p','subtext','Keine Entscheidungsprotokolle im geladenen Ausschnitt.'));
    for(const record of decisions.records){const card=make('article','dossier-record');card.dataset.stage=record.stage;const head=make('div','dossier-record-head');head.append(make('strong','',record.kind),make('span','dossier-record-status',record.status));card.append(head,make('small','subtext',formatSimTime(record.at)),make('p','',record.reason));if(record.code){const technical=make('details','');technical.append(make('summary','subtext','Technischer Nachweis'),make('code','',record.code));card.append(technical);}list.append(card);}
    group.append(list);return group;}

   if(!rows.length)group.append(make('p','subtext','Keine Einträge im geladenen Ausschnitt.'));
   else for(const row of rows){const item=make('div','dossier-item');item.append(make('strong','',row.label),make('div','',row.value));if(row.detail)item.append(make('small','subtext',row.detail));group.append(item);}
   return group;
  }));
  val('alphaEvidenceStatus',`Stand: ${formatSimTime(data.simMinute)} · Weltversion ${data.worldVersion} · manuell aktualisieren`);
 }catch(error){if(requestId===alphaEvidenceRequest)val('alphaEvidenceStatus',actionError(error));}
 finally{if(requestId===alphaEvidenceRequest)$('alphaEvidenceRefresh').disabled=false;}
};
const inventoryRelation={PERSONAL:'Eigenes Eigentum',HOUSEHOLD:'Haushaltseigentum',CUSTODY:'Anvertraut',ORDER:'Bestellung'};
const inventoryLocation={CARRIED:'bei der Person',WITH_OTHER:'bei einer anderen Person',STORAGE:'eingelagert',
 GATE:'am Hoftor',TRANSIT:'unterwegs',ORDERED:'Lieferung ausstehend',DELIVERED:'zur Abholung bereit',PLACED:'aufgestellt'};
$('inspectInventory').onclick=async()=>{
 const person=snapshot?.residents.find(r=>r.id===selected);
 if(!person||!requireToken())return;
 const entries=$('inventoryEntries'),dialog=$('inventoryDialog');
 const requestId=crypto.randomUUID();
 dialog.dataset.request=requestId;
 entries.replaceChildren();
 val('inventoryTitle',`Inventar von ${person.name}`);
 val('inventoryTime','Wird geladen …');
 dialog.showModal();
 try{
  const {inventory}=await request('/api/property/inventory?personId='+encodeURIComponent(person.id));
  if(!dialog.open||dialog.dataset.request!==requestId)return;
  val('inventoryTime',`Stand ${formatSimTime(inventory.simMinute)} Uhr · Simulationsminute ${inventory.simMinute}`);
  for(const entry of inventory.entries){
   const name=({bread:'Brot',apple:'Apfel',vegetables:'Gemüse'})[entry.title]??entry.title;
   const row=document.createElement('li');
   row.textContent=[`${name} × ${entry.quantity}`,inventoryRelation[entry.relation],
    entry.place??inventoryLocation[entry.location]].join(' · ');
   entries.append(row);
  }
  if(!entries.childElementCount)val('inventoryTime','Zu diesem Zeitpunkt ist das Inventar leer.');
 }catch(error){if(dialog.open&&dialog.dataset.request===requestId)val('inventoryTime',actionError(error));}
};
function renderEvents(){
 const sel=$('eventResident');
 if(sel&&snapshot?.residents){
  const key=snapshot.residents.map(r=>`${r.id}:${r.name}`).join('|');
  if(sel.dataset.people!==key){
   const prev=sel.value;
   sel.replaceChildren(new Option('Alle Bewohner',''),...snapshot.residents.map(r=>new Option(r.name,r.id)));
   if(snapshot.residents.some(r=>r.id===prev))sel.value=prev;else eventResident='';
   sel.dataset.people=key;
  }
 }
 renderChronicleFeed({
  box:$('events'),events,snapshot,showRoutine,eventFilter,residentFilter:eventResident,searchQuery:eventSearch,eventFeedInitialized,
  onSelectResident:id=>selectResident(id,true),
  onFocusBuilding:id=>{setCamera({buildingId:id});canvas.scrollIntoView({block:'nearest'});}
 });
}

function pointerToWorld(clientX,clientY){
 const bounds=canvas.getBoundingClientRect();
 if(!lastSceneTransform||!bounds.width||!bounds.height)return null;
 const x=clientX-bounds.left,y=clientY-bounds.top;
 const {base,tx,ty,layout}=lastSceneTransform;
 const tileX=(x-tx)/base,tileY=(y-ty)/base;
 return {x,y,tileX,tileY,inside:tileX>=0&&tileY>=0&&tileX<layout.width&&tileY<layout.height};
}
const residentHit=(x,y)=>hitboxes.findLast(box=>x>=box.left&&x<=box.right&&y>=box.top&&y<=box.bottom);
function pick(clientX,clientY){
 const p=pointerToWorld(clientX,clientY); if(!p||!snapshot||!model)return {p,next:null};
 let next=null;
 const hit=residentHit(p.x,p.y);
 if(hit?.guest){
  next={type:'guest',id:hit.id,text:`${hit.name} (Gast)`,x:p.x,y:p.y,rect:hit.tile?{x:hit.tile.x,y:hit.tile.y,w:1,h:1}:{x:Math.floor(p.tileX),y:Math.floor(p.tileY),w:1,h:1}};
 }else{
  const resident=hit&&snapshot.residents.find(r=>r.id===hit.id);
  if(resident)next={type:'person',id:resident.id,text:resident.name,x:p.x,y:p.y};
 }
 if(!next&&p.inside){
  const building=(model.layout.structures??[]).find(({footprint:f})=>p.tileX>=f.x&&p.tileX<f.x+f.w&&p.tileY>=f.y&&p.tileY<f.y+f.h);
  if(building){
   const stand=snapshot.house?.market?.stands.find(s=>s.id===building.id);
   const f=building.footprint;
   next={type:'building',id:building.id,text:stand?`${building.label} · ${marketStatusLabel(stand.status)}`:building.label,x:p.x,y:p.y,rect:{x:f.x,y:f.y,w:f.w,h:f.h}};
  }
  if(!next){
   const object=(model.layout?.furniture??[]).find(f=>p.tileX>=f.x&&p.tileX<f.x+f.w&&p.tileY>=f.y&&p.tileY<f.y+f.h);
   if(object){const plant=snapshot.gardenPlants?.find(p=>p.id===object.id);const name=plant?`${plant.name} · ${plant.plantedAt===null?'noch nicht gesät':plant.ripe?'erntereif':plant.tendedAt===null?'Pflege erforderlich / ausstehend':Math.floor(plant.progress*100)+' % gewachsen'}`:(object.label??furnitureName(object.kind));next={type:'object',id:object.id??`${object.kind}:${object.x}:${object.y}`,text:name,x:p.x,y:p.y,rect:{x:object.x,y:object.y,w:object.w,h:object.h}};}
  }
  if(!next){
   const room=(model.rooms??[]).find(r=>p.tileX>=r.x&&p.tileX<r.x+r.w&&p.tileY>=r.y&&p.tileY<r.y+r.h);
   if(room)next={type:'room',id:room.id,text:roomShortLabel(room),x:p.x,y:p.y,rect:{x:room.x,y:room.y,w:room.w,h:room.h}};
  }
 }
 return {p,next};
}
function updateHover(clientX,clientY){
 const {p,next}=pick(clientX,clientY);
 canvas.style.cursor=next?'pointer':'grab';
 setText($('cursorTile'),p?.inside?`Kachel ${Math.floor(p.tileX)} / ${Math.floor(p.tileY)}`:'Kachel –');
 const changed=JSON.stringify(next)!==JSON.stringify(hoverLabel); hoverLabel=next; if(changed)requestRender();
}
function furnitureName(kind){
 return ({desk:'Schreibtisch',diningtable:'Esstisch',counter:'Küchenzeile',fridge:'Kühlschrank',sofa:'Sofa',coffeetable:'Couchtisch',bed:'Bett',bookshelf:'Bücherregal',shelf:'Regal',workbench:'Werkbank',toolrack:'Werkzeugwand',washer:'Waschmaschine',dryer:'Trockner',bathtub:'Badewanne',shower:'Dusche',toilet:'Toilette',vanity:'Waschbecken',armchair:'Sessel',well:'Brunnen',gardenbed:'Beet',tank:'Wassertank',basin:'Waschbecken',bench:'Bank',coatrack:'Garderobe',media:'Medienmöbel',pantrycabinet:'Vorratsschrank',plant:'Pflanze',rug:'Teppich',stools:'Hocker',tree:'Baum',wardrobe:'Kleiderschrank'})[kind]??kind;
}

const euros=new Intl.NumberFormat('de-DE',{style:'currency',currency:'EUR'});
function renderConstruction(world){
 const {entry,project}=displayedConstruction(world);
 const construction=world.house?.construction;
 const civicGreen=world?.civicGreen;
 const civic=construction?.civicDesignOptions??[];
 const availableCivic=civic.filter(option=>option.eligibleParcels>0);
 const civicStatus=$('cityCivicStatus');
 if(civicStatus)civicStatus.textContent=(civicGreen?.beds?.length?
  `${civicGreen.beds.length} wirklich gepflanzte öffentliche Beete · ${civicGreen.beds.filter(b=>b.stage==='NEEDS_CARE').length} pflegebedürftig. `:'')+(availableCivic.length?
  `Baubare Varianten auf registrierten Parkgrundstücken: ${availableCivic.map(option=>`${option.label} (${option.eligibleParcels} mögliche Grundstücke, ${option.materials.planks} Bretter, ${option.workMinutes} Arbeitsminuten)`).join(' · ')}. Vorschlag, Zustimmung und Materialbeschaffung erfolgen erst durch die Bewohner.`:
  'Noch kein geeignetes, freies Parkgrundstück in einem bebauten Viertel. Stadtatelier-Entwürfe allein vergeben weder Rechte noch Bauaufträge.');
 const name=id=>world.residents.find(p=>p.id===id)?.name??id;
 const detail=$('constructionDetail'),focus=$('constructionFocus');
 detail.hidden=!entry;
 focus.hidden=!entry?.site||['REJECTED','CANCELLED'].includes(entry.status);
 const need=construction?.needs?.find(need=>need.blueprintId===entry?.blueprintId)??(!entry?construction?.needs?.[0]:null);
 $('constructionNeed').hidden=!need;
 val('constructionNeed',need?.label??'');
 const buildings=construction?.structures??[];
 $('settlementBuildings').hidden=!buildings.length;
 const buildingList=$('settlementBuildingList');
 const buildingKey=JSON.stringify(buildings);
 if(buildingList.dataset.buildings!==buildingKey){
 buildingList.dataset.buildings=buildingKey;
 buildingList.replaceChildren(...buildings.map(building=>{
  const row=document.createElement('li'),button=document.createElement('button'),description=document.createElement('small');
  button.type='button';
  button.textContent=building.label;
  button.dataset.buildingId=building.id;
  button.setAttribute('aria-pressed',String(focusedBuildingId===building.id));
  const dailyOffers=(building.services??[]).reduce((n,service)=>n+(service.dailyOffers??0),0);
  const retail=building.services?.some(service=>service.kind==='FOOD_RETAIL');
  description.textContent=retail?'Lager · Verkauf von Lebensmitteln':
   dailyOffers?`Gemeinschaftslager · +${dailyOffers} Auftrag pro Tag`:'Gemeinschaftslager';
  row.append(button,description);
  return row;
 }));
 }
 if(!entry){
  $('constructionTitle').textContent='Bauvorhaben';
  delete $('construction').dataset.phase;
  const supply=world.house?.construction?.procurement;
  const status={
   PENDING:`Baustoffsuche zur Abstimmung · ${supply?.votes} von ${supply?.electorate} Ja-Stimmen`,
   APPROVED:'Die Gemeinschaft hat der Baustoffsuche zugestimmt.',
   SEARCHING:'Ein Bewohner sucht einen Baustofflieferanten.',
   QUOTED:'Ein Angebot für Bretter liegt vor.',
   DECLINED:'Der angefragte Baustofflieferant hat abgelehnt.',
   UNAVAILABLE:'Der angefragte Baustofflieferant war nicht erreichbar.',
   REJECTED:'Die Gemeinschaft hat die Baustoffsuche abgelehnt.'
  }[supply?.status];
  val('constructionStatus',status??'Die Bewohner wägen Platzbedarf und verfügbare Mittel ab.');
  return;
 }
 const approved=Object.values(entry.votes??{}).filter(v=>v==='YES').length;
 const stage={
  PENDING:`Vorschlag von ${name(entry.proposerId)} · ${approved} von ${entry.electorate?.length??0} Ja-Stimmen`,
  APPROVED:'Genehmigt · Bestellung wird geprüft',
  REJECTED:'Vorschlag abgelehnt',
  ORDERED:`Bretter bestellt · Lieferung ab ${formatSimTime(project?.deliverAt)}`,
  MATERIALS_READY:'Baumaterial am Hof · wartet auf Freiwillige',
  ASSIGNED:`${name(project?.workerId)} ist auf dem Weg zum Bauplatz`,
  WORKING:`${name(project?.workerId)} arbeitet am Bauplatz`,
  PAUSED:`Pausiert wegen ${constructionPauseLabel(project?.pauseReason)} · wartet auf Freiwillige`,
  COMPLETED:`Fertiggestellt · ${formatSimTime(project?.completedAt)}`,
  CANCELLED:'Bauvorhaben beendet'
 }[entry.status];
 $('constructionTitle').textContent=entry.label;
 $('construction').dataset.phase=entry.status;
 val('constructionStatus',entry.parcelLabel?`${stage} · ${entry.parcelLabel}`:stage);
 const required=entry.materials.planks,ordered=project?.orderedAt!==null&&project?.orderedAt!==undefined;
 const available=project?.deliveredAt!=null&&project.status!=='COMPLETED'?required:0;
 val('constructionMaterials',entry.status==='COMPLETED'?`${required} Bretter verbaut · ${euros.format(entry.costCents/100)} bezahlt`:
  `${available} / ${required} Bretter vor Ort · ${euros.format(entry.costCents/100)}${ordered?(project.deliveredAt==null?' reserviert':' bezahlt'):''}`);
 const worked=project?.workMinutes??0;
 val('constructionWork',`${worked} / ${entry.requiredWorkMinutes} Arbeitsminuten`);
 $('constructionProgress').max=entry.requiredWorkMinutes;
 $('constructionProgress').value=worked;
 $('constructionCrew').replaceChildren(...Object.entries(project?.crew??{}).map(([id,minutes])=>{
  const member=document.createElement('li');
  member.textContent=`${name(id)} · ${minutes} Min`;
  return member;
 }));
}
const marketStatusLabel=status=>({OPEN:'Geöffnet',APPROACHING:'Verkaufskraft unterwegs',CLOSED:'Derzeit ohne Verkaufskraft',EMPTY:'Wartet auf Waren'})[status];
const marketStaffingLabel=status=>({SHIFT_ASSIGNED:'Eine Schicht wurde bereits übernommen',NO_STOCK:'Noch keine Ware für den Verkauf',
 NO_BUYER_READY:'Derzeit kein geeigneter Kaufinteressent',VOLUNTEER_POSSIBLE:'Eine freiwillige Verkaufsschicht ist möglich',
 NO_WILLING_SELLER:'Keine geeignete Person möchte gerade verkaufen',ACTIVE_ROUTE_OR_TASK:'Mögliche Verkaufskräfte sind auf anderen Wegen oder in Aufgaben gebunden',
 REST_OR_RECOVERY:'Mögliche Verkaufskräfte brauchen Ruhe',PERSONAL_NEED:'Mögliche Verkaufskräfte müssen eigene Bedürfnisse versorgen',
 NO_ACCESS:'Der Verkaufsplatz ist derzeit nicht erreichbar',INSUFFICIENT_ENCOUNTER_TIME:'Für Anreise und Übergabe reicht die verbleibende Zeit nicht',
 LOW_WILLINGNESS:'Aktuell fehlt die persönliche Verkaufsbereitschaft',NO_AVAILABLE_SELLER:'Keine verfügbare Verkaufskraft'})[status]??'Noch keine eindeutige Verkaufsgelegenheit';
function renderLocalMarket(world){
 const market=world.house?.market,section=$('localMarket');
 section.hidden=!market?.stands.length;
 if(section.hidden)return;
 const name=id=>world.residents.find(resident=>resident.id===id)?.name.split(' ')[0]??id;
 const marketStands=$('marketStands'),sales=$('marketSales');
 const key=JSON.stringify([market.stands,market.pricesCents,market.recentSales.slice(-3)]);
 if(marketStands.dataset.market===key)return;
 marketStands.dataset.market=key;
 const expanded=new Set([...marketStands.querySelectorAll('details[open]')].map(detail=>detail.dataset.stand));
 const focused=document.activeElement?.closest('#marketStands details')?.dataset.stand;
 marketStands.replaceChildren(...market.stands.map(stand=>{
  const row=document.createElement('div'),title=document.createElement('strong'),stock=document.createElement('span');
  row.className='market-stand';
  row.dataset.marketStatus=stand.status;
  const openUntil=stand.status==='OPEN'&&stand.shiftEndsAt!=null?` bis ${formatSimTime(stand.shiftEndsAt,{includeDay:false})}`:'';
  title.textContent=[stand.parcelLabel,`${marketStatusLabel(stand.status)}${openUntil}`,stand.staffId&&name(stand.staffId)].filter(Boolean).join(' · ');
  stock.textContent=`${stand.stock.bread} Brote à ${euros.format(market.pricesCents.bread/100)} · ${stand.stock.apple} Äpfel à ${euros.format(market.pricesCents.apple/100)}`;
  const detail=document.createElement('details'),summary=document.createElement('summary'),proof=document.createElement('p');
  detail.className='market-proof';detail.dataset.stand=stand.id;detail.open=expanded.has(stand.id);
  summary.textContent='Bestand und Schichtnachweis';
  const shift=stand.staffId?`${name(stand.staffId)} · angenommen ${formatSimTime(stand.acceptedAt)}`:'Keine aktive Schicht';
  const arrival=stand.openedAt==null?'Noch keine bestätigte Öffnung':`Geöffnet seit ${formatSimTime(stand.openedAt)}`;
  const shiftEnd=stand.shiftEndsAt==null?'':stand.openedAt==null?
   ` · Ankunftsfrist ${formatSimTime(stand.shiftEndsAt)}`:` · Schichtende ${formatSimTime(stand.shiftEndsAt)}`;
  const receipt=stand.lastSale?`${stand.lastSale.id} · ${formatSimTime(stand.lastSale.minute)} · ${name(stand.lastSale.buyerId)}`:
   'Noch kein bestätigter Verkauf';
  proof.textContent=`${shift} · ${arrival}${shiftEnd}. Wareneingang: ${stand.received.bread} Brote, ${stand.received.apple} Äpfel. Verkauft: ${stand.sold.bread} Brote, ${stand.sold.apple} Äpfel. Letzte Buchung: ${receipt}.`;
  row.append(title,stock);
  detail.append(summary,proof);
  if(stand.employmentOffer||stand.employment){
   const work=document.createElement('p'),o=stand.employmentOffer,e=stand.employment;
   work.className='market-demand';
   const label={READY:'Freie genehmigte Schicht',USED:'Tagesstelle bereits angenommen',SHIFT_ACTIVE:'Schicht besetzt',EMPTY:'Keine Ware',INSUFFICIENT_FUNDS:'Lohn nicht finanzierbar'};
   work.textContent=[o?`${label[o.status]??o.status} · ${euros.format(o.wageCentsPerMinute*60/100)}/Sim-Stunde · maximal ${o.maxMinutes} Min.`:null,
    e?`${{ACTIVE:'Arbeitsvertrag aktiv',ENDED:'Arbeitsvertrag beendet',EXPIRED_AWAITING_CLOSE:'Schicht abgelaufen'}[e.status]} · ${e.paidMinutes} bestätigte Arbeitsminuten · Lohnreserve ${euros.format(e.reservedCents/100)}`:null].filter(Boolean).join(' · ');
   detail.append(work);
  }
  if(stand.demand){
   const demand=document.createElement('p');demand.className='market-demand';
   demand.textContent=`Kaufchance: ${stand.demand.reason}. Zahlungsfähig: ${stand.demand.fundedResidents} · mit Kaufbedarf: ${stand.demand.hungryFundedResidents}${stand.demand.reachableBuyers==null?'':` · aktuell erreichbare Käufer: ${stand.demand.reachableBuyers}`}.`;
   detail.append(demand);
   if(stand.demand.staffing&&stand.status!=='OPEN'){
    const staffing=document.createElement('p');staffing.className='market-demand';
    staffing.textContent=`Verkaufskraft: ${marketStaffingLabel(stand.demand.staffing.status)} · mögliche Helfer: ${stand.demand.staffing.possibleStaff} · freiwillig interessiert: ${stand.demand.staffing.willingStaff}.`;
    detail.append(staffing);
   }
  }
  row.append(detail);
  return row;
 }));
 if(focused)[...marketStands.querySelectorAll('details')].find(detail=>detail.dataset.stand===focused)?.querySelector('summary')?.focus({preventScroll:true});
 sales.replaceChildren(...market.recentSales.slice(-3).reverse().map(sale=>{
  const row=document.createElement('li');
  row.textContent=`${formatSimTime(sale.minute,{includeDay:false})} · ${name(sale.buyerId)} kauft ${sale.food==='bread'?'Brot':'einen Apfel'} bei ${name(sale.sellerId)}`;
  return row;
 }));
}
$('constructionFocus').addEventListener('click',()=>setCamera({site:!constructionFocus}));
$('settlementBuildingList').addEventListener('click',event=>{
 const button=event.target.closest('button[data-building-id]');
 if(!button)return;
 setCamera({buildingId:focusedBuildingId===button.dataset.buildingId?null:button.dataset.buildingId});
});

const supplyBlockerLabels={BED:'freies Bett',WATER_CAPACITY:'Quellkapazität',MARKET_CAPACITY:'Marktangebot',MEALS:'Mahlzeiten und Küchenvorrat',
 MARKET_ARRIVALS:'Marktlieferungen',URGENT_HUNGER:'akuter Hunger',WATER_IN_HOUSE:'Wasserreserve im Haus',SANITATION:'WC und Dusche',
 CASH_RESERVE:'Einkaufsreserve',RECURRING_INCOME:'bezahlte Folgeaufträge'};
function renderSettlement(world){
 const capacity=world.settlementCapacity,project=world.waterCatchment;
 $('settlement').hidden=!capacity;
 if(!capacity)return;
 const {utilityWater,food}=capacity;
 const basket=food?.minimumDailyBasket;
 val('settlementCapacity',`Brauchwasser pro Tag · ca. ${utilityWater.dailyDemand} Bedarf, bis zu ${utilityWater.renewableLimit} aus der Quelle.`+
  (basket?` Günstigster rechnerischer Nahrungskorb ${euros.format(basket.cents/100)}.`:''));
 const evidence=capacity.oneMoreResident.evidence;
 const open=evidence?.blockers.map(code=>supplyBlockerLabels[code]).join(', ');
 const readiness=!evidence?'Versorgungsdaten fehlen.':evidence.phase==='MEASURING'?
  'Messung läuft · '+evidence.waterCycles+' von 2 Nachfüllungen erfasst.':open?
   'Noch offen · '+open+'.':'Zwei Versorgungstage und eine zusätzliche Tagesreserve sind belegt.';
 val('settlementAdmission',capacity.oneMoreResident.admissionPath.status==='OCCUPIED'?
  'Die vorhandenen Wohnplätze sind belegt.':'Versorgung bei Zuzug · '+readiness);
 const cottage=world.cottage;
 const government=world.governance;
 $('governanceStatus').hidden=!government;
 if(government){
  const name=world.residents.find(r=>r.id===government.leaderId)?.name??government.leaderId;
  const priority={SUPPLY:'Vorräte und Wasserreserven',BUILD:'Arbeitsplätze und Bau',COMMUNITY:'Markt und Wohnraum'}[government.style];
  const election=government.election;
  val('governanceStatus',`${government.mandate==='ELECTED'?'Gewählte Leitung':'Gründungsleitung'} · ${name}. Schwerpunkt ${priority}. `+
   (election?`Wahl läuft · ${election.voted.length} von ${election.electorate.length} Stimmen.`:
    `Nächste Wahl ${formatSimTime(government.nextElectionAt)}.`));
 }
 const cottageResident=world.residents.find(r=>r.id===cottage?.residentId);
 $('cottageStatus').hidden=!cottage;
 val('cottageStatus',cottageResident?`Haushalt von ${cottageResident.name} · ${euros.format(cottage.balanceCents/100)} · ${cottage.stock.bread} Brot, ${cottage.stock.apple} Äpfel · ${cottage.water} Einheiten Brauchwasser.`:
  cottage?`Das kleine Wohnhaus ist fertig. Der eigene Tank enthält ${cottage.water} Einheiten Brauchwasser.`:'');
 renderResidencyProspects(world);
 const labels={AVAILABLE:`Regenwasserzulauf für ${euros.format((project?.priceCents??0)/100)} zur Abstimmung stellen.`,
  REJECTED:'Der Vorschlag wurde abgelehnt.',PENDING:'Regenwasserzulauf zur Abstimmung.',APPROVED:'Zulauf genehmigt. Bestellung steht an.',
  NEEDS_FUNDS:`Für Bestellung und Rücklage werden ${euros.format(((project?.priceCents??0)+(project?.reserveCents??0))/100)} benötigt.`,
  ORDERED:`Bauteil unterwegs · frühestens ${formatSimTime(project?.deliverAt)}.`,
  WORKING:`Montage am Brunnen · ${project?.workedMinutes} von ${project?.workMinutes} bestätigten Minuten.`,
  INSTALLED:'Regenwasserzulauf in Betrieb.'};
 const proposal=project?.proposal;
 const propose=project&&['AVAILABLE','REJECTED'].includes(project.state);
 const voting=project?.state==='PENDING';
 const actors=propose?world.residents.filter(r=>!government||r.id===government.leaderId):
  voting?world.residents.filter(r=>proposal.electorate.includes(r.id)&&!proposal.votes[r.id]):[];
 val('catchmentStatus',voting?`${labels.PENDING} Es fehlen ${actors.length} Ja-Stimmen.`:labels[project?.state]??'');
 $('catchmentActions').hidden=actors.length===0;
 $('catchmentPropose').hidden=!propose;
 $('catchmentYes').hidden=!voting;
 $('catchmentNo').hidden=!voting;
 const select=$('catchmentActor');
 if(actors.map(r=>r.id).join(',')!==[...select.options].map(o=>o.value).join(',')){
  const previous=select.value;
  select.replaceChildren(...actors.map(r=>new Option(r.name,r.id)));
  if(actors.some(r=>r.id===previous))select.value=previous;
 }
}

function renderResidencyProspects(world){
 const candidates=world.residencyProspects??[];
 const labels={ASKED:'überlegt, ob ein Zusammenleben infrage kommt',INTERESTED:'zeigt Interesse. Die Gemeinschaft stimmt ab',DECLINED:'möchte derzeit nicht einziehen',SUPPORTED:'hat die Zustimmung der Gemeinschaft',REJECTED:'hat keine Zustimmung erhalten'};
 const {availableRooms,occupiedRooms}=world.settlementCapacity.oneMoreResident.admissionPath;
 const offers=world.housingOffers??[],active=offers.filter(o=>o.status==='HELD'&&o.expiresAt>world.simMinute);
 const current=active.at(-1),last=offers.at(-1),occupied=occupiedRooms.at(-1);
 const latest=candidates.find(p=>p.id===current?.prospectId)??candidates.at(-1);
 const resident=world.residents.find(r=>r.id===occupied?.residentId);
 const currentEvidence=(world.admissionVoteEvidence??[]).find(item=>item.prospectId===latest?.id);
 const pendingConcerns=(currentEvidence?.voters??[]).filter(v=>v.castVote===null&&v.vote==='NO');
 const concernText=pendingConcerns.length?` Noch skeptisch: ${pendingConcerns.map(v=>`${world.residents.find(r=>r.id===v.actorId)?.name??v.actorId} (eigene Treffen: ${v.evidence.directVisitIds.length})`).join(', ')}.`:'';
 val('prospectOverview',resident&&latest?.contactId===resident.id?`${resident.name} wohnt jetzt hier.`:latest?`${latest.name} ${labels[latest.status]}. `+
   `${Object.keys(latest.votes??{}).length}/${latest.electorate.length} Stimmen.${concernText}`:'Noch keine Zuzugsgespräche nach bestätigten Begegnungen.');
 const visited=(world.externalVisitors??[]).filter(v=>availableRooms.length&&v.answer==='ACCEPTED'&&v.metAt!==null&&
   world.simMinute-v.metAt<=1440&&!candidates.some(p=>p.visitId===v.id||p.contactId===v.contactId&&
       (!['DECLINED','REJECTED'].includes(p.status)||world.simMinute-(p.respondedAt??p.openedAt)<1440)));
 const updateSelect=(id,items)=>{
  const select=$(id),key=items.map(item=>item.value).join('|');
  if(select.dataset.key===key)return;
  const prev=select.value;
  select.replaceChildren(...items.map(item=>new Option(item.label,item.value)));
  if(items.some(item=>item.value===prev))select.value=prev;
  select.dataset.key=key;
 };
 updateSelect('prospectVisit',visited.map(v=>({value:v.id,label:`${v.name} · Treffen bestätigt`})));
 $('prospectOpen').disabled=!visited.length;
 updateSelect('prospectSelect',candidates.filter(p=>p.status==='INTERESTED').map(p=>({value:p.id,label:p.name})));
 const prospect=candidates.find(p=>p.id===$('prospectSelect').value);
 const actors=(world.residents??[]).filter(r=>prospect?.electorate.includes(r.id)&&!prospect.votes[r.id]);
 updateSelect('prospectVoter',actors.map(r=>({value:r.id,label:r.name})));
 $('prospectYes').disabled=$('prospectNo').disabled=!actors.length;
 const endLabels={RELEASED:'Das Zimmerangebot wurde zurückgenommen.',DECLINED:'Der Außenkontakt hat das Zimmerangebot abgelehnt.',
  HELD:'Das Zimmerangebot ist abgelaufen.'};
 val('housingOverview',current?`Das Angebot für ${latest.name} gilt bis ${formatSimTime(current.expiresAt)}.`:
   occupied&&last?.status==='OCCUPIED'?`Zimmer und Bett sind seit ${formatSimTime(occupied.admittedAt)} zugeteilt.`:
   endLabels[last?.status]??'Noch kein Zimmerangebot.');
 updateSelect('housingProspect',candidates.filter(p=>p.status==='SUPPORTED'&&!active.some(o=>o.prospectId===p.id)).map(p=>({value:p.id,label:p.name})));
 $('housingOffer').disabled=!$('housingProspect').options.length||!availableRooms.length;
 $('housingRelease').disabled=!current;

}
$('prospectOpen').addEventListener('click',async()=>{
 if(!snapshot||!requireToken())return;
 const visit=snapshot.externalVisitors?.find(v=>v.id===$('prospectVisit').value);
 if(!visit)return;
 try{
  await request('/api/residency/prospects','POST',{actorId:visit.inviterId,visitId:visit.id,
    expectedVersion:snapshot.version,idempotencyKey:`prospect-open-${crypto.randomUUID()}`});
  await poll();
 }catch(e){notice('prospectError',actionError(e));}
});
for(const vote of ['YES','NO'])$('prospect'+(vote==='YES'?'Yes':'No')).addEventListener('click',async()=>{
 if(!snapshot||!requireToken())return;
 try{
  await request('/api/residency/vote','POST',{actorId:$('prospectVoter').value,
    prospectId:$('prospectSelect').value,vote,expectedVersion:snapshot.version,
    idempotencyKey:`prospect-vote-${crypto.randomUUID()}`});
  await poll();
 }catch(e){notice('prospectError',actionError(e));}
});

$('housingOffer').addEventListener('click',async()=>{
 if(!snapshot||!requireToken())return;
 const prospect=snapshot.residencyProspects?.find(p=>p.id===$('housingProspect').value);
 const room=snapshot.settlementCapacity.oneMoreResident.admissionPath.availableRooms[0];
 if(!prospect||!room)return;
 try{
  await request('/api/residency/room-offers','POST',{actorId:prospect.sponsorId,prospectId:prospect.id,
   buildingId:room.buildingId,roomId:room.roomId,expectedVersion:snapshot.version,idempotencyKey:`housing-offer-${crypto.randomUUID()}`});
  await poll();
 }catch(e){notice('prospectError',actionError(e));}
});
$('housingRelease').addEventListener('click',async()=>{
 if(!snapshot||!requireToken())return;
 const offer=(snapshot.housingOffers??[]).find(o=>o.status==='HELD'&&o.expiresAt>snapshot.simMinute);
 if(!offer)return;
 try{
  await request('/api/residency/room-release','POST',{actorId:offer.offeredBy,offerId:offer.id,
   expectedVersion:snapshot.version,idempotencyKey:`housing-offer-${crypto.randomUUID()}`});
  await poll();
 }catch(e){notice('prospectError',actionError(e));}
});

$('catchmentActions').addEventListener('submit',async event=>{
 event.preventDefault();
 const decision=event.submitter?.value;
 if(!decision||!snapshot||!requireToken())return;
 const message=$('catchmentError');
 const buttons=[...event.currentTarget.querySelectorAll('button')];
 buttons.forEach(button=>{button.disabled=true;});
 message.hidden=true;
 try{
  await request('/api/settlement/water-catchment','POST',{
   actorId:$('catchmentActor').value,expectedVersion:snapshot.version,
   idempotencyKey:`water-project-${crypto.randomUUID()}`,decision,proposalId:snapshot.waterCatchment?.proposal?.id});
  await poll();
 }catch(error){
  message.textContent=error.message==='STALE_VERSION'?'Die Welt ist weitergelaufen. Bitte erneut abstimmen oder vorschlagen.':error.message;
  message.hidden=false;
 }finally{buttons.forEach(button=>{button.disabled=false;});}
});

function drawFurnishings(base,tx,ty){
 const design=snapshot.furnishings;
 if(!design)return;
 drawPlacedFurnishings(ctx,design,{base,tx,ty});
 // Room focus is a camera operation, not a placement mode.
 if(designCamera&&!clock?.observationOnly&&!publicObserver&&$('furnishingShowSpots').checked){
  const room=design.rooms.find(r=>r.id===$('furnishingRoom').value);
  const selected=$('furnishingSpot').value;
  const available=new Set(Array.from($('furnishingSpot').options).map(o=>o.value));
  const allSpots=[...(room?.spots??[]),...Object.values(room?.spotsByFootprint??{}).flat()];
  const shown=new Set();
  for(const spot of allSpots){
   const key=`${spot.x},${spot.y}`;if(!available.has(key)||shown.has(key))continue;shown.add(key);
   const active=selected===`${spot.x},${spot.y}`;
   ctx.save();ctx.strokeStyle=active?'#f7d995':'rgba(248,217,149,.65)';ctx.lineWidth=active?2:1;
   ctx.beginPath();ctx.arc(tx+(spot.x+.5)*base,ty+(spot.y+.5)*base,Math.max(2,base*.18),0,Math.PI*2);ctx.stroke();ctx.restore();
  }
 }

}
const designSelect=(id,rows,placeholder)=>{
 const el=$(id),old=el.value;
 const options=rows.length?rows:[['',placeholder]];
 const key=JSON.stringify(options);
 if(el.dataset.options!==key){
  el.dataset.options=key;
  el.replaceChildren(...options.map(([value,label])=>new Option(label,value)));
  if(options.some(([value])=>value===old))el.value=old;
 }
};
const designMoney=cents=>euros.format(cents/100);
const designStage={ORDERED:'bestellt',DELIVERED:'am Hof abholbereit',CARRIED:'unterwegs zum Platz',PLACED:'aufgestellt'};
const designVoteStatus={PENDING:'in Abstimmung',APPROVED:'einstimmig genehmigt',REJECTED:'abgelehnt'};
function renderFurnishings(world){
 const d=world?.furnishings;
 $('furnishingPanel').hidden=!d||publicObserver;
 $('furnishingShop').hidden=!!clock?.observationOnly;
 $('furnishingObservation').hidden=!clock?.observationOnly;
 $('furnishingGovernance').hidden=!!clock?.observationOnly;
 if(!d)return;
 const name=id=>world.people.find(p=>p.id===id)?.name??id;
 const roomName=id=>d.rooms.find(r=>r.id===id)?.label??id;
 const productName=id=>d.products.find(p=>p.id===id)?.label??id;
 // The observer sees actual installed possessions, not predicted style labels.
 const collections=d.rooms.filter(r=>r.scope==='PRIVATE').map(room=>{
  const placed=d.orders.filter(o=>o.roomId===room.id&&o.status==='PLACED');
  const row=document.createElement('p');
  row.textContent=`${room.label} · ${placed.length} ${placed.length===1?'Gegenstand':'Gegenstände'}: ${placed.length?placed.map(o=>productName(o.productId)).join(', '):'Noch keine eigene Einrichtung gekauft.'}`;
  return row;
 });
 const useLabels={RELAX:'Entspannen',NAP:'Nickerchen',TRAIN:'Training'};
 for(const o of d.orders.filter(o=>o.use||o.lastUse||o.lastRepair||o.condition!==undefined)){const row=document.createElement('p'),u=o.use,l=o.lastRepair&&(!o.lastUse||o.lastRepair.at>=o.lastUse.at)?o.lastRepair:o.lastUse,repair=u?!!u.repairHammerId:l===o.lastRepair&&!!l;const activity=u?(u.startedAt===null?'reserviert / unterwegs':`${u.minutes}/${repair?6:o.capability.duration} Min.`):l?`${l.minutes} Min. · ${{COMPLETED:'abgeschlossen',INTERRUPTED:'unterbrochen',CANCELLED:'abgebrochen'}[l.outcome]}`:'noch keine Nutzung';row.textContent=`${name(o.actorId)} · ${productName(o.productId)} · ${repair?'Wartung':useLabels[o.capability?.kind]??'Nutzung'} · ${activity}${o.condition!==undefined?` · Zustand ${o.condition}/${o.maxCondition}${o.condition===0?' (defekt)':o.condition<=60?' (Wartungsbedarf)':''}`:''}`;collections.push(row);}
 const collectionEl=$('furnishingRoomCollections');
 const collectionKey=JSON.stringify(collections.map(row=>row.textContent));
 if(collectionEl.dataset.content!==collectionKey){collectionEl.replaceChildren(...collections);collectionEl.dataset.content=collectionKey;}

 const merchantName=id=>d.merchants.find(m=>m.id===id)?.name??id;
 designSelect('furnishingActor',world.people.map(p=>[p.id,p.name]),'Keine Bewohner');
 const actorId=$('furnishingActor').value;
 const eligibleRooms=d.rooms.filter(r=>r.ownerId===actorId||r.scope==='SHARED'||
  r.scope==='PUBLIC'&&d.architect?.personId===actorId);
 designSelect('furnishingRoom',eligibleRooms.map(r=>[r.id,r.label]),'Kein Raum verfügbar');
 const room=eligibleRooms.find(r=>r.id===$('furnishingRoom').value);
 const styles=d.styles??[];
 const styleEl=$('furnishingStyle'),styleKey=JSON.stringify(styles);
 if(styleEl.dataset.styles!==styleKey){const selected=styleEl.value;styleEl.replaceChildren(new Option('Urban / Modern','urban'),new Option('Alle Stile',''),...styles.map(s=>new Option(s.label,s.id)));styleEl.value=[...styleEl.options].some(o=>o.value===selected)?selected:'urban';styleEl.dataset.styles=styleKey;}
 designSelect('furnishingCategory',[['','Alle Artikel'],...(d.categories??[]).map(c=>[c.id,c.label])],'Alle Artikel');
 const category=$('furnishingCategory').value,style=styleEl.value;
 const filtered=d.products.filter(p=>(!category||p.category===category)&&(!style||p.style===style||style==='urban'&&styles.some(s=>s.id===p.style&&s.collection==='urban')));
 designSelect('furnishingProduct',filtered.map(p=>[p.id,`${p.label} · ${designMoney(p.priceCents)} · ${p.stock} verfügbar · ${merchantName(p.merchantId)}`]),'Kein Sortiment');
 const product=d.products.find(p=>p.id===$('furnishingProduct').value);
 const footprint=product?.footprint??{w:1,h:1};
 const productSpots=footprint.w===1&&footprint.h===1?room?.spots:room?.spotsByFootprint?.[`${footprint.w}x${footprint.h}`];
 designSelect('furnishingSpot',(productSpots??[]).map(p=>[`${p.x},${p.y}`,`Kachel ${p.x} / ${p.y}`]),'Kein freier Platz');
 const art=$('furnishingPreview'),artCtx=art.getContext('2d');artCtx.clearRect(0,0,art.width,art.height);
 if(product){artCtx.save();const unit=64/Math.max(footprint.w,footprint.h);artCtx.translate(8+(64-unit*footprint.w)/2,8+(64-unit*footprint.h)/2);artCtx.scale(unit*footprint.w,unit*footprint.h);drawPurchasedFurnishing(artCtx,product);artCtx.restore();}
 val('furnishingPreviewLabel',product?`${product.label} · ${designMoney(product.priceCents)} · ${product.stock} verfügbar · ${footprint.w} × ${footprint.h} Kacheln${product.blocking?" · benötigt freien Zugang":""}${product.affordanceActive?" · nutzbar nach Aufstellung":""}`:'Kein Artikel gewählt');
 const privateRoom=room?.scope==='PRIVATE';
 const hasOrder=d.orders.some(o=>o.actorId===actorId&&o.status!=='PLACED');
 val('furnishingMerchants',d.merchants.map(m=>`${m.name} · Lieferung in ${m.deliveryMinutes} Min.`).join(' / '));
 val('furnishingFunds',privateRoom?`Für private Einkäufe verfügbar: ${designMoney(d.budgets[actorId]??0)}.
  Vor dem ersten Marktstand darf die Figur einen Teil ihrer heute tatsächlich verdienten Aufträge für Einrichtung nutzen. Die Grundversorgung hat Vorrang.`:
  'Die Gemeinschaft stimmt über diesen Gegenstand und seinen Standort ab. Erst danach kann aus der Gemeinschaftskasse bestellt werden.');
 val('furnishingAction',privateRoom?'Privat bestellen':'Gestaltung vorschlagen');
 $('furnishingAction').disabled=designBusy||!product||!room||!$('furnishingSpot').value||
  (privateRoom&&(hasOrder||product.stock<1||d.budgets[actorId]<product.priceCents));
 $('furnishingFocus').disabled=!room;
 const work=[...d.orders.filter(o=>o.status!=='PLACED'),...d.orders.filter(o=>o.status==='PLACED').slice(-3).reverse()];
 val('furnishingObservation',work.length?work.map(o=>`${name(o.actorId)} · ${productName(o.productId)} · ${designStage[o.status]}`).join(' / '):'Noch keine Bestellungen. Im Beobachtungsmodus entscheidest du nicht für die Bewohner.');
 val('furnishingWork',work.length?work.map(o=>`${name(o.actorId)} · ${productName(o.productId)} · ${designStage[o.status]}`).join(' / '):
  'Lieferungen kommen zum Hofdepot. Die bestellende Figur holt sie dort ab und gestaltet den Raum vor Ort.');
 const owned=d.orders.filter(o=>o.actorId===actorId&&o.status==='PLACED'&&
  d.rooms.some(r=>r.id===o.roomId&&r.ownerId===actorId));
 $('furnishingRelocation').hidden=owned.length===0;
 designSelect('furnishingOwned',owned.map(o=>[o.id,`${productName(o.productId)} · ${o.tile.x} / ${o.tile.y}`]),'Keine eigenen Gegenstände');
 const moving=owned.find(o=>o.id===$('furnishingOwned').value);
 const moveSpots=moving?.moveSpots??[];
 designSelect('furnishingDestination',moveSpots.map(p=>[`${p.x},${p.y}`,`Kachel ${p.x} / ${p.y}`]),'Kein Nachbarplatz frei');
 const actor=world.residents.find(r=>r.id===actorId);
 const actorSpot=actor?.localTile?`${actor.localTile.x},${actor.localTile.y}`:'';
 $('furnishingMove').disabled=designBusy||!$('furnishingDestination').value||!actorSpot||!!actor.localGoal;
 const access=moving?.blocking?(moving.moveAccess?.[$('furnishingDestination').value]??[]):[];
 const atMove=moving?.blocking?access.some(p=>`${p.x},${p.y}`===actorSpot):actorSpot===$('furnishingDestination').value;
 val('furnishingMove',atMove?'Jetzt umstellen':'Zum Platz gehen');
 val('furnishingArchitect',d.architect?`Stadtarchitektur: ${name(d.architect.personId)}`:
  d.candidateId?`${name(d.candidateId)} kann für die Stadtarchitektur kandidieren.`:
  'Stadtarchitektur: Mindestens drei ausgeführte Gestaltungen aus zwei Sortimentsbereichen eröffnen eine Kandidatur.');
 const ordered=[...d.proposals].reverse();
 designSelect('furnishingProposal',ordered.map(p=>[p.id,`${p.productId?
  `${productName(p.productId)} · ${roomName(p.roomId)} · ${p.tile.x} / ${p.tile.y}`:`Stadtarchitektur · ${name(p.actorId)}`} · ${designVoteStatus[p.status]}`]),
  'Keine Vorhaben zur Abstimmung');
 const plan=ordered.find(p=>p.id===$('furnishingProposal').value);
 const canVote=plan?.status==='PENDING'&&plan.electorate.includes(actorId)&&!plan.votes[actorId];
 $('furnishingYes').disabled=designBusy||!canVote;$('furnishingNo').disabled=designBusy||!canVote;
 const orderButton=$('furnishingApproved');
 orderButton.hidden=!(plan?.productId&&plan.status==='APPROVED'&&!plan.used&&plan.actorId===actorId);
 orderButton.disabled=designBusy||hasOrder||!d.products.some(p=>p.id===plan?.productId&&p.stock>0);
 const nomination=$('furnishingNominate');
 nomination.hidden=d.candidateId!==actorId||d.architect?.personId===actorId||
  ordered.some(p=>!p.productId&&p.actorId===actorId&&!p.used&&p.status!=='REJECTED');
 nomination.disabled=designBusy;
 val('furnishingVotes',plan?`${Object.values(plan.votes).filter(v=>v==='YES').length} von ${plan.electorate.length} Zustimmungen${plan.used?(plan.productId?' · bereits bestellt':' · Amt vergeben'):''}`:
  'Für gemeinsame Gestaltungen ist die Zustimmung aller Bewohner nötig.');
 const experience=$('furnishingExperience');
 const scores=d.experience.map(r=>`${name(r.personId)}: ${r.projects} ${r.projects===1?'ausgeführte Gestaltung':'ausgeführte Gestaltungen'} · ${r.variety} ${r.variety===1?'Sortimentsbereich':'Sortimentsbereiche'}`);
 const scoreKey=JSON.stringify(scores);
 if(experience.dataset.rows!==scoreKey){
  experience.dataset.rows=scoreKey;
  experience.replaceChildren(...scores.map(text=>Object.assign(document.createElement('li'),{textContent:text})));
 }
}
const furnishingError={
 OPERATOR_TOKEN_REQUIRED:'Bitte zuerst den Operator-Zugriff einrichten.',
 STALE_VERSION:'Die Welt ist weitergelaufen. Bitte die Aktion erneut ausführen.',
 FURNISHING_FUNDS:'Dafür reicht das verfügbare Guthaben nicht.',
 FURNISHING_CONSENT_REQUIRED:'Für diesen genauen Plan fehlt die Zustimmung aller aktuellen Bewohner.',
 FURNISHING_INVALID_PLAN:'Der gewählte Platz ist nicht mehr frei oder für diesen Plan ungeeignet.',
 FURNISHING_ORDER_LIMIT:'Diese Figur hat noch eine laufende Lieferung.',
 FURNISHING_SOLD_OUT:'Dieser Artikel ist heute ausverkauft.',
 FURNISHING_TARGET_REQUIRED:'Die Figur muss am freien Nachbarplatz stehen und Zeit zum Umstellen haben.'
};
async function sendDesign(action){
 if(designBusy||!snapshot||!requireToken())return;
 designBusy=true;renderFurnishings(snapshot);
 try{
  await request('/api/settlement/furnishings','POST',{action,expectedVersion:snapshot.version,
   idempotencyKey:`furnish-${crypto.randomUUID()}`});
  val('furnishingMessage',action.type==='COMMUNITY_VOTE'?'Stimme abgegeben.':
   action.type==='FURNISH_ORDER'?'Bestellung aufgegeben.':action.type==='FURNISH_MOVE'?'Einrichtung umgestellt.':'Vorschlag zur Abstimmung eingetragen.');
  await poll();
 }catch(error){val('furnishingMessage',furnishingError[error.message]??actionError(error));}
 finally{designBusy=false;renderFurnishings(snapshot);requestRender();}
}
const furnishingProposalId=()=>`design-${crypto.randomUUID()}`;
for(const id of ['furnishingActor','furnishingRoom','furnishingSpot','furnishingCategory','furnishingStyle','furnishingProduct','furnishingProposal','furnishingOwned','furnishingDestination'])
 $(id).addEventListener('change',()=>{renderFurnishings(snapshot);requestRender();});
$('furnishingShowSpots').addEventListener('change',()=>requestRender());
$('furnishingFocus').onclick=()=>{
 const room=snapshot?.furnishings?.rooms.find(r=>r.id===$('furnishingRoom').value);
 if(!room)return;
 setCamera({room:{x:room.x-2,y:room.y-2,w:room.w+4,h:room.h+4}});
 canvas.scrollIntoView({block:'center'});
};
$('furnishingAction').onclick=()=>{
 const room=snapshot?.furnishings?.rooms.find(r=>r.id===$('furnishingRoom').value);
 if(!room||!$('furnishingSpot').value)return;
 const [x,y]=$('furnishingSpot').value.split(',').map(Number),privateRoom=room.scope==='PRIVATE';
 void sendDesign({type:privateRoom?'FURNISH_ORDER':'FURNISH_PROPOSE',actorId:$('furnishingActor').value,roomId:room.id,
  productId:$('furnishingProduct').value,tile:{x,y},proposalId:privateRoom?null:furnishingProposalId()});
};
for(const vote of ['YES','NO'])$(vote==='YES'?'furnishingYes':'furnishingNo').onclick=()=>void sendDesign({
 type:'COMMUNITY_VOTE',actorId:$('furnishingActor').value,proposalId:$('furnishingProposal').value,vote});
$('furnishingApproved').onclick=()=>{
 const plan=snapshot?.furnishings?.proposals.find(p=>p.id===$('furnishingProposal').value);
 if(plan?.productId)void sendDesign({type:'FURNISH_ORDER',actorId:plan.actorId,proposalId:plan.id,
  productId:plan.productId,roomId:plan.roomId,tile:plan.tile});
};
$('furnishingMove').onclick=async()=>{
 if(designBusy||!snapshot||!requireToken())return;
 const actorId=$('furnishingActor').value,where=$('furnishingDestination').value;
 if(!where)return;
 const actor=snapshot.residents.find(r=>r.id===actorId);
 const [x,y]=where.split(',').map(Number);
 const moving=snapshot.furnishings.orders.find(o=>o.id===$('furnishingOwned').value);
 const points=moving?.blocking?(moving.moveAccess?.[where]??[]):[{x,y}];
 if(!actor?.localTile||!points.length)return;
 if(points.some(t=>t.x===actor.localTile.x&&t.y===actor.localTile.y)){
  await sendDesign({type:'FURNISH_MOVE',actorId,orderId:$('furnishingOwned').value,tile:{x,y}});
  return;
 }
 designBusy=true;renderFurnishings(snapshot);
 try{
  const occupied=new Set(snapshot.residents.filter(r=>r.id!==actorId&&r.localTile).map(r=>`${r.localTile.x},${r.localTile.y}`));
  const target=points.filter(t=>!occupied.has(`${t.x},${t.y}`)).sort((a,b)=>Math.abs(a.x-actor.localTile.x)+Math.abs(a.y-actor.localTile.y)-Math.abs(b.x-actor.localTile.x)-Math.abs(b.y-actor.localTile.y))[0];
  if(!target)throw Error('FURNISHING_TARGET_REQUIRED');
  await request('/api/local/move','POST',{personId:actorId,...target,expectedVersion:snapshot.version});
  val('furnishingMessage','Sobald die Figur angekommen ist, kannst du den Gegenstand umstellen.');
  await poll();
 }catch(error){val('furnishingMessage',furnishingError[error.message]??'Der Platz ist im Moment nicht erreichbar.');}
 finally{designBusy=false;renderFurnishings(snapshot);requestRender();}
};
$('furnishingNominate').onclick=()=>void sendDesign({type:'FURNISH_NOMINATE',actorId:$('furnishingActor').value,
 proposalId:furnishingProposalId()});

// Operations are an independent, slower read-only poll. Never interfere with the world poll.
let opsActive=false,opsTimer=null,opsPending=false,opsEpoch=0;
const opsLabels={running:'Läuft',startup:'Startet',starting:'Startet',stopping:'Beendet sich',shutdown:'Beendet sich',ended:'Beendet',error:'Fehler',disabled:'Deaktiviert',ACTIVE:'Beobachtet',ENDED:'Beendet',LOCAL_OBSERVATION:'Dokumentiert',NO_RADIUM_KEY:'Lokal dokumentiert',REQUEST_RESERVED:'API-Anfrage reserviert',REVIEW_REQUIRED:'Patch zur Prüfung',ANALYSIS_ONLY:'Analyse ohne Patch',INVESTIGATION_FAILED:'Untersuchung fehlgeschlagen',SYNTAX_REJECTED:'Syntax abgelehnt',HIGH_HUNGER:'Hoher Hunger',LOW_ENERGY:'Geringe Energie',EMPTY_PANTRY:'Lebensmittel erschöpft',EMPTY_WATER:'Wasser erschöpft',SAMPLED_REST_WITHOUT_ENERGY_GAIN:'Erholung ohne beobachteten Energiegewinn',NO_PROGRESS_OBSERVED:'Kein Fortschritt beobachtet',SLOW_SIMULATION_OBSERVED:'Simulation langsam',STORAGE_WARNING:'Speicherplatz knapp',CLOCK_ERROR:'Taktfehler'};
const opLabel=v=>v==null?'–':opsLabels[v]??v;
const opMoney=v=>v==null?'–':(v/1e6).toLocaleString('de-DE',{minimumFractionDigits:2,maximumFractionDigits:6})+' $';
const opTime=v=>v?new Date(v).toLocaleString('de-DE'):'–';
const opNum=v=>v==null?'–':String(v);
function opsRows(id,rows){const el=$(id);el.replaceChildren();for(const [key,value] of rows){const dt=document.createElement('dt'),dd=document.createElement('dd');dt.textContent=key;dd.textContent=value??'–';const row=document.createElement('div');row.append(dt,dd);el.append(row);}}
function opsList(id,items,empty){const el=$(id);el.replaceChildren();if(!items.length){const p=document.createElement('p');p.className='subtext';p.textContent=empty;el.append(p);return;}for(const [title,detail] of items){const item=document.createElement('article'),strong=document.createElement('strong'),p=document.createElement('p');strong.textContent=title;p.textContent=detail;item.append(strong,p);el.append(item);}}
function chooseOpsView(view){for(const b of $('operationsNav').querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.opsView===view));for(const [key,id] of [['development','opsDevelopment'],['diagnostics','opsDiagnostics'],['system','opsSystem']])$(id).hidden=view!==key;if(view==='world')requestRender();}
$('operationsNav').addEventListener('click',e=>{const b=e.target.closest('button[data-ops-view]');if(b)chooseOpsView(b.dataset.opsView);});
function renderOperations(d){const {run:r,developer:a,gemini:g,warnings:w,report}=d;
 val('opsWatch',r.phase==='ended'?'Beendet':r.fresh?opLabel(r.phase):'Nicht bestätigt');val('opsAgent',!r.fresh&&r.phase!=='ended'?'Nicht bestätigt':!a.enabled?'Deaktiviert':a.process==='running'&&a.status==='ACTIVE'?(a.provider==='radium'?'Radium · aktiv':'Lokal · aktiv'):a.process==='running'?'Start nicht bestätigt':opLabel(a.process));val('opsSpend',g.enabled?opMoney(g.day?.microUSD):'Lokal');val('opsWarnings',w.length+(w.length===40?'+':''));
 val('opsConnection',r.phase==='ended'?'Welt beendet · Diagnose und Abschlussbericht: /recovery':r.fresh?'Letztes Wächter-Lebenszeichen: '+opTime(r.updatedAt):'Wächterstatus fehlt oder ist veraltet. Keine bestätigte Live-Aussage.');
 opsRows('opsAgentDetails',[['Prozess',opLabel(a.process)],['Anbieter',a.provider==='radium'?'Radium':a.provider==='local'?'Lokal':'–'],['Agentstatus',opLabel(a.status)],['Projektindex',a.discovery?`${a.discovery.sources??'–'} Quellen · ${a.discovery.reused??'–'} wiederverwendet${a.discovery.limited?' · begrenzt':''}`:'–'],['Projektgedächtnis',a.memory?(a.memory.available?`${a.memory.records??'–'} lokale Befunde`:'Nicht lesbar'):'–'],['Patch-QA',a.qa?'Isolierte Tests freigegeben':'Nur Review'],['Reserviert (gesamt)',opMoney(a.reservedMicroUSD)],['Lokales Gesamtbudget',opMoney(a.budgetMicroUSD)],['Codeübernahme','Manuell · nur bei beendetem Betrieb'],['Versionsstand',({NONE:'Originalstand',ORIGINAL:'Original wiederhergestellt',CANDIDATE:'Manuell freigegebener Kandidat',CONFLICT:'Quellkonflikt',UNKNOWN:'Nicht bestätigt'})[d.release?.state]??'–'],['Geänderte Quelle',d.release?.target??'–']]);
 opsList('opsIncidents',a.incidents.map(i=>[opLabel(i.code),[opLabel(i.status),i.minute==null?null:'Weltminute '+i.minute,i.target,i.knowledge?'Wissen: '+opLabel(i.knowledge):null,i.verification?'QA: '+opLabel(i.verification):null,i.incidentCheck?'Fehlerszenario: '+opLabel(i.incidentCheck):null,i.reservationMicroUSD==null?null:'Reserviert '+opMoney(i.reservationMicroUSD)].filter(Boolean).join(' · ')]),'Keine Untersuchung im aktuellen Lauf gespeichert.');
 opsRows('opsWatchDetails',[['Sitzung',r.id],['Phase',opLabel(r.phase)],['Letztes Lebenszeichen',opTime(r.updatedAt)],['Weltminute',opNum(r.minute)],['Journalversion',opNum(r.version)],['Freier Speicher',r.freeBytes==null?'–':(r.freeBytes/1073741824).toFixed(2)+' GiB'],['Stoppgrund',opLabel(r.reason)],['Abschlussbericht',report?(report.clean?'Sauberer Abschluss':'Unvollständig / Fehler'):'–'],['Beobachtungsprotokoll',opLabel(report?.observationStatus)],['Stichproben',opNum(report?.samples)]]);
 opsList('opsWarningList',[...w].reverse().map(i=>[opLabel(i.code),[i.minute==null?null:'Weltminute '+i.minute,opTime(i.time)].filter(Boolean).join(' · ')]),'Noch keine Hinweise gespeichert.');
 opsRows('opsGeminiDetails',[['Modus',g.enabled?'Gemini + lokale Regeln':'Lokale Regeln'],['Modell',g.model],['Anfragen heute',g.day?`${opNum(g.day.calls)} / ${opNum(g.dailyLimit)}`:'–'],['Kosten heute',g.day?`${opMoney(g.day.microUSD)} / ${opMoney(g.dayLimitMicroUSD)}`:'–'],['Kosten Monat',g.month?`${opMoney(g.month.microUSD)} / ${opMoney(g.monthLimitMicroUSD)}`:'–'],['Letzter API-Status',opLabel(g.lastStatus)],['Letzte Sperre',opLabel(g.lastBlock)]]);
 opsRows('opsSystemDetails',[['Laufzeit','Unbegrenzt'],['Takt',clock?.secondsPerMinute==null?'–':clock.secondsPerMinute+' s / Sim.-Min.'],['Aufzeichnung',r.fresh&&r.phase==='running'?'Wächter meldet Betrieb':'Nicht bestätigt'],['Automatische Neustarts','Aus'],['Automatische Codeübernahme','Aus'],['Laufprotokolle',r.id?'logs/alpha-watchdog/'+r.id+'/':'–']]);
}
function markOpsUnavailable(message){val('opsWatch','Nicht bestätigt');val('opsAgent','Nicht bestätigt');val('opsSpend','–');val('opsWarnings','–');val('opsConnection',message);for(const id of ['opsAgentDetails','opsWatchDetails','opsGeminiDetails','opsSystemDetails'])$(id).replaceChildren();for(const id of ['opsIncidents','opsWarningList'])opsList(id,[],'Keine aktuellen Daten verfügbar.');}
async function pollOperations(){if(!opsActive||opsPending)return;clearTimeout(opsTimer);opsPending=true;const epoch=opsEpoch;try{const d=await request('/api/alpha/operations');if(opsActive&&epoch===opsEpoch){renderOperations(d.operations);}}catch(e){if(opsActive&&epoch===opsEpoch)markOpsUnavailable(e.message==='OPERATOR_TOKEN_REQUIRED'?'Operator-Token erforderlich. Öffne Operator oben rechts.':'Betriebsdaten nicht erreichbar. Abschlussbericht im Startterminal prüfen.');}finally{opsPending=false;if(opsActive)opsTimer=setTimeout(pollOperations,5000);}}
function activateOperations(active){if(active===opsActive)return;opsActive=active;opsEpoch++;$('opsInactive').hidden=active;$('operationsNav').hidden=!active;$('operationsSummary').hidden=!active;clearTimeout(opsTimer);chooseOpsView(active?studioSection:'world');if(active){markOpsUnavailable('Betriebsdaten werden geladen …');void pollOperations();}}
function updateSocialNetworkEntry(){
 const available=!publicObserver&&!!snapshot?.alphaHomeProfile;
 $('socialNetworkControls').hidden=!available;
 val('socialNetworkAccess',available?'Einseitige Einschätzungen aus dem lokalen Dossier. Keine automatische Freundschaftsbewertung.':'Persönliche Beziehungen sind in der öffentlichen Ansicht nicht verfügbar.');
 const list=$('socialNetworkResident'),people=available?snapshot.residents:[],key=JSON.stringify(people.map(p=>[p.id,p.name]));
 if(list.dataset.people!==key){const previous=list.value;list.replaceChildren(...people.map(p=>{const o=document.createElement('option');o.value=p.id;o.textContent=p.name;return o;}));list.dataset.people=key;if(people.some(p=>p.id===previous))list.value=previous;else if(people.some(p=>p.id===selected))list.value=selected;}
 $('openSocialNetwork').disabled=!available||!people.length;
}
$('openSocialNetwork').onclick=async()=>{
 if(publicObserver||!snapshot?.alphaHomeProfile)return;
 const id=$('socialNetworkResident').value;if(!snapshot.residents.some(p=>p.id===id))return;
 selectResident(id,true);$('secEvidence').open=true;
 await $('alphaEvidenceRefresh').onclick();
 if(selected===id&&!publicObserver){const group=$('alphaEvidenceDetails').lastElementChild;if(group?.querySelector('.social-network')){group.open=true;group.scrollIntoView({block:'nearest'});}}
};
const hasLocalClock=()=>!publicObserver&&!!token&&clock?.offlineClockControl===true;
function renderAlphaView(){
 updateSocialNetworkEntry();
 const view=alphaViewState(snapshot?.alphaHomeProfile,clock?.observationOnly,alphaDeveloperView);
 document.body.classList.toggle('alpha-life-view',view.alpha&&!view.showAdvanced);
 document.body.classList.toggle('observation-only',!!clock?.observationOnly);
 activateOperations(view.alpha&&!!clock?.observationOnly&&!publicObserver);
 $('settingsBtn').hidden=publicObserver;
 if(publicObserver){
  val('opsInactive','Öffentliche Beobachtung · Nur Weltansicht, Chronik und Statistiken. Geschützte Betriebsdaten und Operatorfunktionen bleiben im lokalen Betrieb.');
  val('alphaObservationNotice','Öffentlich · Nur beobachten, keine Eingriffe.');
 }
 if(!publicObserver){
  const tempo=hasLocalClock()?`1 Simulationsminute in ${clock.secondsPerMinute.toLocaleString('de-DE')} s · `:'';
  val('alphaObservationNotice',tempo+(hasLocalClock()?'Bewohner entscheiden selbst.':'Freier Lebenslauf · Bewohner entscheiden selbst.'));
 }
 $('workspaceHint').hidden=view.showObservationNotice;
 $('alphaViewToggle').hidden=!view.alpha||!!clock?.observationOnly;
 const lifeHint=$('settlementLifeHint');if(lifeHint)lifeHint.hidden=$('alphaViewToggle').hidden||view.developer;
 $('alphaViewToggle').setAttribute('aria-pressed',String(view.developer));
 val('alphaViewToggle',view.developer?'Lebensansicht':'Entwickleransicht');
 $('alphaObservationNotice').hidden=!view.showObservationNotice;
 val('worldTitle',view.alpha?'AI Living World':'Weltübersicht');
 if(!view.showAdvanced) $('cityStudio').open=false;
}
$('alphaViewToggle').onclick=()=>{alphaDeveloperView=!alphaDeveloperView;renderAlphaView();requestRender();};
function renderClock(){
 const localClock=hasLocalClock();
 const showControls=!publicObserver&&(!clock?.observationOnly||localClock);
 const blocked=!showControls||!connected||clockBusy||!clock||localClock&&!!clock.error;
 document.body.classList.toggle('offline-clock',localClock);
 $('clockControls').hidden=!showControls;
 for(const row of document.querySelectorAll('[data-clock-shortcut]'))row.hidden=!showControls;
 val('shortcutsAccessNotice',localClock
  ?'Mit N rückst du bei pausierter Welt eine Simulationsminute vor.'
  :clock?.observationOnly?'Inventar und persönliche Entwicklung benötigen berechtigten lokalen Zugriff.':'');
 $('shortcutsAccessNotice').hidden=!$('shortcutsAccessNotice').textContent;
 $('pause').disabled=blocked;
 $('step').disabled=blocked||localClock&&clock.running;
 val('pause',clock?.running===false?'Fortsetzen':'Pause');
 for(const button of document.querySelectorAll('.speed')){
  const active=Number(button.dataset.speed)===clock?.speed;
  button.disabled=blocked;
  button.setAttribute('aria-pressed',String(active));
  button.classList.toggle('selected',active);
 }
}
const providerLabel=provider=>({radium:'Radium',gemini:'Gemini',ollama_local:'Ollama',rules:'Lokale Regeln'})[provider]??provider;
function renderSnapshot(movement={}){
 const {household,livelihood}=snapshot;
 const deliveryScenario=snapshot.scenario.id==='delivery_delay';
 const mode=deliveryScenario?'Verspätete Lieferung':snapshot.radiumPreview?'Radium-Prüfwelt':
  snapshot.verificationRun?'Isolierter Prüflauf':snapshot.scenario.name;
 val('worldContext',snapshot.alphaHomeProfile?'Alpha 0.1 · First Home':['Aktive Welt',mode].filter(Boolean).join(' · '));
 val('time',formatSimTime(snapshot.simMinute,{includeDay:false}));
 val('day',Math.floor(snapshot.simMinute/1440)+1);
 val('minute',snapshot.simMinute);
 val('version',snapshot.version);
 val('people',snapshot.residents.length);
 val('npcCount',snapshot.residents.length);
 if(snapshot.localLayout)canvas.style.setProperty('--map-ratio',`${snapshot.localLayout.width} / ${snapshot.localLayout.height}`);
 const rooms=snapshot.settlementCapacity?.oneMoreResident?.admissionPath?.availableRooms?.length;
 val('residentSummary',rooms===undefined?'Belegung unbekannt':rooms===1?'1 freies Zimmer':rooms>1?`${rooms} freie Zimmer`:'Alle Zimmer belegt');
 val('funds',household?euros.format(household.balanceCents/100):'–');
 const resources=household?.resourceAwareness;
 val('reservedFunds',household?`${euros.format((household.reservedCents??0)/100)} reserviert`:'Keine Haushaltsdaten');
 const resourceLine=$('resourceAwareness');
 if(resourceLine){resourceLine.hidden=!resources;
  if(resources)resourceLine.textContent=`Küche ${resources.readyDays.toFixed(1)} T. · Vorrat ${resources.stockDays.toFixed(1)} T.${resources.logisticsNeeded?' · Transportbedarf':''}`;
 }

 val('offers',livelihood?.availableOffers);
 val('decisionCount',snapshot.cognition?.recorded??0);
 const visitor=(snapshot.externalVisitors??[]).find(v=>!['LEFT','DECLINED'].includes(v.status));
 const visitorState={INVITED:'eingeladen',ACCEPTED:'hat zugesagt',WALKING_IN:'auf dem Weg zum Hof',
  WAITING:'wartet im Hof',MET:'Begegnung bestätigt',WALKING_OUT:'geht wieder'};
 val('visitorStatus',visitor?`${visitor.name} · ${visitorState[visitor.status]??visitor.status}`:'Keine Gäste im Hof');
 const weatherEl=$('weatherStatus');if(weatherEl){const w=snapshot.expansion?.weather;weatherEl.hidden=!w;if(w)weatherEl.textContent=seasonWeatherLabel(w);}
 const shipment=$('deliveryScenario');
 shipment.hidden=!deliveryScenario;
 if(deliveryScenario){
  const delay=household?.deliveryDelay;
  const arrived=delay&&household.history.find(e=>e.id===delay.orderId&&e.kind==='DELIVERED');
  const status=arrived?`Einkauf am Hof angekommen · ${formatSimTime(arrived.minute)} Uhr`:
   delay?`Lieferung verspätet · frühestens ${formatSimTime(delay.deliverAfter)} Uhr`:'Einkauf wird organisiert';
  const aid=snapshot.lifeSummary?.foodAid?.at(-1);
  val('deliveryScenario',aid?`${status} · ${describeFoodAid(aid)}`:status);
  shipment.title=aid?[aid.requestId,aid.offerId,aid.refusedId,aid.transferId,aid.mealId].filter(Boolean).join(' · '):'';
 }
 renderSettlement(snapshot);
 renderConstruction(snapshot);
 renderLocalMarket(snapshot);
 renderFurnishings(snapshot);
 renderExternalVisitors(snapshot);
 updateMovement(snapshot,movement);
 renderResidents();
 showInspector();
 if(accompanyingPersonId&&accompanyingPersonId===selected&&accompanyVersion!==snapshot.version){void refreshAccompaniment();}
 emit('alw:snapshot',{snapshot,clock});
 requestRender();
}
async function refreshWorld(){
 let state;
 try{state=await request('/api/state');}
 catch(error){
  connected=false;
  notice('connectionNotice',error.message==='SIMULATION_STOPPED'?'Der Weltprozess wurde beendet. Kein automatischer Neustart. Die letzte Anzeige ist nicht aktuell.':snapshot?'Verbindung unterbrochen · Die letzte Weltansicht bleibt sichtbar, ist aber nicht aktuell. Verbindung wird erneut geprüft.':'Welt wird geladen oder ist noch nicht erreichbar. Verbindung wird erneut geprüft.');
  if(opsActive){void pollOperations();}
  val('connection','Verbindung unterbrochen');
  val('homeFreshness','Verbindung unterbrochen · letzte bekannte Daten');
  $('homeFreshness').dataset.stale='true';
  $('connection').className='status off';
  val('mind','KI-Status unbekannt');
  $('mind').className='status';
  mealAnimations.clear();poseTransitions.clear();renderClock();requestRender();
  return;
 }
 const {world}=state;
 if(state.access?.mode==='public-observer'){
  if(!publicObserver){clearAlphaEvidence();$('alphaEvidence').hidden=true;$('secEvidence').hidden=true;}
  publicObserver=true;token='';$('studioMenuLink').hidden=true;$('studioMenuLink').removeAttribute('href');
  if($('settings').open)$('settings').close();
 }
 notice('connectionNotice');
 const newWorld=snapshot&&(world.id!==snapshot.id||world.version<snapshot.version||world.simMinute<snapshot.simMinute);
 if(newWorld){
  alphaDeveloperView=false;
  clearAlphaEvidence();events=[];lastEventCursor=0;eventFeedInitialized=false;selected=null;positions.clear();guestPositions.clear();poseTransitions.clear();mealAnimations.clear();
  $('personEvidence').open=false;
  setCamera();
  renderEvents();
 }
 const previousVersion=snapshot?.version;
 const needsReplay=(world.residents??[]).some(r=>{
  const old=positions.get(r.id)?.to,next=r.localTile;
  return old&&next&&Math.abs(old.x-next.x)+Math.abs(old.y-next.y)>1;
 });
 const resumed=!connected;
 const clockChanged=clock?.running!==state.clock?.running;
 if(clockChanged)poseTransitions.clear();
 const worldChanged=!snapshot||newWorld||world.version!==snapshot.version;
 updateMealAnimations(snapshot,world,!newWorld&&!resumed&&state.clock?.running===true&&!document.hidden);
 snapshot=world;
 clock=state.clock;
 connected=true;
 val('homeFreshness',clock.error?'Taktfehler · Weltzustand zuletzt abgerufen':'Stand: '+formatSimTime(world.simMinute));
 $('homeFreshness').dataset.stale=String(!!clock.error);
 val('connection',clock.error?'Taktfehler':clock.running?(clock.observationOnly&&!clock.offlineClockControl?'Freie Beobachtung':'Simulation läuft'):'Simulation pausiert');
 $('connection').className='status '+(clock.error?'off':'on');
 $('connection').title=clock.error??'';
 const provider=world.cognition?.recent?.at(-1)?.provider;
 val('mind',world.ai?.mindActive?(provider==='radium'?'Radium aktiv':'KI aktiv'):'Lokale Regeln');
 $('mind').className='status'+(world.ai?.mindActive?' on':'');
 renderClock();requestRender();
 renderAlphaView();
 const canReplay=worldChanged&&needsReplay&&!newWorld&&!resumed&&eventFeedInitialized&&Number.isSafeInteger(previousVersion)&&lastEventCursor>=previousVersion;
 let movementRendered=false;
 const renderMovement=feed=>{if(movementRendered)return;movementRendered=true;if(worldChanged)renderSnapshot({snap:newWorld||resumed||clockChanged,feed});else if(resumed||clockChanged){updateMovement(world,{snap:true});requestRender();}};
 if(eventFeedInitialized&&lastEventCursor>=snapshot.version){renderMovement(canReplay?events.filter(e=>e.sequence>previousVersion&&e.sequence<=world.version):[]);return;}
 if(!canReplay)renderMovement([]);
 try{
  const after=eventFeedInitialized?lastEventCursor:Math.max(0,snapshot.version-1500);
  const {feed}=await request(`/api/events?after=${after}`);
  const firstFeed=!eventFeedInitialized;
  eventFeedInitialized=true;
  lastEventCursor=feed.nextCursor;
  if(canReplay)renderMovement(feed.nextCursor>=world.version?[...events,...feed.items].filter(e=>e.sequence>previousVersion&&e.sequence<=world.version):[]);
  if(feed.items.length)events=events.concat(feed.items).slice(-240);
  if(!firstFeed)for(const item of feed.items.filter(e=>e.personId&&!isRoutineEvent(e)&&!/blockiert|Blockade/.test(eventDescription(e)??'')).slice(-4))
   fx.addPulse({personId:item.personId,category:eventCategory(item),text:eventDescription(item)});
  emit('alw:events',{items:feed.items,first:firstFeed});
  if(firstFeed||feed.items.length){renderEvents();showInspector();}
  notice('journalStatus');
  if(feed.hasMore&&lastEventCursor>after)refreshQueued=true;
 }catch{
  if(canReplay)renderMovement([]);
  notice('journalStatus','Die Chronik konnte nicht aktualisiert werden.');
 }
}
function poll(){
 if(activePoll){refreshQueued=true;return activePoll;}
 clearTimeout(pollTimer);
 activePoll=refreshWorld().catch(error=>{
  console.error('Dashboard-Aktualisierung:',error);
  notice('controlStatus','Ein Teil der Weltansicht konnte nicht aktualisiert werden.');
 }).finally(()=>{
  activePoll=null;
  const delay=refreshQueued?0:clock?.running===false?1100:({2:540,4:300})[clock?.speed]??1000;
  refreshQueued=false;
  pollTimer=setTimeout(poll,delay);
 });
 return activePoll;
}
function describeFoodAid(aid){
 const name=id=>snapshot.people.find(p=>p.id===id)?.name??id;
 if(aid.mealId)return `${name(aid.requesterId)} hat dank ${name(aid.helperId)} gegessen`;
 if(aid.transferId)return `${name(aid.helperId)} hat Essen übergeben`;
 if(aid.refusedId)return `Essenshilfe zwischen ${name(aid.helperId)} und ${name(aid.requesterId)} abgelehnt`;
 if(aid.offerId)return `${name(aid.helperId)} hat Essen angeboten`;
 return `${name(aid.requesterId)} hat ${name(aid.helperId)} um Essen gebeten`;
}
function rememberToken(value){
 if(token!==value)clearAlphaEvidence();
 token=publicObserver?'':value;
 if(!publicObserver){
  if(value)sessionStorage.setItem('alw-token',value);
  else sessionStorage.removeItem('alw-token');
 }
 $('settingsBtn').dataset.authorized=String(!!token);
 renderClock();
}
function openSettings(){
 if(publicObserver||$('settings').open)return;
 $('token').value=token;
 $('clearToken').hidden=!token;
 notice('tokenStatus');
 $('settings').showModal();
}
function requireToken(){if(publicObserver)return false;if(token)return true;openSettings();return false;}
async function control(path,body){
 if(clockBusy||!connected||!clock||clock.observationOnly&&!hasLocalClock()||!requireToken())return;
 clockBusy=true;renderClock();notice('controlStatus');
 try{
  if(path==='/api/advance')body={...body,expectedVersion:hasLocalClock()?snapshot.version:(await request('/api/state')).world.version};
  await request(path,'POST',body);
 }catch(error){
  notice('controlStatus',actionError(error));
 }finally{
  // A poll that began before the command may contain the previous clock state.
  if(activePoll)await activePoll;
  await poll();
  clockBusy=false;renderClock();
 }
}
function setCamera({personId=null,buildingId=null,site=false,room=null}={}){
 urlCamera=null;
 hoverLabel=null;
 followingPersonId=personId;focusedBuildingId=buildingId;constructionFocus=site;designCamera=room;$('furnishingShowSpots').checked=false;
 zoom=1;offset={x:0,y:0};
 emit('alw:camera',{following:personId});
 $('constructionFocus').setAttribute('aria-pressed',String(site));
 val('constructionFocus',site?'Gesamtkarte':'Bauplatz zeigen');
 for(const marker of $('settlementBuildingList').querySelectorAll('button')){
  marker.setAttribute('aria-pressed',String(marker.dataset.buildingId===buildingId));
 }
 showInspector();
 requestRender();
}
function setZoom(scale,x=viewport.width/2,y=viewport.height/2){
 const next=Math.max(.6,Math.min(6,zoom*scale)),ratio=next/zoom;
 offset={
  x:offset.x*ratio+(1-ratio)*(x-viewport.width/2),
  y:offset.y*ratio+(1-ratio)*(y-viewport.height/2)
 };
 zoom=next;
 hoverLabel=null;
 requestRender();
}
$('resetCamera').onclick=()=>setCamera();
$('toggleHeatmap').onclick=()=>{showHeatmap=!showHeatmap;$('toggleHeatmap').setAttribute('aria-pressed',String(showHeatmap));requestRender();};
$('toggleMinimap').onclick=()=>{showMinimap=!showMinimap;$('toggleMinimap').setAttribute('aria-pressed',String(showMinimap));$('minimapWrap').hidden=!showMinimap;requestRender();};
$('minimapCanvas').addEventListener('pointerdown',event=>{
 const L=snapshot?.localLayout,c=$('minimapCanvas');
 if(!L||!c)return;
 const b=c.getBoundingClientRect();
 const tx=(event.clientX-b.left)/Math.max(1,b.width)*L.width;
 const ty=(event.clientY-b.top)/Math.max(1,b.height)*L.height;
 centerOn({x:tx-14,y:ty-8,w:28,h:16});
});
$('ambientAudioToggle').onclick=()=>{
 const on=ambientAudio.toggle();
 $('ambientAudioToggle').setAttribute('aria-pressed',String(on));
 $('ambientAudioToggle').firstElementChild.textContent=on?'Audio: Ein':'Audio: Aus';
};
async function refreshAccompaniment(){
 if(!accompanyingPersonId||!token||publicObserver||clock?.observationOnly)return;
 const actor=accompanyingPersonId;
 try{
  const data=await request('/api/accompany/options?personId='+encodeURIComponent(actor));
  if(accompanyingPersonId!==actor)return;
  accompanyData=data;accompanyVersion=data.worldVersion;notice('accompanyError');
  renderAccompanyState({container:$('accompanyChoices'),statusEl:$('accompanyStatus'),data,busy:accompanyBusy,onChoose:chooseAccompaniment,onSpeak:speakAccompaniment});
 }catch(error){if(accompanyingPersonId===actor)notice('accompanyError',actionError(error));}
}
async function chooseAccompaniment(choice){
 if(accompanyBusy||!snapshot||!accompanyingPersonId||!requireToken())return;
 accompanyBusy=true;notice('accompanyError');
 renderAccompanyState({container:$('accompanyChoices'),statusEl:$('accompanyStatus'),data:accompanyData,busy:true,onChoose:chooseAccompaniment,onSpeak:speakAccompaniment});
 try{
  await request('/api/accompany/choose','POST',{personId:accompanyingPersonId,choiceId:choice.id,target:choice.explorationTargets?.[0]??null,expectedVersion:snapshot.version});
  await poll();await refreshAccompaniment();
 }catch(error){notice('accompanyError',actionError(error));}
 finally{accompanyBusy=false;renderAccompanyState({container:$('accompanyChoices'),statusEl:$('accompanyStatus'),data:accompanyData,busy:false,onChoose:chooseAccompaniment,onSpeak:speakAccompaniment});}
}
async function speakAccompaniment(sessionTraceId,textValue){
 if(accompanyBusy||!snapshot||!accompanyingPersonId||!requireToken())return;
 accompanyBusy=true;notice('accompanyError');
 try{
  await request('/api/accompany/speak','POST',{personId:accompanyingPersonId,sessionTraceId,text:textValue,expectedVersion:snapshot.version,idempotencyKey:`cognition-control-acc-${crypto.randomUUID()}`});
  await poll();await refreshAccompaniment();
 }catch(error){notice('accompanyError',actionError(error));}
 finally{accompanyBusy=false;renderAccompanyState({container:$('accompanyChoices'),statusEl:$('accompanyStatus'),data:accompanyData,busy:false,onChoose:chooseAccompaniment,onSpeak:speakAccompaniment});}
}
$('accompanyToggle').onclick=()=>{
 if(!selected||publicObserver||clock?.observationOnly||!requireToken())return;
 accompanyingPersonId=accompanyingPersonId===selected?null:selected;
 accompanyVersion=-1;accompanyData=null;
 showInspectorCore();
 if(accompanyingPersonId)void refreshAccompaniment();
};
$('eventResident').addEventListener('change',()=>{eventResident=$('eventResident').value;renderEvents();});
$('eventSearch').addEventListener('input',()=>{eventSearch=$('eventSearch').value;renderEvents();});
window.addEventListener('keydown',ev=>{const tag=document.activeElement?.tagName;if(tag==='INPUT'||tag==='TEXTAREA'||tag==='SELECT'||ev.metaKey||ev.ctrlKey||ev.altKey)return;if(ev.key==='h'||ev.key==='H')$('toggleHeatmap').click();else if(ev.key==='m'||ev.key==='M')$('toggleMinimap').click();});
$('followPerson').onclick=()=>setCamera({personId:followingPersonId===selected?null:selected});
$('zoomIn').onclick=()=>setZoom(1.2);
$('zoomOut').onclick=()=>setZoom(1/1.2);
$('eventFilters').addEventListener('click',event=>{
 const button=event.target.closest('button[data-filter]');
 if(!button)return;
 eventFilter=button.dataset.filter;
 for(const other of $('eventFilters').querySelectorAll('button')){
  const chosen=other===button;other.classList.toggle('selected',chosen);other.setAttribute('aria-pressed',String(chosen));
 }
 $('events').scrollTop=0;
 renderEvents();
});
$('routineToggle').onclick=()=>{
 showRoutine=!showRoutine;
 $('routineToggle').setAttribute('aria-pressed',String(showRoutine));
 val('routineToggle',showRoutine?'Routinen ausblenden':'Routinen zeigen');
 renderEvents();
};
$('settingsBtn').onclick=openSettings;
$('clearToken').onclick=()=>{rememberToken('');$('settings').close();};
$('settings').querySelector('form').addEventListener('submit',async event=>{
 if(event.submitter===$('cancelSettings'))return;
 event.preventDefault();
 const value=$('token').value.trim(),button=$('saveToken');
 if(!value){notice('tokenStatus','Gib den Token aus dem Startterminal ein.');return;}
 if(button.disabled)return;
 button.disabled=true;
 notice('tokenStatus','Zugriff wird geprüft …');
 try{
  await request('/api/cognition/capabilities','GET',undefined,value);
  if(!$('settings').open||$('token').value.trim()!==value)return;
  rememberToken(value);$('settings').close();notice('controlStatus');
 }catch(error){notice('tokenStatus',actionError(error));}
 finally{button.disabled=false;}
});
rememberToken(token);
$('pause').onclick=()=>control('/api/clock',{running:!clock?.running});
$('step').onclick=()=>control('/api/advance',{minutes:1});
for(const button of document.querySelectorAll('.speed'))button.onclick=()=>control('/api/clock',{speed:Number(button.dataset.speed)});
canvas.addEventListener('pointerdown',event=>{
 if(!event.isPrimary||event.button!==0)return;
 drag={id:event.pointerId,x:event.clientX,y:event.clientY,old:{...offset},moved:false};
 canvas.setPointerCapture(event.pointerId);
});
canvas.addEventListener('pointermove',event=>{
 if(!drag){if(event.pointerType==='mouse')updateHover(event.clientX,event.clientY);return;}
 if(event.pointerId!==drag.id)return;
 const dx=event.clientX-drag.x,dy=event.clientY-drag.y;
 if(!drag.moved&&Math.hypot(dx,dy)<6)return;
 drag.moved=true;
 offset={x:drag.old.x+dx,y:drag.old.y+dy};camSnap=true;canvas.style.cursor='grabbing';
 hoverLabel=null;
 requestRender();
});
canvas.addEventListener('pointerup',event=>{
 if(drag?.id!==event.pointerId)return;
 if(!drag.moved){
  const bounds=canvas.getBoundingClientRect(),x=event.clientX-bounds.left,y=event.clientY-bounds.top;
  const p=pointerToWorld(event.clientX,event.clientY),spot=p&&`${Math.floor(p.tileX)},${Math.floor(p.tileY)}`;
  const hit=residentHit(x,y);
  if(designCamera&&!clock?.observationOnly&&!publicObserver&&$('furnishingShowSpots').checked&&spot&&Array.from($('furnishingSpot').options).some(o=>o.value===spot)){
   $('furnishingSpot').value=spot;renderFurnishings(snapshot);requestRender();
  }else if(hit&&!hit.guest)selectResident(hit.id);
  else if(hit?.guest)selectThing({type:'guest',id:hit.id,label:hit.name,rect:hit.tile?{x:hit.tile.x,y:hit.tile.y,w:1,h:1}:null});
  else{const {next}=pick(event.clientX,event.clientY);if(next)selectThing({type:next.type,id:next.id,label:next.text,rect:next.rect});else deselect();}
 }
 drag=null;canvas.style.cursor='grab';
});
canvas.addEventListener('lostpointercapture',()=>{drag=null;});
canvas.addEventListener('pointerleave',()=>{hoverLabel=null;requestRender();});
canvas.addEventListener('wheel',event=>{
 if(!snapshot||event.ctrlKey)return;
 event.preventDefault();
 const bounds=canvas.getBoundingClientRect();
 setZoom(Math.exp(-Math.max(-120,Math.min(120,event.deltaY))*.0016),event.clientX-bounds.left,event.clientY-bounds.top);
},{passive:false});
canvas.addEventListener('dblclick',event=>{
 const bounds=canvas.getBoundingClientRect();
 setZoom(1.7,event.clientX-bounds.left,event.clientY-bounds.top);
});
document.addEventListener('visibilitychange',()=>{mealAnimations.clear();poseTransitions.clear();if(!document.hidden){if(snapshot)updateMovement(snapshot,{snap:true});requestRender();}});
reduceMotion.addEventListener('change',()=>{if(snapshot)updateMovement(snapshot,{snap:true});requestRender();});
// Only the existing local Studio link; no credential, raw dossier or world write crosses origins.
function canResearchHandoff(){return !publicObserver&&!!token&&connected&&!!snapshot&&!clock?.error&&!$('studioMenuLink').hidden&&API_BASE===location.origin;}
function researchHandoffUrl({personId=null,sequence=null,signalId=null}={}){
 if(!canResearchHandoff())return null;
 const event=sequence===null?null:events.find(e=>e.sequence===sequence);
 if(sequence!==null&&!event)return null;
 const draft=buildResearchHandoff(snapshot,{runId:studioRun,personId,event,signalId});if(!draft)return null;
 const dest=new URL($('studioMenuLink').href);if(dest.protocol!=='http:'||dest.hostname!=='127.0.0.1'||dest.port!==String(Number(menuPort)))return null;
 dest.hash=new URLSearchParams({researchDraft:JSON.stringify(draft)}).toString();return dest.href;
}
window.ALW={canResearchHandoff,researchHandoffUrl,dossierVitals,get snapshot(){return snapshot;},get clock(){return clock;},get events(){return events;},get selected(){return selected;},
 get thing(){return selectedThing;},get following(){return followingPersonId;},get zoom(){return zoom;},
 selectResident,selectThing,deselect,centerOn,centerOnPerson,setCamera,setZoom,request,requestRender,syncCanvasSize,
 pan(dx,dy){offset={x:offset.x+dx,y:offset.y+dy};requestRender();},
 furnitureName,drawFigure,activityLabel,roomShortLabel,formatSimTime,eventCategory,isRoutineEvent,activityColor:fx.activityColor,euros};
let assetRefresh;
function assetsChanged(){
 if(assetRefresh!==undefined)return;
 assetRefresh=setTimeout(()=>{assetRefresh=undefined;staticDirty=true;requestRender();},80);
}
preloadSpriteAssets(assetsChanged);
preloadPbrSkins(assetsChanged);
preloadArchitectureSkins(assetsChanged);
preloadFloorTexture(assetsChanged);
preloadAdditionalFloorTextures(assetsChanged);
syncCanvasSize();
if('ResizeObserver'in window)new ResizeObserver(syncCanvasSize).observe(canvas);
window.addEventListener('resize',syncCanvasSize);
renderEvents();requestRender();void poll();
