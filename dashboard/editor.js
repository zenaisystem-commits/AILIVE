import {homeOverview,observationSignals,observationEvidence,appendObservationSample,eventDescription,eventMinute,residentChronicle,residentHunger,economyFlowSummary} from './semantics.mjs';
/** Editor shell: docks, world outline, inspector sections, statistics, shortcuts and tooltips. Presentation only. */
const $=id=>document.getElementById(id);
const app=$('app'),workspace=$('workspace');
const A=()=>window.ALW;
const STORE='alw-editor-layout-v1';
const compact=()=>window.innerWidth<=1000;
const DEFAULTS={left:264,right:320,bottom:270,noLeft:compact(),noRight:compact(),noBottom:compact(),btab:'home',open:{}};
let stored={};try{stored=JSON.parse(localStorage.getItem(STORE)??'{}')??{};}catch{}
let layout={...DEFAULTS,...stored};
for(const [key,min,max] of [['left',200,520],['right',260,600],['bottom',110,640]])layout[key]=Number.isFinite(layout[key])?Math.min(max,Math.max(min,layout[key])):DEFAULTS[key];
if(!['home','journal','research','stats','history','city','ops'].includes(layout.btab))layout.btab='home';
if(!layout.open||typeof layout.open!=='object'||Array.isArray(layout.open))layout.open={};
if(compact()){layout.noLeft=true;layout.noRight=true;layout.noBottom=true;}
const save=()=>{try{localStorage.setItem(STORE,JSON.stringify(layout));}catch{}};
const el=(tag,props={},...children)=>{const node=Object.assign(document.createElement(tag),props);node.append(...children);return node;};
const icon=name=>{const svg=document.createElementNS('http://www.w3.org/2000/svg','svg'),use=document.createElementNS('http://www.w3.org/2000/svg','use');svg.setAttribute('class','ico');use.setAttribute('href','#i-'+name);svg.append(use);return svg;};

/* ---------- docks ---------- */
const LIMITS={left:[200,520],right:[260,600],bottom:[110,null]};
function applyLayout(){
 workspace.style.setProperty('--left',layout.left+'px');workspace.style.setProperty('--right',layout.right+'px');workspace.style.setProperty('--bottom',Math.min(layout.bottom,Math.max(110,Math.floor(workspace.clientHeight*.65)||layout.bottom))+'px');
 app.classList.toggle('no-left',layout.noLeft);app.classList.toggle('no-right',layout.noRight);app.classList.toggle('no-bottom',layout.noBottom);
 $('toggleLeft').setAttribute('aria-pressed',String(!layout.noLeft));$('toggleRight').setAttribute('aria-pressed',String(!layout.noRight));$('toggleBottom').setAttribute('aria-pressed',String(!layout.noBottom));
 $('mapOnly').setAttribute('aria-pressed',String(layout.noLeft&&layout.noRight&&layout.noBottom));
 save();A()?.syncCanvasSize();drawChart();
}
const flag={left:'noLeft',right:'noRight',bottom:'noBottom'};
function toggleDock(side,open){layout[flag[side]]=open===undefined?!layout[flag[side]]:!open;if(compact()&&!layout[flag[side]])for(const other of Object.keys(flag))if(other!==side)layout[flag[other]]=true;applyLayout();}
$('resetLayout').onclick=()=>{layout={...DEFAULTS,noLeft:compact(),noRight:compact(),noBottom:compact(),open:{...layout.open}};applyLayout();selectBottomTab('home');};
let wasCompact=compact();window.addEventListener('resize',()=>{if(compact()&&!wasCompact){layout.noLeft=layout.noRight=layout.noBottom=true;}wasCompact=compact();applyLayout();});
$('mapOnly').onclick=()=>{layout.noLeft=layout.noRight=layout.noBottom=true;applyLayout();$('world').focus();};
$('toggleLeft').onclick=()=>toggleDock('left');$('toggleRight').onclick=()=>toggleDock('right');$('toggleBottom').onclick=()=>toggleDock('bottom');
for(const b of document.querySelectorAll('[data-collapse]'))b.onclick=()=>toggleDock(b.dataset.collapse,false);
for(const b of document.querySelectorAll('[data-open]'))b.onclick=()=>toggleDock(b.dataset.open,true);
for(const splitter of document.querySelectorAll('.splitter')){
 const side=splitter.dataset.split;
 splitter.addEventListener('pointerdown',event=>{
  event.preventDefault();splitter.setPointerCapture(event.pointerId);splitter.classList.add('dragging');
  const start=side==='bottom'?event.clientY:event.clientX,initial=layout[side];
  const move=e=>{
   const delta=(side==='bottom'?start-e.clientY:side==='left'?e.clientX-start:start-e.clientX);
   const max=LIMITS[side][1]??Math.round(workspace.clientHeight*.7);
   layout[side]=Math.max(LIMITS[side][0],Math.min(max,initial+delta));applyLayout();
  };
  const up=()=>{splitter.classList.remove('dragging');splitter.removeEventListener('pointermove',move);splitter.removeEventListener('pointerup',up);splitter.removeEventListener('pointercancel',up);};
  splitter.addEventListener('pointermove',move);splitter.addEventListener('pointerup',up);splitter.addEventListener('pointercancel',up);
 });
 splitter.addEventListener('dblclick',()=>{layout[side]=DEFAULTS[side];applyLayout();});
}

