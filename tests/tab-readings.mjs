// Tab content is rebuilt on demand and on reporting-date changes. Inspect
// the rendered cards, not copies of the data embedded in this test.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { PAGE, url } from './lib.mjs';

const browser=await chromium.launch();
try {
  const page=await browser.newPage({
    viewport:{width:390,height:844},hasTouch:true,isMobile:true,reducedMotion:'reduce'
  });
  page.setDefaultTimeout(5000);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,140));});
  await page.goto(url(PAGE));
  await page.locator('#tbl_compare .has-inspector').waitFor();
  const $=s=>page.locator(s);
  const counts=await page.evaluate(()=>{
    const ids=['tab_line','tab_pill','tab_badge','tab_over','tab_vert','tab_dyn'];
    const counts={};
    for(const id of ids){
      const card=document.getElementById(id);
      const root=card.querySelector('.chart-host');
      const panel=()=>root.querySelector('[role=tabpanel]:not([hidden])');
      let visited=0;
      for(const tab of root.querySelectorAll('[role=tab]')){
        tab.click();
        const pane=panel();
        const cells=[...pane.querySelectorAll('[data-tab-reading]')];
        const title=tab.textContent;
        if(!cells.length){
          if(id==='tab_line'&&['trend','detail'].includes(pane.dataset.p))continue;
          throw Error(id+' has no data in '+title);
        }
        if(cells.filter(el=>el.tabIndex===0).length!==1)throw Error(id+' keyboard entry '+title);
        for(const el of cells){
          el.focus({preventScroll:true});
          const value=root.inspector.lookup(el)?.read();
          const dock=card.querySelector('.metric-dock');
          if(!value?.title||!value.rows.length||dock.querySelector('strong')?.textContent!==value.title||
              el.getAttribute('aria-describedby')!==dock.id||/NaN|undefined|Infinity|\[object /.test(dock.textContent)){
            throw Error(id+' '+title+' incomplete reading '+JSON.stringify(value));
          }
          if(value.rows.some(([,v])=>!dock.textContent.includes(v)))throw Error(id+' missing row '+value.title);
          visited++;
        }
      }
      counts[id]=visited;
      root.querySelector('[role=tab]').click();
    }
    return counts;
  });
  assert.deepEqual(counts,{
    tab_line:20,tab_pill:22,tab_badge:20,tab_over:55,tab_vert:26,tab_dyn:24
  });

  const over=$('#tab_over');
  const liveTab=over.locator('[role=tab][aria-selected=true]');
  const pane=over.locator('[role=tabpanel]:not([hidden])');
  await liveTab.focus();
  await page.keyboard.press('Tab');
  assert.equal(await over.locator('[data-k=more]:focus').count(),1);
  await page.keyboard.press('Tab');
  assert.equal(await pane.locator(':focus').getAttribute('data-k'),'rev');
  await page.keyboard.press('ArrowRight');
  assert.equal(await pane.locator(':focus').getAttribute('data-k'),'share');
  await page.keyboard.press('End');
  assert.equal(await pane.locator('[data-tab-reading]').last().evaluate(el=>el===document.activeElement),true);
  await page.keyboard.press('Home');
  assert.equal(await pane.locator(':focus').getAttribute('data-k'),'rev');
  await pane.locator('[data-k=share]').tap();
  assert.equal(await over.locator('.metric-dock strong').count(),1);
  await liveTab.focus();
  await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(180);
  assert.equal(await over.locator('.metric-dock .metric-placeholder').count(),1);

  const badge=$('#tab_badge');
  const todos=badge.locator('[data-p=todo]');
  const done=badge.locator('[data-p=done]');
  const action=todos.locator('[data-a=done]').first();
  const key=await action.getAttribute('data-id');
  await action.click();
  const item=done.locator('[data-issue="'+key+'"]');
  assert.equal(await item.count(),1);
  for(const day of [1,22]){
    await page.evaluate(n=>{location.hash='!asof=09'+String(n).padStart(2,'0');},day);
    await page.waitForFunction(n=>document.querySelector('#asof-pill b').textContent==='9/'+n,day);
    if(day===1){
      // At 9/1 the probe starts and ends at the same x coordinate.
      await $('#tab_line [role=tab]').nth(1).click();
      const graph=$('#tab_line svg[data-metric-probe]');
      await graph.scrollIntoViewIfNeeded();
      const xy=await graph.evaluate(el=>{
        const s=el.closest('.chart-host').inspector.probe;
        const xy=new DOMPoint(s.min,(s.top+s.bottom)/2).matrixTransform(el.getScreenCTM());
        return [xy.x,xy.y];
      });
      await page.touchscreen.tap(...xy);
      const dock=$('#tab_line .metric-dock');
      assert.match(await dock.innerText(),/9 月 1 日 · 周二/);
      assert.deepEqual(await dock.locator('dd').allTextContents(),['55.7 万元','—']);
      await graph.press('End');
      assert.match(await dock.innerText(),/9 月 1 日 · 周二/);
    }
  }
  assert.equal(await item.count(),1,'processing survives a date change');
  await badge.locator('[role=tab][data-id=done]').click();
  await item.tap();
  assert.match(await badge.locator('.metric-dock').innerText(),/已处理/);
  await done.locator('[data-a=back][data-id="'+key+'"]').click();
  assert.equal(await item.count(),0);
  assert.equal(await todos.locator('[data-issue="'+key+'"]').count(),1);

  const group=$('#tbl_group');
  await group.locator('[data-k=none]').click();
  await group.locator('tr.grp .tb-exp').first().focus();
  assert.match(await group.locator('.metric-dock').innerText(),/区域小计/);
  assert.match(await group.locator('.metric-dock').innerText(),/412\.6/);
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  assert.match(await group.locator('.metric-dock').innerText(),/组内占比/);
  assert.deepEqual(errors,[]);
  console.log('tab readings GREEN',JSON.stringify(counts));
} finally {await browser.close()}
