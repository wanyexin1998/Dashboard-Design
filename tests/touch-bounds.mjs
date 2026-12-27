// Size and hit-test the functional controls, not just their visible glyphs.
// Dense plots also expose adjacent samples through buttons in the readout.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { PAGE, url } from './lib.mjs';

const browser=await chromium.launch();
try{
  const page=await browser.newPage({viewport:{width:320,height:820},hasTouch:true,isMobile:true,reducedMotion:'reduce'});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,120));});
  await page.goto(url(PAGE));await page.evaluate(()=>document.fonts.ready);
  for(const width of [320,390,701,1320]){
    await page.setViewportSize({width,height:820});
    const summary=await page.evaluate(async()=>{
      await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
      const visible=e=>e.getClientRects().length&&e.getAttribute('aria-hidden')!=='true';
      const all=s=>[...document.querySelectorAll(s)].filter(visible);
      const minSize=sel=>{
        const nodes=all(sel),sizes=nodes.map(el=>el.getBoundingClientRect());
        return {n:nodes.length,w:Math.min(...sizes.map(r=>r.width)),h:Math.min(...sizes.map(r=>r.height))};
      };
      const controls=['.motion-toggle','#flt_result input[type=range]','.tb-sort','#combo .ext-legend button'];
      const shapes=['#stacked .demo-c-legend','#share .demo-c-legend','#line .ext-action',
        '#matrix .ext-action','#tree .ext-action','#bars .bbar'];
      const misses=[];
      for(const el of all('.kpi-info')){
        el.scrollIntoView({block:'center',behavior:'instant'});
        const b=el.getBoundingClientRect(),x=b.x+b.width/2,y=b.y+b.height/2;
        for(const [dx,dy] of [[-14,0],[14,0],[0,-14],[0,14]]){
          if(!el.contains(document.elementFromPoint(x+dx,y+dy)))misses.push(el.getAttribute('aria-label'));
        }
      }
      return {controls:controls.map(minSize),shapes:shapes.map(minSize),misses};
    });
    assert.deepEqual(summary.controls.map(x=>x.n),[1,1,15,3]);
    assert.deepEqual(summary.shapes.map(x=>x.n),[4,4,7,4,10,7]);
    for(const {n,w,h} of summary.controls){
      assert.ok(n>0&&h>=31.95&&w>=24,JSON.stringify({width,n,w,h}));
    }
    for(const {n,w,h} of summary.shapes){
      assert.ok(n>0&&h>=24&&w>=24,JSON.stringify({width,n,w,h}));
    }
    assert.deepEqual(summary.misses,[]);
  }
  // The whole select-all label is an action, including the margin just
  // outside the drawn checkbox. Its column must stay 34 CSS pixels wide.
  await page.setViewportSize({width:320,height:810});
  await page.locator('#tbl_detail .g-act [data-choice=select]').tap();
  const control=page.locator('#tbl_detail th.tb-sel label');
  await control.scrollIntoViewIfNeeded();
  const box=await control.boundingBox();
  assert.ok(box.width>=32&&box.width<=34.1&&box.height>=32,JSON.stringify(box));
  for(const checked of [true,false]){
    await control.tap({position:{x:3,y:3}});
    assert.equal(await control.locator('input').isChecked(),checked);
  }
  assert.deepEqual(errors,[]);
  console.log('touch bounds GREEN');
}finally{await browser.close()}