/* ---------- bottom tabs ---------- */
function selectBottomTab(name){
 if($('dockBottom').querySelector(`[data-btab="${name}"]`)?.offsetParent===null&&!layout.noBottom)name='journal';
 layout.btab=name;save();
 const label=document.querySelector(`[data-btab="${name}"]`)?.textContent.trim();
 $('toggleBottom').title=label?'Auswertung · '+label:'Auswertung';
 for(const tab of document.querySelectorAll('.btab')){const active=tab.dataset.btab===name;tab.setAttribute('aria-pressed',String(active));if(active&&!layout.noBottom)tab.scrollIntoView({block:'nearest',inline:'nearest'});}
 for(const pane of document.querySelectorAll('.bpane'))pane.hidden=pane.dataset.bpane!==name;
 if(name==='city'&&!$('cityStudio').open)$('cityStudio').open=true;
 if(name==='history')drawChart();
 if(name==='research')renderResearch();
}
for(const tab of document.querySelectorAll('.btab'))tab.onclick=()=>{if(layout.noBottom)toggleDock('bottom',true);selectBottomTab(tab.dataset.btab);};

/* ---------- remembered open/closed sections ---------- */
for(const details of document.querySelectorAll('details.section[id],details.tree-group,details.legend')){
 const key=details.id||'tree-'+details.dataset.group;
 if(key in layout.open&&key!=='personEvidence')details.open=layout.open[key];
 details.addEventListener('toggle',()=>{layout.open[key]=details.open;save();});
}

/* ---------- tooltips ---------- */
const tip=$('tooltip');let tipTimer=null,tipTarget=null;
function hideTip(){clearTimeout(tipTimer);tip.hidden=true;tipTarget=null;}
document.addEventListener('pointerover',event=>{
 if(event.pointerType==='touch')return;
 const target=event.target.closest?.('[data-tip]');
 if(target===tipTarget)return;
 hideTip();if(!target)return;
 tipTarget=target;
 tipTimer=setTimeout(()=>{
  tip.textContent=target.dataset.tip;tip.hidden=false;
  const box=target.getBoundingClientRect(),own=tip.getBoundingClientRect();
  const below=box.bottom+8+own.height<window.innerHeight;
  tip.style.left=Math.max(6,Math.min(window.innerWidth-own.width-6,box.left+box.width/2-own.width/2))+'px';
  tip.style.top=(below?box.bottom+8:box.top-own.height-8)+'px';
 },380);
});
document.addEventListener('pointerdown',hideTip,true);document.addEventListener('keydown',hideTip,true);

/* ---------- world outline ---------- */
let treeKey='';
const roomOf=(L,x,y)=>(L.floors??[]).find(r=>x>=r.x&&x<r.x+r.w&&y>=r.y&&y<r.y+r.h);
function treeItem(type,id,label,rect,meta,iconName){
 const button=el('button',{type:'button',className:'tree-item'},icon(iconName),el('span',{textContent:label}));
 if(meta)button.append(el('small',{textContent:meta}));
 button.dataset.testid=`tree-${type}-${id}`;button.dataset.thing=`${type}:${id}`;
 button.onclick=()=>A().selectThing({type,id,label,rect},true);
 return button;
}
function buildTree(world){
 const L=world.localLayout;if(!L)return;
 const guests=(world.externalVisitors??[]).filter(g=>g.tile&&g.status!=='LEFT');
 const key=[L.layoutHash,(L.structures??[]).map(s=>s.id).join(),(L.furniture??[]).length,guests.map(g=>g.contactId+g.status).join()].join('|');
 if(key!==treeKey){
  treeKey=key;
  $('treeRooms').replaceChildren(...(L.floors??[]).map(r=>treeItem('room',r.id,r.title??A().roomShortLabel(r),{x:r.x,y:r.y,w:r.w,h:r.h},`${r.w}×${r.h}`,'room')));
  $('treeBuildings').replaceChildren(...(L.structures??[]).map(b=>treeItem('building',b.id,b.label??b.id,{...b.footprint},'','building')));
  $('treeObjects').replaceChildren(...(L.furniture??[]).map(f=>{
   const room=roomOf(L,f.x,f.y);
   return treeItem('object',f.id??`${f.kind}:${f.x}:${f.y}`,f.label??A().furnitureName(f.kind),{x:f.x,y:f.y,w:f.w,h:f.h},room?A().roomShortLabel(room):'Hof','box');
  }));
  $('treeGuests').replaceChildren(...guests.map(g=>treeItem('guest',g.contactId,g.name,{x:g.tile.x,y:g.tile.y,w:1,h:1},'Gast','guest')));
  $('roomCount').textContent=(L.floors??[]).length;$('buildingCount').textContent=(L.structures??[]).length;
  $('objectCount').textContent=(L.furniture??[]).length;$('guestCount').textContent=guests.length;
  if(!$('treeGuests').childElementCount)$('treeGuests').append(el('p',{className:'subtext',textContent:'Keine Gäste im Hof.'}));
  if(!$('treeBuildings').childElementCount)$('treeBuildings').append(el('p',{className:'subtext',textContent:'Noch keine Gebäude im Hof.'}));
  markTree();applyFilter();
 }
}
function markTree(){
 const thing=A()?.thing,current=thing?`${thing.type}:${thing.id}`:'';
 for(const item of document.querySelectorAll('.tree-item')){
  const active=item.dataset.thing===current;item.setAttribute('aria-pressed',String(active));
  if(active){item.closest('details').open=true;item.scrollIntoView({block:'nearest'});}
 }
}
const beforeFilter=new Map();
function applyFilter(){
 const query=$('treeSearch').value.trim().toLowerCase();let total=0;
 for(const group of document.querySelectorAll('.tree-group')){
  let visible=0;
  for(const item of group.querySelectorAll('.tree-item,.resident')){const match=!query||item.textContent.toLowerCase().includes(query);item.hidden=!match;if(match)visible++;}
  total+=visible;
  if(query){if(!beforeFilter.has(group))beforeFilter.set(group,group.open);group.open=visible>0;group.hidden=visible===0;}
  else{group.hidden=false;if(beforeFilter.has(group))group.open=beforeFilter.get(group);}
 }
 if(!query)beforeFilter.clear();
 $('treeNoMatch').hidden=!query||total>0;
}
$('treeSearch').addEventListener('input',applyFilter);

