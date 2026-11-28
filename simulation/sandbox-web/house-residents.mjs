/** Founding residents and shared context names; not alternate floor plans. */
export const HOUSE_RESIDENTS=Object.freeze([
 {id:'lea',name:'Lea',color:'#6CCBFF'}, {id:'mia',name:'Mia',color:'#FF86B6'},
 {id:'tim',name:'Tim',color:'#FFBC67'}, {id:'jonas',name:'Jonas',color:'#9C8CFA'},
 {id:'sarah',name:'Sarah',color:'#78E3AE'}, {id:'nora',name:'Nora',color:'#F2D56B'}
].map(p=>Object.freeze({...p,contextId:'home',roomId:`room-${p.id}`,residenceStatus:'RESIDENT'})));
export const HOUSE_ZONES=Object.freeze([
 {id:'home',title:'Privatzimmer',cx:200,cy:150,color:'#9bb9d9'},
 {id:'cafe',title:'Gemeinschaftsküche',cx:330,cy:110,color:'#e5c589'},
 {id:'work',title:'Gemeinschaftsräume',cx:560,cy:145,color:'#b2c9b1'},
 {id:'park',title:'Hof im Freien',cx:400,cy:387,color:'#89bd83'}
]);
export const HOUSE_ROLES=Object.freeze({home:'Persönlicher Rückzug',cafe:'Essen und Austausch',work:'Arbeit, Lernen und Freizeit',park:'Frische Luft und Begegnung'});
