#!/usr/bin/env python3
"""Validates and stages an exported plugin asset. Does NOT modify the running world.
Usage: python tools/import_asset.py source.png --id k-counter --destination staged
"""
import argparse, csv, json, hashlib, sys
from pathlib import Path
from PIL import Image, ImageOps
ROOT=Path(__file__).resolve().parent.parent
CSV=ROOT/'docs'/'P09_OBJECT_MANIFEST.csv'
def load():
 with CSV.open(encoding='utf-8-sig',newline='') as f:return {r['Objekt_ID']:r for r in csv.DictReader(f)}
def main():
 a=argparse.ArgumentParser();a.add_argument('source',type=Path);a.add_argument('--id',required=True);a.add_argument('--destination',type=Path,default=ROOT/'staged');a.add_argument('--allow-background',action='store_true');args=a.parse_args()
 if not args.source.is_file():a.error('Datei fehlt: '+str(args.source))
 rows=load();r=rows.get(args.id)
 if not r:a.error('Unbekannte kanonische Objekt-ID '+args.id)
 if args.source.suffix.lower() not in ('.png','.webp','.jpg','.jpeg'):a.error('Nur PNG/WEBP/JPEG erlaubt')
 try:
  with Image.open(args.source) as raw:
   raw.verify()
  with Image.open(args.source) as raw:
   src=ImageOps.exif_transpose(raw).convert('RGBA')
 except Exception as exc: a.error('Bilddatei defekt: '+str(exc))
 w=int(r['Zielbreite_Pixel']);h=int(r['Zielhoehe_Pixel'])
 if src.width<64 or src.height<64:a.error('Quelle zu klein')
 extrema=src.getchannel('A').getextrema()
 if extrema[0]==255 and not args.allow_background:
  a.error('Möbelbild hat keine echte Alpha-Transparenz: Hintergrund vor Import freistellen')
 ratio=src.width/src.height; target=w/h
 if abs(ratio/target-1)>0.18:
  a.error(f'Objektverhältnis passt nicht: Bild {src.width}x{src.height} vs. Ziel {w}x{h}. Nicht strecken; neu zuschneiden/generieren.')
 # preserve proportions; letterbox if within tolerance
 factor=min(w/src.width,h/src.height)
 nw=max(1,round(src.width*factor));nh=max(1,round(src.height*factor))
 sprite=Image.new('RGBA',(w,h),(0,0,0,0))
 sprite.alpha_composite(src.resize((nw,nh),Image.Resampling.LANCZOS),((w-nw)//2,(h-nh)//2))
 args.destination.mkdir(parents=True,exist_ok=True)
 path=args.destination/(args.id+'.png'); sprite.save(path,optimize=True)
 info={'objectId':args.id,'kind':r['Objektart'],'roomId':r['Raum_ID'],'source':args.source.name,'sha256':hashlib.sha256(args.source.read_bytes()).hexdigest(),'targetPixels':[w,h],'sourcePixels':[src.width,src.height],'output':str(path)}
 (args.destination/(args.id+'.json')).write_text(json.dumps(info,ensure_ascii=False,indent=2),encoding='utf-8')
 print(json.dumps(info,ensure_ascii=False,indent=2))
if __name__=='__main__':main()
