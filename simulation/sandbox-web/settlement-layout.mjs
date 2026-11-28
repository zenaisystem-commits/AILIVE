/** Active settlement floor plan for newly created worlds.
 * The P07 revision string is a persisted layout contract, NOT the identity of
 * a separate world. Existing journals retain their original saved geometry.
 * Do not change the revision or coordinates without an explicit migration.
 */
import {createHash} from 'node:crypto';
import {findTilePath} from '../dist/core/local-navigation.js';
import {P07_ROOM_SITE} from '../dist/core/domain-residential-housing.js';
import {HOUSE_RESIDENTS} from './house-residents.mjs';

export const HOUSE_LAYOUT_REVISION='ALW_OPEN_COMMONSPACE_PROPOSAL_P07';
const W=80,H=45,TILE=10, ENVELOPE={x:3,y:3,w:74,h:31};
const room=(id,title,kind,contextId,x,y,w,h,extra={})=>({id,title,kind,contextId,x,y,w,h,...extra});
const privateRooms=[
 room('room-lea','Leas Zimmer','private','home',3,3,11,13,{residentId:'lea'}),
 room('room-mia','Mias Zimmer','private','home',14,3,11,13,{residentId:'mia'}),
 room('room-tim','Tims Zimmer','private','home',3,23,11,11,{residentId:'tim'}),
 room('room-jonas','Jonas’ Zimmer','private','home',14,23,11,11,{residentId:'jonas'}),
 room('room-sarah','Sarahs Zimmer','private','home',61,25,8,9,{residentId:'sarah'}),
 room('room-nora','Noras Zimmer','private','home',69,25,8,9,{residentId:'nora'})
].map(r=>({...r,access:'RESIDENT_ONLY',doorId:`room-door-${r.residentId}`}));
const vacantSite=P07_ROOM_SITE;
const vacantRoom=room(vacantSite.unit.roomId,'Freies Zimmer','vacant','home',
 vacantSite.room.x,vacantSite.room.y,vacantSite.room.w,vacantSite.room.h,
 {residentId:null,access:'SHARED_UNASSIGNED',doorId:vacantSite.unit.doorId});
