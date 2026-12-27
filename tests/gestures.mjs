// Real Chromium input exercises pointer capture, cancellation, and the second
// contact of the same touch sequence. dispatchEvent alone cannot test capture.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { PAGE, url } from './lib.mjs';

const browser=await chromium.launch();
try {
  const page=await browser.newPage({
    viewport:{width:390,height:844}, isMobile:true, hasTouch:true, reducedMotion:'reduce'
  });
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(url(PAGE));
  await page.waitForSelector('.specimen:last-child .chart-host.has-inspector');
  const cdp=await page.context().newCDPSession(page);
  const send=async(type,...touchPoints)=>{
    await cdp.send('Input.dispatchTouchEvent',{type:'touch'+type,touchPoints});
    // Composited touchmove events are delivered to JS at the next frame.
    await settle();
  };
  const settle=()=>page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))));
  async function center(locator){
    await locator.evaluate(node=>node.scrollIntoView({behavior:'instant',block:'center'}));
    await settle();
    const r=await locator.boundingBox();
    return (x,id=1,y=.5)=>({x:r.x+r.width*x,y:r.y+r.height*y,id});
  }
  const read=locator=>locator.evaluate(el=>[Number(el.getAttribute('aria-valuenow')),el.getAttribute('aria-valuetext')]);
  // Check the focus chart, both trends and all three time scales. A second
  // touch must not move the cursor or change the primary finger's selection.
  for(const [id,selector,index] of [
    ['focus','.focus-svg',0],['kpi_trend','.kpi-spark',0],['kpi_trend','.kpi-spark',1],
    ['kpi_trio','.kpi-spark',0],['kpi_trio','.kpi-spark',1],['kpi_trio','.kpi-spark',2]
  ]){
    const card=page.locator('#'+id);
    const slider=card.locator(selector).nth(index);
    const pt=await center(slider);
    const initial=await read(slider);
    const label=card.locator(id==='focus'?'.focus-time':'[data-k=rv]').nth(index);
    const originalText=await label.innerText();
    await send('Start',pt(.35));
    const primary=await read(slider);
    assert.notDeepEqual(primary,initial,id+' accepts a first touch');
    assert.notEqual(await label.innerText(),originalText);
    await send('Start',pt(.35),pt(.85,2));
    await send('Move',pt(.35),pt(.91,2));
    assert.deepEqual(await read(slider),primary,id+' ignores the second finger');
    await send('Move',pt(.59),pt(.91,2));
    const moved=await read(slider);
    assert.ok(moved[0]>primary[0],id+' still follows the first finger');
    await send('End');
    await settle();
    assert.deepEqual(await read(slider),moved,id+' keeps the final reading');
    // Replay without blurring the chart first. Both the visible text and the
    // accessibility value must return to the last period.
    await card.locator('.card-replay').evaluate(button=>button.click());
    assert.deepEqual(await read(slider),initial,id+' resets its accessibility value');
    assert.equal(await label.innerText(),originalText,id+' resets its displayed value');
  }
  // Holding the plot or an axis label already needs the current minute.
  // A synthetic click on release rounds subpixels and must not re-sample.
  const clock=page.locator('#focus .focus-time');
  const summary=page.locator('#focus .metric-dock strong');
  const timeAxis=await center(page.locator('#focus .focus-svg'));
  for(const point of [timeAxis(.35),timeAxis(.79,1,.92)]){
    await send('Start',point);
    const time=await clock.innerText();
    assert.equal(await summary.innerText(),time);
    await send('End');
    assert.equal(await clock.innerText(),time);
    assert.equal(await summary.innerText(),time);
  }
  const goal=page.locator('#goal .goal-control');
  const handle=await center(goal.locator('rect').last());
  const before=await read(goal);
  const startY=await page.evaluate(()=>scrollY);
  await send('Start',handle(.30));
  await send('Start',handle(.30),handle(.85,2));
  await send('Move',handle(.30),handle(.85,2,1.6));
  assert.deepEqual(await read(goal),before);
  await send('Move',handle(.30,1,-.45),handle(.85,2,1.6));
  const raised=await read(goal);
  assert.ok(raised[0]>before[0]);
  await send('End');
  assert.deepEqual(await read(goal),raised);
  assert.equal(await page.evaluate(()=>scrollY),startY,'dragging the target keeps the page still');

  const drawer=page.locator('#flt_drawer');
  const range=drawer.locator('.fk-range');
  const values=()=>range.locator('[role=slider]').evaluateAll(els=>els.map(el=>Number(el.getAttribute('aria-valuenow'))));
  const dragged=()=>range.locator('.thumb.drag').count();
  const open=async()=>{
    await drawer.locator('[data-k=open]').click();
    await range.waitFor();
    await settle();
  };
  await open();
  const handles=range.locator('.thumb');
  const r=await handles.first().boundingBox();
  const pt=await center(range);
  const x=r.x+r.width-1,y=pt(.5).y;
  await page.touchscreen.tap(x,y);
  await page.mouse.click(pt(.42).x,y,{button:'right'});
  assert.deepEqual(await values(),[50,210],'no change on an edge tap or secondary mouse button');
  assert.equal(await drawer.locator('[data-k=apply]').isDisabled(),true);
  await send('Start',pt(50/210));
  await send('Move',pt(70/210));
  assert.deepEqual(await values(),[70,210]);
  await send('Start',pt(70/210),pt(.85,2));
  await send('Move',pt(70/210),pt(.72,2));
  assert.deepEqual(await values(),[70,210]);
  assert.equal(await dragged(),1);
  await send('Cancel');
  assert.equal(await dragged(),0);

  // A collapsed interval must open to either side without crossing the handles.
  await handles.first().press('End');
  assert.deepEqual(await values(),[210,210]);
  await send('Start',pt(1));
  await send('Move',pt(120/210));
  await send('End');
  assert.deepEqual(await values(),[120,210]);
  await handles.last().press('Home');
  assert.deepEqual(await values(),[120,120]);
  await send('Start',pt(120/210));
  await send('Move',pt(180/210));
  await send('End');
  assert.deepEqual(await values(),[120,180]);
  assert.equal(await dragged(),0);
  await page.keyboard.press('Escape');
  await open();
  assert.deepEqual(await values(),[50,210],'discard draft changes on Escape');
  await page.keyboard.press('Escape');
  // A date change invalidates previously tapped details on all linked cards.
  // Preserve selections on independent charts using their own sample data.
  const linked=['kpi_target','kpi_ring','flt_quick','tab_pill','tbl_detail'];
  const dock=id=>page.locator('#'+id+' .metric-dock');
  await page.locator('#rings rect[data-metric-target]').first().tap();
  const ringText=await dock('rings').innerText();
  assert.match(ringText,/124%/);
  for(const id of linked){
    const target=page.locator('#'+id+' [data-metric-target]:visible').first();
    const tap=await center(target);
    const {x,y}=tap(.54);
    await page.touchscreen.tap(x,y);
    assert.equal(await dock(id).locator('strong').count(),1,id+' has a reading');
  }
  await page.locator('#flt_panel td[data-k="2026-09-05"]').tap();
  await page.locator('#flt_panel [data-k=asof]').tap();
  assert.equal(await page.locator('#asof-pill b').innerText(),'9/5');
  for(const id of linked){
    assert.equal(await dock(id).locator('.metric-placeholder').count(),1,id+' drops the old reading');
  }
  assert.equal(await dock('rings').innerText(),ringText);

  // Only the handle reserves vertical motion. A swipe below it should scroll.
  const chart=await center(page.locator('#goal .goal-svg'));
  const scrollTop=await page.evaluate(()=>scrollY);
  await send('Start',chart(.6,1,.86));
  await send('Move',chart(.6,1,.68));
  await send('Move',chart(.6,1,.46));
  await send('End');
  await page.waitForFunction(y=>scrollY>y+8,scrollTop,{timeout:3000});
  assert.deepEqual(await read(goal),raised,'scrolling outside the handle preserves the goal');
  assert.deepEqual(errors,[]);
  console.log('gestures GREEN');
} finally {
  await browser.close();
}
