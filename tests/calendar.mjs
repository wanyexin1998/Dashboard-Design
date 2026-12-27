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
    const issues=await page.evaluate(async day=>{
      await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
      const issues=[];
      const invalid=/NaN|Infinity|undefined|\[object [A-Za-z]+\]/;
      for(const card of document.querySelectorAll('.specimen')){
        if(invalid.test(card.innerText)||card.querySelector('.card-error'))issues.push([card.id,'invalid value']);
      }
      // Each card should carry its own period even if the toolbar is out
      // of sight or a link restores an older month-to-date selection.
      const span=day===1?'9/1':'9/1–9/'+day;
      const monthly=['flt_multi','flt_cascade','flt_facet','flt_drawer','flt_result',
        'tab_line','tab_badge','tab_over','tab_dyn','tbl_detail','tbl_cross','tbl_group','tbl_expand'];
      for(const id of monthly){
        const note=document.querySelector('#'+id+' .ftt-scope');
        const expected=(id==='tbl_cross'?'营收（万元） · ':id==='tab_badge'?'经营数据 · ':'')+span;
        if(!note||note.innerText!==expected||!note.offsetWidth)issues.push([id,note?.innerText,expected]);
      }
      const overview=document.querySelector('#tab_vert [data-k=basis]');
      if(overview.innerText!==span)issues.push(['T07 overview',overview.innerText]);
      const unit=document.querySelector('#tbl_compare .ftt-scope');
      if(unit.innerText!=='营收及差额 · 万元')issues.push(['B07 units',unit.innerText]);
      const dates=[...document.querySelectorAll('#kpi_ring [data-k=period]')];
      if(dates.length!==2||dates.some(el=>!el.innerText.endsWith('截至 9/'+day)))
        issues.push(['K05',dates.map(el=>el.innerText)]);
      const duplicate=/(?:^|[^0-9])([89]\/\d{1,2})\s*–\s*\1(?!\d)/;
      for(const card of document.querySelectorAll('article.ftt-spec, #kpi_target, #kpi_ring')){
        const repeated=card.innerText.match(duplicate);
        if(repeated)issues.push([card.id,repeated[0]]);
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
            K.fmt(data[metric]/(metric==='rev'?rev:ord),'rate',{d:1}).num
          ];
          const name=metric==='rev'?'营收占比':'订单占比';
          if(reading?.rows[3]?.[0]!==name||displayed!==wanted||JSON.stringify(values)!==JSON.stringify(expected)){
            issues.push(['T02',metric,groupKey,id,displayed,wanted,values,expected]);
          }
        }
        for(const panel of pills.querySelectorAll('[role=tabpanel]')){
          const segs=[...panel.querySelectorAll('.seg')];
          const labels=[...panel.querySelectorAll('.fk-legend>span')];
          if(!segs.length||segs.length!==labels.length)issues.push(['T02 legend count',metric]);
          for(const [i,seg] of segs.entries()){
            const data=window.FilterData.q({[group[panel.dataset.p]]:[seg.dataset.id]});
            const part=K.fmt(data[metric]/(metric==='rev'?rev:ord),'rate',{d:1}).num;
            const reading=pills.inspector.lookup(seg).read();
            const share=reading.rows.find(([name])=>name===(metric==='rev'?'营收占比':'订单占比'));
            if(seg.dataset.m!==metric||!seg.getAttribute('aria-label').endsWith(' '+part)||
                !labels[i]?.textContent.endsWith(' '+part)||share?.[1]!==part){
              issues.push(['T02 legend',metric,seg.dataset.id,labels[i]?.textContent,share,part]);
            }
          }
        }
      }
      // T05 recomputes its alerts and the details behind them on the same date.
      const alerts=document.querySelector('#tab_badge .chart-host');
      const issue=id=>alerts.querySelector('[data-p=watch] [data-issue='+id+']');
      const target=window.KpiData.DATA.target.month;
      const price=rev*10000/ord,goal=target.rev*10000/target.ord;
      const rate=K.fmt(price/goal,'rate',{d:1}).num;
      const actualPrice=alerts.inspector.lookup(issue('w3')).read();
      const values=[K.nf(Math.round(price))+' 元',K.nf(Math.round(goal))+' 元',rate,'关注'];
      if(issue('w3').querySelector('b').textContent!==rate||
        JSON.stringify(actualPrice.rows.map(r=>r[1]))!==JSON.stringify(values)){
        issues.push(['T05 客单价',actualPrice,values]);
      }
      const regions=window.FilterData.q({},'region'),last=window.FilterData.qBase({},'region');
      const change=K.change(regions.get('central').rev,last.get('central').rev,{change:'ratio',polarity:'up'}).text;
      const count=[...regions].filter(([key,row])=>row.rev<last.get(key).rev).length;
      const alert=issue('w1');
      if(alert.querySelector('b').textContent!==change||
        !alert.textContent.includes(count?'有 '+count+' 个':'均未下降')){
        issues.push(['T05 华中',change,count,alert.textContent]);
      }
      const label=document.querySelector('.kpi-marker-label');
      const rect=label.getBoundingClientRect(),box=label.closest('.kpi-card').getBoundingClientRect();
      if(rect.left<box.left||rect.right>box.right)issues.push(['K04 marker',rect.left,rect.right]);
      return issues;
    },day);
    assert.deepEqual(issues,[],'9/'+day+' '+JSON.stringify(issues));
  }
  // Service metrics follow an independent weekly release. They keep
  // their own dates when the shared month-to-date window is shortened.
  const basis=page.locator('#tab_vert [data-k=basis]');
  for(const day of [1,15]){
    await navigate('09'+String(day).padStart(2,'0')+'&t07=service',day);
    assert.equal(await basis.innerText(),'按周更新 · 9/16–9/22');
  }
  await page.locator('#tab_vert [data-id=channel]').click();
  assert.equal(await basis.innerText(),'9/1–9/15');
  await page.locator('#tab_vert [data-id=service]').click();
  assert.equal(await basis.innerText(),'按周更新 · 9/16–9/22');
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