const sharedRooms=[
 room('shared-kitchen','Küche & Essen','kitchen','cafe',35,3,26,19),
 room('shared-workshop','Werkstatt & Lernen','workshop','work',61,3,16,10),
 room('shared-living','Wohnzimmer','living','work',61,13,16,10),
 room('shared-bath','Bad','bath','street',25,25,13,9),
 room('shared-wc','Separates WC','wc','street',38,25,7,9),
 room('entrance-hall','Diele & Eingang','entrance','street',45,25,8,9),
 room('shared-utility','Hauswirtschaft','utility','street',53,25,8,9),
 room('shared-pantry','Vorratskammer','pantry','cafe',25,13,10,9),
 room('shared-courtyard','Gemeinschaftshof','yard','park',1,34,78,10)
];
const structuralRooms=[...privateRooms,vacantRoom,...sharedRooms.filter(r=>r.kind!=='yard')];
const doors=[
 {id:'room-door-lea',x:8,y:15,roomId:'room-lea'},
 {id:'room-door-mia',x:19,y:15,roomId:'room-mia'},
 {id:'room-door-tim',x:8,y:23,roomId:'room-tim'},
 {id:'room-door-jonas',x:19,y:23,roomId:'room-jonas'},
 {id:'room-door-sarah',x:65,y:25,roomId:'room-sarah'},
 {id:'room-door-nora',x:73,y:25,roomId:'room-nora'},
 {id:vacantSite.unit.doorId,...vacantSite.door,roomId:vacantRoom.id},
 {id:'vacant-kitchen-threshold',x:35,y:9,roomId:'shared-kitchen'},
 {id:'shared-workshop-door',x:69,y:12,roomId:'shared-workshop'},
 {id:'living-workshop-threshold',x:69,y:13,roomId:'shared-living'},
 {id:'shared-living-door',x:69,y:22,roomId:'shared-living'},
 {id:'shared-bath-door',x:31,y:25,roomId:'shared-bath'},
 {id:'shared-wc-door',x:41,y:25,roomId:'shared-wc'},
 {id:'entrance-hall-door',x:49,y:25,roomId:'entrance-hall'},
 {id:'shared-utility-door',x:57,y:25,roomId:'shared-utility'},
 {id:'shared-pantry-door',x:29,y:21,roomId:'shared-pantry'},
 {id:'front-door',x:49,y:33,roomId:'entrance-hall'}
];
const F=(id,kind,x,y,w,h,roomId,extra={})=>({id,kind,x,y,w,h,room:roomId,solid:true,...extra});
const D=(id,kind,x,y,w,h,roomId,extra={})=>({id,kind,x,y,w,h,room:roomId,solid:false,...extra});
const furniture=[],bedAnchors=[],spawns=[],wardrobes={};
for(const r of privateRooms){
 const id=r.residentId, upper=r.y===3;
 const bedY=upper?r.y+2:r.y+r.h-5,bedX=r.x+2;
 const wardrobeX=r.w<=8?r.x+1:r.x+r.w-4,wardrobeY=r.y+1;
 furniture.push(
  D(`${r.id}-bed`,'bed',bedX,bedY,3,4,r.id,{owner:id}),
  F(`${r.id}-wardrobe`,'wardrobe',wardrobeX,wardrobeY,3,1,r.id,{owner:id,storageId:`wardrobe-${id}`}),
  F(`${r.id}-desk`,'desk',r.x+r.w-3,r.y+3,2,3,r.id,{owner:id}),
  D(`${r.id}-rug`,'rug',r.x+2,r.y+4,3,3,r.id),
  F(`${r.id}-plant`,'plant',r.x+1,r.y+4,1,1,r.id)
 );
 bedAnchors.push({id:`home-bed-${id}`,contextId:'home',x:bedX+1,y:bedY+1,purpose:'REST'});
 spawns.push({personId:id,contextId:'home',x:r.x+Math.floor(r.w/2),y:r.y+Math.floor(r.h/2)});
 wardrobes[id]={x:wardrobeX,y:wardrobeY};
}
furniture.push(
 D(vacantSite.unit.bedId,'bed',vacantSite.bed.x-1,vacantSite.bed.y-1,2,3,vacantRoom.id,{owner:null,plain:true}),
 F('vacant-wardrobe','wardrobe',vacantSite.wardrobe.x,vacantSite.wardrobe.y,2,1,vacantRoom.id,{owner:null}),
 F('k-fridge','fridge',38,4,2,1,'shared-kitchen',{anchor:'house-pantry'}),
 F('k-cabinet','pantrycabinet',42,4,3,1,'shared-kitchen',{storageId:'house-cabinet'}),
 F('k-counter','counter',46,4,10,2,'shared-kitchen'),
 F('k-tank','tank',57,4,1,1,'shared-kitchen',{anchor:'house-water-tank'}),
 F('k-dining','diningtable',46,11,8,4,'shared-kitchen',{seats:8}),
 D('k-chairs','stools',46,15,8,1,'shared-kitchen'),
 F('k-plant','plant',37,18,1,1,'shared-kitchen'),
 F('w-workbench','workbench',64,5,8,2,'shared-workshop'),
 F('w-tools','toolrack',75,5,1,4,'shared-workshop'),
 F('w-books','bookshelf',62,6,1,3,'shared-workshop'),
 F('w-desk','desk',72,7,1,2,'shared-workshop'),
 D('w-rug','rug',67,7,3,3,'shared-workshop'),
 F('l-sofa','sofa',65,16,6,2,'shared-living'),
 F('l-coffee','coffeetable',67,19,3,1,'shared-living'),
 F('l-media','media',64,14,5,1,'shared-living'),
 F('l-shelf','bookshelf',74,15,1,3,'shared-living'),
 F('l-armchair','armchair',72,18,1,1,'shared-living'),
 D('l-rug','rug',64,16,7,5,'shared-living'),
 D('b-shower','shower',35,27,2,2,'shared-bath'),
 D('b-toilet','toilet',27,28,1,1,'shared-bath'),
 F('b-basin','vanity',31,27,1,1,'shared-bath'),
 F('b-tub','bathtub',27,30,2,3,'shared-bath'),
 D('wc-toilet','toilet',40,28,1,1,'shared-wc'),
 F('wc-basin','basin',42,27,1,1,'shared-wc'),
 F('h-coat','coatrack',46,28,1,1,'entrance-hall'),
 F('h-bench','bench',50,28,1,1,'entrance-hall'),
 F('u-washer','washer',54,27,1,1,'shared-utility'),
 F('u-dryer','dryer',55,27,1,1,'shared-utility'),
 F('u-shelf','shelf',58,28,1,3,'shared-utility'),
 F('p-shelf-1','shelf',27,15,1,4,'shared-pantry'),
 F('p-shelf-2','shelf',31,17,1,3,'shared-pantry'),
 F('y-well','well',30,37,2,2,'shared-courtyard'),
 F('y-garden-1','gardenbed',13,40,6,2,'shared-courtyard'),
 F('y-garden-2','gardenbed',60,40,6,2,'shared-courtyard'),
 F('y-tree','tree',72,39,1,1,'shared-courtyard')
);
const windows=[
 ...['room-lea','room-mia','room-vacant','shared-kitchen','shared-workshop'].map(id=>{
  const r=structuralRooms.find(r=>r.id===id);return {id:`window-${id}`,room:id,side:'n',x:r.x+Math.max(2,Math.floor(r.w/3)),y:3,w:Math.min(3,r.w-4)};
 }),
 ...['room-tim','room-jonas','shared-bath','shared-wc','shared-utility','room-sarah','room-nora'].map(id=>{
  const r=structuralRooms.find(r=>r.id===id);return {id:`window-${id}`,room:id,side:'s',x:r.x+2,y:33,w:Math.min(3,r.w-4)};
 }),
 {id:'window-shared-living',room:'shared-living',side:'e',x:76,y:16,w:3}
];
const fixtures={bathToilet:{x:27,y:28},bathShower:{x:35,y:27},wcToilet:{x:40,y:28}};
const careRooms=[
 {id:'shared-bath',x:25,y:25,w:13,h:9,doorId:'shared-bath-door',fixtures:{TOILET:fixtures.bathToilet,SHOWER:fixtures.bathShower}},
 {id:'shared-wc',x:38,y:25,w:7,h:9,doorId:'shared-wc-door',fixtures:{TOILET:fixtures.wcToilet}}
];
const points=[
 {id:'house-pantry',label:'Kühlschrank',contextId:'cafe',x:38,y:5,purpose:'SOCIAL'},
 {id:'house-table',label:'Esstisch',contextId:'cafe',x:45,y:12,purpose:'SOCIAL'},
 {id:'house-sofa',label:'Sofa',contextId:'work',x:66,y:18,purpose:'REST'},
 {id:'house-reading',label:'Leseplatz',contextId:'work',x:73,y:19,purpose:'REST'},
 {id:'house-workbench',label:'Werkstatt',contextId:'work',x:66,y:7,purpose:'EXPLORE'},
 {id:'house-hall',label:'Gemeinschaftsdiele',contextId:'street',x:42,y:23,purpose:'EXPLORE'},
 {id:'house-front-door',label:'Haustür',contextId:'street',x:49,y:32,purpose:'EXPLORE'},
 {id:'yard-fresh-air',label:'Ruhe im Freien',contextId:'park',x:43,y:38,purpose:'REST'},
 {id:'yard-walk',label:'Hof erkunden',contextId:'park',x:68,y:39,purpose:'EXPLORE'},
 {id:'yard-meeting',label:'Gemeinschaftshof',contextId:'park',x:22,y:38,purpose:'SOCIAL'}
];
export const HOUSE_WATER_CONFIG=Object.freeze({well:{x:32,y:38},tank:{x:57,y:5},capacity:600,openingWater:60,
 rechargePerDay:20,maxExtractionPerDay:40,canisterCapacity:10,pumpMinutes:3,pourMinutes:1,refillBelow:60,energyCost:4,quality:'UTILITY_ONLY'});
