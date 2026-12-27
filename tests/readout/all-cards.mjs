// Every specimen must expose a visible data point to the keyboard and to
// touch. In a grouped table, the focusable disclosure belongs to the row.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { PAGE, url } from '../lib.mjs';
import { readingTarget } from './target.mjs';

const b=await chromium.launch();
try{
  for(const width of [1320,390]){
    const page=await b.newPage({
      viewport:{width,height:870},isMobile:width<700,hasTouch:true,reducedMotion:'reduce'
    });
    page.setDefaultTimeout(6000);
    const errors=[];
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,140));});
    page.on('pageerror',e=>errors.push(e.message));
    await page.goto(url(PAGE));
    await page.locator('#tbl_compare .has-inspector').waitFor();
    if(width<700)await page.click('[data-theme-choice=light]');
    const ids=await page.locator('.specimen').evaluateAll(cards=>cards.map(card=>card.id));
    assert.equal(new Set(ids).size,51);
    const settle=()=>page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))));
    const failures=[];
    for(const id of ids){
      await page.evaluate(id=>{
        const el=document.getElementById(id);
        el.querySelector('.card-title').focus({preventScroll:true});
        el.scrollIntoView({behavior:'instant',block:'start'});
        window.scrollBy(0,-90);
      },id);
      await page.keyboard.press('Escape');
      await settle();
      const root=page.locator('#'+id+' .chart-host');
      const hasReading=()=>root.evaluate((el,w)=>{
        const panel=w>700?document.querySelector('.metric-panel'):el.closest('article').querySelector('.metric-dock');
        return !!(el.classList.contains('metric-inspecting')&&!panel.hidden&&panel.querySelector('strong')?.textContent);
      },width);
      const focused=await root.evaluate(el=>{
        const keys='[data-metric-probe],[data-metric-target],[data-metric-target] button';
        const target=[...el.querySelectorAll(keys)].find(e=>e.tabIndex>=0&&!e.disabled&&
          e.getClientRects().length&&!e.closest('[hidden],[inert],[aria-hidden=true]'));
        target?.focus({preventScroll:true});
        return target===document.activeElement;
      });
      await settle();
      if(!focused||!await hasReading())failures.push(id+' key');
      if(width>700){
        const result=await page.evaluate(()=>{
          const panel=document.querySelector('.metric-panel').getBoundingClientRect();
          const target=document.activeElement.getBoundingClientRect();
          const header=document.querySelector('.topbar').getBoundingClientRect().bottom;
          if(panel.top<header||panel.bottom>innerHeight||panel.left<0||panel.right>innerWidth)return 'bounds';
          if(panel.left<target.right&&target.left<panel.right&&panel.top<target.bottom&&target.top<panel.bottom){
            return 'focus covered';
          }
        });
        if(result)failures.push(id+' '+result);
      }
      await page.keyboard.press('Escape');
      await settle();
      if(await hasReading())failures.push(id+' escape');
      const t=await page.evaluate(readingTarget,{id});
      if(!t){failures.push(id+' target');continue;}
      await page.touchscreen.tap(t.x,t.y);
      await settle();
      if(!await hasReading())failures.push(id+' tap');
      if(width>700)await page.touchscreen.tap(20,232);
    }
    if(width>700){
      // Both a control in the same card and its previous toolbar button
      // must be completely clear on the first frame of reverse traversal.
      for(const id of ['flt_quick','tab_pill','flt_drawer','tbl_detail']){
        const card=page.locator('#'+id);
        await card.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
        const first=card.locator('[data-metric-target][tabindex="0"]').first();
        await first.focus();
        assert.ok(await page.locator('.metric-panel').isVisible(),id);
        await card.locator('.card-replay').focus();
        assert.ok(await page.locator('.metric-panel').isHidden(),id+' replay');
        const sort=card.locator('thead .tb-sort').first();
        if(await sort.count()){
          await first.focus();await sort.focus();
          assert.ok(await page.locator('.metric-panel').isHidden(),id+' sort');
        }
      }
    }
    await page.close();
    console.log(width,'cards',ids.length,'errors',errors.slice(0,3),'failures',JSON.stringify(failures));
    assert.deepEqual(errors,[]);
    assert.deepEqual(failures,[]);
  }
  console.log('all readings GREEN');
} finally {await b.close()}
