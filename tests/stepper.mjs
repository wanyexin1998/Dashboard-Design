// Exercise real taps, including a chart where each day occupies less than
// five CSS pixels. A step has to move the plotted value and the readout.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { PAGE, url } from './lib.mjs';

const routes=[
  ['heatmap','.hm-a-cell',140,63],
  ['bars','.bbar',7,3],
  ['focus','.focus-svg',481],
  ['range','[data-metric-probe]',12],
  ['line','[data-metric-probe]',7],
  ['combo','[data-metric-probe]',6],
  ['kpi_hero','.kpi-hero-chart',22],
  ['kpi_tabs','.kpi-tab-chart',22],
  ['flt_quick','.fk-cols .pair',23],
  ['flt_range','.fk-cols .pair',53],
  ['flt_link','.fk-cols .pair',22],
  ['flt_result','.fk-strip span',22],
  ['tab_line','.tk-trend',22]
];
const browser=await chromium.launch();
try{
  const page=await browser.newPage({viewport:{width:320,height:830},hasTouch:true,isMobile:true,reducedMotion:'reduce'});
  page.setDefaultTimeout(6500);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,120));});
  const $=s=>page.locator(s);
  const frame=()=>page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
  await page.goto(url(PAGE)+'#!f02=0801-0922.mom&t01=trend');
  await page.evaluate(()=>document.fonts.ready);
  for(const [width,theme] of [[320,'dark'],[390,'light']]){
    await page.setViewportSize({width,height:830});
    await $('[data-theme-choice='+theme+']').tap();
    for(const [id,selector,length,at] of routes){
      const card=$('#'+id),marks=card.locator(selector);
      const mark=marks.nth(at??Math.floor(await marks.count()/2));
      const dock=card.locator('.metric-dock'),controls=dock.locator('.metric-stepper');
      const left=controls.locator('button').first(),right=controls.locator('button').last();
      await mark.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));await frame();
      await mark.tap();
      await controls.waitFor();
      const read=async()=>{
        const [point,count]=await controls.locator('span').evaluate(el=>el.textContent.split('/').map(Number));
        assert.ok(point>=1&&point<=count,id+' position');
        assert.equal(count,length,id);
        assert.equal(await left.getAttribute('aria-disabled'),String(point===1));
        assert.equal(await right.getAttribute('aria-disabled'),String(point===length));
        assert.ok(await dock.evaluate(el=>el.scrollWidth<=el.clientWidth+1),id+' dock overflow');
        if(id==='heatmap'||id==='bars'){
          const selected=await marks.evaluateAll(nodes=>nodes.findIndex(el=>el.getAttribute('aria-pressed')==='true'));
          assert.equal(selected,point-1,id);
        }
        if(id==='focus')assert.equal(Number(await mark.getAttribute('aria-valuenow')),539+point);
        if(id==='kpi_hero'||id==='kpi_tabs'){
          const onSample=await mark.evaluate((svg,i)=>{
            const probe=svg.closest('.chart-host').inspector.probe;
            const group=svg.querySelector('g[aria-hidden=true]'),rule=group.querySelector('line');
            const dot=group.querySelector('circle'),screen=svg.getScreenCTM();
            const x=probe.min+(probe.max-probe.min)*i/(probe.count()-1);
            const box=dot.getBoundingClientRect(),guide=rule.getBoundingClientRect();
            return getComputedStyle(dot).visibility==='visible'&&
              Math.abs(box.x+box.width/2-screen.a*x-screen.e)<1&&
              Math.abs(guide.x-box.x-box.width/2)<1&&
              guide.y<=box.y+box.height/2&&guide.bottom>=box.y+box.height/2;
          },point-1);
          assert.ok(onSample,id+' marker at '+point);
        }
        return {point,title:await dock.locator('strong').textContent()};
      };
      const start=await read(),last=start.point===length;
      await (last?left:right).tap();
      const moved=await read();
      assert.equal(moved.point,start.point+(last?-1:1),id);
      assert.notEqual(moved.title,start.title,id);
      const back=last?right:left;
      await back.tap();
      assert.deepEqual(await read(),start,id+' return');
      await back.press('Escape');
      assert.ok(await dock.locator('.metric-placeholder').isVisible(),id+' Escape');
      assert.ok(await card.evaluate(el=>el.contains(document.activeElement)),id+' focus lost');
    }
  }
  // Change a metric using the keyboard after pinning a sample by touch.
  // The title and all daily values should come from the new series.
  const trend=$('#kpi_tabs .kpi-tab-chart'),title=$('#kpi_tabs .metric-dock strong');
  await trend.tap();assert.match(await title.innerText(),/营收/);
  await $('#kpi-tab-rev').press('End');
  assert.equal(await title.count(),0,'revenue left under refund rate');
  const data=await page.evaluate(()=>window.KpiData.DATA.daily);
  for(const [metric,name,expected] of [
    ['rev','营收',data.rev],['ord','订单数',data.ord],
    ['aov','客单价',data.rev.map((v,i)=>Math.round(v*1e4/data.ord[i]))],
    ['refund','退款率',data.ref.map((v,i)=>Number((v*100/data.ord[i]).toFixed(2)))]
  ]){
    await $('#kpi-tab-'+metric).tap();
    assert.equal(await title.count(),0,metric+' retained a reading');
    await trend.press('Home');
    const values=await $('#kpi_tabs .metric-dock').evaluate(dock=>{
      const next=dock.querySelector('.metric-stepper button:last-child');
      const readings=[];
      for(let i=0;i<22;i++){
        readings.push([dock.querySelector('strong').textContent,
          parseFloat(dock.querySelector('dd').textContent.replaceAll(',',''))]);
        next.click();
      }
      return readings;
    });
    assert.deepEqual(values,expected.map((v,i)=>['9/'+(i+1)+' · '+name,v]),metric);
  }
  // A pointer leaving the chart must not undo a keyboard movement on a pin.
  await trend.press('Home');
  await trend.dispatchEvent('pointerleave');
  await page.waitForTimeout(160);
  assert.equal(await title.innerText(),'9/1 · 退款率');

  // Reach both end dates via the same two controls without duplicating
  // listeners, moving focus to the document body, or wrapping past a limit.
  const range=$('#flt_range');
  const first=range.locator('.fk-cols .pair').first();
  await first.focus();await first.press('Home');
  const visits=await range.evaluate(card=>{
    const dock=card.querySelector('.metric-dock');
    const [prev,next]=dock.querySelectorAll('.metric-stepper button');
    const title=()=>dock.querySelector('strong').textContent;
    prev.click();
    const days=[title()];
    for(let i=1;i<53;i++){next.click();days.push(title());}
    next.click();
    return {days,last:title(),disabled:next.getAttribute('aria-disabled'),
      stops:card.querySelectorAll('.fk-cols [tabindex="0"]').length};
  });
  assert.equal(visits.days[0],'8/1 · 营收');
  assert.equal(new Set(visits.days).size,53);
  assert.equal(visits.last,'9/22 · 营收');
  assert.equal(visits.disabled,'true');
  assert.equal(visits.stops,1);
  assert.deepEqual(errors,[]);
  console.log('stepper GREEN');
}finally{await browser.close()}
