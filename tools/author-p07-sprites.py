#!/usr/bin/env python3
"""Original deterministic overhead artwork; Pillow only (optional authoring dependency).
No borrowed artwork, food stock, growing crops or filled bath is painted.
Runtime needs only the emitted PNGs/catalog. All coordinates remain cosmetic.
"""
from PIL import Image, ImageDraw, ImageFilter
from pathlib import Path
import argparse
import json
import math
import random
ROOT=Path(__file__).resolve().parent.parent
parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('--render-dir',type=Path,default=ROOT/'render',
                    help='Directory for the runtime sprite catalog and sprites/')
parser.add_argument('--pixels-per-tile',type=int,choices=(96,128,192),default=128,help='Resolution of the generated sprites')
args=parser.parse_args()
render_dir=args.render_dir
OUT=render_dir/'sprites'
S=args.pixels_per_tile
catalog={}
OWNERS=['lea','mia','tim','jonas','sarah','nora']

BED_TEXTILES=[
    (72,115,131),(143,83,99),(145,104,63),
    (96,89,133),(74,111,89),(145,116,58),
]
# The surrounding tile footprint is the canonical layout and collision reservation.
def art_dimensions(kind,w,h):
    # Design V2: a tile footprint is authoritative for scale.
    # The old per-kind ceiling table made sofas, wardrobes and cupboards unnaturally small.
    fit=0.96 if kind in ('rug','gardenbed','counter','workbench') else 0.94
    return w*fit,h*fit

