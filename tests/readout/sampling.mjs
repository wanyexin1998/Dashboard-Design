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
  // A resize, scroll or category switch changes SVG screen coordinates.
  // Cross-check the same rendered point with a fresh CTM from the browser.
  const focus=page.locator('#focus .focus-svg');
  const sampleMinute=async minute=>{
    const coords=await focus.evaluate((el,m)=>{
      const point=new DOMPoint(82+m/480*382,74).matrixTransform(el.getScreenCTM());
      return [point.x,point.y];
    },minute);
    await page.mouse.move(...coords);
    const expected=[9+Math.floor(minute/60),minute%60].map(v=>String(v).padStart(2,'0')).join(':');
    await page.waitForFunction(s=>{
      const f=document.querySelector('.metric-panel');
      return !f.hidden&&f.querySelector('strong')?.textContent===s;
    },expected,{timeout:3000});
  };
  await focus.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
  await sampleMinute(90);
  await page.evaluate(()=>window.scrollBy({top:135,behavior:'instant'}));
  await sampleMinute(240);
  await page.setViewportSize({width:1024,height:900});
  await focus.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
  await sampleMinute(360);
  await page.locator('[data-filter=time]').click();
  await focus.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
  await sampleMinute(150);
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
  // Exercise every permitted step. A "刚好达标" message must fit the same
  // column as a numeric gap, without shifting the surrounding values.
  const sweep=await control.evaluate(slider=>{
    const table=document.querySelector('#goal .chart-detail table');
    const widths=new Set(),failures=[];
    const values=[5400,7200,3800,8500,6100,9100,4400];
    const bars=document.querySelector('#goal .chart-host').inspector.targets;
    const format=v=>v.toLocaleString('zh-CN')+' 步';
    for(let target=2000;target<=10000;target+=100){
      const actual=Number(slider.getAttribute('aria-valuenow'));
      const count=Number(document.querySelector('#goal .goal-count').textContent);
      if(actual!==target||count!==values.filter(v=>v>=target).length)failures.push([target,actual,count]);
      widths.add([...table.tHead.rows[0].cells].map(cell=>cell.offsetWidth).join(','));
      [...table.tBodies[0].rows].forEach(({cells},i)=>{
        const gap=values[i]-target;
        const shown=cells[2].textContent.replaceAll(',','').replace('−','-');
        const matches=gap===0?shown==='刚好达标':Number(shown)===gap;
        if(!matches||cells[3].textContent!==Math.round(values[i]*100/target)+'%')failures.push([target,i,shown]);
        if([...cells].some(cell=>cell.scrollWidth>cell.clientWidth+1))failures.push([target,i,'overflow']);
        const {title,rows}=bars[i].read();
        const state=gap===0?'恰好达标':gap>0?'超过目标':'距目标还差';
        const color=gap>=0?'var(--s-orange)':'var(--c-text-4)';
        if(title!==cells[0].textContent||rows[0][1]!==format(values[i])||rows[0][2]!==color||
           rows[1][1]!==format(target)||rows[2][0]!==state||rows[2][1]!==format(Math.abs(gap))){
          failures.push([target,i,'stale readout',title,rows]);
        }
      });
      slider.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowUp',bubbles:true}));
    }
    return {columns:widths.size,failures};
  });
  assert.deepEqual(sweep,{columns:1,failures:[]});
  assert.deepEqual(errors,[]);
  console.log('sampling GREEN');
} finally {
  await browser.close();
}
