#!/usr/bin/env python3
"""P09: deterministic stylistic floor variants from two *intact* user-supplied P08 images.

No repair or reconstruction of three corrupt images is claimed. Sources:
  render/textures/walnut-floor.png  -> oak-floor.png
  render/textures/bathroom-floor.png -> kitchen-limestone.png
Requires Pillow + numpy. The outputs are presentation-only and keep the source
image geometry; the renderer binds them to existing canonical room rectangles.
"""
from pathlib import Path
import hashlib
import numpy as np
from PIL import Image
ROOT=Path(__file__).resolve().parent.parent/'render'/'textures'

def seamless_edges(image,margin=44):
    """Blend opposite edges inside a narrow strip without changing the interior."""
    a=np.asarray(image.convert('RGB'),dtype=np.float32).copy()
    w=a.shape[1]; h=a.shape[0]
    for i in range(margin):
        t=((margin-i)/margin)**2*.6
        left=a[:,i,:].copy(); right=a[:,w-1-i,:].copy()
        av=(left+right)/2
        a[:,i,:]=(1-t)*left+t*av
        a[:,w-1-i,:]=(1-t)*right+t*av
    for i in range(margin):
        t=((margin-i)/margin)**2*.6
        top=a[i,:,:].copy(); bottom=a[h-1-i,:,:].copy()
        av=(top+bottom)/2
        a[i,:,:]=(1-t)*top+t*av
        a[h-1-i,:,:]=(1-t)*bottom+t*av
    # Exact boundary equality keeps the eventual tile junction seamless.
    both=((a[:,0,:]+a[:,-1,:])*0.5)
    a[:,0,:]=both; a[:,-1,:]=both
    both=((a[0,:,:]+a[-1,:,:])*0.5)
    a[0,:,:]=both; a[-1,:,:]=both
    return Image.fromarray(np.clip(a,0,255).astype('uint8'),'RGB')

def derive_oak(src):
    a=np.asarray(src.convert('RGB'),dtype=np.float32)
    # Preserve the dark pores/veins of the wood, shift only luminance/chroma.
    l=.35*a[:,:,0]+.46*a[:,:,1]+.19*a[:,:,2]
    grain=(l-np.mean(l))*.98
    grain=np.clip(grain,-52,49)
    out=np.zeros_like(a)
    out[:,:,0]=193+grain*1.05
    out[:,:,1]=151+grain*.94
    out[:,:,2]=106+grain*.82
    # Stain warmer at darker pores to avoid painted-looking grey grain.
    out[:,:,2]-=np.clip(-grain,0,40)*.13
    return seamless_edges(Image.fromarray(np.clip(out,0,255).astype('uint8')))

def derive_stone(src):
    a=np.asarray(src.convert('RGB'),dtype=np.float32)
    l=.31*a[:,:,0]+.53*a[:,:,1]+.16*a[:,:,2]
    # Equalise the tile-to-tile exposure rather than inheriting the source's
    # checkerboard-like contrast; keep local stone pore and grout detail.
    adjusted=l.copy()
    for row in range(4):
        for col in range(4):
            tile=l[row*192:(row+1)*192,col*192:(col+1)*192]
            mean=float(np.mean(tile[8:-8,8:-8]))
            adjusted[row*192:(row+1)*192,col*192:(col+1)*192] -= (mean-231)*.70
    detail=np.clip(adjusted-232,-90,20)
    # Warm limestone, retain individual tile mottling, pore and grout evidence.
    out=np.zeros_like(a)
    out[:,:,0]=201+detail*.72
    out[:,:,1]=185+detail*.79
    out[:,:,2]=158+detail*.89
    return seamless_edges(Image.fromarray(np.clip(out,0,255).astype('uint8')))

def main():
    for name,source,fn in [
      ('oak-floor.png','walnut-floor.png',derive_oak),
      ('kitchen-limestone.png','bathroom-floor.png',derive_stone),
    ]:
      s=ROOT/source
      with Image.open(s) as im:
        im.load()
        if im.size!=(768,768): raise ValueError(f'{s}: expected 768x768')
        result=fn(im)
      out=ROOT/name
      result.save(out,format='PNG',optimize=True)
      print(name,'source_sha256',hashlib.sha256(s.read_bytes()).hexdigest(), 'output_sha256',hashlib.sha256(out.read_bytes()).hexdigest())
if __name__=='__main__': main()