/* ---------- inspector ---------- */
const bar=(label,value,max,color,text)=>el('div',{className:'bar-row'},el('span',{textContent:label,title:label}),
 el('span',{className:'bar-track'},Object.assign(el('i'),{style:`width:${Math.max(0,Math.min(100,value/max*100))}%;background:${color}`})),el('b',{textContent:text??String(value)}));
const rows=(target,items)=>{const key=JSON.stringify(items);if(target.dataset.rows===key)return;target.dataset.rows=key;
 target.replaceChildren(...items.map(([k,v])=>el('div',{},el('dt',{textContent:k}),el('dd',{textContent:v??'–'}))));};
const hungerColor=v=>v>=78?'#d07a5c':v>=55?'#d9a441':'#7fb46a';
const kindLabel={room:'Raum',object:'Einrichtung',building:'Gebäude',guest:'Gast'};
function drawPortrait(person,thing){
 const canvas=$('inspPortrait'),ctx=canvas.getContext('2d');ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,112,112);
 const g=ctx.createLinearGradient(0,0,0,112);g.addColorStop(0,'#2b352b');g.addColorStop(1,'#1a201a');ctx.fillStyle=g;ctx.fillRect(0,0,112,112);
 if(person){
  const color=A().snapshot.people.find(p=>p.id===person.id)?.color;
  ctx.globalAlpha=.2;ctx.fillStyle=color??'#aebfa0';ctx.fillRect(0,0,112,112);ctx.globalAlpha=1;
  A().drawFigure(ctx,{id:person.id,name:person.name,color,activity:person.activity,x:56,y:86,base:38,showLabel:false});
 }else{
  ctx.strokeStyle=thing?'#f0c275':'#4a5a4a';ctx.lineWidth=4;ctx.lineJoin='round';ctx.setLineDash(thing?[]:[8,8]);
  ctx.strokeRect(30,34,52,44);if(thing){ctx.fillStyle='rgba(240,194,117,.15)';ctx.fillRect(30,34,52,44);}
 }
}
function renderInspector(){
 const api=A(),world=api?.snapshot;if(!world)return;
 const person=world.residents.find(r=>r.id===api.selected),thing=person?null:api.thing,L=world.localLayout;
 $('secState').hidden=$('secActions').hidden=$('secPersonalChronicle').hidden=!person;
 renderPersonalChronicle();
 $('secEvidence').hidden=!person||$('alphaEvidence').hidden;
 $('secObject').hidden=!thing;
 $('inspKind').textContent=person?'Bewohner':thing?kindLabel[thing.type]??'Objekt':'Keine Auswahl';
 $('selectionStatus').textContent=person?`Auswahl: ${person.name}`:thing?`Auswahl: ${thing.label}`:'Keine Auswahl';
 $('centerSelection').disabled=!person&&!thing;
 drawPortrait(person,thing);
 if(person){
  const hunger=world.lifeSummary?.hunger?.[person.id],tile=person.localTile,room=tile&&L?roomOf(L,tile.x,tile.y):null;
  const vitals=api.dossierVitals?.[person.id]??null;
  const needs=[];
  if(Number.isFinite(hunger))needs.push(bar('Hunger',hunger,100,hungerColor(hunger),`${hunger}`));
  if(Number.isFinite(vitals?.energy))needs.push(bar('Energie',vitals.energy,100,vitals.energy<=35?'#d07a5c':vitals.energy<=55?'#d9a441':'#7fb46a',`${vitals.energy}`));
  if(Number.isFinite(vitals?.hygiene))needs.push(bar('Hygiene',vitals.hygiene,100,vitals.hygiene<=43?'#d07a5c':vitals.hygiene<=65?'#d9a441':'#6fa8c9',`${vitals.hygiene}`));
  if(Number.isFinite(vitals?.bladder))needs.push(bar('Harndrang',vitals.bladder,100,vitals.bladder>=73?'#d07a5c':vitals.bladder>=50?'#d9a441':'#8f86c4',`${vitals.bladder}`));
  const key=JSON.stringify(needs.map(n=>n.textContent));
  if($('inspNeeds').dataset.rows!==key){$('inspNeeds').dataset.rows=key;$('inspNeeds').replaceChildren(...needs);}
  const wallet=world.house?.market?.wallets?.[person.id];
  rows($('inspFacts'),[['Aktivität',api.activityLabel(person.activity)],['Ort',room?.title??'Hof'],['Kachel',tile?`${tile.x} / ${tile.y}`:'–'],
   ['Ziel',person.localGoal?`${person.localGoal.x} / ${person.localGoal.y}`:'kein Wegziel'],
   ...(wallet?[['Guthaben',api.euros.format((wallet.balanceCents??0)/100)]]:[])]);
  return;
 }
 if(!thing)return;
 $('inspectorTitle').textContent=thing.label;
 const r=thing.rect,inside=p=>p.localTile&&p.localTile.x>=r.x&&p.localTile.x<r.x+r.w&&p.localTile.y>=r.y&&p.localTile.y<r.y+r.h;
 const links=[];let facts=[['Position',`${r.x} / ${r.y}`],['Größe',`${r.w} × ${r.h} Kacheln`]],summary='';
 if(thing.type==='room'){
  const room=(L.floors??[]).find(x=>x.id===thing.id),people=world.residents.filter(inside),objects=(L.furniture??[]).filter(f=>f.room===thing.id||(f.x>=r.x&&f.x<r.x+r.w&&f.y>=r.y&&f.y<r.y+r.h));
  const owner=world.residents.find(p=>p.id===room?.residentId);
  summary=`${api.roomShortLabel(room)} · ${people.length} anwesend`;
  facts=[['Art',api.roomShortLabel(room)],['Zugang',room?.access==='RESIDENT_ONLY'?'Nur Bewohner des Zimmers':'Gemeinschaftlich'],...(owner?[['Bewohnt von',owner.name]]:[]),...facts,['Einrichtung',`${objects.length} Objekte`],['Anwesend',people.length?people.map(p=>p.name).join(', '):'niemand']];
  for(const p of people)links.push(el('button',{type:'button',className:'chip',textContent:p.name,onclick:()=>api.selectResident(p.id,true)}));
  for(const f of objects.slice(0,14))links.push(el('button',{type:'button',className:'chip ghost',textContent:f.label??api.furnitureName(f.kind),onclick:()=>api.selectThing({type:'object',id:f.id??`${f.kind}:${f.x}:${f.y}`,label:f.label??api.furnitureName(f.kind),rect:{x:f.x,y:f.y,w:f.w,h:f.h}},true)}));
 }else if(thing.type==='object'){
  const object=(L.furniture??[]).find(f=>(f.id??`${f.kind}:${f.x}:${f.y}`)===thing.id),room=object&&roomOf(L,object.x,object.y),owner=world.residents.find(p=>p.id===object?.owner);
  summary=`${room?.title??'Hof'}${owner?` · gehört ${owner.name}`:''}`;
  facts=[['Art',api.furnitureName(object?.kind)],['Raum',room?.title??'Hof'],...(owner?[['Eigentum von',owner.name]]:[]),['Begehbar',object?.solid?'Nein, Hindernis':'Ja'],...facts];
  if(room)links.push(el('button',{type:'button',className:'chip',textContent:room.title,onclick:()=>api.selectThing({type:'room',id:room.id,label:room.title,rect:{x:room.x,y:room.y,w:room.w,h:room.h}},true)}));
  if(owner)links.push(el('button',{type:'button',className:'chip',textContent:owner.name,onclick:()=>api.selectResident(owner.id,true)}));
 }else if(thing.type==='building'){
  const building=world.house?.construction?.structures?.find(b=>b.id===thing.id),stand=world.house?.market?.stands?.find(s=>s.id===thing.id);
  summary=stand?'Marktstand im Hof':'Gebäude im Hof';
  facts=[['Art',stand?'Marktstand':'Gemeinschaftsgebäude'],...(stand?[['Bestand',`${stand.stock.bread} Brote · ${stand.stock.apple} Äpfel`]]:[]),...((building?.services??[]).length?[['Dienste',building.services.map(s=>s.kind).join(', ')]]:[]),...facts];
 }else{
  const guest=(world.externalVisitors??[]).find(g=>g.contactId===thing.id);
  summary=`Gast · eingeladen von ${world.residents.find(p=>p.id===guest?.inviterId)?.name??'–'}`;facts=[['Status',guest?.status??'–'],...facts];
 }
 $('inspector').textContent=summary;rows($('objectDetails'),facts);$('objectLinks').replaceChildren(...links);
}
$('centerSelection').onclick=()=>{const api=A();if(api.selected)api.centerOnPerson(api.selected);else if(api.thing?.rect){const r=api.thing.rect;api.centerOn({x:r.x-9,y:r.y-6,w:r.w+18,h:r.h+12});}};

