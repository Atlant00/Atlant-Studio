"""Regression checks for the native scroll track. Run against a local HTTP server."""
import os

from playwright.sync_api import sync_playwright


URL = os.getenv('STUDIO_URL', 'http://127.0.0.1:3000/')


def pose(page, position):
    page.evaluate("""x=>{
      const distance=document.querySelector('.journey').offsetHeight-
                     document.querySelector('.stage').offsetHeight;
      scrollTo({top:distance*x/8,behavior:'instant'});
    }""", position)


def check_shot(page, position, shot, frame):
    pose(page, position)
    page.wait_for_function("""([shot,frame])=>{
      const v=document.querySelector('.wheel-film video.playing');
      return v && v.dataset.shot===shot && !v.seeking &&
             Math.abs(v.currentTime*60-frame)<1.5;
    }""", arg=[shot, frame])


def check_studio_link(page):
    # A direct jump should skip all three video downloads. On the way
    # back, exercise the still-image path with the codec unavailable.
    clips = []
    page.on('request', lambda request: clips.append(request.url)
            if '.mp4' in request.url else None)
    page.route('**/*.mp4*', lambda route: route.abort())
    page.goto(URL, wait_until='load')
    if page.locator('.menu').is_visible():
        page.locator('.menu').click()
    page.locator('#links [data-go="studio"]').click()
    page.wait_for_function("""()=>{
      const top=document.querySelector('#studio').getBoundingClientRect().top;
      return Math.abs(top)<2 && document.querySelector('.studio-intro h2').style.opacity==='1';
    }""")
    assert not clips, clips
    pose(page, 7.7)
    page.wait_for_function("""()=>{
      const wheel=Number(document.querySelector('.stage').style.opacity);
      const tread=getComputedStyle(document.querySelector('.tread-still'));
      return wheel>.46 && wheel<.54 && tread.backgroundRepeat==='no-repeat' &&
             document.querySelector('.studio-intro h2').style.opacity>.45;
    }""")


def check_tour(page):
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.goto(URL, wait_until='load')
    start = page.locator('.tour-start')
    toggle = page.locator('.tour-controls button')
    assert toggle.is_hidden()
    start.click()
    page.wait_for_function('scrollY > innerHeight * .45')
    toggle.click()
    paused = page.evaluate('scrollY')
    page.wait_for_timeout(300)
    assert page.evaluate('scrollY') == paused
    assert toggle.get_attribute('aria-label') == 'Продолжить показ'
    toggle.click()
    page.wait_for_function('y => scrollY > y + 30', arg=paused)
    page.keyboard.press('Escape')
    assert toggle.is_hidden()
    pose(page, 0)
    start.click()
    page.wait_for_function("""()=>{
      const mark=document.querySelector('.studio-signature path');
      return document.activeElement.id==='studio' &&
             document.querySelector('.tour-controls').hidden &&
             mark.style.strokeDashoffset==='0' &&
             Math.abs(document.querySelector('#studio').getBoundingClientRect().top)<2;
    }""", timeout=45000)
    assert not errors, errors