const CABINET_ACCESS={x:42,y:5};
// Open-plan architectural thresholds: no closed doors, no walls, and no gameplay objects.
// These passages provide a genuinely shared communal heart instead of a new long corridor.
const openPlanTiles=new Set([
 ...Array.from({length:12},(_,i)=>`${42+i},21`),
 ...Array.from({length:4},(_,i)=>`60,${17+i}`),
 ...Array.from({length:4},(_,i)=>`61,${17+i}`)
]);

const key=(x,y)=>`${x},${y}`;
const inside=(r,x,y)=>x>=r.x&&x<r.x+r.w&&y>=r.y&&y<r.y+r.h;
export function compileHouseLayout(){
 const doorTiles=new Set(doors.map(d=>key(d.x,d.y))),obstacles=new Map();
 function solid(x,y,type){if(x>=0&&x<W&&y>=0&&y<H&&!doorTiles.has(key(x,y))&&!openPlanTiles.has(key(x,y)))obstacles.set(key(x,y),type);}
 function edge(r,type){for(let x=r.x;x<r.x+r.w;x++){solid(x,r.y,type);solid(x,r.y+r.h-1,type);}for(let y=r.y;y<r.y+r.h;y++){solid(r.x,y,type);solid(r.x+r.w-1,y,type);}}
 edge({x:0,y:0,w:W,h:H},'boundary');edge(ENVELOPE,'wall');
 for(const r of structuralRooms)edge(r,'wall');
 for(const f of furniture)if(f.solid)for(let x=f.x;x<f.x+f.w;x++)for(let y=f.y;y<f.y+f.h;y++){
  if(doorTiles.has(key(x,y)))throw Error(`HOUSE_FURNITURE_ON_DOOR:${f.id}`);
  if(obstacles.has(key(x,y)))throw Error(`HOUSE_FURNITURE_OVERLAP:${f.id}@${x},${y}`);
  obstacles.set(key(x,y),'furniture');
 }
 const blocked=[...obstacles].map(([loc,kind])=>{const [x,y]=loc.split(',').map(Number);return {x,y,kind};}).sort((a,b)=>a.y-b.y||a.x-b.x);
 const regions=[...structuralRooms.map(({contextId,x,y,w,h})=>({contextId,x,y,w,h})),{contextId:'park',x:1,y:34,w:78,h:10}];
 const covered=(x,y)=>regions.some(r=>inside(r,x,y));const runs=[];
 for(let y=0;y<H;y++)for(let x=0;x<W;){if(covered(x,y)){x++;continue;}const start=x;while(x<W&&!covered(x,y))x++;runs.push({contextId:'street',x:start,y,w:x-start,h:1});}
 const previous=new Map();for(const r of runs){const id=`${r.x}/${r.w}`,old=previous.get(id);if(old&&old.y+old.h===r.y){old.h++;continue;}const added={...r};regions.push(added);previous.set(id,added);}
 return {blocked,regions};
}
const compiled=compileHouseLayout(),BLOCKED=new Set(compiled.blocked.map(p=>key(p.x,p.y)));
const layoutHash=createHash('sha256').update(JSON.stringify({structuralRooms,doors,furniture,windows,careRooms,points,blocked:compiled.blocked})).digest('hex').slice(0,16);
export const HOUSE_LAYOUT=Object.freeze({schemaVersion:2,revision:HOUSE_LAYOUT_REVISION,layoutHash,width:W,height:H,tileSize:TILE,
 envelope:ENVELOPE,floors:[...structuralRooms,sharedRooms.find(r=>r.kind==='yard')],privateRooms,vacantRoom,sharedRooms,
 obstacles:compiled.blocked,doors,furniture,windows,careRooms,points,regions:compiled.regions,bedAnchors,
 cabinet:{id:'house-cabinet',x:42,y:4,access:CABINET_ACCESS},wardrobes,
 bathroom:{...careRooms[0],toilet:fixtures.bathToilet,shower:fixtures.bathShower},
 worldEdge:{id:'future-neighborhood',x:78,y:39,kind:'RESERVED_ONLY',active:false},
 construction:{courtyardId:'courtyard-commons',status:'UNBUILT',publicationAllowed:false}});