/* ---------- statistics & history ---------- */
let history=[],series='hunger';
const ACTS=['WAIT','TRAVEL','ACTION','WORK','REST','LEISURE','PROJECT'];
function renderStats(world){
 const api=A(),people=world.residents,n=Math.max(1,people.length);
 const counts=Object.fromEntries(ACTS.map(a=>[a,0]));for(const p of people)counts[p.activity]=(counts[p.activity]??0)+1;
 $('statActivities').replaceChildren(...Object.entries(counts).filter(([a,c])=>c||ACTS.slice(0,5).includes(a)).map(([a,c])=>bar(api.activityLabel(a),c,n,api.activityColor(a),`${c}`)));
 const hunger=world.lifeSummary?.hunger??{};
 $('statHunger').replaceChildren(...people.filter(p=>Number.isFinite(hunger[p.id])).map(p=>bar(p.name,hunger[p.id],100,hungerColor(hunger[p.id]),`${hunger[p.id]}`)));
 const fridge=world.lifeSummary?.fridge,house=world.household,econ=economyFlowSummary(world);
 rows($('statSupply'),[['Kühlschrank',fridge?`Brot ${fridge.bread} · Obst ${fridge.apple}`:'–'],['Gemeinschaftskasse',house?api.euros.format(house.balanceCents/100):'–'],
  ['Reserviert',house?api.euros.format((house.reservedCents??0)/100):'–'],
  ...(econ.residentWalletsCents!==null?[['Persönliche Wallets',`${api.euros.format(econ.residentWalletsCents/100)} (${econ.residentWalletCount})`],['Gesamtes Stadtgeld',api.euros.format(econ.combinedKnownCents/100)]]:[]),
  ['Offene Aufträge',world.livelihood?.availableOffers??'–'],['Mahlzeiten zuletzt',String(world.lifeSummary?.recentMeals?.length??0)]]);
 const events=api.events,byCategory={};for(const e of events){const c=api.eventCategory(e);byCategory[c]=(byCategory[c]??0)+1;}
 rows($('statWorld'),[['Weltzeit',api.formatSimTime(world.simMinute)],['Journalversion',String(world.version)],['Verarbeitete Aufgaben',String(world.processedTasks??'–')],
  ['KI-Entscheidungen',String(world.cognition?.recorded??0)],['Geladene Ereignisse',`${events.length}${Object.keys(byCategory).length?' · '+Object.entries(byCategory).map(([k,v])=>`${({BUILD:'Bau',SUPPLY:'Versorgung',MARKET:'Handel',SOCIAL:'Soziales',ACTIVITY:'Aktivitäten'})[k]??k} ${v}`).join(' · '):''}`]]);
}
function sample(world){
 history=appendObservationSample(history,world);
 if(layout.btab==='history'&&!layout.noBottom)drawChart();
}
const SERIES={resident:{lines:[['personal','Hunger der ausgewählten Person','#d9a441']],range:[0,100],unit:''},hunger:{lines:[['avg','Ø Hunger','#d9a441'],['max','Höchster Hunger','#d07a5c']],range:[0,100],unit:''},
 funds:{lines:[['funds','Gemeinschaftskasse','#7fb46a']],unit:' €'},activity:{lines:[['busy','Beschäftigte Bewohner','#6fa8c9']],range:[0,100],unit:' %'},
 food:{lines:[['food','Brot & Obst','#d9a441'],['produce','Gemüse','#7fb46a'],['depot','Außendepot','#8f86c4']],unit:''},
 water:{lines:[['water','Haushaltstank','#6fa8c9'],['well','Brunnen','#8f86c4']],unit:''},work:{lines:[['earned','Erwirtschaftet','#7fb46a']],unit:' €'}};
