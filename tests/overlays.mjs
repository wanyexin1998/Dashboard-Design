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
  assert.deepEqual(errors,[]);
  console.log('overlays GREEN');
} finally {await browser.close();}
