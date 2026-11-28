/**
 * Reusable, read-only structural contracts for new places and structures.
 * These functions intentionally DON'T approve construction, set permissions,
 * mutate worlds, or replace existing domain business rules.
 */
const fail=(code,detail)=>{throw new Error(`${code}: ${detail}`);};
const integer=(n,min=0)=>Number.isSafeInteger(n)&&n>=min;
const id=x=>typeof x==='string'&&x.length>0&&x.length<=100;
const point=x=>x&&integer(x.x)&&integer(x.y);
const footprint=x=>x&&point(x)&&integer(x.w,1)&&integer(x.h,1);
const within=(p,b)=>p.x>=b.x&&p.y>=b.y&&p.x<b.x+b.w&&p.y<b.y+b.h;
const inMap=(p,width,height)=>point(p)&&p.x<width&&p.y<height;
const unique=(items,kind)=>{
 const ids=new Set();
 for(const item of items){
  if(!id(item?.id)||ids.has(item.id))fail('CONTRACT_ID',`invalid/duplicate ${kind} ID ${item?.id}`);
  ids.add(item.id);
 }
 return ids;
};

/** A single geometry rule serves every registered layout, not a named house. */
export function verifyPlaceLayout(layout){
 if(!layout||!integer(layout.width,1)||!integer(layout.height,1)||!integer(layout.tileSize,1))
  fail('CONTRACT_GEOMETRY','invalid map dimensions');
 const allRooms=[...(layout.privateRooms??[]),...(layout.vacantRoom?[layout.vacantRoom]:[]),...(layout.sharedRooms??[])];
 const rooms=unique(allRooms,'room');
 const furniture=layout.furniture??[],doors=layout.doors??[];
 unique(furniture,'object');unique(doors,'door');
 for(const room of allRooms){
  if(!footprint(room)||room.x+room.w>layout.width||room.y+room.h>layout.height)
   fail('CONTRACT_GEOMETRY',`room ${room.id} outside layout`);
 }
 for(const object of furniture){
  if(!footprint(object)||object.x+object.w>layout.width||object.y+object.h>layout.height)
   fail('CONTRACT_GEOMETRY',`object ${object.id} outside layout`);
  if(!rooms.has(object.room))fail('CONTRACT_REFERENCE',`object ${object.id} has unknown room ${object.room}`);
 }
 for(const door of doors){
  if(!inMap(door,layout.width,layout.height))fail('CONTRACT_GEOMETRY',`door ${door.id} outside layout`);
  if(!rooms.has(door.roomId))fail('CONTRACT_REFERENCE',`door ${door.id} has unknown room ${door.roomId}`);
 }
 return {category:'PLACE',roomCount:allRooms.length,objectCount:furniture.length,doorCount:doors.length};
}

/** A single service/geometry rule serves every building blueprint. */
export function verifyBuildingBlueprint(recipe,contract){
 if(!recipe||!id(recipe.id)||!id(recipe.kind)||!footprint({x:0,y:0,w:recipe.w,h:recipe.h}))
  fail('CONTRACT_BLUEPRINT','invalid identity or dimensions');
 if(!integer(recipe.costCents)||!integer(recipe.workMinutes,1)||
    !integer(recipe.deliveryMinutes)||!recipe.materials||!Object.keys(recipe.materials).length)
  fail('CONTRACT_BLUEPRINT',`invalid costs, material specification or work time: ${recipe.id}`);
 for(const [material,amount] of Object.entries(recipe.materials))
  if(!id(material)||!integer(amount))fail('CONTRACT_RESOURCE',`${recipe.id}: invalid ${material} amount`);
 if(!Array.isArray(recipe.services)||!recipe.services.length)
  fail('CONTRACT_CAPABILITY',`${recipe.id}: no services`);
 const seen=new Set();
 for(const service of recipe.services){
  const rule=contract?.buildingServices?.[service?.kind];
  if(!rule||seen.has(service.kind))fail('CONTRACT_CAPABILITY',`${recipe.id}: unknown/duplicate ${service?.kind}`);
  seen.add(service.kind);
  for(const required of rule.requirements){
   const field=service[required];
   if(field===undefined||field===null)fail('CONTRACT_CAPABILITY',`${recipe.id}: missing ${service.kind}.${required}`);
   if(['offset','seller','counter','delivery'].includes(required)){
    if(!point(field)||field.x>=recipe.w||field.y>=recipe.h)
     fail('CONTRACT_GEOMETRY',`${recipe.id}: service point ${required} outside building`);
   } else if(!integer(field,1))fail('CONTRACT_RESOURCE',`${recipe.id}: invalid ${required}`);
  }
 }
 return {category:'BUILDING',id:recipe.id,services:[...seen]};
}

/** Only verifies the generated shape. Real building permission, collisions,
 * ownership and payments still belong to construction domain validations. */
export function verifySiteGeometry(recipe,parcel,site,layout){
 if(!point(parcel)||!site||!footprint(site)||site.x!==parcel.x||site.y!==parcel.y||
    site.w!==recipe.w||site.h!==recipe.h||site.x+site.w>layout.width||site.y+site.h>layout.height)
  fail('CONTRACT_SITE','footprint outside map or mismatched recipe');
 if(!id(site.areaId)||!point(site.doorTile)||!within(site.doorTile,site)||
    !point(site.storageTile)||!within(site.storageTile,site)||
    !inMap(site.workTile,layout.width,layout.height))
  fail('CONTRACT_SITE','door/storage/work anchor invalid');
 if(Math.max(Math.abs(site.workTile.x-site.doorTile.x),Math.abs(site.workTile.y-site.doorTile.y))>1)
  fail('CONTRACT_SITE','work point not adjacent to door');
 const walls=site.wallTiles??[],keys=new Set();
 for(const tile of walls){
  if(!point(tile)||!within(tile,site))fail('CONTRACT_SITE','wall outside footprint');
  const key=`${tile.x},${tile.y}`;
  if(keys.has(key))fail('CONTRACT_SITE','duplicate wall tile');
  keys.add(key);
 }
 if(keys.has(`${site.doorTile.x},${site.doorTile.y}`)||
    keys.has(`${site.storageTile.x},${site.storageTile.y}`)||
    keys.has(`${site.workTile.x},${site.workTile.y}`))fail('CONTRACT_SITE','door or anchor blocked by walls');
 return {category:'BUILDING',id:recipe.id,areaId:site.areaId,wallCount:walls.length};
}

/** Generic productive location identity/geometry contract; not a crop rule. */
export function verifyProductionSite(plot,layout){
 if(!id(plot?.id)||!id(plot?.contextId)||!inMap(plot,layout.width,layout.height))
  fail('CONTRACT_PRODUCTION','invalid site or location');
 return {category:'PRODUCTION_SITE',id:plot.id,contextId:plot.contextId};
}
