/** Canonical tiles are the ONLY size authority for appearance and collisions.
 * Historically the separate ART_SIZES table shrank furniture dramatically,
 * especially wide sofas, tables and cupboards. Padding here is a small visual
 * margin INSIDE the real footprint; no artificial physical dimension remains.
 */
export const FURNITURE_FIT = Object.freeze({
 rug:.96, yogamat:.96, gardenbed:.96, tree:.98, well:.96,
 bed:.94, desk:.93, sofa:.95, diningtable:.95, stools:.93,
 fridge:.94, counter:.96, pantrycabinet:.94, wardrobe:.94,
 bookshelf:.93, shelf:.93, workbench:.96, toolrack:.93,
 armchair:.92, coffeetable:.94, media:.95, bathtub:.93,
 toilet:.9, shower:.95, basin:.9, vanity:.92,
});
/** A centered appearance inside the canonical reserved footprint. */
export function furnitureArtBox(item,tileSize=10){
 if(!item||!Number.isFinite(item.x)||!Number.isFinite(item.y)||!(item.w>0)||!(item.h>0)||!(tileSize>0))throw new RangeError('INVALID_FURNITURE_ART_FOOTPRINT');
 const fit=FURNITURE_FIT[item.kind]??.93;
 const w=item.w*fit,h=item.h*fit;
 return {x:(item.x+(item.w-w)/2)*tileSize,y:(item.y+(item.h-h)/2)*tileSize,w:w*tileSize,h:h*tileSize};
}

export function drawArtImage(ctx,img,item,{repeat=false,sourceRect,shadow=false}={}){
 const {x,y,w,h}=furnitureArtBox(item);
 ctx.save();
 try{
  ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
  if(shadow){
   ctx.shadowColor='rgba(22,13,8,.24)';ctx.shadowBlur=1.8;ctx.shadowOffsetX=.3;ctx.shadowOffsetY=.7;
  }
  if(repeat){
   const spacing=w/item.w,size=Math.min(spacing-.6,h-.6,7);
   for(let i=0;i<item.w;i++)ctx.drawImage(img,x+(i+.5)*spacing-size/2,y+(h-size)/2,size,size);
  }else if(sourceRect&&sourceRect[0]+sourceRect[2]<=img.naturalWidth&&sourceRect[1]+sourceRect[3]<=img.naturalHeight){
   ctx.drawImage(img,...sourceRect,x,y,w,h);
  }else{
   // External cutouts keep their original proportions. The outer margin also
   // keeps their contact shadow away from the neighboring tiles.
   const scale=Math.min((w-.5)/img.naturalWidth,(h-.5)/img.naturalHeight);
   const dw=img.naturalWidth*scale,dh=img.naturalHeight*scale;
   ctx.drawImage(img,x+(w-dw)/2,y+(h-dh)/2,dw,dh);
  }
 }finally{ctx.restore();}
}

