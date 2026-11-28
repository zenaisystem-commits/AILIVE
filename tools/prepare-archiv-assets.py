#!/usr/bin/env python3
"""Prepare supplied Archiv.zip P07 illustrations into deterministic, alpha-matted runtime sprites.
This performs only artwork cleanup; does not change collision, world state or resource values.
Dependencies: Pillow, numpy, opencv-python. Usage: python tools/prepare-archiv-assets.py <archive.zip>
"""
import io, json, sys, zipfile, hashlib
from pathlib import Path
import numpy as np
import cv2
from PIL import Image, ImageFile

Image.MAX_IMAGE_PIXELS=None
ImageFile.LOAD_TRUNCATED_IMAGES=False
ROOT=Path(__file__).resolve().parent.parent
OUT=ROOT/'render'/'sprites'
TEX=ROOT/'render'/'textures'
SPEC={
 3:('p08-yard-tree',1,1),
 6:('p08-yard-well',2,2),
 8:('p08-yard-gardenbed',6,2),
 9:('p08-living-coffee',3,1),
 10:('p08-entrance-coatrack',1,1),
 11:('p08-kitchen-stool',1,1),
 12:('p08-living-armchair',1,1),
 13:('p08-vacant-bed',2,3),
 14:('p08-kitchen-tank',1,1),
 15:('p08-living-media-alt',5,1),
 16:('p08-entrance-bench',1,1),
}
# Existing image at index 2 is already transparent and should be kept unchanged as an alternative.
TEX_SPEC={0:'walnut-floor',1:'bathroom-floor'}

