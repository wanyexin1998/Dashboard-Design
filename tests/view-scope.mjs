// A temporary view owns its selection. Its headline, sparkline and breakdown
// must resolve against the same rows, including at the start of a period.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {PAGE,url} from './lib.mjs';

const browser=await chromium.launch();
try{
  const p=await browser.newPage({viewport:{width:320,height:660},hasTouch:true,isMobile:true,reducedMotion:'reduce'});
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.goto(url(PAGE));
  await p.evaluate(()=>document.fonts.ready);
  const root=p.locator('#tab_dyn'),add=root.locator('[data-k=add]');
  const panel=root.locator('[role=tabpanel]:visible');
  const tab=root.locator('[role=tab][aria-selected=true]');
  const pick=panel.locator('select[data-view]');
  const shell=root.locator('.chart-host');
  const settle=()=>p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
  await add.tap();
  const id=await tab.getAttribute('data-id');
  assert.equal(await pick.inputValue(),'all');
  assert.equal(await pick.locator('option').count(),10);
  assert.ok(await pick.evaluate(el=>el.labels[0].innerText.includes('范围')));
  await panel.locator('.ftt-tile').first().tap();
  assert.equal(await root.locator('.metric-dock strong').count(),1);
  await pick.focus();await pick.selectOption('south');
  await settle();
  assert.equal(await root.locator('.metric-dock strong').count(),0);
  assert.equal(await panel.locator('select:focus').count(),1);
  assert.match(await tab.innerText(),/华南/);
  assert.match(await panel.locator('[data-close]').getAttribute('aria-label'),/华南/);
  assert.equal(await panel.locator('[data-k=rev] b').first().innerText(),'298.3');
  assert.equal(await panel.locator('.fk-hbar').count(),3);
  await add.tap();await pick.selectOption('direct');
  assert.equal(await panel.locator('[data-k=rev] b').first().innerText(),'556.1');
  assert.equal(await panel.locator('.fk-hbar').count(),6);
  await add.tap();await pick.selectOption('online');
  assert.ok(await add.isDisabled());
  assert.equal(await panel.locator('[data-k=rev] b').first().innerText(),'327.6');
  const title=await tab.innerText();
  await tab.press('Home');await p.keyboard.press('Enter');
  assert.equal(await panel.locator('select').count(),0);
  await tab.press('End');await p.keyboard.press('Enter');
  assert.equal(await pick.inputValue(),'online');
  assert.equal(await tab.innerText(),title);
  await panel.locator('[data-close]').tap();
  assert.equal(await pick.inputValue(),'direct');
  await tab.press('Delete');assert.equal(await pick.inputValue(),'south');
  assert.equal(await tab.getAttribute('data-id'),id);
  for(const width of [320,390,701,901,1320]){
    await p.setViewportSize({width,height:880});
    await settle();
    await pick.selectOption(width===390?'dist':'south');
    await settle();
    const bad=await root.evaluate(card=>{
      const tab=card.querySelector('[role=tab][aria-selected=true]'),item=tab.closest('.tk-item');
      const rail=tab.closest('[role=tablist]').getBoundingClientRect(),box=item.getBoundingClientRect();
      const panel=card.querySelector('[role=tabpanel]:not([hidden])');
      const control=panel.querySelector('select'),close=panel.querySelector('[data-close]');
      const r=control.getBoundingClientRect(),c=close.getBoundingClientRect();
      // Bar hit areas extend 6 px into the host padding. Check the visible
      // labels, the caption controls and the outer card independently.
      const bounds=panel.getBoundingClientRect(),bar=panel.querySelector('.ftt-row');
      const spill=[...panel.querySelectorAll('.fk-hbar .n,.fk-hbar .v')].some(el=>{
        const text=el.getBoundingClientRect();
        return text.left<bounds.left-1||text.right>bounds.right+1;
      });
      const host=card.querySelector('.chart-host');
      return box.right>rail.right+1||box.left<rail.left-1||r.height<32||c.height<32||
        spill||bar.scrollWidth>bar.clientWidth+1||host.scrollWidth>host.clientWidth+1||
        (r.right>c.left&&r.bottom>c.top&&c.bottom>r.top);
    });
    assert.equal(bad,false,'view controls at '+width);
  }
  let checks=0;
  for(let day=1;day<=22;day++){
    await p.evaluate(([d,key])=>{location.hash='!asof=09'+String(d).padStart(2,'0')+'&t08='+key},[day,id]);
    await p.waitForFunction(d=>document.querySelector('#asof-pill b')?.innerText==='9/'+d,day);
    const report=await shell.evaluate((host,day)=>{
      const {REG,CH,q}=window.FilterData,errors=[];
      const panel=host.querySelector('[role=tabpanel]:not([hidden])'),select=panel.querySelector('select');
      const read=el=>host.inspector.lookup(el).read();
      const num=t=>parseFloat(t.replaceAll(',',''));
      const close=(a,b,delta)=>Number.isFinite(a)&&Math.abs(a-b)<delta+1e-7;
      const opts=['all',...REG.map(x=>x.id),...CH.map(x=>x.id)];
      for(const id of opts){
        select.value=id;
        select.dispatchEvent(new Event('change',{bubbles:true}));
        const region=REG.some(x=>x.id===id);
        const filter=id==='all'?{}:region?{regions:[id]}:{channels:[id]};
        const total=q(filter),series=q(filter,region?'channel':'region');
        const expected={rev:total.rev,ord:total.ord,aov:total.rev*1e4/total.ord};
        for(const [k,v] of Object.entries(expected)){
          const tile=panel.querySelector('.ftt-tile[data-k='+k+']');
          const visible=num(tile.querySelector('.val b').textContent);
          if(!close(visible,v,k==='rev'?.05:.5))errors.push([id,k,v,visible]);
          const line=tile.querySelector('.ftt-tspark');
          if((day>1)!==!!line||line&&/NaN|Infinity/.test(line.innerHTML))errors.push([id,k,'spark']);
          if(!read(tile).title.includes(host.querySelector('[role=tab][aria-selected=true]').textContent))errors.push([id,k,'heading']);
        }
        const bars=panel.querySelectorAll('.fk-hbar');
        if(bars.length!==series.size)errors.push([id,'bars',bars.length,series.size]);
        for(const bar of bars){
          const part=series.get(bar.dataset.id),value=num(bar.querySelector('.v').textContent);
          const share=num(read(bar).rows[1][1]);
          if(!part||!close(value,part.rev,.05)||!close(share,100*part.rev/total.rev,.05))errors.push([id,bar.dataset.id,value,share]);
        }
        if(panel.querySelectorAll('[data-tab-reading][tabindex="0"]').length!==1)errors.push([id,'focus']);
      }
      return {n:opts.length,errors};
    },day);
    assert.deepEqual(report.errors,[],'9/'+day+' '+JSON.stringify(report.errors.slice(0,3)));
    checks+=report.n;
  }
  assert.equal(checks,220);
  // A pending load cannot overwrite a newly chosen scope.
  await p.emulateMedia({reducedMotion:'no-preference'});
  await p.locator('#reduce-motion').uncheck();
  const busy=await root.evaluate(card=>{
    card.querySelector('[data-k=add]').click();
    const panel=card.querySelector('[role=tabpanel]:not([hidden])');
    const before=!!panel.querySelector('[aria-busy=true]');
    const control=panel.querySelector('select');
    control.value='east';control.dispatchEvent(new Event('change',{bubbles:true}));
    return [before,!!panel.querySelector('[aria-busy=true]')];
  });
  assert.deepEqual(busy,[true,false]);
  await p.waitForTimeout(420);
  assert.equal(await pick.inputValue(),'east');
  assert.equal(await panel.locator('[data-k=rev] b').first().innerText(),'412.6');
  assert.equal(await root.locator('[aria-busy=true]').count(),0);
  await root.locator('.card-replay').click();
  assert.equal(await root.locator('select').count(),0);
  assert.equal(await root.locator('[role=tab]').count(),3);
  assert.deepEqual(errors,[]);
  console.log('view scope GREEN',checks);
}finally{await browser.close()}