/** Art is normalized to its catalog footprint; all empty areas stay transparent. */
export function drawPurchasedFurnishing(ctx,item){
 if(!item)return;
 const color=item.color??'#a68b6b';
 const rect=(x,y,w,h,fill,r=.04)=>{ctx.fillStyle=fill;ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fill();ctx.stroke();};
 const oval=(x,y,rx,ry,fill)=>{ctx.fillStyle=fill;ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,Math.PI*2);ctx.fill();ctx.stroke();};
 const line=(x,y,X,Y,fill)=>{ctx.strokeStyle=fill;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(X,Y);ctx.stroke();ctx.strokeStyle='#42352b';};
 ctx.save();ctx.strokeStyle='#42352b';ctx.lineWidth=.038;
 try{
  ctx.beginPath();ctx.rect(0,0,1,1);ctx.clip();
  if(item.kind==='finish'){ctx.fillStyle=color;ctx.fillRect(0,0,1,1);}
  // New catalog forms are shared by all material/color variants. The old IDs
  // retain their established art and the same compact, non-blocking footprint.
  if(item.form){
   const diamond=(x,y,r,fill)=>{ctx.fillStyle=fill;ctx.beginPath();ctx.moveTo(x,y-r);ctx.lineTo(x+r,y);ctx.lineTo(x,y+r);ctx.lineTo(x-r,y);ctx.closePath();ctx.fill();ctx.stroke();};
   // Compact urban design objects. Neutral outlines and material highlights,
   // rather than the warm wood contour used for the original catalog.
   const urban=['loft','contemporary','brutalist','midcentury','studio','gallery'].includes(item.style);
   if(urban){
    ctx.beginPath();ctx.rect(0,0,1,1);ctx.clip();
    ctx.strokeStyle='#20262b';ctx.lineWidth=.022;
    const ink='#20262b',highlight='#d5d8d8';
    const poly=(points,fill)=>{ctx.fillStyle=fill;ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();ctx.fill();ctx.stroke();};
    const stroke=(x,y,X,Y,c=ink,w=.025)=>{ctx.save();ctx.lineWidth=w;ctx.strokeStyle=c;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(X,Y);ctx.stroke();ctx.restore();};
    const variant=['loft','contemporary','brutalist','midcentury','studio','gallery'].indexOf(item.style);
    switch(item.form){
     case 'full-sofa':{
      const arm=variant===2?.18:variant===1?.09:.12;
      rect(.05,.17,.90,.67,ink,.055);rect(.07,.13,.86,.62,color,variant===1?.14:.05);
      rect(.07,.13,.86,.23,color,.05);rect(.08,.36,arm,.39,color,.035);rect(.92-arm,.36,arm,.39,color,.035);
      const n=variant===3?2:3;for(let i=0;i<n;i++)rect(.09+arm+i*(.82-2*arm)/n,.40,(.82-2*arm)/n-.012,.30,color,.035);
      stroke(.12,.21,.88,.21,highlight,.016);if(variant===3)for(const x of [.16,.84])rect(x,.78,.035,.12,'#b58d54',.008);
      if(variant===4)stroke(.18,.79,.82,.79,'#6ac1e0',.02);return;}
     case 'full-coffee':{
      for(const x of [.17,.77])rect(x,.48,.06,.32,variant===3?'#a77b4f':ink,.012);
      if(variant===1||variant===3){oval(.50,.43,.43,.29,color);oval(.50,.39,.40,.25,color);stroke(.25,.36,.69,.28,highlight,.014);}
      else{rect(.07,.16,.86,.55,ink,.025);rect(.07,.12,.86,.52,color,.025);stroke(.12,.17,.87,.17,highlight,.018);if(variant===5)rect(.20,.25,.26,.20,'#dfb768',.015);}
      return;}
     case 'full-bed':{
      rect(.06,.05,.88,.90,ink,.04);rect(.08,.06,.84,.19,color,.04);rect(.10,.22,.80,.69,'#e1ded5',.065);
      for(const x of [.15,.53])rect(x,.25,.32,.16,variant===4?'#8498aa':'#f0eeea',.055);
      rect(.11,.45,.78,.43,color,.035);stroke(.15,.51,.85,.51,highlight,.025);
      if(variant===5){rect(.14,.73,.72,.11,'#dca25f',.01);}else if(variant===0||variant===2){for(const x of [.26,.49,.72])stroke(x,.57,x,.83,ink,.009);}
      return;}
     case 'full-cabinet':{
      rect(.08,.16,.84,.65,ink,.028);rect(.08,.12,.84,.62,color,.025);const n=variant===3?2:3;
      for(let i=0;i<n;i++){const x=.11+i*.78/n;rect(x,.25,.76/n,.45,color,.01);stroke(x+.06,.47,x+.13,.47,variant===3?'#d0a25d':highlight,.026);}
      stroke(.13,.18,.87,.18,highlight,.017);if(variant===0||variant===3)for(const x of [.15,.82])rect(x,.76,.035,.12,ink,.004);return;}
     case 'full-kitchen':{
      rect(.04,.12,.92,.76,ink,.025);rect(.06,.11,.88,.62,color,.02);rect(.12,.18,.37,.43,'#a7b0b1',.045);rect(.16,.22,.29,.34,'#65767b',.035);
      stroke(.31,.18,.31,.11,highlight,.025);rect(.57,.17,.30,.45,'#252a2d',.018);
      for(const [x,y] of [[.65,.28],[.79,.28],[.65,.48],[.79,.48]]){oval(x,y,.052,.071,'#59636a');oval(x,y,.033,.045,'#252a2d');}
      stroke(.11,.78,.89,.78,highlight,.02);return;}
     case 'full-vanity':{
      rect(.10,.17,.80,.68,color,.04);rect(.10,.12,.80,.52,variant===2?'#b4b4ae':'#e5e3da',.06);
      oval(.50,.38,.29,.19,'#b4c1c1');oval(.50,.40,.23,.13,'#77898c');stroke(.50,.18,.50,.32,ink,.035);oval(.50,.42,.028,.035,ink);
      stroke(.24,.72,.76,.72,highlight,.025);return;}
     case 'full-desk':{
      for(const x of [.11,.84])rect(x,.41,.06,.43,ink,.01);rect(.05,.17,.90,.52,color,.025);stroke(.09,.21,.91,.21,highlight,.016);
      rect(.31,.10,.38,.30,ink,.023);rect(.33,.12,.34,.23,variant===4?'#4e91b2':'#6b838c',.012);rect(.48,.40,.04,.12,ink,.005);
      rect(.32,.53,.33,.10,'#393e41',.012);for(let i=0;i<6;i++)stroke(.35+i*.045,.55,.35+i*.045,.61,highlight,.008);
      if(variant===4){for(const x of [.17,.77]){rect(x,.23,.10,.24,ink,.02);oval(x+.05,.37,.03,.055,'#778c9a');}}return;}
     case 'full-bench':{
      rect(.35,.07,.30,.84,ink,.04);for(const y of [.20,.76])rect(.12,y,.76,.075,'#6b7378',.025);
      rect(.24,.11,.52,.49,color,.06);rect(.27,.65,.46,.22,color,.05);stroke(.32,.17,.32,.54,highlight,.018);
      if(variant===4)stroke(.69,.16,.69,.58,'#74cce4',.021);return;}
     case 'planter':{
      // The empty spaces between leaves remain transparent, never painted ground.
      const leaves=[[[.35,.13],[.54,.08],[.68,.18],[.45,.31]],[[.18,.30],[.49,.08],[.77,.29],[.69,.45]],[[.24,.19],[.75,.18],[.50,.07],[.80,.41]],[[.22,.22],[.74,.23],[.47,.08],[.28,.43]],[[.13,.23],[.87,.22],[.49,.06],[.78,.39]],[[.19,.29],[.75,.15],[.45,.07],[.82,.39]]][variant];
      for(const [i,[x,rawY]] of leaves.entries()){const y=Math.max(rawY,variant===0?.26:.18);stroke(.5,.64,x,y,'#385d49',.035);ctx.save();ctx.translate(x,y);ctx.rotate((x-.5)*1.9);oval(0,0,variant===0?.065:.12,variant===0?.22:.15,['#547557','#345b47','#739281','#497354'][i]);ctx.restore();}
      if(variant===2){poly([[.26,.61],[.74,.61],[.68,.90],[.32,.90]],color);stroke(.32,.68,.68,.68,highlight,.015);}else{oval(.5,.86,.24,.06,ink);poly([[.24,.60],[.76,.60],[.68,.86],[.32,.86]],color);oval(.5,.60,.26,.075,'#45463b');stroke(.32,.68,.36,.80,highlight,.014);}return;}
     case 'floor-light':{
      oval(.5,.87,.28,.055,ink);
      if(variant===0){for(const x of [.25,.5,.75])stroke(x,.86,.50,.36,color,.055);poly([[.32,.15],[.67,.15],[.76,.39],[.25,.39]],color);}
      else if(variant===1){ctx.save();ctx.strokeStyle=color;ctx.lineWidth=.045;ctx.beginPath();ctx.moveTo(.27,.86);ctx.bezierCurveTo(.22,.02,.78,.02,.78,.28);ctx.stroke();ctx.restore();oval(.76,.31,.18,.075,color);}
      else if(variant===2||variant===4){rect(.41,.10,.18,.75,color,.014);rect(.46,.14,.08,.58,variant===4?'#78d1ee':'#e4decf',.008);}
      else{stroke(.5,.86,.5,.32,color,.055);if(variant===3)poly([[.34,.12],[.66,.12],[.76,.38],[.24,.38]],color);else oval(.5,.30,.24,.24,'#e6ddd0');}return;}
     case 'device':{
      if(variant===1){rect(.09,.15,.82,.49,ink,.03);rect(.14,.20,.72,.39,color,.008);stroke(.25,.44,.72,.28,'#8bd2d8',.04);rect(.45,.65,.10,.14,ink);rect(.26,.79,.48,.06,color);}
      else if(variant===3){rect(.10,.30,.80,.43,color);rect(.20,.23,.21,.08,ink);oval(.53,.51,.23,.23,ink);oval(.53,.51,.12,.12,'#81979b');}
      else if(variant===4){rect(.26,.10,.48,.79,color,.03);stroke(.32,.18,.32,.77,'#76b5d0',.025);rect(.57,.64,.09,.15,ink,.01);}
      else{rect(.09,.30,.82,.48,color,.035);oval(.33,.54,.17,.17,ink);oval(.33,.54,.10,.10,'#92999e');for(const y of [.43,.51,.59,.67])stroke(.59,y,.82,y,ink,.024);if(variant===0)stroke(.66,.30,.83,.09,color,.025);}return;}
     case 'compact-seat':{
      if(variant===2){poly([[.12,.28],[.75,.20],[.88,.42],[.24,.48]],color);poly([[.24,.48],[.88,.42],[.88,.79],[.24,.87]],'#62686a');poly([[.12,.28],[.24,.48],[.24,.87],[.12,.66]],color);return;}
      for(const x of [.22,.76])stroke(x,.58,x+(x<.5?-.06:.06),.86,ink,.06);rect(.15,.22,.70,.52,color,.12);rect(.19,.46,.62,.32,color,.10);stroke(.25,.49,.75,.49,highlight,.018);if(variant===0||variant===4){stroke(.13,.37,.13,.69,ink,.05);stroke(.87,.37,.87,.69,ink,.05);}return;}
     case 'art-object':{
      if(variant===0){for(const [x,y,X,Y] of [[.17,.76,.50,.13],[.50,.13,.83,.76],[.83,.76,.17,.76],[.17,.76,.72,.42],[.72,.42,.50,.13]])stroke(x,y,X,Y,color,.035);}
      else if(variant===1||variant===2){ctx.save();ctx.strokeStyle=color;ctx.lineWidth=variant===2?.18:.09;ctx.beginPath();ctx.moveTo(.25,.83);ctx.lineTo(.25,.40);ctx.bezierCurveTo(.25,.06,.75,.06,.75,.40);ctx.lineTo(.75,.83);ctx.stroke();ctx.restore();}
      else if(variant===3){poly([[.5,.10],[.76,.27],[.67,.65],[.5,.81],[.33,.65],[.24,.27]],color);stroke(.5,.15,.5,.75,highlight,.02);}
      else if(variant===4){oval(.50,.25,.16,.16,color);poly([[.32,.40],[.68,.40],[.79,.80],[.21,.80]],color);stroke(.40,.43,.32,.73,highlight,.035);}
      else{rect(.24,.60,.52,.24,color);oval(.5,.46,.25,.18,'#d0ad55');poly([[.30,.36],[.70,.36],[.50,.08]],'#416da2');}return;}
     case 'modern-mat':{
      if(variant===1){oval(.5,.5,.38,.44,color);oval(.5,.5,.25,.31,'#d2cbbd');return;}
      if(variant===2){poly([[.08,.22],[.70,.10],[.91,.75],[.40,.90],[.08,.64]],color);stroke(.20,.35,.77,.67,highlight,.03);return;}
      rect(.10,.06,.80,.88,color,.06);if(variant===0||variant===4){for(let i=0;i<6;i++)stroke(.17,.19+i*.12,.83,.19+i*.12,variant===0?highlight:ink,.02);}else if(variant===3){for(let i=0;i<3;i++){ctx.save();ctx.strokeStyle=i%2?ink:highlight;ctx.lineWidth=.04;ctx.beginPath();ctx.moveTo(.18,.28+i*.18);ctx.bezierCurveTo(.4,.10+i*.18,.6,.45+i*.18,.82,.28+i*.18);ctx.stroke();ctx.restore();}}else{rect(.18,.16,.28,.64,'#426d9e');oval(.65,.37,.18,.18,'#d1b35c');}return;}

     case 'wire-stool':if(item.style==='midcentury'){for(const [x,X] of [[.23,.12],[.77,.88],[.42,.50]])stroke(x,.46,X,.86,'#543d32',.07);oval(.50,.40,.38,.26,color);stroke(.26,.35,.70,.35,'#d7ad86',.018);return;}for(const [x,X] of [[.22,.10],[.78,.90],[.37,.57],[.63,.43]])stroke(x,.40,X,.86,ink,.045);stroke(.10,.86,.90,.86,color);oval(.5,.38,.38,.21,color);stroke(.24,.30,.70,.30,highlight,.016);return;
     case 'metal-table':rect(.12,.32,.07,.54,ink,.005);rect(.81,.32,.07,.54,ink,.005);rect(.12,.77,.76,.06,color,.005);poly([[.07,.22],[.81,.22],[.94,.34],[.19,.34]],color);poly([[.19,.34],[.94,.34],[.94,.43],[.19,.43]],ink);stroke(.22,.35,.92,.35,highlight,.012);return;
     case 'locker':rect(.23,.10,.54,.79,color,.015);rect(.28,.15,.44,.69,color,.008);for(let i=0;i<3;i++)stroke(.34,.25+i*.055,.66,.25+i*.055,ink,.025);rect(.61,.47,.06,.13,highlight,.008);stroke(.30,.76,.70,.76,ink);return;
     case 'cage-lamp':oval(.5,.86,.30,.07,ink);rect(.45,.36,.10,.48,ink);oval(.5,.38,.26,.32,color);for(const x of [.29,.40,.60,.71])stroke(x,.20,x,.54,ink,.035);stroke(.27,.38,.73,.38,ink,.035);oval(.5,.13,.22,.07,ink);return;
     case 'cube':poly([[.12,.28],[.70,.12],[.90,.27],[.32,.44]],color);poly([[.12,.28],[.32,.44],[.32,.88],[.12,.71]],'#555b60');poly([[.32,.44],[.90,.27],[.90,.72],[.32,.88]],color);stroke(.34,.45,.88,.29,highlight,.015);return;
     case 'plinth-table':if(item.style==='brutalist'){poly([[.13,.23],[.73,.12],[.90,.31],[.30,.43]],color);poly([[.30,.43],[.90,.31],[.90,.81],[.30,.92]],'#565b5e');poly([[.13,.23],[.30,.43],[.30,.92],[.13,.70]],color);return;}rect(.35,.36,.30,.48,color,.008);oval(.50,.83,.30,.06,ink);oval(.50,.30,.44,.20,color);stroke(.17,.24,.76,.24,highlight,.018);return;
     case 'dome-lamp':oval(.50,.85,.25,.065,ink);rect(.46,.31,.08,.51,color);ctx.fillStyle=color;ctx.beginPath();ctx.arc(.50,.43,.34,Math.PI,0);ctx.closePath();ctx.fill();ctx.stroke();stroke(.19,.43,.81,.43,'#eee3c9',.045);return;
     case 'ring':oval(.50,.83,.27,.055,ink);ctx.save();ctx.lineWidth=.15;ctx.strokeStyle=color;ctx.beginPath();ctx.ellipse(.50,.44,.27,.30,-.3,0,Math.PI*2);ctx.stroke();ctx.restore();return;
     case 'poster':rect(.15,.07,.70,.86,ink,.006);rect(.20,.12,.60,.76,'#deddd6',.003);if(item.style==='loft'||item.style==='brutalist'){for(let i=0;i<4;i++)rect(.24+i*.13,.68-i*.13,.11,.15+i*.13,color,.002);stroke(.23,.79,.76,.79,ink);}else if(item.style==='midcentury'){oval(.49,.40,.23,.23,color);rect(.23,.57,.51,.16,ink,.002);}else if(item.id==='gallery-frame'){rect(.24,.17,.24,.63,color,.002);rect(.50,.17,.25,.31,'#a54d43',.002);rect(.50,.50,.25,.30,ink,.002);}else{poly([[.25,.22],[.71,.17],[.56,.69],[.25,.72]],color);stroke(.29,.80,.72,.80,ink,.035);}return;
     case 'grid-rug':case 'line-rug':rect(.04,.05,.92,.90,color,.015);for(const y of [.18,.34,.50,.66,.82])stroke(.10,y,.90,y,highlight,.012);if(item.form==='grid-rug')for(const x of [.2,.4,.6,.8])stroke(x,.10,x,.90,ink,.016);else {stroke(.12,.08,.12,.92,ink,.035);stroke(.88,.08,.88,.92,ink,.035);}return;
     case 'arc-rug':rect(.04,.05,.92,.90,color,.02);ctx.save();ctx.lineWidth=.11;for(const [r,c] of [[.36,ink],[.24,'#d5cfbc'],[.12,'#9a543d']]){ctx.strokeStyle=c;ctx.beginPath();ctx.arc(.5,.69,r,Math.PI,0);ctx.stroke();}ctx.restore();return;
     case 'slab':rect(.02,.02,.96,.96,color,.002);stroke(0,.52,1,.52,ink,.018);stroke(.35,0,.35,.52,ink,.018);stroke(.74,.52,.74,1,ink,.018);for(const [x,y] of [[.13,.28],[.67,.15],[.53,.73],[.83,.86]])stroke(x,y,x+.08,y+.018,highlight,.008);return;
     case 'dial':oval(.50,.49,.40,.40,color);oval(.50,.49,.33,.33,ink);for(let i=0;i<12;i++){const a=i*Math.PI/6;stroke(.5+Math.cos(a)*.25,.49+Math.sin(a)*.25,.5+Math.cos(a)*.29,.49+Math.sin(a)*.29,highlight,.018);}stroke(.50,.49,.50,.28,highlight,.035);stroke(.50,.49,.69,.55,highlight,.025);return;
     case 'glass-tray':poly([[.12,.27],[.75,.17],[.88,.66],[.25,.80]],color);poly([[.18,.31],[.71,.23],[.81,.62],[.29,.73]],'#a7b3b5');stroke(.25,.35,.65,.29,highlight,.018);return;
     case 'monolith':rect(.13,.79,.74,.11,ink,.003);poly([[.21,.78],[.21,.16],[.46,.12],[.46,.54],[.77,.34],[.77,.78]],color);stroke(.46,.54,.46,.77,highlight,.016);return;
     case 'bar-lamp':rect(.19,.79,.62,.09,ink,.005);rect(.44,.22,.12,.60,color,.008);rect(.30,.11,.40,.18,ink,.005);rect(.34,.14,.32,.10,item.style==='studio'?'#85daf1':'#e4d9bf',.005);return;
     case 'kidney-table':for(const [x,X] of [[.23,.13],[.71,.83],[.46,.51]])stroke(x,.49,X,.87,ink,.045);ctx.fillStyle=color;ctx.beginPath();ctx.moveTo(.09,.43);ctx.bezierCurveTo(.02,.14,.75,.07,.89,.32);ctx.bezierCurveTo(.96,.60,.50,.72,.41,.49);ctx.bezierCurveTo(.32,.40,.20,.67,.09,.43);ctx.fill();ctx.stroke();return;
     case 'turntable':rect(.08,.16,.84,.68,color,.02);rect(.12,.20,.76,.58,ink,.01);oval(.42,.48,.27,.27,'#43484e');oval(.42,.48,.08,.08,'#bcaa77');stroke(.78,.28,.78,.65,highlight,.03);stroke(.78,.65,.55,.61,highlight,.03);return;
     case 'speaker':rect(.23,.07,.54,.86,color,.02);oval(.5,.29,.11,.11,ink);oval(.5,.64,.20,.20,ink);oval(.5,.64,.12,.12,'#909aa3');oval(.5,.64,.04,.04,ink);return;
     case 'controller':rect(.06,.22,.88,.60,color,.02);for(let y=0;y<3;y++)for(let x=0;x<4;x++)rect(.13+x*.12,.29+y*.12,.09,.09,(x+y)%2?'#8195a4':'#4c9bb5',.008);for(let i=0;i<3;i++){stroke(.68+i*.075,.30,.68+i*.075,.69,ink,.025);rect(.65+i*.075,.48+i*.05,.06,.07,highlight,.005);}return;
     case 'headphones':ctx.save();ctx.strokeStyle=color;ctx.lineWidth=.10;ctx.beginPath();ctx.arc(.50,.47,.33,Math.PI,0);ctx.stroke();ctx.restore();rect(.12,.43,.20,.38,ink,.07);rect(.68,.43,.20,.38,ink,.07);rect(.18,.48,.13,.28,color,.04);rect(.69,.48,.13,.28,color,.04);return;
     case 'herringbone':rect(.02,.02,.96,.96,color,.002);for(let y=-.5;y<1.2;y+=.25)for(let x of [.0,.50]){stroke(x,y,x+.25,y+.25,ink,.015);stroke(x+.25,y+.25,x+.50,y,ink,.015);}return;
     case 'terrazzo':rect(.02,.02,.96,.96,color,.002);for(let i=0;i<25;i++){const x=.06+(i*37%87)/100,y=.06+(i*61%87)/100;poly([[x,y],[x+.04,y+.01],[x+.01,y+.045]],i%3===0?ink:highlight);}return;
    }
   }
   switch(item.form){
    case 'stool':rect(.21,.50,.10,.36,'#715d4b');rect(.69,.50,.10,.36,'#715d4b');oval(.5,.48,.37,.26,'#6d5347');oval(.5,.36,.37,.25,color);return;
    case 'table':rect(.17,.45,.09,.43,'#665949');rect(.74,.45,.09,.43,'#665949');rect(.09,.19,.82,.48,color,.06);line(.17,.55,.83,.55,'#bca58c');return;
    case 'beanbag':oval(.5,.67,.43,.24,'#855749');oval(.5,.46,.40,.36,color);line(.25,.44,.67,.67,'#a96751');return;
    case 'chest':rect(.13,.35,.74,.51,color);rect(.10,.21,.80,.29,'#b58c5e');for(const x of [.25,.69])rect(x,.22,.08,.61,'#5e4c3b');rect(.43,.45,.14,.12,'#d9b96f');return;
    case 'crate':rect(.10,.17,.80,.68,color);rect(.20,.27,.60,.48,'#584d40');for(const y of [.30,.50,.70])rect(.11,y,.78,.08,color,.01);return;
    case 'geometric':rect(.05,.08,.90,.84,color);for(const x of [.26,.5,.74])for(const y of [.29,.67])diamond(x,y,.13,'#edd9b2');return;
    case 'border-rug':rect(.04,.08,.92,.84,color);rect(.13,.17,.74,.66,'#eee4d2');rect(.20,.24,.60,.52,color);return;
    case 'ornate':rect(.04,.05,.92,.90,color);rect(.12,.13,.76,.74,'#d5aa7b');rect(.19,.20,.62,.60,color);diamond(.5,.5,.24,'#e1c59a');diamond(.5,.5,.10,'#795a6a');return;
    case 'jute':oval(.5,.5,.45,.42,color);for(const r of [.32,.22,.12])oval(.5,.5,r,r*.86,'#d3b98c');return;
    case 'runner':rect(.22,.04,.56,.92,color);for(const y of [.18,.39,.61,.82])rect(.27,y,.46,.055,'#d1c4b0',.01);return;
    case 'patchwork':for(let y=0;y<3;y++)for(let x=0;x<3;x++)rect(.08+x*.28,.08+y*.28,.28,.28,[color,'#70999e','#d9c49c'][(x+y)%3],.01);return;
    case 'knit':rect(.06,.11,.88,.78,color,.12);for(let y=.22;y<.85;y+=.14)for(let x=.16;x<.85;x+=.18)oval(x,y,.055,.035,'#dec6ca');return;
    case 'fern':case 'cactus':case 'flower':case 'bonsai':{
     oval(.5,.75,.27,.15,'#8a6c53');rect(.27,.55,.46,.30,'#b48664');oval(.5,.56,.23,.10,'#5e4b39');
     if(item.form==='cactus'){rect(.40,.15,.20,.48,color,.10);rect(.23,.31,.19,.15,color,.08);rect(.58,.22,.17,.16,color,.08);}
     else if(item.form==='bonsai'){line(.5,.63,.46,.25,'#76573e');line(.46,.38,.71,.26,'#76573e');oval(.33,.23,.24,.14,color);oval(.69,.22,.22,.15,'#8eab72');}
     else{for(const [x,y] of [[.25,.32],[.72,.34],[.50,.17],[.37,.43],[.63,.45]]){line(.5,.62,x,y,'#597a48');oval(x,y,.12,.10,item.form==='flower'?color:'#719e64');if(item.form==='flower')oval(x,y,.04,.04,'#edd090');}}return;}
    case 'bowl':case 'fruit':oval(.5,.62,.39,.24,color);oval(.5,.48,.37,.21,'#d1b9a1');if(item.form==='fruit')for(const [x,y,c] of [[.32,.45,'#bd6754'],[.58,.40,'#e3b363'],[.65,.56,'#8f9e59']])oval(x,y,.13,.13,c);return;
    case 'glass':case 'vase':oval(.5,.62,.27,.25,color);rect(.41,.17,.18,.33,color);oval(.5,.17,.10,.05,'#687d80');if(item.form==='vase')for(const y of [.44,.59,.72])line(.30,y,.70,y,'#e9d3a9');else line(.36,.49,.36,.71,'#e7f5f1');return;
    case 'candles':for(const [x,y,h] of [[.2,.44,.34],[.43,.21,.57],[.66,.36,.42]]){rect(x,y,.17,h,color);oval(x+.085,y,.085,.04,'#f2e4c7');line(x+.085,y,x+.085,y-.04,'#634d3c');}return;
    case 'sculpture':rect(.19,.73,.62,.13,'#80674b');diamond(.49,.49,.30,color);diamond(.56,.32,.13,'#dfb789');return;
    case 'books':for(let i=0;i<4;i++){rect(.13+i*.035,.19+i*.16,.69-i*.05,.15,[color,'#6b8790','#ad9b63','#d4b49a'][i],.02);line(.25,.25+i*.16,.68,.25+i*.16,'#e6dac6');}return;
    case 'records':rect(.10,.13,.70,.70,color);rect(.20,.23,.70,.70,'#b68b65');oval(.55,.57,.29,.29,'#36383b');oval(.55,.57,.09,.09,'#e0ae70');return;
    case 'clock':rect(.20,.73,.60,.12,'#745b43');oval(.5,.46,.32,.32,color);oval(.5,.46,.25,.25,'#ede2c9');line(.5,.46,.5,.28,'#5d5146');line(.5,.46,.65,.54,'#5d5146');return;
    case 'lantern':rect(.20,.24,.60,.59,color);rect(.29,.32,.42,.41,'#dfd7bf');line(.5,.32,.5,.73,'#657078');line(.20,.24,.5,.10,'#657078');line(.5,.10,.80,.24,'#657078');return;
    case 'basket':oval(.5,.65,.38,.25,color);oval(.5,.46,.38,.22,'#816849');for(const y of [.59,.69,.79])line(.24,y,.76,y,'#dfbf86');return;
    case 'frame':rect(.17,.12,.66,.76,color);rect(.25,.20,.50,.60,'#dfd6b9');diamond(.49,.49,.22,'#709a88');oval(.62,.33,.07,.07,'#e8b66b');return;
    case 'planks':rect(.02,.02,.96,.96,color,.01);for(let y=.2;y<1;y+=.2){line(0,y,1,y,'#6d523d');line((Math.round(y*10)%4===0?.65:.3),y-.2,(Math.round(y*10)%4===0?.65:.3),y,'#6d523d');}return;
    case 'concrete':rect(.02,.02,.96,.96,color,.01);for(const [x,y] of [[.19,.25],[.68,.13],[.78,.64],[.34,.76]])oval(x,y,.035,.025,'#bbc0bf');return;
    case 'tiles':rect(.02,.02,.96,.96,color,.01);for(const v of [.33,.66]){line(0,v,1,v,'#9da49f');line(v,0,v,1,'#9da49f');}return;
    case 'pattern-tiles':rect(.02,.02,.96,.96,color,.01);for(const x of [.25,.75])for(const y of [.25,.75])diamond(x,y,.20,'#76a4a1');return;
    case 'cork':rect(.02,.02,.96,.96,color,.01);for(let i=0;i<17;i++)oval(.08+((i*37)%83)/100,.08+((i*61)%83)/100,.023,.018,'#947650');return;
   }
  }
  switch(item.id){
   case 'round-pouf':oval(.5,.67,.39,.22,'#63526c');oval(.5,.43,.39,.32,color);oval(.5,.43,.28,.23,color);oval(.5,.43,.035,.035,'#6b5579');break;
   case 'floor-tray':rect(.13,.24,.74,.60,'#805631');rect(.18,.19,.64,.55,color);rect(.23,.24,.54,.45,'#d6b381');line(.29,.30,.69,.30,'#91633d');break;
   case 'striped-runner':rect(.12,.04,.76,.92,color);for(let y=.13;y<.91;y+=.14)rect(.15,y,.70,.055,'#ead5ad',.012);break;
   case 'round-mat':oval(.5,.5,.45,.45,color);oval(.5,.5,.32,.32,'#d3c49a');oval(.5,.5,.19,.19,color);break;
   case 'vase-ceramic':oval(.53,.74,.22,.10,'#857463');oval(.5,.54,.26,.30,color);rect(.39,.18,.22,.26,color);oval(.5,.18,.115,.063,'#49666b');break;
   case 'table-lantern':rect(.22,.22,.56,.61,'#66543a');rect(.30,.30,.40,.43,color);rect(.44,.42,.12,.25,'#fff1c2');line(.22,.22,.5,.08,'#aa8550');line(.5,.08,.78,.22,'#aa8550');break;
   case 'succulent-bowl':oval(.5,.65,.39,.25,'#b18768');oval(.5,.48,.37,.23,'#564b36');for(const [x,y] of [[.35,.42],[.59,.48],[.51,.29]]){oval(x,y,.14,.09,color);oval(x,y,.075,.14,'#77995d');}break;
   default:
    if(item.kind==='finish'){
     rect(.02,.02,.96,.96,color,.01);for(const v of item.id==='blue-tiles'?[.25,.5,.75]:[.5]){line(0,v,1,v,'#e8d8bf');line(v,0,v,1,'#e8d8bf');}
    }else if(item.kind==='textile'){rect(.04,.17,.92,.66,color);rect(.13,.25,.74,.50,'#e2c4a0');rect(.22,.33,.56,.34,color);}
    else if(item.kind==='decoration'){oval(.5,.63,.29,.25,'#aa654b');for(const [x,y] of [[.34,.35],[.65,.38],[.5,.23]])oval(x,y,.20,.16,color);}
    else{rect(.09,.15,.82,.70,color,.18);rect(.19,.25,.62,.50,color,.12);}
  }
 }finally{ctx.restore();}
}