export function makeHouseLocalSpaceConfig(people=HOUSE_RESIDENTS){
 if(!Array.isArray(people)||people.length!==6||new Set(people.map(p=>p.id)).size!==6||people.some(p=>!spawns.some(s=>s.personId===p.id)))throw Error('HOUSE_SIX_FOUNDERS_REQUIRED');
 return {schemaVersion:9,width:W,height:H,blocked:compiled.blocked.map(({x,y})=>({x,y})),
  zones:compiled.regions.map(r=>({...r})),doors:doors.map(({id,x,y})=>({id,x,y,initiallyOpen:true})),
  spawns:people.map(p=>({...spawns.find(s=>s.personId===p.id)})),
  autonomy:{schemaVersion:1,intervalMinutes:15,landmarks:[...points.map(({label:_l,...p})=>({...p})),...bedAnchors.map(b=>({...b}))]},
  perception:{schemaVersion:1,intervalMinutes:12,radiusTiles:7},
  privateRooms:privateRooms.map(r=>({personId:r.residentId,x:r.x,y:r.y,w:r.w,h:r.h,doorId:r.doorId})),
  houseProfile:{schemaVersion:1,layoutRevision:HOUSE_LAYOUT_REVISION,layoutHash,
   careRooms:careRooms.map(r=>({...r,fixtures:{...r.fixtures}})),pantry:{x:38,y:5},
   cabinet:{x:42,y:4,contextId:'cafe'},wardrobes:Object.fromEntries(Object.entries(wardrobes).map(([id,p])=>[id,{...p}])),
   navigation:{schemaVersion:4,policy:'RECOVER_FROM_FAILED_GOALS_V4'},
   foodDepot:{x:10,y:37,contextId:'park',opening:{bread:48,apple:48}}}};
}
export function verifyHouseGeometry(){
 const cfg=makeHouseLocalSpaceConfig(),open=p=>p.x>=0&&p.x<W&&p.y>=0&&p.y<H&&!BLOCKED.has(key(p.x,p.y));
 if(compiled.regions.length>128)throw Error(`HOUSE_REGION_LIMIT:${compiled.regions.length}`);
 for(let y=0;y<H;y++)for(let x=0;x<W;x++)if(open({x,y})){
  const count=compiled.regions.filter(r=>inside(r,x,y)).length;
  if(count!==1)throw Error(`HOUSE_REGION_MAPPING:${x},${y}:${count}`);
 }
 const targets=[...cfg.spawns,...cfg.autonomy.landmarks,...doors,...careRooms.flatMap(r=>Object.values(r.fixtures)),HOUSE_WATER_CONFIG.well,HOUSE_WATER_CONFIG.tank,CABINET_ACCESS];
 const graph={width:W,height:H,blocked:BLOCKED};
 for(const p of cfg.spawns)for(const t of targets){if(!open(t))throw Error(`HOUSE_BLOCKED_ANCHOR:${t.id??t.personId??key(t.x,t.y)}`);
  if(!findTilePath(graph,p,t))throw Error(`HOUSE_DISCONNECTED:${p.personId}->${t.id??key(t.x,t.y)}`);}
 for(const r of privateRooms){const w=wardrobes[r.residentId];if(!BLOCKED.has(key(w.x,w.y)))throw Error(`HOUSE_WARDROBE_NOT_SOLID:${r.residentId}`);}
 return {revision:HOUSE_LAYOUT_REVISION,layoutHash,width:W,height:H,privateRooms:privateRooms.length,vacantRooms:1,
  serviceRooms:sharedRooms.filter(r=>r.kind!=='yard').length,doors:doors.length,regions:compiled.regions.length,
  blocked:compiled.blocked.length,furniture:furniture.length,anchors:cfg.autonomy.landmarks.length};
}
