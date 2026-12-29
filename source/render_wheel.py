"""Bake the same WebGL mesh into short, silent 60 fps clips for smooth playback.
Run from the root with a local server, Playwright WebKit, ffmpeg and ImageMagick.
"""
import base64
import math
import os
import subprocess
import tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'assets'
SHELL = """<meta charset="utf-8"><link rel="stylesheet" href="style.css"><style>*{margin:0} .tire{height:100vh;width:100vw}</style>
<div class="tire world"><canvas></canvas></div>
<div class="turntable"><canvas></canvas></div><input id="spin" value="0">
<script src="tire.js"></script>"""
SHOT = """([t,w,h])=>{
  const c=document.querySelector('.tire canvas');
  if (c.width!==w) c.width=w;
  if (c.height!==h) c.height=h;
  wheelScene.render(t,0);
  if (document.querySelector('.wheel-fallback')) throw Error('WebGL unavailable');
  return c.toDataURL('image/jpeg',.98).split(',')[1];
}"""


def bake(page, directory, variant, width, height):
    page.set_viewport_size(dict(width=width,height=height))
    page.route('**/studio-render', lambda r:r.fulfill(body=SHELL,content_type='text/html'))
    page.goto(os.getenv('STUDIO_URL','http://127.0.0.1:3000/')+'studio-render')
    page.evaluate('document.fonts.load("800 430px Manrope","КАЖЕТСЯ.")')
    with page.expect_response('**/garage.webp') as result:
        page.evaluate('()=>{wheelScene.prepare();wheelScene.resize()}')
    assert result.value.ok
    page.wait_for_timeout(450)
    previous=None
    for name, start, end, frames in [('roll',.825,1,81), ('reveal',0,.37,61), ('detail',.37,.825,79)]:
        print(variant,name,flush=True)
        for i in range(frames):
            u=i/(frames-1)
            if name=='detail':
                u+=.09*math.sin(math.pi*u)
            t=start+(end-start)*u
            # The neighbouring shots have one identical end pose.
            # Re-reading an unchanged WebGL canvas after compositing can
            # produce a black frame. Reuse the identical boundary sample.
            encoded=previous if name=='detail' and i==0 else page.evaluate(SHOT,[t,width,height])
            previous=encoded
            frame=directory/f'{i:03}.jpg'
            frame.write_bytes(base64.b64decode(encoded))
        poster={'roll':'horizon','reveal':'wheel','detail':'tread'}[name]
        subprocess.run(['convert',str(frame),'-quality','95',str(OUT/f'{poster}-{variant}.webp')],check=True)
        encode(directory,name,variant,frames)


def encode(directory, name, variant, frames):
    target = OUT / f'{name}-{variant}.mp4'
    # Convert full-range JPEG to tagged SDR. Independent frames keep
    # WebKit seeks clean even when the camera reverses direction.
    vf = 'scale=in_range=full:in_color_matrix=bt601:out_range=tv:out_color_matrix=bt709,format=yuv420p'
    codec = ['-c:v','libx264','-preset','veryfast','-crf','21',
             '-color_primaries','bt709','-colorspace','bt709','-color_trc','bt709']
    subprocess.run(['ffmpeg','-loglevel','error','-y','-framerate','60','-i',
                    str(directory/'%03d.jpg'),'-frames:v',str(frames),
                    '-vf',vf,'-threads','2',*codec,'-g','1','-bf','0',
                    '-bsf:v','h264_metadata=colour_primaries=1:transfer_characteristics=1:matrix_coefficients=1',
                    '-movflags','+faststart','-an',str(target)],check=True)
    print(target.name,target.stat().st_size,flush=True)


if __name__=='__main__':
    with sync_playwright() as pw, tempfile.TemporaryDirectory() as tmp:
        browser=pw.webkit.launch()
        for size in [('desktop',1920,1080),('phone',848,1792)]:
            p=browser.new_page()
            p.on('console',lambda msg:print(msg.text) if msg.type=='warning' else None)
            bake(p,Path(tmp),*size)
            p.close()
            for item in Path(tmp).glob('*.jpg'):
                item.unlink()
        browser.close()
