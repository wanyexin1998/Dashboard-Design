// Several raw moves can arrive within one display frame. The last visible
// sample wins, except when a click, reset or keyboard input takes precedence.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { PAGE, url } from '../lib.mjs';

const browser=await chromium.launch();
try {
  const page=await browser.newPage({viewport:{width:1320,height:900},reducedMotion:'reduce'});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(url(PAGE));
  await page.locator('#rings .has-inspector').waitFor();
  const sample=await page.evaluate(async()=>{
    const root=document.querySelector('#rings .chart-host');
    const panel=document.querySelector('.metric-panel');
    const [a,,b,,c]=root.inspector.targets;
    const frame=()=>new Promise(resolve=>requestAnimationFrame(resolve));
    const move=(d,dx=0)=>{
      const r=d.el.getBoundingClientRect();
      d.el.dispatchEvent(new PointerEvent('pointermove',{
        bubbles:true,pointerType:'mouse',clientX:r.x+r.width/2+dx,clientY:r.y+5
      }));
    };
    a.el.focus({preventScroll:true});
    let reads=0;
    for(const t of [a,b,c]){
      const read=t.read;
      t.read=()=>{reads++;return read();};
    }
    const title=()=>panel.hidden?'':panel.querySelector('strong')?.textContent;
    const start=title();
    for(let i=0;i<20;i++)move(i%2?a:b);
    move(c);
    await frame();
    const swept=title(),firstReads=reads,x0=panel.getBoundingClientRect().x;
    move(c,20);
    await frame();
    const secondReads=reads,dx=panel.getBoundingClientRect().x-x0;
    move(b);
    a.el.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));
    await frame();
    const cancelled=panel.hidden;
    move(c);
    b.el.focus({preventScroll:true});
    await frame();
    const focused=title();
    move(a);
    root.dispatchEvent(new CustomEvent('metric-hide'));
    await frame();
    const hidden=panel.hidden;
    b.el.blur();
    const escape=()=>document.body.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));
    move(c);
    await frame();
    const hovering=title();
    escape();
    const dismissed=panel.hidden;
    move(b);
    escape();
    await frame();
    return {start,swept,firstReads,secondReads,dx,cancelled,focused,hidden,hovering,dismissed,pending:panel.hidden};
  });
  assert.equal(sample.start,'活动消耗');
  assert.equal(sample.swept,'站立');
  assert.equal(sample.firstReads,1,'one data read per frame');
  assert.equal(sample.secondReads,1,'no reread on the same target');
  assert.ok(Math.abs(sample.dx-20)<1,'moving over the same value still moves the panel');
  assert.ok(sample.cancelled&&sample.hidden,'stale movement must not reopen a dismissed panel');
  assert.equal(sample.focused,'锻炼','keyboard focus wins over a pending hover');
  assert.equal(sample.hovering,'站立');
  assert.ok(sample.dismissed&&sample.pending,'Escape outside the chart cancels active and queued hover');
  await page.click('button.filter[data-filter=progress]');
  const control=page.locator('#goal .goal-control');
  await control.focus();
  await page.evaluate(()=>{
    window.initialCells=[...document.querySelectorAll('#goal .chart-detail tbody tr, #goal .chart-detail tbody td, #goal .chart-detail tbody i')];
  });
  await control.press('End');
  assert.match(await page.locator('#goal .chart-detail tbody').innerText(),/−4,600/);
  await control.press('Home');
  assert.match(await page.locator('#goal .chart-detail tbody').innerText(),/\+3,400/);
  assert.ok(await page.evaluate(()=>initialCells.length===35&&initialCells.every(node=>node.isConnected)));
  assert.deepEqual(errors,[]);
  console.log('sampling GREEN');
} finally {
  await browser.close();
}