def extract_mask(image, threshold):
 rgb=np.asarray(image.convert('RGB'))
 # Process foreground mask at quarter resolution, then refine anti-aliased edges at full resolution.
 H,W=rgb.shape[:2];scale=max(1,int(max(H,W)/900));sw=max(1,W//scale);sh=max(1,H//scale)
 small=cv2.resize(rgb,(sw,sh),interpolation=cv2.INTER_AREA)
 border=np.concatenate([small[:12,:12].reshape(-1,3),small[:12,-12:].reshape(-1,3),small[-12:,:12].reshape(-1,3),small[-12:,-12:].reshape(-1,3)])
 bg=np.median(border,axis=0).astype(np.float32)
 lab=cv2.cvtColor(small,cv2.COLOR_RGB2LAB).astype(np.float32)
 bg_lab=cv2.cvtColor(bg.reshape(1,1,3).astype(np.uint8),cv2.COLOR_RGB2LAB).astype(np.float32)[0,0]
 # Perceptual color distance; reachability prevents deleting similarly colored object pixels.
 delta=np.linalg.norm(lab-bg_lab,axis=2)
 bg_candidates=(delta<threshold).astype(np.uint8)
 # Background flood from the outermost frame; closing tiny gaps keeps the silhouette intact.
 # OpenCV API returns (count, labels, stats, centroids)
 count, labels, stats, centroids=cv2.connectedComponentsWithStats(bg_candidates,8)
 borders=np.concatenate([labels[0],labels[-1],labels[:,0],labels[:,-1]])
 vals,counts=np.unique(borders[borders>0],return_counts=True)
 selected=vals[counts>=max(2,int(sw*.003))]
 bgmask=np.isin(labels,selected).astype(np.uint8)
 fg=1-bgmask
 # Remove isolated outlying colour noise, keep the one actual large illustrated object.
 n,fg_labels,fg_stats,_=cv2.connectedComponentsWithStats(fg,8)
 valid=[i for i in range(1,n) if fg_stats[i,cv2.CC_STAT_AREA]>100]
 if not valid: raise ValueError('Cannot locate image foreground')
 fg=np.isin(fg_labels,valid).astype(np.uint8)
 big=cv2.resize(fg,(W,H),interpolation=cv2.INTER_NEAREST)
 # Internal gaps between slats/branches are also background, even when enclosed.
 # Use the SAME corner-derived chroma signature everywhere, not only connected exterior.
 full_lab=cv2.cvtColor(rgb,cv2.COLOR_RGB2LAB).astype(np.float32)
 full_dist=np.linalg.norm(full_lab-bg_lab,axis=2)
 chroma=np.clip((full_dist-(threshold-9))/16,0,1)
 # A 1-2 px edge softening reduces jagged transparency without destroying the alpha silhouette.
 alpha=cv2.GaussianBlur((big*255).astype(np.uint8),(0,0),sigmaX=0.8)
 alpha=np.uint8(alpha*chroma)
 ys,xs=np.where(alpha>24)
 if len(xs)<100: raise ValueError('Empty object cutout')
 pad=int(max(H,W)*.006)
 x0=max(0,int(xs.min())-pad); x1=min(W,int(xs.max())+pad+1)
 y0=max(0,int(ys.min())-pad); y1=min(H,int(ys.max())+pad+1)
 cut=np.dstack([rgb,alpha])[y0:y1,x0:x1]
 # Suppress magenta fringe along partial alpha from RGB channels.
 magenta=(cut[:,:,0].astype(np.int16)>cut[:,:,1]+40)&(cut[:,:,2].astype(np.int16)>cut[:,:,1]+38)
 cut[:,:,3][magenta&(cut[:,:,3]<250)] = np.minimum(cut[:,:,3][magenta&(cut[:,:,3]<250)],160)
 return Image.fromarray(cut,'RGBA'),dict(background=[int(x) for x in bg],threshold=int(threshold),source_bounds=[x0,y0,x1,y1])

def contain(sprite,size,fill=.9):
 w,h=size;source_w,source_h=sprite.size
 sc=min(w*fill/source_w,h*fill/source_h)
 dw=max(1,round(source_w*sc));dh=max(1,round(source_h*sc))
 obj=sprite.resize((dw,dh),Image.Resampling.LANCZOS)
 result=Image.new('RGBA',(w,h),(0,0,0,0))
 result.alpha_composite(obj,((w-dw)//2,(h-dh)//2))
 return result

def edge_blend(arr,blend=22):
 # Blend opposite edges to avoid jarring seams on repeated rectangular image tiles.
 a=arr.astype(np.float32)
 for k in range(blend):
  u=(k+1)/(blend+1)
  f=(1-np.cos(np.pi*u))/2
  left=a[:,k,:].copy();right=a[:,-blend+k,:].copy()
  # mirrored edge pairs blend towards their mean near the seam; keep central original.
  factor=(1-u)**2 * .5
  a[:,k,:]=left*(1-factor)+right*factor
  a[:,-blend+k,:]=right*(1-factor)+left*factor
 for k in range(blend):
  u=(k+1)/(blend+1)
  top=a[k,:,:].copy();bot=a[-blend+k,:,:].copy();factor=(1-u)**2*.5
  a[k,:,:]=top*(1-factor)+bot*factor
  a[-blend+k,:,:]=bot*(1-factor)+top*factor
 # enforce exactly matching edge rows/columns
 seam=(a[:,0,:]+a[:,-1,:])*0.5;a[:,0,:]=seam;a[:,-1,:]=seam
 seam=(a[0,:,:]+a[-1,:,:])*0.5;a[0,:,:]=seam;a[-1,:,:]=seam
 return np.uint8(np.clip(a,0,255))


def process(zip_path):
 OUT.mkdir(parents=True,exist_ok=True);TEX.mkdir(parents=True,exist_ok=True)
 records=[]
 with zipfile.ZipFile(zip_path) as z:
  names=[n for n in z.namelist() if n.lower().endswith('.png') and not n.startswith('__MACOSX/')]
  assert len(names)==17, 'Unexpected archive content; review mapping before proceeding'
  for idx,name in enumerate(names):
   if idx not in SPEC and idx not in TEX_SPEC and idx!=2: continue
   raw=z.read(name)
   try: source=Image.open(io.BytesIO(raw));source.load()
   except Exception as err:
    records.append(dict(index=idx,source=name,status='rejected_corrupt',reason=str(err)))
    continue
   sha=hashlib.sha256(raw).hexdigest()
   if idx==2:
    target=OUT/'p08-living-media.png';target.write_bytes(raw)
    records.append(dict(index=idx,source=name,sha256=sha,output=str(target.relative_to(ROOT)),type='sprite',size=list(source.size),status='ready_existing_alpha'))
   elif idx in TEX_SPEC:
    target=TEX/f'{TEX_SPEC[idx]}.png'
    small=source.convert('RGB').resize((768,768),Image.Resampling.LANCZOS)
    small=Image.fromarray(edge_blend(np.asarray(small),36),'RGB')
    small.save(target,optimize=True)
    records.append(dict(index=idx,source=name,sha256=sha,output=str(target.relative_to(ROOT)),type='floor',size=small.size,status='ready'))
   else:
    asset,w,h=SPEC[idx]
    # Mauve background for bed needs tighter color matching than brilliant-magenta objects.
    thresh=21 if idx==13 else 43
    sprite,meta=extract_mask(source,thresh)
    target=(ROOT/'docs'/'asset-sources'/f'{asset}.png') if idx==15 else (OUT/f'{asset}.png')
    target.parent.mkdir(parents=True,exist_ok=True)
    output=contain(sprite,(w*96,h*96),fill=.92)
    output.save(target,optimize=True)
    a=np.array(output.getchannel('A'))
    if not (np.min(a)==0 and np.max(a)>=250): raise ValueError(f'Invalid alpha range for {asset}')
    records.append(dict(index=idx,source=name,sha256=sha,output=str(target.relative_to(ROOT)),type='sprite',size=list(output.size),mask=meta,transparentFraction=float((a==0).mean()),status='alternative_not_runtime' if idx==15 else 'ready'))
 info={'source_zip':Path(zip_path).name,'entries':records,'authoringPixelsPerTile':96,'productionNotes':'Cosmetic only; never changes world state or geometry. Damaged input textures are excluded.'}
 (ROOT/'docs'/'P08_ASSET_PROVENANCE.json').write_text(json.dumps(info,ensure_ascii=False,indent=2))
 print(json.dumps({'count':len(records),'ready':sum(r['status'].startswith('ready') for r in records),'rejected':sum(r['status']=='rejected_corrupt' for r in records)},indent=2))
 return info
if __name__=='__main__':process(sys.argv[1])
