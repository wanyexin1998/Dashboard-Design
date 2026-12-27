// Touch targets and popovers at sizes where the desktop layout cannot fit.
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { PAGE, url } from './lib.mjs';

const browser=await chromium.launch();
const errors=[];
const cases=[
  ['flt_range','[data-k=trig]','.fk-pop'],
  ['flt_single','[data-k=combo]','.fk-pop'],
  ['flt_multi','.fk-field','.fk-pop'],
  ['flt_cascade','[data-k=trig]','.fk-pop'],
  ['flt_drawer','[data-k=open]','.fk-drawer'],
  ['tab_over','[data-k=more]','.tk-menu']
];
try {
  const p=await browser.newPage({hasTouch:true,isMobile:true,reducedMotion:'reduce'});
  p.on('pageerror',e=>errors.push(e.message));
  await p.goto(url(PAGE));
  for (const [width,height] of [[320,610],[390,844],[812,375],[1320,900]]) {
    await p.setViewportSize({width,height});
    for (const [id,trigger,panel] of cases) {
      const card=p.locator('#'+id);
      await card.evaluate(el=>el.scrollIntoView({block:'start'}));
      const button=card.locator(trigger), popup=card.locator(panel).first();
      await button.tap();
      await popup.waitFor({state:'visible'});
      const problem=await popup.evaluate(async el=>{
        await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
        const rect=el.getBoundingClientRect();
        const header=document.querySelector('.topbar').getBoundingClientRect().bottom;
        if(rect.x < -1 || rect.right > innerWidth+1 || rect.top<header-1 || rect.bottom>innerHeight+1 ||
           document.documentElement.scrollWidth>innerWidth || el.scrollWidth>el.clientWidth+1)
          return [rect.x,rect.y,rect.width,rect.height,el.scrollWidth-el.clientWidth];
      });
      if(problem)errors.push([width,height,id,problem]);
      await p.keyboard.press('Escape');
      await popup.waitFor({state:'hidden',timeout:2500});
      assert.equal(await button.getAttribute('aria-expanded'),'false',id);
    }
  }
  const open=p.locator('#flt_drawer [data-k=open]'),drawer=p.locator('#flt_drawer .fk-drawer');
  // An Escape sent in the same task as open has to reach the drawer.
  const rapid=await open.evaluate(btn=>{
    btn.click();
    const focused=document.activeElement;
    focused.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));
    return !!focused.closest('.fk-drawer')&&btn.getAttribute('aria-expanded')==='false'&&
           document.activeElement===btn&&window.opener===null;
  });
  assert.ok(rapid,'immediate Escape with no change to the browser opener');
  for(const via of ['keyboard','button']){
    const field=drawer.locator('[data-k=d-reg] .fk-chip').nth(1);
    const search=p.locator('#catalog input');
    const status=drawer.locator('[data-k=pending]');
    const index=async()=>{
      if(via==='keyboard')await p.keyboard.press('Control+k');
      else await p.locator('.index-open').tap();
      await search.waitFor();
    };
    await open.tap();
    await field.tap();
    assert.match(await status.innerText(),/1 项未应用/);
    const hash=await p.evaluate(()=>location.hash);
    await index();
    await search.press('Escape');
    await p.waitForSelector('#flt_drawer .fk-drawer .fk-chip:focus');
    assert.ok(await field.evaluate(el=>el===document.activeElement));
    assert.match(await status.innerText(),/1 项未应用/);
    await index();
    await search.fill('K04');
    await search.press('Enter');
    assert.ok(await drawer.isHidden());
    assert.equal(await p.locator('#kpi_target h2:focus').count(),1);
    assert.equal(await p.evaluate(()=>location.hash),hash);
  }
  await p.locator('#flt_result input[type=range]').press('Control+k');
  assert.ok(await p.locator('#catalog').isVisible());
  await p.keyboard.press('Escape');
  assert.deepEqual(errors,[]);
  console.log('overlays GREEN');
} finally {await browser.close();}