function drawChart(){
 const canvas=$('historyChart');if(!canvas||canvas.offsetParent===null)return;
 const box=canvas.getBoundingClientRect(),dpr=Math.min(2,window.devicePixelRatio||1);
 canvas.width=box.width*dpr;canvas.height=box.height*dpr;
 const ctx=canvas.getContext('2d');ctx.setTransform(dpr,0,0,dpr,0,0);
 const w=box.width,h=box.height,pad={l:54,r:14,t:12,b:22},spec=SERIES[series],actor=A()?.selected,person=A()?.snapshot?.residents?.find(p=>p.id===actor),data=history.slice(-600).map(d=>series==='resident'?{...d,personal:residentHunger(d,person?.id)}:d);
 if(w<80||h<45)return;
 ctx.font='10.5px "JetBrains Mono",monospace';ctx.textBaseline='middle';
 const values=data.flatMap(d=>spec.lines.map(([k])=>d[k])).filter(Number.isFinite);
 let [lo,hi]=spec.range??[Math.min(...values,0),Math.max(...values,1)];if(hi-lo<1e-6)hi=lo+1;if(!spec.range){const m=(hi-lo)*.1;lo-=m;hi+=m;}
 const span=(data.at(-1)?.m??0)-(data[0]?.m??0);
 const X=i=>pad.l+(span>0?(data[i].m-data[0].m)/span*(w-pad.l-pad.r):0),Y=v=>pad.t+(1-(v-lo)/(hi-lo))*(h-pad.t-pad.b);
 for(let i=0;i<=4;i++){const v=lo+(hi-lo)*i/4,y=Y(v);ctx.strokeStyle='#283128';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(pad.l,y);ctx.lineTo(w-pad.r,y);ctx.stroke();
  ctx.fillStyle='#727b6b';ctx.textAlign='right';ctx.fillText((Math.abs(hi-lo)<8?v.toFixed(1):Math.round(v))+spec.unit,pad.l-6,y);}
 if(data.length>=2){
  ctx.textAlign='center';for(const i of [...new Set(w<500?[0,data.length-1]:[0,Math.floor((data.length-1)/2),data.length-1])]){const label=A().formatSimTime(data[i].m),half=ctx.measureText(label).width/2;ctx.fillText(label,Math.max(half+2,Math.min(w-half-2,X(i))),h-9);}
  for(const [key,,color] of spec.lines){
   ctx.beginPath();let started=false;data.forEach((d,i)=>{if(!Number.isFinite(d[key])){started=false;return;}started?ctx.lineTo(X(i),Y(d[key])):ctx.moveTo(X(i),Y(d[key]));started=true;});
   ctx.strokeStyle=color;ctx.lineWidth=1.8;ctx.lineJoin='round';ctx.stroke();
   ctx.fillStyle=color;for(const [i,d] of data.entries())if(Number.isFinite(d[key])){ctx.beginPath();ctx.arc(X(i),Y(d[key]),1.6,0,Math.PI*2);ctx.fill();}
  }
 }
 const legend=$('chartLegend'),labels=spec.lines.map(([key,label,color])=>[series==='resident'?(person?.name??'Keine Person ausgewählt')+' · Hunger':label,color,data.at(-1)?.[key]]),legendKey=JSON.stringify(labels);
 if(legend.dataset.rows!==legendKey){legend.dataset.rows=legendKey;legend.replaceChildren(...labels.map(([label,color,last])=>{const dot=el('span',{className:'chart-dot'});dot.style.background=color;return el('span',{className:'chart-key'},dot,el('span',{textContent:`${label}: ${Number.isFinite(last)?last+spec.unit:'–'}`}));}));}
 $('chartCaption').textContent=series==='resident'&&!person?'Wähle einen Bewohner aus.':data.length<2?'Noch weniger als zwei Messpunkte. Weitere Daten folgen mit der Simulationszeit.':`${data.length} Messpunkte · ${A().formatSimTime(data[0].m)} bis ${A().formatSimTime(data.at(-1).m)} · nur diese geöffnete Weltansicht, keine lückenlose Messung`;
}
$('chartSeries').addEventListener('click',event=>{const b=event.target.closest('button[data-series]');if(!b)return;series=b.dataset.series;
 for(const o of $('chartSeries').querySelectorAll('button')){o.classList.toggle('selected',o===b);o.setAttribute('aria-pressed',String(o===b));}drawChart();});
