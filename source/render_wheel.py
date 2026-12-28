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
    for name, start, end, frames in [('roll',.825,1,81), ('reveal',0,.37,61), ('detail',.37,.825,79)]:
        print(variant,name,flush=True)
        for i in range(frames):
            u=i/(frames-1)
            if name=='detail':
                u+=.09*math.sin(math.pi*u)
            t=start+(end-start)*u
            # The neighbouring shots have one identical end pose.
            encoded=page.evaluate(SHOT,[t,width,height])
            frame=directory/f'{i:03}.jpg'
            frame.write_bytes(base64.b64decode(encoded))
        poster={'roll':'horizon','reveal':'wheel','detail':'tread'}[name]
        subprocess.run(['convert',str(frame),'-quality','95',str(OUT/f'{poster}-{variant}.webp')],check=True)
        for hdr in [False, True]:
            encode(directory,name,variant,frames,hdr)


def encode(directory, name, variant, frames, hdr):
    # The model maps specular values above 0.69 onto a smooth shoulder.
    # Undo that curve in 16-bit RGB, then expose diffuse white at 203 nits.
    suffix = '-hdr' if hdr else ''
    target = OUT / f'{name}-{variant}{suffix}.mp4'
    if hdr:
        x = '(val/maxval)'
        e = f'max(0,{x}-0.69)'
        linear = f'maxval*min(1,0.203*pow(min(0.69,{x})+{e}/max(0.19,1-3.1*{e}),2.2))'
        lut = ':'.join(f"{ch}='{linear}'" for ch in 'rgb')
        vf = ('scale=in_range=full:out_range=full,format=gbrp16le,lutrgb='+lut+
              ',zscale=rangein=full:matrixin=gbr:primariesin=709:transferin=linear:'
              'matrix=2020_ncl:transfer=smpte2084:primaries=2020:npl=1000:range=limited,'
              'format=yuv420p10le')
        codec = ['-c:v','libx265','-preset','ultrafast','-crf','21','-tag:v','hvc1',
                 '-color_primaries','bt2020','-colorspace','bt2020nc','-color_trc','smpte2084',
                 '-x265-params','pools=none:frame-threads=2:log-level=error:hdr10=1:repeat-headers=1:'
                 'master-display=G(13250,34500)B(7500,3000)R(34000,16000)WP(15635,16450)L(10000000,1):'
                 'max-cll=1000,400']
    else:
        vf = 'scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p'
        codec = ['-c:v','libx264','-preset','veryfast','-crf','21',
                 '-color_primaries','bt709','-colorspace','bt709','-color_trc','bt709']
    # WebKit's H.264 decoder may show residual blocks after a mid-GOP seek.
    # Make every SDR frame independent. Keep hardware-compatible Main 10
    # for HDR with random access at least every 100 ms.
    gop = '6' if hdr else '1'
    subprocess.run(['ffmpeg','-loglevel','error','-y','-framerate','60','-i',
                    str(directory/'%03d.jpg'),'-frames:v',str(frames),
                    '-vf',vf,'-threads','2',*codec,'-g',gop,'-bf','0',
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
