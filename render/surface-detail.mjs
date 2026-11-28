/**
 * Deterministic, non-interactive material finishing for existing furniture.
 * NEVER creates furniture, changes footprint or invents resource/activity state.
 * The details are purely visual: fabric seams, timber grain, surface reflections,
 * foliage texture of the ALREADY existing plants, and soil of existing beds.
 */
const T=10;
function hash(n){let x=Math.imul(n|0,0x45d9f3b);x=(x^(x>>>16))|0;x=Math.imul(x,0x45d9f3b);return (x^(x>>>16))>>>0;}
function seedFor(f){let x=((f.x*3011)^(f.y*4057)^(f.w*251)^(f.h*719))>>>0;for(const c of f.kind)x=hash(x+c.charCodeAt(0));return x;}
function rand(seed){let n=seed>>>0;return ()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296;};}
function round(ctx,x,y,w,h,r){
 const rad=Math.max(0,Math.min(r,Math.abs(w)/2,Math.abs(h)/2));
 ctx.beginPath();ctx.moveTo(x+rad,y);ctx.arcTo(x+w,y,x+w,y+h,rad);ctx.arcTo(x+w,y+h,x,y+h,rad);ctx.arcTo(x,y+h,x,y,rad);ctx.arcTo(x,y,x+w,y,rad);ctx.closePath();
}
function clipRound(ctx,x,y,w,h,r){round(ctx,x,y,w,h,r);ctx.clip();}
function fillRound(ctx,x,y,w,h,r,color){if(w<=0||h<=0)return;ctx.fillStyle=color;round(ctx,x,y,w,h,r);ctx.fill();}
function seam(ctx,x1,y1,x2,y2,color='rgba(62,43,30,.34)',width=.45){ctx.strokeStyle=color;ctx.lineWidth=width;ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke();}
function woodSurface(ctx,x,y,w,h,seed,{grain='#52311e',border='#efc996'}={}){
 if(w<2||h<2)return;
 const r=rand(seed);ctx.save();clipRound(ctx,x,y,w,h,1.15);
 const gleam=ctx.createLinearGradient(x,y,x+w,y+h);gleam.addColorStop(0,'rgba(255,244,217,.20)');gleam.addColorStop(.35,'rgba(255,232,195,.02)');gleam.addColorStop(1,'rgba(47,25,14,.12)');ctx.fillStyle=gleam;ctx.fillRect(x,y,w,h);
 for(let i=0;i<Math.ceil(h/.9);i++){
  const yy=y+i*.9+r()*.3;
  const a=(.07+r()*.13).toFixed(2);seam(ctx,x+.4,yy,x+w-.4,yy,`rgba(63,35,16,${a})`,.25+r()*.25);
 }
 for(let i=0;i<Math.max(4,w*h/14);i++){
  const px=x+r()*w,py=y+r()*h,s=.4+r()*Math.min(5,w*.18);
  seam(ctx,px,py,Math.min(px+s,x+w),py+.15+r()*.27,'rgba(255,238,205,.15)',.26);
 }
 ctx.restore();round(ctx,x,y,w,h,1.1);ctx.strokeStyle=border;ctx.globalAlpha=.40;ctx.lineWidth=.5;ctx.stroke();ctx.globalAlpha=1;
}
function fabric(ctx,x,y,w,h,seed,hue='cream'){
 const r=rand(seed);if(w<=2||h<=2)return;
 ctx.save();clipRound(ctx,x,y,w,h,1.3);
 const gradient=ctx.createLinearGradient(x,y,x+w,y+h);
 gradient.addColorStop(0,'rgba(255,255,255,.27)');gradient.addColorStop(.4,'rgba(255,255,255,.04)');gradient.addColorStop(1,'rgba(18,12,16,.23)');ctx.fillStyle=gradient;ctx.fillRect(x,y,w,h);
 for(let j=0;j<Math.floor((w*h)/7);j++){
  const sx=x+r()*w,sy=y+r()*h;
  seam(ctx,sx,sy,Math.min(x+w,sx+2+r()*3),Math.min(y+h,sy+r()*.55),j%2===0?'rgba(255,251,236,.14)':'rgba(31,24,20,.09)',.25);
 }
 ctx.restore();
}
function rug(ctx,x,y,w,h,seed){
 const r=rand(seed);
 ctx.save();clipRound(ctx,x+1,y+1,w-2,h-2,2);
 const wash=ctx.createLinearGradient(x,y,x+w,y+h);wash.addColorStop(0,'rgba(181,120,75,.18)');wash.addColorStop(.5,'rgba(45,61,61,.08)');wash.addColorStop(1,'rgba(115,53,34,.18)');ctx.fillStyle=wash;ctx.fillRect(x+1,y+1,w-2,h-2);
 ctx.strokeStyle='rgba(108,76,59,.35)';ctx.lineWidth=.55;
 for(let d=2.5;d<5;d+=1.25){round(ctx,x+d,y+d,w-d*2,h-d*2,1);ctx.stroke();}
 for(let i=0;i<8;i++){
  const px=x+5+r()*(w-10),py=y+5+r()*(h-10);
  ctx.save();ctx.translate(px,py);ctx.rotate(Math.PI/4);ctx.strokeStyle=i%2?'rgba(86,70,55,.18)':'rgba(188,144,105,.28)';ctx.lineWidth=.7;ctx.strokeRect(-1.5,-1.5,3,3);ctx.restore();
 }
 for(let yy=y+2;yy<y+h-2;yy+=1.25){seam(ctx,x+2,yy,x+w-2,yy,'rgba(255,244,224,.10)',.3);}
 ctx.restore();
}
function bed(ctx,x,y,w,h,f,seed){
 const headTop=f.head!=='s',qy=headTop?y+h*.43:y+1.8,qh=h*.54-1.8;
 if(!f.plain){
  fabric(ctx,x+1.7,qy,w-3.4,qh,seed);
  ctx.save();clipRound(ctx,x+2,qy,w-4,qh,1);
  for(let i=1;i<5;i++)seam(ctx,x+2.6,qy+qh*i/5,x+w-2.6,qy+qh*i/5,'rgba(250,239,230,.22)',.38);
  for(let i=0;i<3;i++){
   const xx=x+3+i*(w-6)/3;
   seam(ctx,xx,qy+.8,xx+1.4,qy+qh-1,'rgba(0,0,0,.06)',.3);
  }
  ctx.restore();
 }
 const py=headTop?y+2.1:y+h-7.1,pw=w-5.2;
 const g=ctx.createLinearGradient(x+2.6,py,x+2.6,py+4.5);g.addColorStop(0,'#ffffff');g.addColorStop(.52,'#f1e9da');g.addColorStop(1,'#d7cfc8');
 fillRound(ctx,x+2.6,py,pw,4.7,1.6,g);
 seam(ctx,x+3.5,py+3.8,x+w-3.5,py+3.8,'rgba(116,105,93,.25)',.45);
 if(!f.plain)seam(ctx,x+2.2,qy+1,x+w-2.2,qy+1,'rgba(255,244,234,.55)',.6);
}
function sofa(ctx,x,y,w,h,seed){
 const horizontal=w>=h;fabric(ctx,x+1,y+1,w-2,h-2,seed);
 const n=Math.max(1,Math.round(Math.max(w,h)/T));
 for(let i=1;i<n;i++){
  if(horizontal)seam(ctx,x+i*T,y+2.7,x+i*T,y+h-2.8,'rgba(31,35,33,.25)',.6);
  else seam(ctx,x+3,y+i*T,x+w-3,y+i*T,'rgba(31,35,33,.25)',.6);
 }
 ctx.strokeStyle='rgba(255,252,244,.48)';ctx.lineWidth=.65;round(ctx,x+2,y+2,w-4,h-4,3);ctx.stroke();
}
function plant(ctx,x,y,w,h,seed){
 const random=rand(seed),cx=x+w/2,cy=y+h/2;
 ctx.save();
 const shadow=ctx.createRadialGradient(cx+.8,cy+1,1,cx+.8,cy+1,Math.max(w,h)*.53);shadow.addColorStop(0,'rgba(13,17,10,.34)');shadow.addColorStop(1,'rgba(13,17,10,0)');ctx.fillStyle=shadow;ctx.fillRect(x-2,y-2,w+4,h+4);
 ctx.fillStyle='#86583c';ctx.beginPath();ctx.ellipse(cx,cy+1,Math.min(w,h)*.32,Math.min(w,h)*.28,0,0,Math.PI*2);ctx.fill();
 for(let i=0;i<9;i++){
  const a=(i/9)*Math.PI*2+random()*.23,len=(.23+random()*.13)*Math.min(w,h),ex=cx+Math.cos(a)*len,ey=cy+Math.sin(a)*len*.83;
  ctx.save();ctx.translate(ex,ey);ctx.rotate(a+Math.PI/2);
  const g=ctx.createLinearGradient(-1.5,-3.2,2.5,3.2);g.addColorStop(0,'#80ab69');g.addColorStop(1,'#265a35');ctx.fillStyle=g;
  ctx.beginPath();ctx.ellipse(0,0,1.2+random()*.8,2.1+random()*.5,0,0,Math.PI*2);ctx.fill();
  seam(ctx,0,-1.6,0,1.7,'rgba(235,244,174,.30)',.3);
  ctx.restore();
 }
 ctx.restore();
}
function tree(ctx,x,y,w,h,f,seed){
 const random=rand(seed),cx=x+T/2,cy=y+T/2,rr=(f.r??1.8)*T;
 ctx.save();ctx.beginPath();ctx.arc(cx,cy,rr*.97,0,7);ctx.clip();
 for(let i=0;i<85;i++){
  const a=random()*7,r=Math.sqrt(random())*rr*.85,px=cx+Math.cos(a)*r,py=cy+Math.sin(a)*r;
  ctx.fillStyle=['rgba(171,207,111,.30)','rgba(17,67,34,.25)','rgba(112,173,92,.28)'][i%3];
  ctx.beginPath();ctx.ellipse(px,py,1+random()*2,1+random()*2,random()*Math.PI,0,7);ctx.fill();
 }
 ctx.restore();
}
function soil(ctx,x,y,w,h,seed){
 const r=rand(seed);ctx.save();clipRound(ctx,x+2,y+2,w-4,h-4,.8);
 for(let i=0;i<(w*h)/11;i++){
  const xx=x+2+r()*(w-4),yy=y+2+r()*(h-4);
  seam(ctx,xx,yy,xx+(.6+r()*1.4),yy+.2+r()*.4,i%3?'rgba(199,156,111,.32)':'rgba(22,13,8,.25)',.3);
 }
 ctx.restore();
}
function sanitary(ctx,x,y,w,h,seed){
 ctx.save();clipRound(ctx,x+1.4,y+1.4,w-2.8,h-2.8,1.8);
 const g=ctx.createLinearGradient(x,y,x+w,y+h);g.addColorStop(0,'rgba(255,255,255,.5)');g.addColorStop(.5,'rgba(255,255,255,.03)');g.addColorStop(1,'rgba(43,82,97,.17)');ctx.fillStyle=g;ctx.fillRect(x+1.4,y+1.4,w-2.8,h-2.8);
 ctx.restore();
}
export const FINISH_KINDS=new Set(['rug','bed','sofa','armchair','wardrobe','pantrycabinet','desk','photodesk','drawingtable','diningtable','coffeetable','workbench','counter','island','fridge','plant','tree','gardenbed','bathtub','shower','vanity','basin']);
export function finishFurniture(ctx,f,{lod='near'}={}){
 if(!FINISH_KINDS.has(f.kind))return false;
 const x=f.x*T,y=f.y*T,w=f.w*T,h=f.h*T,seed=seedFor(f);
 ctx.save();
 switch(f.kind){
  case 'rug':rug(ctx,x,y,w,h,seed);break;
  case 'bed':bed(ctx,x,y,w,h,f,seed);break;
  case 'sofa':sofa(ctx,x,y,w,h,seed);break;
  case 'armchair':fabric(ctx,x+2,y+2,w-4,h-4,seed);break;
  case 'wardrobe':case 'pantrycabinet':
   woodSurface(ctx,x+.9,y+.9,w-1.8,h-1.8,seed);
   seam(ctx,x+w/2,y+2,x+w/2,y+h-2,'rgba(48,30,20,.3)',.65);break;
  case 'desk':case 'photodesk':case 'drawingtable':
   woodSurface(ctx,x+1,y+1,w-2,h-2,seed);break;
  case 'diningtable':woodSurface(ctx,x+2,y+4,w-4,h-8,seed);break;
  case 'coffeetable':woodSurface(ctx,x+2,y+3,w-4,h-6,seed);break;
  case 'workbench':woodSurface(ctx,x+1.4,y+1.4,w-2.8,h-2.8,seed,{border:'#dbb286'});break;
  case 'counter':woodSurface(ctx,x+1,y+2,w-2,h-4,seed);break;
  case 'island':woodSurface(ctx,x+1,y+2.4,w-2,h-4.8,seed);break;
  case 'fridge':
   ctx.fillStyle='rgba(255,255,255,.37)';ctx.fillRect(x+1.2,y+1,Math.max(1,w*.16),h-2);
   seam(ctx,x+w-2.2,y+1.4,x+w-2.2,y+h-1.4,'rgba(61,70,76,.2)',.65);break;
  case 'plant':plant(ctx,x,y,w,h,seed);break;
  case 'tree':tree(ctx,x,y,w,h,f,seed);break;
  case 'gardenbed':soil(ctx,x,y,w,h,seed);break;
  case 'bathtub':case 'shower':case 'vanity':case 'basin':sanitary(ctx,x,y,w,h,seed);break;
 }
 ctx.restore();return true;
}
