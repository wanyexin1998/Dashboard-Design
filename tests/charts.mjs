// Verify chart semantics, coordinates and linked values on both sides of the layout breakpoint.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { PAGE, url } from './lib.mjs';

const browser=await chromium.launch();
async function verify(width,theme){
  const p=await browser.newPage({viewport:{width,height:920},reducedMotion:'reduce'});
  const errors=[];
  p.setDefaultTimeout(6000);
  p.on('pageerror',e=>errors.push(e.message));
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,140));});
  const $=s=>p.locator(s);
  const choice=(card,value)=>$('#'+card+' [data-choice="'+value+'"]').click();
  const buttons=(id,index)=>$('#'+id+' .ext-action').nth(index);
  const pressed=async el=>assert.equal(await el.getAttribute('aria-pressed'),'true');
  const metric=card=>$('#'+card+' .ext-metric b').innerText();
  await p.goto(url(PAGE));
  await p.click('[data-theme-choice="'+theme+'"]');
  await p.mouse.move(0,0);

  // 01 · The second lap represents the excess, not another full circumference.
  const rings=await $('#rings svg.chart-svg').evaluate(svg=>{
    const over=svg.querySelectorAll('circle[r="91"][stroke-dasharray]')[1];
    return {fraction:parseFloat(over.getAttribute('stroke-dasharray'))/(2*Math.PI*over.r.baseVal.value),
      percentages:[...svg.querySelectorAll('text')].map(t=>t.textContent).filter(s=>s.endsWith('%'))};
  });
  assert.ok(Math.abs(rings.fraction-.24)<.0001);
  assert.deepEqual(rings.percentages,['124%','78%','58%']);

  // 02 · Columns are weeks. Only the current cell belongs in the Tab sequence.
  const cursor=$('#heatmap .hm-a-cell[tabindex="0"]');
  assert.equal(await $('#heatmap .hm-a-cell').count(),140);
  await cursor.press('ArrowLeft');
  assert.match(await cursor.getAttribute('aria-label'),/^2026-09-13/);
  await cursor.press('ArrowUp');
  await cursor.press('Enter');
  await pressed(cursor);
  assert.match(await cursor.getAttribute('aria-label'),/^2026-09-12/);
  await cursor.press('Escape');
  assert.equal(await $('#heatmap [aria-pressed=true]').count(),0);

  // 03–06 · Confirm the actual metric and its accessible text after switching.
  for(const [n,range] of [[15,'低'],[64,'正常'],[92,'高']]){
    await p.click('#gauge [data-score="'+n+'"]');
    assert.match(await $('#gauge svg.chart-svg').getAttribute('aria-label'),new RegExp(n+'，'+range));
    assert.ok((await $('#gauge svg.chart-svg text').allTextContents()).includes(String(n)));
  }
  const bar=$('#bars .bbar[tabindex="0"]');
  await bar.press('Enter');await pressed(bar);
  await p.click('#bars [data-range=month]');
  assert.equal(await $('#bars .bbar[aria-pressed=true]').count(),0);
  assert.equal(await $('#bars .bars-metric').innerText(),'47');
  const focus=$('#focus .focus-svg');
  for(const [key,value] of [['Home',540],['Shift+ArrowRight',555],['ArrowRight',556],['End',1020]]){
    await focus.press(key);assert.equal(await focus.getAttribute('aria-valuenow'),String(value));
  }
  for(const [key,n,avg] of [['week',7,'7.5'],['month',9,'7.1'],['year',12,'6.6']]){
    await p.click('#range [data-range='+key+']');
    assert.match(await $('#range .range-caption').innerText(),new RegExp(n+' 个采样值'));
    assert.equal(await $('#range .range-metric').innerText(),avg);
  }

  // 07 · Compare each threshold with all seven daily values, including equality.
  const slider=$('#goal .goal-control');
  for(const [key,value,count] of [['Home',2000,7],['End',10000,0],['PageDown',9000,1],['ArrowUp',9100,1],['ArrowUp',9200,0]]){
    await slider.press(key);
    assert.equal(await slider.getAttribute('aria-valuenow'),String(value));
    assert.equal(await $('#goal .goal-count').innerText(),String(count));
  }

  // 08–10 · Shape and legend share a selection. Escape returns to the overview.
  for(const id of ['stacked','share']){
    const legend=$('#'+id+' .demo-c-legend').nth(1);
    await legend.press('Enter');
    const active=$('#'+id+' .demo-c-target[aria-pressed=true]');
    assert.equal(await active.count(),2);
    if(id==='share')assert.ok((await $('#share svg text').allTextContents()).filter(s=>s==='26%').length>=2);
    await legend.press('Escape');
    assert.equal(await active.count(),0);
  }
  const bubble=$('#bubble .demo-c-target').first();
  const r=async()=>Number(await bubble.locator('circle').getAttribute('r'));
  const original=await r();await bubble.press('Enter');
  assert.ok(await r()>original);await pressed(bubble);
  await bubble.press('Escape');
  assert.ok(Math.abs(await r()-original)<.01);

  // 11–13 · Keep a data point when changing shape. Reset it when changing period.
  const point=buttons('line',2);await point.press('Enter');
  const line=$('#line svg.chart-svg path').first();
  const before=await line.getAttribute('d');
  await choice('line','smooth');await pressed(point);
  assert.notEqual(await line.getAttribute('d'),before);
  await buttons('combo',1).press('Enter');
  await choice('combo','h2');
  assert.equal(await $('#combo .ext-action[aria-pressed=true]').count(),0);
  assert.equal(await metric('combo'),'740');
  for(const button of await $('#combo .ext-legend button').all())await button.click();
  assert.equal(await $('#combo .ext-legend [aria-pressed=true]').count(),1);
  assert.match(await $('#combo .ext-note').textContent(),/至少保留/);
  assert.equal(await metric('waterfall'),'140');
  await choice('waterfall','plan');assert.equal(await metric('waterfall'),'166');

  // 14–15 · Track the same business across quarters. Preserve hidden branch focus rules.
  const business=buttons('matrix',1);
  await business.press('Enter');await choice('matrix','q2');await pressed(business);
  assert.match(await business.getAttribute('aria-label'),/1\.45倍.*14%.*48万元/);
  const parent=$('#tree [data-node="1"]'),leaf=$('#tree [data-node="5"]');
  await parent.press('Enter');
  assert.equal(await parent.getAttribute('aria-expanded'),'false');
  await choice('tree','vertical');
  assert.equal(await leaf.getAttribute('tabindex'),'-1');
  assert.equal(await leaf.getAttribute('aria-hidden'),'true');
  await parent.press('Enter');
  assert.equal(await leaf.getAttribute('tabindex'),'0');
  assert.equal(await leaf.getAttribute('aria-hidden'),'false');

  await $('#replay-all').click();
  assert.equal(await $('#combo .ext-legend [aria-pressed=true]').count(),3);
  assert.equal(await slider.getAttribute('aria-valuenow'),'5000');
  assert.equal(await metric('waterfall'),'140');
  assert.equal(await $('#matrix .ext-action[aria-pressed=true]').count(),0);
  assert.deepEqual(errors,[]);
  await p.close();
  console.log('charts GREEN',width,theme);
}
try{await verify(1320,'dark');await verify(390,'light');}finally{await browser.close();}