new ResizeObserver(drawChart).observe($('dockBottom'));

/* ---------- live evidence: public projection only ---------- */
let researchWorld=null;
function handoffButton(options,worldId){
 const b=el('button',{type:'button',className:'ghost research-handoff',textContent:'Als Forschungsnotiz'});
 b.onclick=()=>openHandoff(options,worldId);return b;
}
function openHandoff(options,worldId){
 const api=A(),url=api?.snapshot?.id===worldId?api.researchHandoffUrl(options):null;
 if(!url){$('researchHandoffStatus').textContent='Übergabe nicht verfügbar. Aktualisiere die Weltansicht und öffne sie aus dem lokalen Studio.';return;}
 location.assign(url);
}
function updateHandoffAvailability(){const allowed=!!A()?.canResearchHandoff();$('researchHandoff').hidden=!allowed;for(const b of document.querySelectorAll('.research-handoff'))b.hidden=!allowed;}
$('researchNewNote').onclick=()=>openHandoff({personId:$('researchPerson').value||null},A()?.snapshot?.id);

function renderResearch(){
 const api=A(),world=api?.snapshot;if(!world)return;
 const person=$('researchPerson'),previous=researchWorld===world.id?person.value:'';
 researchWorld=world.id;
 const names=new Map((world.residents??[]).map(p=>[p.id,p.name]));
 const options=[['','Alle Bewohner'],...names];
 const optionKey=JSON.stringify(options);
 if(person.dataset.options!==optionKey){person.dataset.options=optionKey;person.replaceChildren(...options.map(([value,textContent])=>el('option',{value,textContent})));}
 person.value=names.has(previous)?previous:'';
 const signals=observationSignals(world),signalBox=$('researchSignals'),signalKey=JSON.stringify([world.id,signals]);
 if(signalBox.dataset.rows!==signalKey){signalBox.dataset.rows=signalKey;signalBox.replaceChildren(...(signals.length?signals.map(signal=>{
  const b=el('button',{type:'button',className:'research-signal'},el('strong',{textContent:signal.title}),el('span',{textContent:signal.observation}),el('small',{textContent:signal.question}));
  b.onclick=()=>{$('researchCategory').value=signal.category;renderResearch();};return el('div',{className:'research-note-row'},b,handoffButton({signalId:signal.id},world.id));
 }):[el('p',{className:'research-empty',textContent:'Keine der derzeit definierten Auffälligkeiten in dieser Momentaufnahme. Das ist kein Gesundheits- oder Integritätsnachweis.'})]));}
 const evidence=observationEvidence(api.events,{person:person.value,category:$('researchCategory').value,routine:$('researchRoutine').checked});
 $('researchCoverage').textContent=`${evidence.loaded} geladene öffentliche Einträge · ${evidence.matching} passend · ${evidence.rows.length} angezeigt`+(evidence.from===null?'':` · ${api.formatSimTime(evidence.from)} – ${api.formatSimTime(evidence.to)}`);
 const target=$('researchEvidence'),key=JSON.stringify([world.id,evidence.rows,options]);
 if(target.dataset.rows!==key){target.dataset.rows=key;target.replaceChildren(...(evidence.rows.length?evidence.rows.map(e=>{
  const name=names.get(e.personId),row=el(name?'button':'div',{className:'research-event'},el('span',{className:'research-event-meta',textContent:`${api.formatSimTime(eventMinute(e))} · #${e.sequence}`}),el('strong',{textContent:[name,eventDescription(e)].filter(Boolean).join(' · ')}));
  if(name){row.type='button';row.onclick=()=>api.selectResident(e.personId,true);}return el('div',{className:'research-note-row'},row,handoffButton({sequence:e.sequence},world.id));
 }):[el('p',{className:'research-empty',textContent:'Keine passenden öffentlichen Belege im geladenen Ausschnitt.'})]));}
 updateHandoffAvailability();
}
for(const id of ['researchPerson','researchCategory','researchRoutine'])$(id).addEventListener('change',renderResearch);
$('researchTrends').onclick=()=>selectBottomTab('history');
const mirrorFreshness=()=>{$('researchFreshness').textContent=$('homeFreshness').textContent;$('researchFreshness').dataset.stale=$('homeFreshness').dataset.stale??'false';updateHandoffAvailability();};
new MutationObserver(mirrorFreshness).observe($('homeFreshness'),{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['data-stale']});mirrorFreshness();
const mirrorJournal=()=>{const src=$('journalStatus'),dest=$('researchJournalStatus');dest.hidden=src.hidden;dest.textContent=src.textContent;};
new MutationObserver(mirrorJournal).observe($('journalStatus'),{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['hidden']});mirrorJournal();

