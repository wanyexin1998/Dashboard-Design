// A table may overflow its own card. Every data column must still be visible
// in full at a reachable position, with the row label and its header aligned.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { PAGE, url } from './lib.mjs';

const browser=await chromium.launch();
try {
  const page=await browser.newPage({
    viewport:{width:320,height:844}, hasTouch:true, isMobile:true, reducedMotion:'reduce'
  });
  const errors=[];
  page.on('pageerror',e=>errors.push(e.stack));
  // Chromium does not consistently surface ResizeObserver warnings through
  // pageerror. Capture ErrorEvents in the document itself as well.
  await page.addInitScript(()=>{
    window.tableResizeErrors=[];
    window.addEventListener('error',e=>{
      if(e.message?.includes('ResizeObserver'))window.tableResizeErrors.push(e.message);
    });
  });
  const settle=()=>page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))));
  await page.goto(url(PAGE));
  await page.waitForSelector('#tbl_compare .tb-wrap');
  // Navigation must be ready as soon as the formerly hidden panel opens,
  // without a second layout that makes the table jump under the pointer.
  const pane=page.locator('#tab_line [data-id=detail]');
  const firstHeight=await pane.evaluate(button=>{
    button.click();
    const section=button.closest('article');
    return section.querySelector('.tb-pan').hidden?0:section.offsetHeight;
  });
  assert.ok(firstHeight>0,'the first frame contains the column controls');
  await settle();
  assert.equal(await page.locator('#tab_line').evaluate(el=>el.offsetHeight),firstHeight);
  await page.locator('#tab_line [data-id=overview]').click();
  await settle();
  await pane.click();
  await page.locator('#tbl_detail [data-choice=select]').click();
  await settle();

  // Exercise native tap, mouse and keyboard separately before walking every
  // table together. Turning the page of columns does not change the selection.
  const detail=page.locator('#tbl_detail');
  const wrap=detail.locator('.tb-wrap');
  const next=detail.getByRole('button',{name:'向右查看数据列'});
  const prev=detail.getByRole('button',{name:'向左查看数据列'});
  await detail.locator('tbody tr:first-child th').tap();
  const reading=await detail.locator('.metric-dock strong').innerText();
  await next.tap();
  await settle();
  assert.ok(await wrap.evaluate(el=>el.scrollLeft>1));
  assert.equal(await detail.locator('.metric-dock strong').innerText(),reading);
  assert.equal(await detail.locator('tbody :checked').count(),1);
  await prev.click();
  await settle();
  assert.equal(await wrap.evaluate(el=>el.scrollLeft),0);
  await wrap.press('ArrowRight');
  await settle();
  assert.ok(await wrap.evaluate(el=>el.scrollLeft>1));
  await wrap.press('ArrowLeft');
  await settle();
  assert.equal(await wrap.evaluate(el=>el.scrollLeft),0);

  async function walk(width,daily=false){
    await page.setViewportSize({width,height:844});
    await settle();
    const reports=await page.evaluate(async()=>{
      const boxes=[...document.querySelectorAll('.tb-wrap')].filter(el=>el.clientWidth);
      const frame=()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)));
      for(const el of boxes)el.scrollLeft=0;
      await frame();
      const entries=boxes.map(el=>{
        const id=el.closest('article').id;
        const table=el.querySelector('table'),nav=el.previousElementSibling;
        const tr=table.querySelector('tbody tr:not([hidden])');
        const cells=[...tr.querySelectorAll('td:not(.tb-sel)')];
        return {id,el,table,nav,tr,cells,seen:new Set(),x:-2,steps:0};
      });
      for(let n=0;n<30;n++){
        let pending=false;
        for(const item of entries){
          const {id,el,table,nav,tr,cells,seen}=item;
          const check=(ok,note)=>{if(!ok)throw Error(id+' at '+innerWidth+'px, x='+el.scrollLeft+': '+note);};
          const max=el.scrollWidth-el.clientWidth,over=max>1;
          check(nav.matches('.tb-pan')&&nav.hidden!==over,'show navigation only when necessary');
          check((el.tabIndex===0&&el.getAttribute('role')==='region')===over,'named scroll region');
          check((getComputedStyle(tr.querySelector('th')).position==='sticky')===over,'pin row labels only on overflow');
          if(!over||item.done)continue;
          const [prev,next]=nav.querySelectorAll('button');
          check(el.getAttribute('aria-labelledby')===table.caption.id,'caption labels scroller');
          check(next.getAttribute('aria-controls')===el.id,'button controls scroller');
          check(el.scrollLeft>item.x+1,'button always advances');
          item.x=el.scrollLeft;
          const x=el.getBoundingClientRect();
          const row=tr.querySelector('th').getBoundingClientRect();
          const head=table.tHead.rows[0].querySelector('th:not(.tb-sel)').getBoundingClientRect();
          check(Math.abs(row.x-head.x)<1&&Math.abs(row.right-head.right)<1,'header aligned with row');
          check(row.left>=x.left&&row.left<x.left+44,'pinned label stays visible');
          const sel=tr.querySelector('.tb-sel');
          if(sel)check(Math.abs(row.x-sel.getBoundingClientRect().right)<1,'selection column leaves no gap');
          if(table.tHead.rows.length>1){
            const lower=table.tHead.rows[1].cells[0];
            check(getComputedStyle(lower).position!=='sticky','group subheading must scroll with its data');
          }
          const visible=[];
          for(const [i,cell] of cells.entries()){
            const r=cell.getBoundingClientRect();
            if(r.left>=row.right-1&&r.right<=x.right+1){seen.add(i);visible.push(i+1);}
          }
          check(visible.length>0,'no whole data column in view');
          const label=visible.length===1?String(visible[0]):visible[0]+'–'+visible.at(-1);
          check(nav.querySelector('b').textContent===label+' / '+cells.length,'column counter '+label);
          check((prev.getAttribute('aria-disabled')==='true')===(el.scrollLeft<=1),'left boundary');
          item.done=max-el.scrollLeft<=1;
          check((next.getAttribute('aria-disabled')==='true')===item.done,'right boundary');
          if(item.done){
            check(seen.size===cells.length,'missing columns '+cells.map((_,i)=>seen.has(i)?null:i+1).filter(Boolean));
          }else{
            next.click();
            item.steps++;
            pending=true;
          }
        }
        if(!pending)break;
        await frame();
      }
      return entries.map(({id,done,steps,cells,nav})=>({id,fit:nav.hidden,done:!!done,steps,count:cells.length}));
    });
    assert.equal(reports.length,8);
    for(const t of reports){
      assert.ok(t.fit||t.done,t.id+' reaches the last column');
      if(t.id==='tbl_cross'){
        assert.equal(t.fit,!daily);
        if(daily)assert.equal(t.count,23);
      }else if(width<=390||width===1320)assert.equal(t.fit,width===1320,t.id+' at '+width);
    }
  }

  for(const width of [320,390,480,1320])await walk(width);
  await page.setViewportSize({width:320,height:844});
  await settle();
  // Tab in both directions from the opposite edge. Default browser scrolling
  // may leave a sort button underneath a pinned column, even with scroll-padding.
  for(const id of ['tbl_detail','tbl_compare','kpi_score','flt_drawer']){
    const box=page.locator('#'+id+' .tb-wrap');
    const count=await box.locator('thead .tb-sort').count();
    assert.ok(count>0);
    for(const key of ['Tab','Shift+Tab']){
      if(key==='Tab')await box.focus();
      else await box.locator('tbody tr').first().focus();
      await box.evaluate((el,forward)=>el.scrollLeft=forward?el.scrollWidth:0,key==='Tab');
      const visited=new Set();
      for(let step=0;step<count+1&&visited.size<count;step++){
        await page.keyboard.press(key);
        await settle();
        const focus=await box.evaluate(el=>{
          const active=document.activeElement;
          if(!el.contains(active)||!active.matches('thead .tb-sort'))return null;
          const label=active.closest('th').getBoundingClientRect();
          const frozen=el.querySelector('thead th:not(.tb-sel)').getBoundingClientRect();
          const view=el.getBoundingClientRect();
          return {id:active.dataset.col,full:label.left>=frozen.right-1&&label.right<=view.right+1};
        });
        if(focus){
          assert.ok(focus.full,id+' '+key+' covers '+focus.id);
          visited.add(focus.id);
        }
      }
      assert.equal(visited.size,count,id+' '+key+' visits each sort control');
    }
  }

  await page.locator('#tbl_cross [data-choice=day]').click();
  await page.locator('#tbl_cross [data-k=go]').click();
  await page.locator('#tbl_detail .g-gran [data-choice=day]').click();
  await page.locator('[data-theme-choice=light]').click();
  for(const width of [320,390,1320])await walk(width,true);
  assert.deepEqual(await page.evaluate(()=>window.tableResizeErrors),[]);
  assert.deepEqual(errors,[]);
  console.log('table scroll GREEN');
} finally {
  await browser.close();
}
