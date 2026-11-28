"""Generate a looping preview directly from the figure renderer, using synthetic poses.
Requires Playwright, Chromium and Pillow. No live world or provider access.
"""
from pathlib import Path
from io import BytesIO
import argparse,base64
from PIL import Image
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parent.parent
parser=argparse.ArgumentParser();parser.add_argument('output',type=Path);parser.add_argument('--chromium',default='/usr/bin/chromium');args=parser.parse_args()
def uri(s):return 'data:text/javascript;base64,'+base64.b64encode(s.encode()).decode()
characters=uri((root/'render/characters.mjs').read_text())
figures=uri((root/'render/figures.mjs').read_text().replace('./characters.mjs',characters).replace('./meal-art.mjs',uri((root/'render/meal-art.mjs').read_text())))
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=args.chromium,args=['--no-sandbox'])
    page=browser.new_page();page.set_content('<canvas width="960" height="1240"></canvas>')
    page.evaluate('''async url=>{const {drawFigure,FIGURE_ACTIVITY_DESIGNS}=await import(url);window.paint=t=>{const c=document.querySelector('canvas');c.height=70+Math.ceil(FIGURE_ACTIVITY_DESIGNS.length/4)*193;const ctx=c.getContext('2d');ctx.fillStyle='#1b251e';ctx.fillRect(0,0,c.width,c.height);ctx.fillStyle='#f5e7ce';ctx.font='bold 24px system-ui';ctx.fillText('DEV63 · Dieselbe Figur, unterschiedliche Tätigkeiten',20,32);ctx.font='15px system-ui';ctx.fillText('Echte Renderer-Frames · Testzustände · vergrößert',20,55);FIGURE_ACTIVITY_DESIGNS.forEach(({pose,label,carry},i)=>{const x=20+i%4*235,y=70+Math.floor(i/4)*193;ctx.fillStyle='#50694a';ctx.fillRect(x,y,215,181);drawFigure(ctx,{id:'nora',pose,moving:pose==='walk',facing:'s',carry,x:x+107,y:y+123,base:50,now:t,showLabel:false});ctx.fillStyle='#fff5df';ctx.font='600 16px system-ui';ctx.textAlign='center';ctx.fillText(label,x+107,y+170);ctx.textAlign='left';});return c.toDataURL('image/png');};}''',figures)
    frames=[]
    for i in range(36):
        data=page.evaluate('t=>window.paint(t)',i*90)
        frames.append(Image.open(BytesIO(base64.b64decode(data.split(',')[1]))).convert('RGB'))
    browser.close()
frames[0].save(args.output,save_all=True,append_images=frames[1:],duration=90,loop=0,optimize=True)
