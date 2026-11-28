#!/usr/bin/env python3
"""Rebuild the initial isolated top-down furniture sprites.

Source: docs/assets/furniture-sprites-source.png, original AI-generated art.
Requires Pillow and NumPy in the developer's environment. The running app
requires neither Python nor these dependencies and uses prebuilt PNG files.
This script produces only presentation assets, never world/state data.
"""
from pathlib import Path
from PIL import Image, ImageFilter
import numpy as np

ROOT = Path(__file__).resolve().parent.parent
SOURCE = ROOT / 'docs/assets/furniture-sprites-source.png'
TARGET = ROOT / 'render/sprites'
CROPS = {
    'bed-rust': (130,38,378,498),
    'sofa-leather': (519,161,1007,407),
    'dining-walnut': (1028,97,1534,457),
    'counter-walnut': (8,636,504,947),
    'workbench-oak': (526,609,1013,953),
}
COLORS = {
    'lea': (95,145,175), 'mia': (196,117,140),
    'tim': (201,142,84), 'jonas': (145,128,190),
    'sarah': (115,158,133), 'nora': (207,170,88),
}

def main():
    img = Image.open(SOURCE).convert('RGBA')
    TARGET.mkdir(parents=True, exist_ok=True)
    for name, box in CROPS.items():
        sprite = img.crop(box)
        alpha = np.asarray(sprite.getchannel('A'), dtype=np.float32)
        alpha = np.where(alpha < 16, 0, np.clip((alpha - 16) * 255 / 239, 0, 255)).astype('uint8')
        sprite.putalpha(Image.fromarray(alpha, 'L'))
        if name != 'bed-rust':
            sprite.save(TARGET / f'{name}.png', optimize=True)
        else:
            a = np.asarray(sprite).astype(np.float32)
            rgb = a[:,:,:3]
            base = rgb[:,:,0]*.27 + rgb[:,:,1]*.58 + rgb[:,:,2]*.15
            yy,xx = np.mgrid[0:a.shape[0],0:a.shape[1]]
            inside = (xx>=23)&(xx<=226)&(yy>=205)&(yy<=429)
            colorful = (rgb[:,:,0]>rgb[:,:,1]*1.12)&(rgb[:,:,1]>rgb[:,:,2]*1.08)&(rgb[:,:,0]>70)&(a[:,:,3]>40)
            mask = Image.fromarray((inside&colorful).astype('uint8')*255, 'L').filter(ImageFilter.GaussianBlur(1.6))
            amount = np.asarray(mask, dtype=np.float32)[:,:,None] / 255
            for owner, tone in COLORS.items():
                tinted = np.asarray(sprite).copy()
                pigment = np.clip((base[:,:,None]/135.0)*np.array(tone,dtype=np.float32)[None,None,:], 0, 255)
                tinted[:,:,:3] = np.clip(rgb*(1-amount)+pigment*amount,0,255).astype('uint8')
                Image.fromarray(tinted,'RGBA').save(TARGET / f'bed-{owner}.png', optimize=True)
    print('Created 10 PNG sprites in', TARGET)

if __name__ == '__main__':
    main()
