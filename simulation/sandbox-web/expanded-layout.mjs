// The host projects the bounds and open passages from the canonical state.
export function layoutWithExpandedBounds(base,config){
 if(base.width===config.width&&base.height===config.height)return base;
 const blocked=new Set(config.blocked.map(({x,y})=>`${x},${y}`));
 return {...base,width:config.width,height:config.height,
  layoutHash:`${base.layoutHash}:${config.width}x${config.height}`,
  regions:config.zones,
  // The authoritative topology includes the new frontier walls after a
  // journalled expansion; they must appear in both route previews and drawings.
  obstacles:[...base.obstacles.filter(({x,y,kind})=>kind!=='boundary'||blocked.has(`${x},${y}`)),
   ...config.blocked.filter(({x,y})=>(x>=base.width||y>=base.height)).map(({x,y})=>({x,y,kind:'boundary'}))],
 };
}