const furnishingSpriteCache=new Map();
/** Rasterize once on a transparent surface, then composite like a game sprite.
 * The catalogue and exporter share the exact same drawing routine. */
export function furnishingSprite(item){
 const key=JSON.stringify([item.id,item.kind,item.form,item.style,item.color,item.footprint]);
 if(furnishingSpriteCache.has(key))return furnishingSpriteCache.get(key);
 const {w,h}=item.footprint??{w:1,h:1};
 const canvas=typeof OffscreenCanvas==='function'?new OffscreenCanvas(128,128):globalThis.document?.createElement('canvas');
 if(!canvas)return null;
 canvas.width=128*w;canvas.height=128*h;
 const ctx=canvas.getContext('2d');if(!ctx)return null;
 ctx.scale(canvas.width,canvas.height);drawPurchasedFurnishing(ctx,item);
 if(furnishingSpriteCache.size>=256)furnishingSpriteCache.delete(furnishingSpriteCache.keys().next().value);
 furnishingSpriteCache.set(key,canvas);return canvas;
}
/** Draw confirmed placed objects only. Surface finishes precede textiles and objects;
 * placement affordances belong to the UI, not to asset art. */
export function drawPlacedFurnishings(ctx,design,{base,tx,ty}){
 if(!design||!(base>0))return;
 const products=new Map(design.products.map(p=>[p.id,p]));
 const layer=p=>p.kind==='finish'?0:p.kind==='textile'?1:2;
 const placed=design.orders.filter(o=>o.status==='PLACED'&&products.has(o.productId)).map(o=>({o,p:products.get(o.productId)}));
 placed.sort((a,b)=>layer(a.p)-layer(b.p)||(a.o.tile.y+(a.p.footprint?.h??1))-(b.o.tile.y+(b.p.footprint?.h??1))||a.o.tile.x-b.o.tile.x);
 for(const {o,p} of placed){ctx.save();try{ctx.translate(tx+o.tile.x*base,ty+o.tile.y*base);const sprite=furnishingSprite(p),{w,h}=p.footprint??{w:1,h:1};if(sprite)ctx.drawImage(sprite,0,0,base*w,base*h);else{ctx.scale(base*w,base*h);drawPurchasedFurnishing(ctx,p);}}finally{ctx.restore();}}
}
