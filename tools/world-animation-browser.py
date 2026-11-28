"""Optional real Chromium Canvas regression with synthetic, explicitly labelled states.
Usage: python tools/world-animation-browser.py [--screenshot /path/preview.png]
Not a full live dashboard or target-Mac benchmark.
"""
from pathlib import Path
import argparse, base64, json
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parent.parent
parser=argparse.ArgumentParser();parser.add_argument('--screenshot',type=Path);args=parser.parse_args()

def uri(source):
    return 'data:text/javascript;base64,'+base64.b64encode(source.encode()).decode()

characters=uri((ROOT/'render/characters.mjs').read_text())
figures=uri((ROOT/'render/figures.mjs').read_text().replace('./characters.mjs',characters).replace('./meal-art.mjs',uri((ROOT/'render/meal-art.mjs').read_text())))
fx=uri((ROOT/'render/world-fx.mjs').read_text())
motion=uri((ROOT/'render/motion.mjs').read_text())
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    page=b.new_page(viewport={'width':1200,'height':1000});errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.set_content('<html><body style="margin:0;background:#1b221c"><canvas id="scene" width="1200" height="1000"></canvas></body></html>')
    result=page.evaluate('''async urls=>{
      const {drawFigure}=await import(urls.figures),fx=await import(urls.fx),m=await import(urls.motion);
      const ctx=document.querySelector('canvas').getContext('2d',{willReadFrequently:true});
      const test=document.createElement('canvas');test.width=260;test.height=220;
      const tc=test.getContext('2d',{willReadFrequently:true});
      const walls=[{x:1,y:1},{x:2,y:1},{x:3,y:1},{x:4,y:1},{x:4,y:2},{x:4,y:3},{x:1,y:2},{x:1,y:3},{x:3,y:3},{x:4,y:3}];
      const project={workerId:'nora',status:'WORKING',requiredWorkMinutes:100,workMinutes:40,deliveredAt:1,site:{x:1,y:1,w:4,h:3,workTile:{x:2,y:4},doorTile:{x:2,y:3},wallTiles:walls}};
      const capture=c=>{const a=c.getImageData(0,0,260,220).data;let h=2166136261;for(const x of a){h=Math.imul(h^x,16777619)}return h>>>0;};
      const clear=c=>{c.fillStyle='#526c49';c.fillRect(0,0,260,220);};
      const paintBuild=(c,pr,now=0,motion=true,worker=false)=>{clear(c);fx.drawConstructionProgress(c,pr,{base:40,tx:0,ty:0,now,motion,activeWorker:worker});};
      const stages=[0,8,22,42,68,90,100];
      const hashes=stages.map(workMinutes=>{paintBuild(tc,{...project,workMinutes});return capture(tc)});
      const states=[['idle','Warten'],['walk','Gehen'],['eat','Essen'],['sleep','Schlafen'],['rest','Erholen'],['care','Körperpflege'],['pump','Pumpen'],['pour','Wasser abgeben'],['garden','Gartenarbeit'],['desk','Schreibtisch'],['craft','Handwerk'],['market','Markt'],['study','Erkunden / studieren'],['social','Gespräch'],['build','Bauarbeit'],['walk','Transport'],['plant','Säen'],['harvest','Ernten'],['unpack','Aufstellen'],['assemble','Kerzenset']];
      const drawPose=(c,pose,now,motion,carry=null,id='nora')=>{clear(c);if(pose==='sleep'){c.fillStyle='#dccca9';c.fillRect(93,33,74,114);c.fillStyle='#f5ecda';c.fillRect(98,38,64,22);}
        drawFigure(c,{id,pose,moving:pose==='walk',facing:'s',carry,x:130,y:pose==='sleep'?90:155,base:36,showLabel:false,now,motion});};
      const distinct=states.map(([pose],i)=>{drawPose(tc,pose,160,true,i===15?'basket':pose==='pump'||pose==='pour'?'canister':null);return capture(tc)});
      // Compare the same character, size, background and orientation, without labels.
      const small=document.createElement('canvas');small.width=96;small.height=96;const sc=small.getContext('2d',{willReadFrequently:true});
      const pixels=(pose,t,carry=null)=>{sc.fillStyle='#526c49';sc.fillRect(0,0,96,96);drawFigure(sc,{id:'nora',pose,moving:pose==='walk',facing:'s',carry,x:48,y:62,base:16,now:t,showLabel:false});return sc.getImageData(0,0,96,96).data;};
      const diff=(a,b)=>{let changed=0;for(let i=0;i<a.length;i+=4)if(Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2])>65)changed++;return changed;};
      const pairs=[['idle','garden'],['idle','rest'],['garden','rest'],['eat','craft'],['build','craft'],['desk','rest'],['social','study'],['pump','pour'],['garden','plant'],['plant','harvest'],['unpack','assemble']];
      const separation=Object.fromEntries(pairs.map(([a,b])=>[a+'/'+b,Math.round(Array.from({length:12},(_,i)=>diff(pixels(a,i*100,a==='pump'?'canister':null),pixels(b,i*100,b==='pour'?'canister':null))).reduce((x,y)=>x+y,0)/12)]));
      const frozen=states.every(([pose],i)=>{const carry=i===15?'basket':null;drawPose(tc,pose,160,false,carry);const a=capture(tc);drawPose(tc,pose,860,false,carry);return a===capture(tc)});
      const active=['eat','pump','pour','garden','desk','craft','market','study','social','build','sleep','rest','walk','plant','harvest','unpack','assemble'];
      const changing=active.every(pose=>{drawPose(tc,pose,160,true);const a=capture(tc);drawPose(tc,pose,680,true);return a!==capture(tc)});
      paintBuild(tc,{...project,status:'PAUSED'},100,true,true);const pause=capture(tc);paintBuild(tc,{...project,status:'PAUSED'},900,true,true);const paused=pause===capture(tc);
      paintBuild(tc,{...project},100,true,true);const dust=capture(tc);paintBuild(tc,{...project},500,true,true);const dustMoves=dust!==capture(tc);
      clear(tc);const blank=capture(tc);paintBuild(tc,{...project,status:'COMPLETED'});const noOverlay=blank===capture(tc);
      const track=m.observeMotion(m.observeMotion(null,{x:1,y:1},0),{x:2,y:2},1000,{confirmed:[{x:2,y:1},{x:2,y:2}]});const corner=m.sampleMotion(track,1250).y===1;
      // Measure just this renderer workload; not the complete map/dashboard or machine FPS.
      const bench=[];for(let frame=0;frame<150;frame++){const t=performance.now();paintBuild(tc,{...project,workMinutes:64},frame*16,true,true);for(let i=0;i<6;i++)drawFigure(tc,{id:['nora','lea','tim','mia','sarah','jonas'][i],pose:active[(frame+i)%active.length],x:25+i*40,y:190,base:14,now:frame*16,showLabel:false});bench.push(performance.now()-t);}
      bench.sort((a,b)=>a-b);
      ctx.fillStyle='#1c251d';ctx.fillRect(0,0,1200,1000);ctx.fillStyle='#f5e7ce';ctx.font='bold 27px system-ui';ctx.fillText('AI Living World · DEV54',24,40);ctx.font='15px system-ui';ctx.fillText('Bauphasen und individuelle Tätigkeiten · echte Renderer-Testbilder',24,65);
      const label=(text,x,y)=>{ctx.fillStyle='#e9e3d5';ctx.font='600 15px system-ui';ctx.fillText(text,x,y)};
      const box=(x,y,w,h)=>{ctx.fillStyle='#29362a';ctx.fillRect(x,y,w,h)};
      const showBuild=(x,y,pr,text)=>{box(x,y,222,205);paintBuild(tc,pr,400,true,pr.status==='WORKING');ctx.drawImage(test,0,0,260,220,x+4,y+5,214,181);label(text,x+8,y+198);};
      for(let i=0;i<stages.length;i++){const workMinutes=stages[i],pr={...project,workMinutes};showBuild(24+(i%5)*232,88+Math.floor(i/5)*216,pr,fx.constructionVisual(pr).label+' · '+workMinutes+' %');}
      showBuild(24+2*232,304,{...project,workMinutes:75,status:'PAUSED'},'Baupause · 75 %');
      showBuild(24+3*232,304,{...project,workMinutes:95,blueprintId:'neighborhood-pergola-v1',site:{...project.site,wallTiles:[walls[0],walls[3],walls[5],walls[7]]}},'Pergola · 95 %');
      showBuild(24+4*232,304,{...project,workMinutes:95,blueprintId:'neighborhood-seating-v1',site:{...project.site,wallTiles:walls.slice(0,4)}},'Sitzplatz · 95 %');
      for(let i=0;i<states.length;i++){const [pose,text]=states[i],x=24+(i%8)*145,y=535+Math.floor(i/8)*220;box(x,y,136,203);drawPose(tc,pose,420,true,i===15?'basket':pose==='pump'||pose==='pour'?'canister':null,'nora');ctx.drawImage(test,66,0,128,200,x+4,y+3,128,176);ctx.fillStyle='#f5e7ce';ctx.font='600 13px system-ui';ctx.textAlign='center';ctx.fillText(text,x+68,y+194);ctx.textAlign='left';}
      return {checks:{allStagesDistinct:new Set(hashes).size===stages.length,distinctPoses:new Set(distinct).size>=18,smallScaleSeparation:Object.values(separation).every(n=>n>=30),reducedMotionFrozen:frozen,animatedPoses:changing,pausedConstructionFrozen:paused,activeWorkerDust:dustMoves,completedOverlayRemoved:noOverlay,confirmedCorner:corner},smallScaleChangedPixels:separation,canvasBenchMs:{median:bench[75],p95:bench[142],frames:bench.length}};
    }''', {'figures':figures,'fx':fx,'motion':motion})
    print(json.dumps(result,indent=2));assert all(result['checks'].values()),result;assert not errors,errors
    if args.screenshot:page.screenshot(path=str(args.screenshot))
    b.close()
