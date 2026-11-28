import {P07_ROOM_SITE} from '../dist/core/domain-residential-housing.js';
import {cottageFixtures} from '../dist/core/construction-catalog.js';

export function layoutWithOccupiedRoom(layout,offers,residents){
 const occupied=offers.find(o=>o.status==='OCCUPIED'&&o.unit.roomId===layout.vacantRoom?.id);
 if(!occupied)return layout;

 const person=residents.find(r=>r.id===occupied.contactId);
 const room={...layout.vacantRoom,kind:'private',title:`Zimmer von ${person.name}`,
  residentId:person.id,access:'RESIDENT_ONLY'};
 return {...layout,vacantRoom:null,privateRooms:[...layout.privateRooms,room],
  floors:layout.floors.map(r=>r.id===room.id?room:r),
  furniture:layout.furniture.map(item=>item.room===room.id?{...item,owner:person.id,
   ...(item.kind==='wardrobe'?{storageId:`wardrobe-${person.id}`}:{})}:item),
  bedAnchors:[...layout.bedAnchors,{id:occupied.unit.bedId,personId:person.id,contextId:'home',
   purpose:'REST',...P07_ROOM_SITE.bed}],
  wardrobes:{...layout.wardrobes,[person.id]:P07_ROOM_SITE.wardrobe}};
}

export function layoutWithCottage(layout,cottage,residents){
 const building=layout.structures?.find(b=>b.id===cottage?.buildingId);
 if(!building)return layout;
 const {unit,bed,care,wardrobe}=cottageFixtures(building);
 const person=residents.find(r=>r.id===cottage.residentId);
 const base={...layout,cottage:{buildingId:building.id,residentId:cottage.residentId},careRooms:[...layout.careRooms,care]};
 if(!person)return base;
 const room={...building.footprint,id:unit.roomId,kind:'private',title:`Wohnhaus von ${person.name}`,
  contextId:'park',residentId:person.id,access:'RESIDENT_ONLY',doorId:unit.doorId};
 return {...base,privateRooms:[...layout.privateRooms,room],
  bedAnchors:[...layout.bedAnchors,{id:unit.bedId,personId:person.id,contextId:'park',purpose:'REST',...bed}],
  wardrobes:{...layout.wardrobes,[person.id]:wardrobe}};
}
