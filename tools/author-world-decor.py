"""Rebuild the original decoration sprites and the offline sprite catalogue. Needs Pillow and Node."""
import hashlib
import html
import json
import math
import random
import subprocess
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
DEST = ROOT / "render/sprites"
CATALOG = json.loads(subprocess.check_output(["node", "--input-type=module", "-e",
    "import {DECOR} from './render/decor-catalog.mjs';console.log(JSON.stringify(DECOR));"], cwd=ROOT))

def rgb(value, light=0):
    return tuple(max(0, min(255, int(channel + light))) for channel in value)

def diamond(d, x, y, w, h, color):
    d.polygon([(x-w,y),(x,y-h),(x+w,y),(x,y+h)], fill=color)

def textile(d, w, h, rng, runner):
    gold, bone = (218,170,97), (226,200,157)
    red, teal, dark = (157,75,53), (49,86,86), (55,46,46)
    field, accent = (teal,red) if runner else (red,teal)
    for x in range(9,w-8,3):
        d.line([(x,4+rng.randrange(6)),(x+1,19)],fill=rgb(bone,rng.randrange(-24,12)),width=2)
        d.line([(x,h-19),(x+1,h-4-rng.randrange(6))],fill=rgb(bone,rng.randrange(-24,12)),width=2)
    for inset, width, col in [(7,0,dark),(10,0,gold),(13,0,field),(21,0,accent),(26,0,bone),(30,0,field)]:
        v=inset if not runner else max(3,round(inset*.57))
        d.rectangle((v,12+v,w-v-1,h-13-v),fill=col)
    mid=h/2
    n=5 if runner else 3
    step=(w-80)/n
    for i in range(n):
        x=40+(i+.5)*step
        for f,col in [(1,bone),(.89,accent),(.67,gold),(.54,dark),(.43,field),(.22,bone)]:
            diamond(d,x,mid,step*.49*f,min(h*.30,step*.65)*f,col)
        if not runner:
            for sy in [-1,1]:
                for sx in [-1,1]:
                    xx=x+sx*step*.33; yy=mid+sy*h*.27
                    diamond(d,xx,yy,12,8,gold); diamond(d,xx,yy,5,3,accent)
    for x in range(24,w-22,14 if runner else 20):
        for y in [25 if runner else 35,h-(26 if runner else 36)]:
            diamond(d,x,y,4 if runner else 6,3,bone)
    # Warp and weft are opaque fibers with alternating lighter and darker runs.
    grain=Image.new("RGBA",(w,h));ink=ImageDraw.Draw(grain)
    for _ in range(w*h//11):
        x=rng.randrange(10,w-10); y=rng.randrange(22,h-22)
        ink.line([(x,y),(x+rng.randrange(2,6),y)], fill=(*rng.choice([dark,bone]),rng.randrange(13,38)),width=1)
    return grain

def lamp(d,w,h,rng,outdoor):
    brass=(156,112,58); metal=(59,47,39)
    d.ellipse((w*.22,h*.70,w*.81,h*.94),fill=metal,outline=(171,132,81),width=3)
    d.ellipse((w*.28,h*.72,w*.75,h*.89),fill=brass,outline=(211,174,101),width=2)
    d.rounded_rectangle((w*.46,h*.34,w*.55,h*.82),3,fill=metal)
    d.line((w*.48,h*.36,w*.48,h*.79),fill=(223,191,124),width=2)
    if outdoor:
        d.polygon([(20,40),(73,40),(67,78),(29,78)],fill=(116,88,58),outline=metal)
        d.polygon([(26,42),(66,42),(62,71),(32,71)],fill=(240,193,115))
        d.polygon([(31,43),(43,45),(45,69),(35,66)],fill=(255,223,158))
        for x in [26,49,69]: d.line((x,39,48+(x-48)*.75,77),fill=metal,width=3)
        d.polygon([(12,40),(24,28),(45,17),(52,17),(84,39),(69,47),(29,47)],fill=(113,80,53),outline=metal)
        d.polygon([(15,39),(47,19),(44,40),(29,44)],fill=(190,142,86))
        d.ellipse((44,12,54,22),fill=brass)
    else:
        d.polygon([(19,33),(72,33),(87,76),(76,86),(24,86),(9,75)],fill=(204,164,108),outline=metal)
        d.ellipse((9,65,87,89),fill=(231,196,142),outline=(108,80,54),width=2)
        for i in range(18):
            t=i/17; x=18+55*t
            col=rgb((223,191,143),14*math.sin(t*5)-32*(t-.15))
            d.line((x,36,10+t*76,76+8*math.sin(t*math.pi)),fill=col,width=3)
        d.ellipse((17,22,74,47),fill=(243,219,173),outline=(140,107,69),width=2)
        d.ellipse((22,26,69,42),fill=(205,178,129))
        d.ellipse((42,29,51,37),fill=(161,122,76))

def fern(d,w,h,rng):
    d.ellipse((35,55,108,131),fill=(108,63,44),outline=(70,50,38),width=3)
    d.ellipse((28,49,117,115),fill=(183,110,71),outline=(91,62,39),width=4)
    d.ellipse((35,54,111,106),fill=(70,55,35),outline=(222,156,103),width=4)
    for i in range(29):
        a=i*2.39996; reach=rng.uniform(34,62); tip=(72+reach*math.cos(a),78+reach*.89*math.sin(a)-8)
        vx,vy=tip[0]-72,tip[1]-78
        for j in range(1,10):
            t=j/10; x=72+t*vx; y=78+t*vy-7*math.sin(t*math.pi)
            le=(1-t*.77)*9
            for side in (-1,1):
                c=rgb(rng.choice([(78,110,65),(102,126,68),(63,97,66),(122,141,77)]),-8+9*math.cos(a+1))
                d.polygon([(x,y),(x+vx*.10-vy*.011*side,y+vy*.10+vx*.011*side),
                    (x+vx*.10-vy/reach*le*side,y+vy*.1+vx/reach*le*side)],fill=c)
        d.line([(72,78),(72+vx*.52,75+vy*.52),tip],fill=(130,143,80),width=1)

def paving(d,w,h,rng):
    for row in range(4):
        for col in range(-1,5):
            x=col*48+(row%2)*24; y=row*48
            pts=[(x+4,y+4),(x+36,y+2),(x+45,y+8),(x+46,y+38),(x+39,y+44),(x+8,y+45),(x+2,y+38)]
            color=rgb((153,135,106),rng.randrange(-10,14))
            d.polygon(pts,fill=color,outline=(105,94,76))
            d.line(pts[:4],fill=rgb(color,24),width=2)
            for _ in range(100):
                xx,yy=x+rng.randrange(7,42),y+rng.randrange(8,39)
                d.point((xx,yy),fill=rgb(color,rng.randrange(-27,31)))

def timber(d,box,rng,vertical=False):
    x,y,r,b=map(int,box);base=(121,87,56)
    d.rectangle((x,y,r,b),fill=base,outline=(65,48,34),width=2)
    breadth=(r-x) if vertical else (b-y)
    for k in range(3,breadth-1,2):
        tone=rgb(base,rng.randrange(-22,23))
        d.line((x+k,y+2,x+k,b-2) if vertical else (x+2,y+k,r-2,y+k),fill=tone)
    d.line((x+1,b-1,x+1,y+1,r-1,y+1),fill=(192,150,99),width=2)

def woodwork(d,w,h,rng,bed):
    if bed:
        for box,v in [((8,12,w-8,26),False),((8,h-30,w-8,h-14),False),((8,15,24,h-16),True),((w-26,15,w-9,h-16),True)]:
            timber(d,box,rng,v)
        for x in [16,w-17]:
            for y in [20,h-22]:
                d.ellipse((x-2,y-2,x+2,y+2),fill=(66,60,46))
    else:
        for y in [39,61]: timber(d,(0,y,w,y+8),rng)
        for j in range(4):
            x=j*w//4+4
            timber(d,(x,17,x+15,85),rng,True)
            d.polygon([(x,17),(x+8,11),(x+16,17),(x+8,22)],fill=(190,151,105))
            d.ellipse((x+6,41,x+9,44),fill=(63,57,45))

def maple(d,w,h,rng):
    # Group the leaf clusters into branch masses, with a consistent northwest highlight.
    cx,cy=w*.49,h*.50
    clusters=[]
    for i in range(22):
        a=i*2.39996; distance=math.sqrt((i+.5)/22)*89
        x=cx+distance*math.cos(a); y=cy+distance*math.sin(a)
        clusters.append((x,y,rng.randrange(25,39)))
        d.line((cx,cy+30,x,y),fill=(79,57,38),width=8)
    for x,y,r in sorted(clusters,key=lambda t:-sum(t[:2])):
        lum=24-(x+y)/(w+h)*42
        d.ellipse((x-r,y-r,x+r,y+r),fill=rgb((140,88,42),lum-15))
        for j in range(105):
            a=rng.random()*math.tau; rad=math.sqrt(rng.random())*r
            px=x+math.cos(a)*rad;py=y+math.sin(a)*rad*.92
            col=rgb(rng.choice([(169,98,45),(178,121,56),(169,132,58),(140,124,57),(181,111,52)]),lum+(x+y-px-py)*.4)
            size=rng.randrange(2,6)
            d.polygon([(px-size,py),(px-2,py-size),(px+2,py-size*.7),(px+size,py+1),(px,py+size*.8)],fill=col)

def generate():
    for name,spec in CATALOG.items():
        w,h=spec["width"],spec["height"]; rng=random.Random(name)
        im=Image.new("RGBA",(w,h)); d=ImageDraw.Draw(im)
        if name in ("rug-kilim","runner-indigo"):
            grain=textile(d,w,h,rng,name=="runner-indigo")
            im=Image.alpha_composite(im,grain)
        elif name.startswith(("lamp-","lantern-")): lamp(d,w,h,rng,name=="lantern-copper")
        elif name=="planter-fern": fern(d,w,h,rng)
        elif name=="paving-stone": paving(d,w,h,rng)
        elif name in ("raised-bed-rim","fence-oak"): woodwork(d,w,h,rng,name=="raised-bed-rim")
        else: maple(d,w,h,rng)
        im.save(DEST/(name+".png"),optimize=True)
    entries=[dict(id=name,file=name+'.png',sha256=hashlib.sha256((DEST/(name+'.png')).read_bytes()).hexdigest(),
                  anchor=[.5,.5],collision=False,**spec) for name,spec in CATALOG.items()]
    (DEST/'decor-manifest.json').write_text(json.dumps({'pixelsPerTile':96,'assets':entries},ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    catalogue()

def catalogue():
    def group(names, descriptions):
        cards=[]
        for name in names:
            filename=name+'.png'
            with Image.open(DEST/filename) as im: w,h=im.size
            label,use=descriptions.get(name,(name,'Grundausstattung'))
            cards.append(f'<figure><img loading="lazy" src="{html.escape(filename)}" alt=""><figcaption><b>{html.escape(label)}</b><small>{html.escape(use)} · {w} × {h} px</small></figcaption></figure>')
        return '<div class="grid">'+''.join(cards)+'</div>'
    old=sorted(p.stem for p in DEST.glob('*.png') if p.stem not in CATALOG)
    body='<!doctype html><html lang="de"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Grafikbibliothek · AI Living World</title><style>body{margin:auto;padding:24px;max-width:1140px;background:#20241f;color:#eee6d8;font:16px system-ui}h1,h2{font-family:Georgia,serif}h1{font-size:2.5rem}h2{margin-top:2rem}.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(175px,1fr));gap:12px}figure{margin:0;background:#2e342c;border:1px solid #4a5046;border-radius:6px;overflow:hidden}img{display:block;width:100%;height:112px;object-fit:contain;box-sizing:border-box;padding:8px;background-color:#41453b;background-image:repeating-conic-gradient(#45493f 0 25%,transparent 0 50%);background-size:16px 16px}figcaption{padding:10px}small{display:block;color:#c9c7b9;margin-top:5px}</style><h1>Grafikbibliothek</h1><h2>Wohnhaus und Garten</h2>'
    body+=group(CATALOG,{k:(v['label'],v['use']) for k,v in CATALOG.items()})+'<h2>Grundausstattung</h2>'+group(old,{})+'</html>'
    (DEST/'Katalog.html').write_text(body+'\n',encoding='utf-8')

if __name__=='__main__':
    generate()