def check(page):
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.goto(URL, wait_until='domcontentloaded')
    page.wait_for_function("document.querySelector('.stage').dataset.scene==='0'")
    assert page.evaluate('document.documentElement.scrollWidth===innerWidth')
    assert page.evaluate("""()=>{
      const e=new WheelEvent('wheel',{deltaY:30,bubbles:true,cancelable:true});
      return document.querySelector('.stage').dispatchEvent(e);
    }""")
    assert page.evaluate("""document.querySelector('.journey').offsetHeight -
        document.querySelector('.stage').offsetHeight > innerHeight*7""")
    pose(page, .28)
    page.wait_for_function("document.querySelector('.hero').style.opacity < .99")
    page.wait_for_timeout(800)
    assert page.evaluate("Number(document.querySelector('.hero').style.opacity) > .25")
    pose(page, 1)
    page.wait_for_function("document.querySelector('.stage').dataset.scene==='1'")
    # A small additional scroll inside the readable phone pose must
    # actually move the phone, without advancing to the next scene.
    page.wait_for_timeout(900)
    phone=page.locator('.phone-shell')
    before=phone.evaluate('el=>el.style.transform')
    pose(page, 1.1)
    page.wait_for_function("before=>document.querySelector('.phone-shell').style.transform!==before",arg=before)
    assert page.locator('.stage').get_attribute('data-scene')=='1'
    pose(page, 2.1)
    page.wait_for_function("""document.querySelector('.audio').style.opacity==='1' &&
        document.querySelector('.audio .story').style.opacity==='1'""")
    for i, finish in enumerate(['ice','blue','obsidian']):
        page.locator('.swatches button').nth(i).click()
        page.wait_for_function('''finish=>{
          const layer=document.querySelector('.audio .'+finish);
          return layer.style.opacity==='1' && layer.querySelector('canvas')?.width>0;
        }''',arg=finish)
    assert page.locator('.audio .soundscape').evaluate("e=>getComputedStyle(e).transform==='none'")
    # Check the transition itself, including the direction change. The
    # camera must be centred on the cushion before any tyre is visible.
    pose(page, 2.84)
    page.wait_for_function("""()=>{
      const opacity=Number(document.querySelector('.audio .obsidian').style.opacity);
      const sky=Number(document.querySelector('.audio .blue').style.getPropertyValue('--daylight'));
      return opacity>.28 && opacity<.65 && sky>.2 && sky<.8;
    }""")
    pose(page, 3.76)
    page.wait_for_function("""()=>{
      const box=document.querySelector('.audio .soundscape');
      const matrix=new DOMMatrix(getComputedStyle(box).transform);
      const x=parseFloat(box.style.getPropertyValue('--ear-x'))+matrix.e;
      const y=parseFloat(box.style.getPropertyValue('--ear-y'))+matrix.f;
      return matrix.a>3 && Math.abs(x-box.clientWidth/2)<1 && Math.abs(y-box.clientHeight/2)<1 &&
        document.querySelector('.tire').style.visibility==='hidden';
    }""")
    page.wait_for_function("document.querySelector('.acoustic-mesh')?.style.opacity > .88")
    check_shot(page, 3.86, 'reveal', 6)
    pose(page, 3.09)
    page.wait_for_function("""getComputedStyle(document.querySelector('.audio .soundscape')).transform==='none' &&
      getComputedStyle(document.querySelector('.audio .obsidian')).backgroundColor==='rgb(0, 0, 0)'""")
    check_shot(page, 4.34, 'reveal', 39)
    check_shot(page, 4.88, 'reveal', 60)
    assert not page.evaluate("""performance.getEntriesByType('resource').some(r=>r.name.includes('-hdr.mp4'))""")
    # The expensive live lighting pass must not start mid-scroll.
    page.evaluate("""()=>{
      window.lightStarts=0;
      const lights=window.wheelLights;
      const start=lights.show;
      lights.show=()=>{window.lightStarts++;start()};
    }""")
    check_shot(page, 5.52, 'detail', 32)
    assert page.evaluate('window.lightStarts')==0
    check_shot(page, 6.5, 'roll', 16)
    check_shot(page, 7.22, 'roll', 43)
    check_shot(page, 7.4, 'roll', 52)
    # Both layers must be visible mid-dissolve, including on the way
    # back. Opacity alone cannot catch a heading still below the fold.
    for position in (7.7, 8, 8.1, 7.7):
        pose(page, position)
        page.wait_for_function("""midpoint=>{
          const stage=document.querySelector('.stage');
          const heading=document.querySelector('.studio-intro h2');
          const box=heading.getBoundingClientRect();
          const wheel=Number(getComputedStyle(stage).opacity);
          const title=Number(getComputedStyle(heading).opacity);
          if(box.top<0 || box.bottom>innerHeight) return false;
          return midpoint ? wheel>.46 && wheel<.54 && title>.45 && title<.75
                          : wheel===0 && title===1 && !stage.querySelector('video.playing');
        }""", arg=position == 7.7)
    check_shot(page, 6.5, 'roll', 16)
    check_shot(page, 5.52, 'detail', 32)

    page.locator('.headphones').evaluate("e=>e.scrollIntoView({block:'center',behavior:'instant'})")
    for i in [1,2,0]:
        page.locator('#finishes button').nth(i).click()
        page.wait_for_function("""i=>{
          const layer=document.querySelectorAll('.headphones .finish')[i];
          return layer.style.opacity==='1' && layer.querySelector('canvas')?.width>0;
        }""",arg=i)

    # Move the filament into view, ramp up to full power and come back.
    for offset, lower, upper in [(0.56, 0, .01), (.24, .08, .85),
                                  (0, .99, 1), (.56, 0, .01)]:
        page.evaluate("""dy=>scrollTo({
          top:document.documentElement.scrollHeight-(1+dy)*innerHeight,
          behavior:'instant'
        })""", offset)
        page.wait_for_function("""([lo,hi])=>{
          const power=Number(document.querySelector('.idea-lit').style.opacity);
          return power>=lo && power<=hi;
        }""", arg=[lower, upper])
    page.emulate_media(reduced_motion='reduce')
    page.wait_for_function("""!document.querySelector('.wheel-film video') &&
      getComputedStyle(document.querySelector('.static-word')).opacity==='1' &&
      document.querySelector('.idea-lit').style.opacity==='1'""")
    assert page.evaluate("""()=>{
      const studio=document.querySelector('#studio');
      return studio.getBoundingClientRect().top >=
             document.querySelector('.journey').getBoundingClientRect().bottom - 1 &&
             document.querySelector('.studio-intro h2').style.opacity==='1';
    }""")
    assert page.locator('.tour-start').is_hidden()
    assert not errors, errors


if __name__ == '__main__':
    with sync_playwright() as pw:
        for engine, width, height in [('chromium', 1280, 780), ('webkit', 390, 844)]:
            browser = getattr(pw, engine).launch()
            for test in (check_studio_link, check, check_tour):
                page = browser.new_page(viewport=dict(width=width, height=height),
                                        is_mobile=width<500, has_touch=width<500)
                test(page)
                page.close()
            print(engine, 'passed')
            browser.close()
