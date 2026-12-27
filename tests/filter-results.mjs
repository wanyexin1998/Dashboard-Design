// A query may change under a pinned mobile readout. Check visible results,
// retained choices and announcements, including the first day of the month.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { PAGE, url } from './lib.mjs';

const browser=await chromium.launch();
try{
  const page=await browser.newPage({viewport:{width:390,height:882},hasTouch:true,reducedMotion:'reduce'});
  page.setDefaultTimeout(6000);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,120));});
  await page.goto(url(PAGE));
  await page.evaluate(()=>document.fonts.ready);
  const $=s=>page.locator(s);
  const go=hash=>page.evaluate(hash=>new Promise(resolve=>{
    if(location.hash==='#'+hash)return resolve();
    addEventListener('hashchange',()=>resolve(),{once:true});
    location.hash=hash;
  }),hash);
  const strip=id=>$('#flt_'+id+' .fk-result b').allTextContents();
  const dock=id=>$('#flt_'+id+' .metric-dock strong');
  const fields={
    applied:['4 项','44.8','94 单','3.5%'],
    drawer:['7 / 15','901.0','70.0%'],
    link:['9/1–9/22','1,286.4','2,418 单','100.0%'],
    result:['10 / 22','668.7','52.0%']
  };
  for(const [id,values] of Object.entries(fields))assert.deepEqual(await strip(id),values,id);
  for(const width of [320,360,390,460,461,701,1320,390]){
    await page.setViewportSize({width,height:882});
    const overflow=await page.evaluate(()=>[...document.querySelectorAll('.fk-result>span')].filter(el=>{
      const [label,value]=el.children;
      const fits=e=>e.offsetHeight<=parseFloat(getComputedStyle(e).lineHeight)+1;
      return el.scrollWidth>el.clientWidth+1||!fits(label)||!fits(value);
    }).map(el=>el.innerText));
    assert.deepEqual(overflow,[],width+'px');
  }
  // Pin all eleven summaries, then change just one filter. Only its dock
  // should be cleared. A second navigation replaces all remaining queries.
  const pin=()=>page.evaluate(()=>{
    const roots=[...document.querySelectorAll('article[data-group=filter] .chart-host')];
    for(const root of roots){
      const t=root.inspector.targets[0];
      t.el.dispatchEvent(new PointerEvent('click',{bubbles:true,isPrimary:true,pointerType:'touch'}));
    }
    return roots.map(root=>JSON.stringify(root.inspector.targets[0].read()));
  });
  const pinned=$('article[data-group=filter] .metric-dock strong');
  const initial=await pin();
  assert.equal(initial.length,11);
  assert.equal(await pinned.count(),11);
  await go('!f03=online');
  assert.equal(await dock('single').count(),0);
  assert.equal(await pinned.count(),10);
  const filters=new URLSearchParams({
    f01:'d7',f02:'0902-0908.yoy',f03:'direct',f04:'central',f05:'none',f06:'direct~new',f07:'none',
    f08:'r=east;v=0-210;g=all',f09:'g=south',f10:'east~20',f11:'0907'
  });
  const notices=await page.evaluateHandle(()=>{
    const seen=[];
    const observer=new MutationObserver(rows=>{
      for(const r of rows)for(const el of r.addedNodes)if(el.textContent){
        seen.push([r.target.id,el.textContent]);
      }
    });
    document.querySelectorAll('[role=status]').forEach(el=>observer.observe(el,{childList:true}));
    return {seen,observer};
  });
  await go('!'+filters);
  await page.waitForFunction(({seen})=>seen.length>0,notices);
  await page.waitForTimeout(100);
  assert.deepEqual(await notices.evaluate(({observer,seen})=>{
    observer.disconnect();return seen;
  }),[['page-status','已恢复页面选择，数据截至 9/22']]);
  await notices.dispose();
  assert.equal(await pinned.count(),0);
  const changed=await pin();
  for(const [i,value] of changed.entries())assert.notEqual(value,initial[i],'unchanged filter '+(i+1));
  assert.deepEqual(await strip('link'),['9/1–9/22','298.3','544 单','23.2%']);
  assert.deepEqual(await strip('applied'),['0 项','1,286.4','2,418 单','100.0%']);
  // Duplicate choices and an out-of-scope linked bar may arrive in a shared address.
  await go('!f06=direct,direct~new,new&f09='+encodeURIComponent('g=south;lr=east'));
  assert.deepEqual(await strip('link'),['9/1–9/22','298.3','544 单','23.2%']);
  assert.equal(await $('#flt_link .fk-tag.dash').count(),0);
  assert.deepEqual(await $('#flt_facet .chart-host').evaluate(root=>
    root.inspector.targets[0].read().rows.slice(0,2).map(r=>r[1])),['直营','新客']);
  // Applying checkboxes must leave the chooser open.
  await $('#flt_multi .fk-field').tap();
  await $('#flt_multi .fk-all').tap();
  assert.ok(await $('#flt_multi .fk-all').isVisible());
  assert.match(await $('#flt_multi [data-k=selcount]').innerText(),/6 \/ 6/);
  await page.keyboard.press('Escape');

  const slider=$('#flt_result input[type=range]'),exits=$('#flt_result [data-k=exits] button');
  const summary=$('#flt_result .fk-result');
  const status=$('#flt_result .chart-host > [role=status]');
  await summary.tap();
  assert.equal(await dock('result').count(),1);
  await slider.press('End');
  assert.equal(await dock('result').count(),0);
  assert.equal(await exits.count(),2);
  await page.waitForFunction(()=>document.querySelector('#flt_result .chart-host > [role=status]').textContent.includes('2 个选项'));
  await slider.press('Home');
  assert.deepEqual(await strip('result'),['22 / 22','1,286.4','100.0%']);
  await $('#flt_result .card-replay').tap();
  await $('#flt_result [data-k=reg] .fk-chip[data-id=central]').tap();
  assert.equal(await exits.count(),3);
  await page.waitForFunction(()=>document.querySelector('#flt_result .chart-host > [role=status]').textContent.includes('3 个选项'));
  assert.match(await status.innerText(),/没有符合条件/);
  // On 9/1 no day meets the example's default of 60. Clearing all
  // constraints must return the actual sample, even on that date.
  await go('!asof=0901');
  assert.equal(await slider.inputValue(),'60');
  assert.equal(await exits.count(),2);
  await exits.getByText('清空全部').tap();
  assert.equal(await slider.inputValue(),'0');
  assert.deepEqual(await strip('result'),['1 / 1','55.7','100.0%']);
  assert.ok(await $('#flt_result [data-k=empty]').isHidden());
  assert.equal(await $('#flt_result .fk-strip .hit').count(),1);
  await $('#flt_result .card-replay').tap();
  assert.equal(await slider.inputValue(),'60');
  assert.equal(await $('#flt_result [data-k=empty]').isVisible(),true);
  assert.deepEqual(errors,[]);
  console.log('filter results GREEN');
}finally{await browser.close()}
