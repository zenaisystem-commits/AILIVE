"""Export real renderer art to transparent PNG assets and check compositing.
Usage: python tools/furnishing-assets.py /path/to/new/output-directory
Requires Chromium and Playwright (development only). No network requests.
"""
import argparse
import base64
import hashlib
import json
import subprocess
from pathlib import Path
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parent.parent
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('output', type=Path)
args = parser.parse_args()
out = args.output.resolve()
out.mkdir(parents=True, exist_ok=False)
raw = subprocess.check_output(['node','--input-type=module','-e',"import {FURNISHING_PRODUCTS,FURNISHING_CATEGORIES,furnishingCategory,furnishingGeometry} from './simulation/dist/core/domain-furnishings.js';console.log(JSON.stringify({products:FURNISHING_PRODUCTS.map(p=>({...p,category:furnishingCategory(p),...furnishingGeometry(p),layer:p.kind==='finish'?'surface':p.kind==='textile'?'textile':'object'})),categories:FURNISHING_CATEGORIES}))"], cwd=root, text=True)
data = json.loads(raw)
uri = 'data:text/javascript;base64,' + base64.b64encode((root/'render/furniture-art.mjs').read_bytes()).decode()
with sync_playwright() as p:
    browser = p.chromium.launch(executable_path='/usr/bin/chromium', args=['--no-sandbox'])
    page = browser.new_page(viewport={'width':1240,'height':900})
    page.set_content('<body style="margin:0;background:#20262b"><canvas></canvas></body>')
    result = page.evaluate('''async ({uri,products,categories})=>{
      const {drawPurchasedFurnishing,drawPlacedFurnishings,furnishingSprite}=await import(uri);
      const c=document.createElement('canvas');c.width=c.height=128;const ctx=c.getContext('2d',{willReadFrequently:true});
      const scene=document.createElement('canvas');scene.width=512;scene.height=384;const sc=scene.getContext('2d',{willReadFrequently:true});
      const rows=[];
      for(const item of products){
        const w=128*item.footprint.w,h=128*item.footprint.h;c.width=w;c.height=h;ctx.drawImage(furnishingSprite(item),0,0);
        const data=ctx.getImageData(0,0,w,h).data;
        let transparent=0,opaque=0,minX=w,minY=h,maxX=-1,maxY=-1;
        for(let i=0;i<data.length;i+=4){const a=data[i+3],x=(i/4)%w,y=Math.floor(i/4/w);if(a===0)transparent++;else{minX=Math.min(minX,x);minY=Math.min(minY,y);maxX=Math.max(maxX,x);maxY=Math.max(maxY,y);}if(a===255)opaque++;}
        if(!opaque||item.layer!=='surface'&&transparent<128)throw Error('Missing alpha margin '+item.id);
        const png=c.toDataURL('image/png').split(',')[1];
        for(const bg of ['#b39a7a','#4d5660','#768a75']){
          sc.fillStyle=bg;sc.fillRect(0,0,512,384);const before=sc.getImageData(0,0,512,384).data;
          drawPlacedFurnishings(sc,{products:[item],orders:[{status:'PLACED',productId:item.id,tile:{x:1,y:0}},{status:'ORDERED',productId:item.id,tile:{x:0,y:0}}]},{base:128,tx:0,ty:0});
          const after=sc.getImageData(0,0,512,384).data;
          for(let y=0;y<384;y++)for(let x=0;x<512;x++){
            const inside=x>=128&&x<128+w&&y<h;
            if(inside&&data[(y*w+x-128)*4+3]!==0)continue;
            const i=(y*512+x)*4;if(before[i]!==after[i]||before[i+1]!==after[i+1]||before[i+2]!==after[i+2]||before[i+3]!==after[i+3])throw Error('Background overwritten '+item.id);
          }
        }
        rows.push({id:item.id,png,width:w,height:h,transparent,opaque,bounds:[minX,minY,maxX+1,maxY+1]});
      }
      // The catalogue itself deliberately displays floor samples, not part of the assets.
      const board=document.querySelector('canvas'),width=1240;const groups=categories.map(cat=>({...cat,items:products.filter(p=>p.category===cat.id)}));
      board.width=width;board.height=100+groups.reduce((n,g)=>n+40+Math.ceil(g.items.length/8)*140,0);const bc=board.getContext('2d');
      bc.fillStyle='#20262b';bc.fillRect(0,0,width,board.height);bc.fillStyle='#f1f3f4';bc.font='bold 30px system-ui';bc.fillText('AI LIVING WORLD  /  ASSET LIBRARY',22,42);bc.font='15px system-ui';bc.fillStyle='#aeb8bd';bc.fillText('DEV58  ·  Freigestellte Objektgrafiken  ·  Bodenmaterialien getrennt',22,72);
      let y=100;for(const g of groups){bc.fillStyle='#e3e8eb';bc.font='600 20px system-ui';bc.fillText(g.label.toUpperCase(),22,y+25);y+=40;g.items.forEach((item,i)=>{const x=22+i%8*151,top=y+Math.floor(i/8)*140;bc.fillStyle='#2c343b';bc.fillRect(x,top,143,132);for(let yy=0;yy<8;yy++)for(let xx=0;xx<8;xx++){bc.fillStyle=(xx+yy)%2?'#b3b8b7':'#d4d8d6';bc.fillRect(x+23+xx*12,top+5+yy*12,12,12);}bc.save();const u=96/Math.max(item.footprint.w,item.footprint.h);bc.translate(x+23+(96-u*item.footprint.w)/2,top+5+(96-u*item.footprint.h)/2);bc.scale(u*item.footprint.w,u*item.footprint.h);drawPurchasedFurnishing(bc,item);bc.restore();bc.textAlign='center';bc.font='11px system-ui';bc.fillStyle='#e5e9ec';bc.fillText(item.label,x+71,top+119,137);bc.textAlign='left';});y+=Math.ceil(g.items.length/8)*140;}
      return {rows,preview:board.toDataURL('image/png').split(',')[1],checks:products.length*3};
    }''', {'uri':uri,**data})
    browser.close()
manifest=[]
for row, item in zip(result['rows'], data['products'], strict=True):
    assert row['id']==item['id']
    png=base64.b64decode(row.pop('png'))
    folder=out/item['category'];folder.mkdir(exist_ok=True)
    path=folder/(item['id']+'.png');path.write_bytes(png)
    manifest.append({**item,**row,'file':str(path.relative_to(out)),'sha256':hashlib.sha256(png).hexdigest(),'anchor':[0.5,0.5],'footprint':[item['footprint']['w'],item['footprint']['h']]})
assert len({r['sha256'] for r in manifest})==len(manifest),'duplicate asset bitmap'
(out/'manifest.json').write_text(json.dumps({'schemaVersion':2,'categories':data['categories'],'assets':manifest},ensure_ascii=False,indent=2)+'\n')
(out/'preview.png').write_bytes(base64.b64decode(result['preview']))
print(json.dumps({'assets':len(manifest),'categories':len(data['categories']),'compositingChecks':result['checks'],'unique':len({r['sha256'] for r in manifest})}))