/* ---------- world events ---------- */
function renderHome(world){
 const h=homeOverview(world),fmt=v=>v??'–',money=v=>v===null?'–':A().euros.format(v/100);
 const text=(id,value)=>{const e=$(id);if(e.textContent!==String(value))e.textContent=value;};
 text('homeFood',fmt(h.food));text('homeFoodDetail',`Brot ${fmt(h.bread)} · Äpfel ${fmt(h.apple)}`);
 text('homeWater',fmt(h.water));text('homeWaterDetail',`Brunnen: ${fmt(h.well)} Einh.`);
 const econ=economyFlowSummary(world);
 text('homeCash',money(h.cash));text('homeCashDetail',`Erwerb: ${money(h.earned)} · reserviert ${money(h.reserved)}${econ.residentWalletsCents!==null?` · Wallets ${money(econ.residentWalletsCents)}`:''}`);
 text('homeProduce',fmt(h.produce));text('homeProduceDetail',h.crops===null?'Beete unbekannt':`${h.crops.length} Beete · ${h.crops.filter(c=>c.state==='Erntereif').length} erntereif`);
 const put=(id,lines)=>{const box=$(id),key=JSON.stringify(lines);if(box.dataset.rows===key)return;box.dataset.rows=key;box.replaceChildren(...lines.map(([label,value])=>el('div',{className:'home-row'},el('span',{textContent:label}),el('strong',{textContent:String(value)}))));};
 put('homeWork',[['Offene Angebote',fmt(h.offers)],['Aktueller Auftrag',h.work?h.work.name:h.workKnown?'Keiner':'Unbekannt'],...(h.work?[['Bestätigte Arbeit',`${fmt(h.work.minutes)} / ${fmt(h.work.required)} Min.`]]:[])]);
 put('homeSupply',[['Außendepot',fmt(h.depot)],['Unterwegs',fmt(h.cargo)],['Aufgabe',h.supply?`${h.supply.name} · ${h.supply.phase} · ${fmt(h.supply.quantity)} ${h.supply.food}`:h.supplyKnown?'Keine aktiv':'Unbekannt'],['Bestellung',h.pending?`${fmt(h.pending.quantity)} ${h.pending.food} · ${h.pending.due===null?'Zeit offen':'frühestens '+A().formatSimTime(h.pending.due)}`:'Keine gemeldet'],...(h.logistics?[['Rechnerischer Hinweis','Transportbedarf']]:[])]);
 put('homeGarden',h.crops?.length?h.crops.map((c,i)=>[`${i+1} · ${c.name}`,`${c.state}${c.state==='Wächst'&&c.progress!==null?' · '+c.progress+' %':''}`]):[['Beete',h.crops===null?'Unbekannt':'Keine']]);
}
window.addEventListener('alw:snapshot',({detail})=>{buildTree(detail.snapshot);renderStats(detail.snapshot);renderHome(detail.snapshot);sample(detail.snapshot);applyFilter();if(layout.btab==='research')renderResearch();});
window.addEventListener('alw:events',()=>{if(layout.btab==='research')renderResearch();renderPersonalChronicle();});
function renderPersonalChronicle(){
 const api=A(),person=api?.selected,feed=residentChronicle(api?.events??[],person);
 $('personalCoverage').textContent=person?`${feed.matching} passende von ${feed.loaded} geladenen öffentlichen Ereignissen · ohne Routine · bis zu 8 sichtbar · keine vollständige Lebensgeschichte`:'Keine Person ausgewählt';
 const target=$('personalChronicle'),key=JSON.stringify([person,feed.rows]);if(target.dataset.rows===key)return;target.dataset.rows=key;
 target.replaceChildren(...(feed.rows.length?feed.rows.map(e=>el('li',{},el('small',{className:'subtext',textContent:`${api.formatSimTime(eventMinute(e))} · #${e.sequence}`}),el('span',{textContent:eventDescription(e)}))):[el('li',{className:'subtext',textContent:'Keine passenden Einträge im geladenen Ausschnitt.'})]));
}
$('personalTrend').onclick=()=>{if(layout.noBottom)toggleDock('bottom',true);selectBottomTab('history');document.querySelector('[data-series=resident]').click();};
window.addEventListener('alw:inspector',()=>{renderInspector();if(series==='resident'&&layout.btab==='history')drawChart();});
window.addEventListener('alw:select',()=>{markTree();if(layout.noRight&&(A().selected||A().thing))toggleDock('right',true);});

