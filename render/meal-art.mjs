/** Freestanding meal sprites. No background tile, no simulated inventory. */
export const MEAL_COLORS=Object.freeze({salad:['#75a94d','#c94a3c','#84b98a'],vegetablePan:['#c87e31','#68914c','#cb6245'],potatoSoup:['#d4ad60','#e79145','#e7d6a5'],peaStew:['#789c48','#d5a567','#e38243'],spinachPotato:['#4d8452','#d8bc76','#759b46'],radishSalad:['#a64d57','#eee2cc','#74a255'],tomatoOnion:['#c84835','#d7a3c1','#e7d2ae'],cucumberRadish:['#588d67','#b6445c','#e8ddd4'],strawberrySalad:['#ae303a','#db6553','#628d42'],zucchiniTomato:['#849447','#b83d32','#e6ba63'],peaSpinach:['#8dac45','#38654a','#b6c678'],pepperOnion:['#d18b31','#c34a3e','#e6c1bb']});
export function drawMeal(ctx,id,x,y,r=10){
 const colors=Object.hasOwn(MEAL_COLORS,id)?MEAL_COLORS[id]:null;if(!colors)return false;
 const bowl=['potatoSoup','peaStew','peaSpinach'].includes(id),pan=['vegetablePan','zucchiniTomato','pepperOnion'].includes(id);
 ctx.save();ctx.translate(x,y);ctx.scale(r,r);
 const oval=(x,y,rx,ry,fill)=>{ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,Math.PI*2);ctx.fillStyle=fill;ctx.fill();};
 const wedge=(x,y,rx,ry,fill,angle)=>{ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.beginPath();ctx.moveTo(-rx,0);ctx.quadraticCurveTo(-rx,-ry,0,-ry);ctx.quadraticCurveTo(rx,-ry,rx,0);ctx.lineTo(0,ry);ctx.closePath();ctx.fillStyle=fill;ctx.fill();ctx.restore();};
 oval(0,.19,1,bowl?.76:.69,pan?'#343b3e':'#555e61');oval(0,0,1,.70,pan?'#525b5e':'#e2e4df');oval(0,0,.81,.54,bowl?colors[0]:pan?'#343b3a':'#bfc6bd');
 for(let i=0;i<12;i++){
  const a=i*2.39996,rad=.60*Math.sqrt((i+.5)/12),px=Math.cos(a)*rad,py=Math.sin(a)*rad*.65;
  if(id==='strawberrySalad'&&i%3!==2){wedge(px,py,.12,.14,colors[i%3],a);oval(px-.025,py-.045,.016,.019,'#f0c791');}
  else if(id==='tomatoOnion'&&i%3===1){ctx.beginPath();ctx.ellipse(px,py,.14,.09,0,0,Math.PI*2);ctx.strokeStyle=colors[1];ctx.lineWidth=.045;ctx.stroke();}
  else if(id==='cucumberRadish'){oval(px,py,.15,.095,colors[i%3]);oval(px,py,.075,.045,i%3===0?'#b7d4a5':'#eee2dc');}
  else if(pan){ctx.save();ctx.translate(px,py);ctx.rotate(a);ctx.fillStyle=colors[i%3];ctx.fillRect(-.12,-.052,.24,.104);ctx.restore();}
  else if(id==='peaSpinach'){if(i%2)oval(px,py,.07,.07,colors[0]);else wedge(px,py,.13,.09,colors[1],a);}
  else if(id==='salad'||id==='spinachPotato'){if(i%3===0)wedge(px,py,.17,.11,colors[i%3],a);else oval(px,py,.14,.09,colors[i%3]);}
  else oval(px,py,.15+(i%3)*.025,.095,colors[i%3]);
 }
 oval(-.46,-.48,.19,.035,pan?'#a2a9a5':'#fafaf0');ctx.restore();return true;
}
