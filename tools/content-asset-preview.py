"""Export the actual runtime sprites, not concept art. Requires local Chromium + Playwright."""
import base64, io, json, sys, subprocess
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parent.parent
out=Path(sys.argv[1]);out.mkdir(parents=True,exist_ok=True)
def uri(source):return 'data:text/javascript;base64,'+base64.b64encode(source.encode()).decode()
meal=uri((ROOT/'render/meal-art.mjs').read_text());characters=uri((ROOT/'render/characters.mjs').read_text())
figures=uri((ROOT/'render/figures.mjs').read_text().replace('./characters.mjs',characters).replace('./meal-art.mjs',meal))
recipes=json.loads(subprocess.check_output(['node','--input-type=module','-e',"import {GARDEN_RECIPES} from './simulation/dist/core/domain-garden.js';console.log(JSON.stringify(GARDEN_RECIPES))"],cwd=ROOT))
labels={'property-toolbox':'Werkzeugkiste','property-jar':'Marmeladenglas','property-candle':'Kerze','property-candle-set':'Kerzenset','property-soap':'Seife','property-first-aid':'Verbandskasten','property-kit':'Persönliche Tasche'}
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox']);page=b.new_page();page.set_content('<canvas width="128" height="128"></canvas>')
 rows=page.evaluate('''async ({meal,figures})=>{const m=await import(meal),f=await import(figures),c=document.querySelector('canvas'),x=c.getContext('2d');return [...Object.keys(m.MEAL_COLORS).map(id=>({id,category:'meals'})),...f.PROPERTY_ASSET_KINDS.map(id=>({id,category:'property'}))].map(row=>{x.clearRect(0,0,128,128);if(row.category==='meals')m.drawMeal(x,row.id,64,61,51);else f.drawPropertyAsset(x,row.id,64,64,19);return {...row,png:c.toDataURL().split(',')[1]};});}''',{'meal':meal,'figures':figures});b.close()
assert {r['id'] for r in rows if r['category']=='meals'}==set(recipes)
assert {r['id'] for r in rows if r['category']=='property'}==set(labels)
from hashlib import sha256
hashes=set();manifest=[]
for r in rows:
 data=base64.b64decode(r.pop('png'));im=Image.open(io.BytesIO(data)).convert('RGBA');alpha=im.getchannel('A');bounds=alpha.getbbox();assert bounds and min(bounds[0],bounds[1],128-bounds[2],128-bounds[3])>=1,(r,bounds)
 assert alpha.getextrema()[0]==0 and alpha.getextrema()[1]==255
 digest=sha256(im.tobytes()).hexdigest();assert digest not in hashes;hashes.add(digest)
 path=out/r['category']/f"{r['id']}.png";path.parent.mkdir(exist_ok=True);path.write_bytes(data)
 manifest.append({**r,'file':str(path.relative_to(out)),'label':recipes[r['id']]['name'] if r['category']=='meals' else labels[r['id']],'width':128,'height':128,'alpha':True,'anchor':[64,64],'sha256':sha256(data).hexdigest(),'interaction':'consume_recipe' if r['category']=='meals' else 'carry_existing_property'})
(out/'manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+'\n')
# Preview on contrasting sample floors, transparent source PNGs remain separate.
font='/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf';bold='/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
canvas=Image.new('RGB',(1152,910),'#1b2228');d=ImageDraw.Draw(canvas)
d.text((25,19),'AI LIVING WORLD  /  DEV63',font=ImageFont.truetype(bold,29),fill='#f1f1e9');d.text((25,60),'Original-Renderer · Nahrung & transportierbare Gegenstände',font=ImageFont.truetype(font,18),fill='#b6c5c9')
for category,y in [('meals',105),('property',500)]:
 d.text((25,y), '12 verzehrbare Gerichte' if category=='meals' else '7 Inventarobjekte',font=ImageFont.truetype(bold,20),fill='#e1e9e6')
 for i,r in enumerate([m for m in manifest if m['category']==category]):
  x=25+i%6*184;yy=y+35+i//6*174;bg=['#555d62','#837b6d','#52665b'][i%3];d.rounded_rectangle((x,yy,x+174,yy+165),radius=8,fill='#283239');d.rectangle((x+8,yy+8,x+166,yy+124),fill=bg)
  im=Image.open(out/r['file']).convert('RGBA');im.thumbnail((115,115));canvas.paste(im,(x+29,yy+8),im)
  words=r['label'].split('-');label=r['label'];f=ImageFont.truetype(font,13)
  if d.textlength(label,font=f)>164:
   # split at a hyphen where practical, otherwise at a space
   candidates=[j for j,c in enumerate(label) if c in ' -'];j=min(candidates,key=lambda j:abs(j-len(label)/2)) if candidates else len(label)//2
   lines=[label[:j+1].strip(),label[j+1:].strip()]
  else:lines=[label]
  for k,line in enumerate(lines):d.text((x+8,yy+131+k*15),line,font=f,fill='#e4ebe8')
canvas.save(out/'preview.png');print(f'{len(manifest)} distinct 128px RGBA assets, all transparent and within sprite bounds')