/* ---------- keyboard shortcuts ---------- */
$('shortcutsBtn').onclick=()=>$('shortcuts').showModal();
function stepResident(direction){
 const api=A(),people=api.snapshot?.residents??[];if(!people.length)return;
 const index=people.findIndex(p=>p.id===api.selected);
 api.selectResident(people[(index+direction+people.length)%people.length].id,true);
}
document.addEventListener('keydown',event=>{
 if(event.ctrlKey||event.metaKey||event.altKey||document.querySelector('dialog[open]'))return;
 const typing=event.target.closest?.('input,select,textarea');
 if(typing){if(event.key==='Escape')event.target.blur();return;}
 const api=A(),key=event.key.length===1?event.key.toLowerCase():event.key;
 const onButton=event.target.closest?.('button,summary,a');
 const actions={
  ' ':()=>{if(onButton)return false;$('pause').click();},
  '1':()=>document.querySelector('.speed[data-speed="1"]').click(),'2':()=>document.querySelector('.speed[data-speed="2"]').click(),'3':()=>document.querySelector('.speed[data-speed="4"]').click(),
  n:()=>$('step').click(),'+':()=>api.setZoom(1.25),'=':()=>api.setZoom(1.25),'-':()=>api.setZoom(1/1.25),'0':()=>api.setCamera(),
  ArrowLeft:()=>api.pan(60,0),ArrowRight:()=>api.pan(-60,0),ArrowUp:()=>api.pan(0,60),ArrowDown:()=>api.pan(0,-60),
  j:()=>stepResident(1),k:()=>stepResident(-1),c:()=>$('centerSelection').click(),
  f:()=>{if(api.selected)$('followPerson').click();},i:()=>{if(api.selected)$('inspectInventory').click();},
  Escape:()=>api.deselect(),'/':()=>{toggleDock('left',true);$('treeSearch').focus();},
  l:()=>toggleDock('left'),r:()=>toggleDock('right'),u:()=>toggleDock('bottom'),
  d:()=>{if(!$('alphaViewToggle').hidden)$('alphaViewToggle').click();},'?':()=>$('shortcuts').showModal()
 };
 const action=actions[key];
 if(!action||(key.startsWith('Arrow')&&onButton&&event.target.id!=='world'&&event.target.getAttribute('role')==='tab'))return;
 if(action()!==false)event.preventDefault();
});
new MutationObserver(()=>{if(document.body.classList.contains('alpha-life-view')&&layout.btab==='city')selectBottomTab('journal');}).observe(document.body,{attributes:true,attributeFilter:['class']});

const entry=new URLSearchParams(location.search);
if(entry.get('public')!=='1'&&['world','development','diagnostics','system','city'].includes(entry.get('studio'))){layout.noBottom=false;layout.btab=entry.get('studio')==='world'?'home':entry.get('studio')==='city'?'city':'ops';if(compact()&&entry.get('studio')==='world')layout.noBottom=true;}
applyLayout();selectBottomTab(layout.btab);
if(A()?.snapshot){buildTree(A().snapshot);renderStats(A().snapshot);renderHome(A().snapshot);renderInspector();}
