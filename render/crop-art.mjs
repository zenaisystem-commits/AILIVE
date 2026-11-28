// Transparent, world-space crop sprites. The soil is drawn by the static map.
export function cropStage(p){return p.plantedAt===null?'empty':p.ripe?'ripe':p.progress<.18?'sprout':p.progress<.55?'young':'growing';}
export function drawCrop(ctx,p,{x,y,w,h}){
 const stage=cropStage(p);if(stage==='empty'||w<=0||h<=0)return;
 const size={sprout:.26,young:.52,growing:.82,ripe:1}[stage];
 const colors={lettuce:'#73964b',radish:'#567b49',carrot:'#527c42',potato:'#638150',tomato:'#487a45',pepper:'#41704d',spinach:'#356c4c',cucumber:'#487845',onion:'#527e69',zucchini:'#3e764f',peas:'#628b48',strawberry:'#456f47',legacy:'#678e49'};
 const color=colors[p.cropId]??colors.legacy;
 ctx.save();ctx.translate(x,y);ctx.scale(w/6,h/2);ctx.beginPath();ctx.rect(0,0,6,2);ctx.clip();
 const ellipse=(cx,cy,rx,ry,fill,angle=0)=>{ctx.beginPath();ctx.ellipse(cx,cy,rx,ry,angle,0,Math.PI*2);ctx.fillStyle=fill;ctx.fill();};
 const line=(x1,y1,x2,y2,stroke,width)=>{ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.lineWidth=width;ctx.strokeStyle=stroke;ctx.stroke();};
 for(let row=0;row<2;row++)for(let col=0;col<5;col++){
  const cx=.65+col*1.17+(row%2)*.09,cy=.64+row*.87;
  ctx.save();ctx.translate(cx,cy);ctx.scale(size,size);
  ellipse(0,.16,.31,.12,'rgba(24,35,18,.25)');
  if(p.cropId==='onion'){
   if(stage==='ripe')ellipse(0,.13,.15,.11,'#bf9669');
   for(const a of [-.20,-.09,.05,.18]){line(0,.12,a,-.46,color,.045);line(a*.65,-.24,a,-.46,'#81a38a',.025);}
  }else if(p.cropId==='cucumber'||p.cropId==='peas'){
   line(.19,.19,.19,-.48,'#90765a',.04);line(-.08,.18,.19,-.48,color,.065);
   for(const [a,b] of [[-.19,-.12],[.19,-.25],[-.08,-.37]]){ellipse(a,b,.19,.12,color,.7);ellipse(a+.06,b-.035,.08,.055,'#819c58',-.5);}
   if(stage==='ripe')for(const [a,b] of [[-.13,.02],[.13,-.23]]){ellipse(a,b,.075,.22,p.cropId==='cucumber'?'#a4b968':'#a9ca64',-.45);if(p.cropId==='peas')for(const t of [-.09,0,.09])ellipse(a+t*.42,b+t,.035,.035,'#d1dc90');}
  }else if(p.cropId==='zucchini'){
   for(const [a,b,r] of [[-.23,-.10,-.6],[.22,-.13,.6],[0,-.34,1.2]])ellipse(a,b,.26,.15,color,r);
   if(stage==='ripe'){ellipse(-.14,.10,.12,.27,'#284e36',-.9);ellipse(.15,-.06,.095,.19,'#729657',.9);}
   else if(stage==='growing')ellipse(0,-.14,.09,.09,'#e5b64d');
  }else if(p.cropId==='strawberry'){
   for(const [a,b,r] of [[-.19,-.13,-.6],[.19,-.13,.6],[0,-.26,1.5]])ellipse(a,b,.19,.11,color,r);
   if(stage==='ripe')for(const [a,b] of [[-.17,.07],[.16,.05],[0,-.06]]){ellipse(a,b,.09,.11,'#ce493e');ellipse(a,b-.08,.09,.035,'#61934b');ellipse(a-.025,b+.025,.012,.017,'#e9d3a0');}
   else if(stage==='growing')ellipse(0,.03,.065,.065,'#eee9d8');
  }else if(p.cropId==='spinach'){
   for(const [a,b,r] of [[-.22,-.11,-.5],[.23,-.11,.55],[0,-.27,1.5],[0,.05,1.5]]){ellipse(a,b,.24,.105,color,r);line(0,.15,a,b,'#70966b',.027);}
  }else if(p.cropId==='tomato'||p.cropId==='pepper'){
   line(.14,.20,.14,-.48,'#90765a',.045);line(0,.18,0,-.42,color,.07);
   for(const [a,b,r] of [[-.19,-.14,-.6],[.17,-.24,.55],[-.13,-.36,-.7]])ellipse(a,b,.20,.095,color,r);
   if(stage==='ripe')for(const [a,b] of [[-.16,.04],[.13,-.13],[.02,-.31]])ellipse(a,b,p.cropId==='tomato'?.105:.075,p.cropId==='tomato'?.105:.15,p.cropId==='tomato'?'#c44d38':'#d79b37',.2);
  }else if(p.cropId==='carrot'){
   for(const a of [-.24,0,.24]){line(0,.16,a,-.39,color,.055);ellipse(a,-.31,.055,.17,'#74954a',a*2);}
   if(stage==='ripe')ellipse(0,.14,.10,.075,'#da813c');
  }else{
   const count=p.cropId==='lettuce'?7:5;
   for(let i=0;i<count;i++){const a=i*Math.PI*2/count;ellipse(Math.cos(a)*.16,Math.sin(a)*.15,.23,p.cropId==='lettuce'?.13:.105,i%2?color:'#829a55',a);}
   if(stage==='ripe'&&p.cropId==='radish')ellipse(0,.17,.13,.08,'#b84b63');
   if(stage==='ripe'&&p.cropId==='potato')ellipse(.05,-.07,.055,.05,'#c3b2d6');
   if(p.cropId==='lettuce')ellipse(0,0,.11,.09,'#b0bc6b');
  }
  ctx.restore();
 }
 ctx.restore();
}