def author(name,kind,w,h,ids,variant=0):
    art_w,art_h=art_dimensions(kind,w,h)
    W,H=round(art_w*S),round(art_h*S)
    rng=random.Random(name)
    im=Image.new('RGBA',(W,H))
    d=ImageDraw.Draw(im)
    def rect(box,color,r=5,outline=None,width=1):
        d.rounded_rectangle(tuple(round(v) for v in box),radius=r,fill=color,outline=outline,width=width)
    def wood(box,shade=(145,101,65),vertical=False):
        x,y,x2,y2=map(int,box);rect(box,shade+(255,),4)
        for i in range(240):
            px=rng.randint(x,x2);py=rng.randint(y,y2);tone=rng.randint(-22,20)
            col=tuple(max(0,min(255,c+tone)) for c in shade)+(255,)
            if vertical:d.line((px,py,px,min(y2,py+rng.randint(4,75))),fill=col,width=1)
            else:d.line((px,py,min(x2,px+rng.randint(4,120)),py),fill=col,width=1)
        d.line((x+3,y+2,x2-3,y+2),fill=(211,168,114),width=2)
        d.line((x2-1,y+3,x2-1,y2),fill=(81,52,32),width=2)
        d.line((x+2,y2-2,x2-2,y2-2),fill=(65,41,27),width=3)
    def ellipse(box,color,outline=None,width=1):d.ellipse(tuple(round(v) for v in box),fill=color,outline=outline,width=width)
    # Baked soft contact shadow strictly within the footprint.
    sh=Image.new('RGBA',im.size);sd=ImageDraw.Draw(sh)
    sd.rounded_rectangle((7,9,W-3,H-3),radius=9,fill=(24,18,13,125))
    im.alpha_composite(sh.filter(ImageFilter.GaussianBlur(3)));d=ImageDraw.Draw(im)
    if kind=='bed':
        wood((5,6,W-8,H-7),(116,83,56),True)
        wood((3,4,W-6,H*.14),(148,109,72))
        rect((11,H*.16,W-14,H*.95),(177,163,136),12)
        rect((13,H*.17,W-16,H*.92),(231,223,200),11)
        rect((W*.16,H*.20,W*.84,H*.37),(167,151,129),13)
        rect((W*.15,H*.19,W*.82,H*.354),(241,233,213),13)
        rect((W*.20,H*.208,W*.77,H*.329),(227,218,192),10)
        color=BED_TEXTILES[variant]
        dark=tuple(max(0,c-26) for c in color)
        light=tuple(min(255,c+44) for c in color)
        rect((12,H*.384,W-15,H*.92),dark,11)
        rect((10,H*.366,W-18,H*.895),color,10)
        rect((11,H*.375,W-19,H*.433),light,5)
        for y in range(round(H*.51),round(H*.89),19):
            d.line((18,y,W-26,y),fill=dark,width=1)
            d.line((18,y-2,W-26,y-2),fill=light,width=1)
        d.line((21,H*.452,21,H*.85),fill=light,width=2)
        d.line((W-26,H*.452,W-26,H*.85),fill=dark,width=2)
        rect((W*.16,H*.80,W*.84,H*.89),dark,4)
        d.line((W*.24,H*.827,W*.76,H*.827),fill=light,width=2)
    elif kind=='sofa':
        wood((6,11,W-7,H-6),(101,73,52))
        rect((9,5,W-11,H-10),(53,71,61),19)
        rect((19,H*.16,W-22,H*.87),(74,91,76),14)
        seat=(W-98)/3
        for index in range(3):
            left=45+index*seat
            rect((left,H*.39,left+seat-4,H*.86),(82+index*3,102+index*3,85+index*2),11)
            d.line((left+8,H*.80,left+seat-11,H*.80),fill=(115,131,109),width=2)
        rect((12,H*.23,42,H*.87),(107,120,101),10)
        rect((W-45,H*.23,W-15,H*.87),(93,111,94),10)
        rect((25,10,W-28,H*.35),(104,121,104),9)
        d.line((32,H*.31,W-35,H*.31),fill=(71,90,77),width=2)
        rect((57,H*.44,100,H*.67),(165,117,80),8)
        rect((W-111,H*.44,W-67,H*.66),(190,174,131),8)
    elif kind=='diningtable':
        wood((9,10,W-10,H-9),(96,67,48))
        wood((6,6,W-14,H-17),(165,117,76))
        d.rounded_rectangle((15,14,W-23,H-25),radius=12,outline=(184,138,93),width=2)
        d.line((W*.49,20,W*.49,H-26),fill=(121,83,53),width=2)
        rect((W*.095,H*.38,W*.90,H*.61),(143,144,118),8)
        for trace in (H*.417,H*.566):
            d.line((W*.12,trace,W*.875,trace),fill=(187,184,154),width=2)
        for index in range(4):
            cx=W*(.19+index*.204)
            for center_y in (H*.244,H*.735):
                rect((cx-30,center_y-16,cx+30,center_y+16),(137,100,68),5)
                d.line((cx-24,center_y+10,cx+24,center_y+10),fill=(190,145,95),width=1)
    elif kind in ['wardrobe','pantrycabinet']:
        wood((5,5,W-8,H-9),(119,85,58))
        for i in range(2):
            x=10+i*(W-22)/2;ww=(W-25)/2
            wood((x,10,x+ww,H-17),(164-i*8,121-i*7,80-i*6))
            d.line((x+7,16,x+ww-7,16),fill=(218,179,132),width=2)
        d.line((W/2,8,W/2,H-15),fill=(65,45,29),width=3)
        for x in [W/2-11,W/2+9]:rect((x,H*.42,x+3,H*.68),(203,181,126),1)
    elif kind=='desk':
        wood((5,5,W-7,H-10),(156,110,71),True)
        # Empty writing surface with joinery, not an invented computer or inventory.
        wood((W-26,12,W-13,H-20),(122,81,48),True)
        for yy in [H*.28,H*.55,H*.8]:
            d.line((W-26,yy,W-13,yy),fill=(65,42,29),width=2)
            d.line((W-22,yy+7,W-17,yy+7),fill=(203,181,134),width=2)
    elif kind in ['shelf','bookshelf','toolrack']:
        wood((5,5,W-7,H-9),(100,73,48),True)
        for y in range(12,H-20,38):
            rect((11,y,W-14,min(y+29,H-17)),(51,41,32),1)
            # Integral shelf divisions, no invented inventory items.
            d.line((11,y+28,W-13,y+28),fill=(180,139,91),width=4)
            d.line((13,y+31,W-13,y+31),fill=(54,36,25),width=3)
        d.line((8,8,8,H-14),fill=(195,153,105),width=3)
    elif kind=='plant':
        im=Image.new('RGBA',(W,H));d=ImageDraw.Draw(im)
        ellipse((22,23,79,82),(45,41,23,75))
        ellipse((25,24,72,73),(116,76,49));ellipse((29,28,67,67),(58,46,31))
        for i in range(13):
            a=i*math.tau/13+variant*.4;length=rng.uniform(20,39)
            cx,cy=48,48;ex=cx+math.cos(a)*length;ey=cy+math.sin(a)*length
            perp=(-math.sin(a),math.cos(a));mid=((cx+ex)/2,(cy+ey)/2);width=rng.uniform(7,12)
            poly=[(cx,cy),(mid[0]+perp[0]*width,mid[1]+perp[1]*width),(ex,ey),(mid[0]-perp[0]*width*.6,mid[1]-perp[1]*width*.6)]
            d.polygon(poly,fill=[(50,89,44),(83,118,56),(101,133,66),(59,103,51)][i%4])
            d.line((cx,cy,ex,ey),fill=(148,162,86),width=1)
    elif kind=='rug':
        im=Image.new('RGBA',(W,H));d=ImageDraw.Draw(im)
        shades=[((122,67,47),(195,161,112)),((60,84,83),(188,172,125)),((137,116,79),(220,199,159))]
        base,light=shades[variant%3];rect((6,11,W-7,H-12),base,3)
        for inset in [14,20,27]:d.rectangle((inset,inset+4,W-inset-1,H-inset-5),outline=light,width=2)
        step=32
        for y in range(42,H-30,step):
            for x in range(42,W-30,step):
                d.polygon([(x,y-10),(x+8,y),(x,y+10),(x-8,y)],outline=light)
                ellipse((x-2,y-2,x+2,y+2),light)
        for x in range(10,W-10,4):
            d.line((x,5,x,12),fill=light,width=1);d.line((x,H-13,x,H-5),fill=light,width=1)
        for y in range(13,H-12,3):d.line((8,y,W-9,y),fill=base+(130,),width=1)
        # Fine deterministic weave, not an opaque noise layer.
        for _ in range(W*H//30):
            x=rng.randrange(8,W-8);y=rng.randrange(14,H-14)
            d.point((x,y),fill=tuple(min(255,v+rng.randint(-8,10)) for v in base)+(230,))
    elif kind in ['bathtub','shower','toilet','basin','vanity']:
        if kind=='bathtub':
            rect((8,6,W-12,H-13),(174,170,158),28)
            rect((10,7,W-15,H-17),(243,237,219),26)
            rect((24,25,W-29,H-31),(183,181,165),28)
            rect((29,29,W-32,H-35),(220,218,202),25)
            ellipse((W/2-6,H-62,W/2+6,H-50),(121,128,120));ellipse((W/2-3,H-59,W/2+3,H-53),(71,82,80))
            rect((W/2-5,13,W/2+5,40),(160,170,160),3)
            d.line((W/2-3,14,W/2-3,34),fill=(246,247,229),width=2)
        elif kind=='shower':
            rect((6,6,W-9,H-10),(141,154,146),4)
            rect((11,11,W-14,H-15),(212,212,193),3)
            for x in range(15,W-15,25):d.line((x,13,x,H-15),fill=(191,194,179),width=1)
            for y in range(15,H-15,25):d.line((13,y,W-15,y),fill=(191,194,179),width=1)
            rect((W*.48,H*.48,W*.58,H*.58),(126,139,132),2)
            d.line((8,9,W-10,9,W-10,H-12),fill=(221,245,226),width=3)
            d.line((12,13,12,H-16),fill=(121,166,157,160),width=6)
        elif kind=='toilet':
            rect((25,8,72,30),(209,213,198),5);rect((29,10,68,25),(243,238,222),3)
            ellipse((20,25,76,84),(164,177,163));ellipse((22,25,72,79),(243,239,226))
            ellipse((32,35,63,68),(197,201,185));ellipse((38,43,58,62),(152,170,158))
            rect((44,14,54,17),(170,172,153),1)
        else:
            wood((5,6,W-8,H-12),(134,97,62));rect((8,7,W-11,H-20),(223,218,195),3)
            ellipse((16,23,W-20,H-28),(159,170,158));ellipse((20,25,W-24,H-33),(243,239,221))
            ellipse((W/2-3,H*.52,W/2+3,H*.52+6),(119,137,129));rect((W/2-3,10,W/2+3,31),(173,181,163),2)
    elif kind in ['washer','dryer','fridge']:
        rect((6,6,W-8,H-10),(154,163,150),5);rect((7,7,W-11,H-14),(223,221,201),4)
        rect((11,11,W-15,24),(177,184,166),2)
        if kind=='fridge':
            d.line((12,H*.65,W-15,H*.65),fill=(150,164,150),width=2)
            rect((W-22,32,W-18,58),(104,123,111),2)
        else:
            # Top-down appliance top panel; no fictitious running cycle.
            rect((14,31,W-18,H-20),(213,214,194),5,outline=(185,191,171))
            for x in [18,26,34]:ellipse((x,16,x+3,19),(77,92,78))
            ellipse((W-31,13,W-22,22),(136,152,135))
    elif kind=='counter':
        wood((4,4,W-6,H-7),(115,79,49));rect((5,5,W-9,H-14),(196,186,163),3)
        for _ in range(W*H//9):
            x=rng.randrange(8,W-10);y=rng.randrange(8,H-16);v=rng.randrange(170,210);d.point((x,y),(v,v-7,v-21))
        rect((25,15,105,H-25),(37,43,37),5)
        for x in [46,83]:
            for y in [32,55]:ellipse((x-10,y-10,x+10,y+10),None,outline=(98,112,100),width=2)
        rect((W*.59,18,W*.79,H-26),(135,147,132),5)
        rect((W*.60,21,W*.78,H-29),(91,110,102),6)
        rect((W*.69-3,6,W*.69+3,32),(190,201,182),3)
    elif kind=='workbench':
        wood((5,7,W-8,H-9),(147,102,59))
        for x in range(30,W-20,50):
            ellipse((x,15,x+3,18),(67,54,33));ellipse((x,H-24,x+3,H-21),(67,54,33))
        # Fixed vise is part of the bench, not an inventory/tool claim.
        rect((W-65,H-32,W-24,H-8),(85,102,89),3)
        rect((W-69,H-33,W-20,H-24),(141,149,129),2)
    else:wood((6,6,W-9,H-10))
    # Broad, soft illumination consistently from northwest, masked by alpha.
    px=im.load()
    for y in range(H):
        for x in range(W):
            r,g,b,a=px[x,y]
            if a:
                scale=1.048-.081*y/H-.027*x/W
                # Micro-grain for fabric/stone; repeatable at any export resolution.
                grain=((x*17+y*29+(x*y)%37)%13-6)*.0022
                scale+=grain
                px[x,y]=(min(255,int(r*scale)),min(255,int(g*scale)),min(255,int(b*scale)),a)
    # The padded PNG retains the canonical image dimensions. The catalog
    # locates the art crop so the renderer can position it without stretching.
    outer=Image.new('RGBA',(w*S,h*S))
    offset=((outer.width-W)//2,(outer.height-H)//2)
    outer.alpha_composite(im,offset)
    outer.save(OUT/(name+'.png'),optimize=True)
    catalog[name]={'kind':kind,'w':w,'h':h,'ids':ids,'authoringPixelsPerTile':S,
                   'sourceRect':[*offset,W,H],'layer':'floor' if kind=='rug' else 'furniture'}
    if kind in {'sofa','diningtable'}:
        catalog[name]['preferAuthored']=True

OUT.mkdir(parents=True,exist_ok=True)
author('p-seven-wardrobe','wardrobe',2,1,[f'room-{x}-wardrobe' for x in OWNERS]+['vacant-wardrobe'])
author('p-seven-cabinet','pantrycabinet',2,1,['k-cabinet'])
author('p-seven-desk','desk',1,2,[f'room-{x}-desk' for x in OWNERS]+['w-desk'])
for i,group in enumerate([['room-lea-plant','room-tim-plant','k-plant'],['room-mia-plant','room-jonas-plant'],['room-sarah-plant','room-nora-plant']]):author('p-seven-plant-'+['fern','sage','olive'][i],'plant',1,1,group,i)
for v,ids in enumerate([['room-lea-rug','room-tim-rug'],['room-mia-rug','room-jonas-rug'],['room-sarah-rug','room-nora-rug','w-rug']]):author('p-seven-rug-'+['clay','teal','linen'][v],'rug',3,3,ids,v)
author('p-seven-lounge-rug','rug',7,5,['l-rug'],0)
author('p-seven-bath','bathtub',2,3,['b-tub'])
author('p-seven-shower','shower',2,2,['b-shower'])
author('p-seven-toilet','toilet',1,1,['b-toilet','wc-toilet'])
author('p-seven-vanity','vanity',1,1,['b-basin'])
author('p-seven-basin','basin',1,1,['wc-basin'])
author('p-seven-washer','washer',1,1,['u-washer'])
author('p-seven-dryer','dryer',1,1,['u-dryer'])
author('p-seven-fridge','fridge',1,1,['k-fridge'])
author('p-seven-books','bookshelf',1,3,['w-books','l-shelf'])
author('p-seven-shelf-short','shelf',1,3,['u-shelf','p-shelf-2'])
author('p-seven-shelf-tall','shelf',1,4,['p-shelf-1','p-shelf-2'])
author('p-seven-shelf-long','shelf',1,5,['p-shelf-1'])
author('p-seven-tools','toolrack',1,4,['w-tools'])
author('p-seven-counter','counter',5,1,['k-counter'])
author('p-seven-workbench','workbench',5,1,['w-workbench'])
# P07-only physical sizes, keyed by the same authoritative object IDs.
author('p-seven-wardrobe-wide','wardrobe',3,1,[f'room-{x}-wardrobe' for x in OWNERS])
author('p-seven-cabinet-wide','pantrycabinet',3,1,['k-cabinet'])
author('p-seven-desk-wide','desk',2,3,[f'room-{x}-desk' for x in OWNERS])
author('p-seven-counter-wide','counter',10,2,['k-counter'])
author('p-seven-workbench-wide','workbench',8,2,['w-workbench'])
author('p-seven-fridge-wide','fridge',2,1,['k-fridge'])
for variant,owner in enumerate(OWNERS):
    author('p-seven-bed-'+owner,'bed',3,4,['room-'+owner+'-bed'],variant)
author('p-seven-sofa','sofa',6,2,['l-sofa'])
author('p-seven-dining','diningtable',8,4,['k-dining'])
(render_dir/'sprite-catalog.mjs').write_text(
    '/** Generated by tools/author-p07-sprites.py. Exact IDs, tile bounds and artwork placement. */\n'
    'export const P07_SPRITES=Object.freeze('+json.dumps(catalog,indent=2)+');\n',encoding='utf-8')
print(f'Authored {len(catalog)} transparent PNG sprites at {S}px/tile')
