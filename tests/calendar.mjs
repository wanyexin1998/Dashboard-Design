// Exercise real hash navigation across all supported reporting dates on a narrow screen.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { PAGE, url } from './lib.mjs';

const browser=await chromium.launch();
const errors=[];
try {
  const page=await browser.newPage({viewport:{width:320,height:640},reducedMotion:'reduce'});
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(url(PAGE)+'#!asof=0900');
  const displayed=page.locator('#asof-pill b');
  assert.equal(await displayed.innerText(),'9/22');
  const navigate=async(value,day)=>{
    await page.evaluate(v=>{location.hash='!asof='+v;},value);
    await page.waitForFunction(d=>document.querySelector('#asof-pill b').textContent==='9/'+d,day);
  };
  for (let day=1;day<=22;day++) {
    await navigate('09'+String(day).padStart(2,'0'),day);
    const issues=await page.evaluate(async()=>{
      await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
      const issues=[];
      const invalid=/NaN|Infinity|undefined|\[object [A-Za-z]+\]/;
      for(const card of document.querySelectorAll('.specimen')){
        if(invalid.test(card.innerText)||card.querySelector('.card-error'))issues.push([card.id,'invalid value']);
      }
      // The column totals must agree with both the displayed components and the unrounded facts.
      const read=(row,k)=>Math.round(10*Number(row.cells[k].innerText.replace(/,/g,'')));
      const {rev,ord}=window.FilterData.q({});
      for(const id of ['tbl_detail','tbl_compare']){
        const table=document.querySelector('#'+id+' table');
        for(const [col,value] of [[1,rev],[2,ord]]){
          const footer=read(table.tFoot.rows[0],col);
          const sum=[...table.tBodies[0].rows].reduce((n,row)=>n+read(row,col),0);
          if(sum!==footer||sum!==Math.round(value*10))issues.push([id,col,value,sum,footer]);
        }
      }
      // T02 uses the aggregates already drawn in the card. Independently
      // query each channel, region and segment at every reporting date.
      const pills=document.querySelector('#tab_pill .chart-host');
      const group={channel:'channels',region:'regions',segment:'segs'};
      const K=window.KpiKit;
      for(const metric of ['rev','ord']){
        pills.querySelector('.ftt-bar [data-choice='+metric+']').click();
        const bars=pills.querySelectorAll('[data-p] .fk-hbar');
        if(bars.length!==11)issues.push(['T02 count',metric,bars.length]);
        for(const bar of bars){
          const groupKey=group[bar.closest('[data-p]').dataset.p];
          const id=bar.dataset.id;
          const data=window.FilterData.q({[groupKey]:[id]});
          const displayed=bar.querySelector('.v').textContent;
          const wanted=metric==='rev'?K.fmt(data.rev,'amount',{scale:'万',short:true}).num:K.nf(Math.round(data.ord));
          const reading=pills.inspector.lookup(bar)?.read();
          const values=reading?.rows.map(row=>row[1]);
          const expected=[
            K.text(data.rev,'amount'),
            K.nf(Math.round(data.ord))+' 单',
            K.nf(Math.round(data.rev*10000/data.ord))+' 元',
            K.fmt(data.rev/rev,'rate',{d:1}).num
          ];
          if(displayed!==wanted||JSON.stringify(values)!==JSON.stringify(expected)){
            issues.push(['T02',metric,groupKey,id,displayed,wanted,values,expected]);
          }
        }
      }
      const label=document.querySelector('.kpi-marker-label');
      const rect=label.getBoundingClientRect(),box=label.closest('.kpi-card').getBoundingClientRect();
      if(rect.left<box.left||rect.right>box.right)issues.push(['K04 marker',rect.left,rect.right]);
      return issues;
    });
    assert.deepEqual(issues,[],'9/'+day+' '+JSON.stringify(issues));
  }
  for(const malformed of ['0900','0932','bad-day']) {
    await navigate('0907',7);
    await navigate(malformed,22);
    assert.equal(await displayed.innerText(),'9/22');
  }
  // A shortened reporting period caps the shown dates, not the original user selection.
  await navigate('0914&f01=c0919-0920&f02=0901-0912.yoy&f11=0900&f09=g',14);
  const range=page.locator('#flt_range [data-k=tv]');
  const quick=page.locator('#flt_quick [data-k=custom]');
  assert.equal(await range.innerText(),'9/1 – 9/12');
  assert.match(await quick.innerText(),/9\/14/);
  assert.match(await page.locator('#flt_panel [data-k=rt]').innerText(),/9 月 14 日/);
  await page.click('#asof-pill button');
  assert.match(await quick.innerText(),/9\/19 – 9\/20/);
  assert.equal(await range.innerText(),'9/1 – 9/12');
  await navigate('0911&f01=c0832-0911&f02=0903-0901.mom&f11=0899',11);
  assert.equal(await range.innerText(),'9/1 – 9/11');
  assert.match(await quick.innerText(),/自定义/);
  assert.match(await page.locator('#flt_panel [data-k=rt]').innerText(),/9 月 11 日/);
  await page.click('#flt_panel [data-k=latest]');
  assert.equal(await page.locator('#flt_panel td[data-k="2026-09-22"]:focus').count(),1);
  await page.reload();
  assert.match(await page.locator('#flt_panel [data-k=rt]').innerText(),/9 月 22 日/);
  assert.equal(await page.locator('.card-error').count(),0);
  assert.deepEqual(errors,[]);
  console.log('calendar GREEN');
} finally {await browser.close();}
