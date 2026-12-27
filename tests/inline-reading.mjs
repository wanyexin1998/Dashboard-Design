// Small plots keep their own readout. Moving an hour, a day or a month
// should never replace the larger KPI above it.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {PAGE,url} from './lib.mjs';

const b=await chromium.launch();
try{
  const page=await b.newPage({viewport:{width:320,height:900},hasTouch:true,isMobile:true,reducedMotion:'reduce'});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(url(PAGE));
  const blocks=page.locator('.kpi-spark-block');
  assert.equal(await blocks.count(),5);
  const max=[22,22,24,22,9];
  for(let i=0;i<max.length;i++){
    const block=blocks.nth(i),plot=block.locator('.kpi-spark'),steps=block.locator('.kpi-step');
    const value=()=>plot.getAttribute('aria-valuenow').then(Number);
    assert.equal(await value(),max[i]);
    await plot.tap();
    const mid=await value();
    assert.ok(mid>1&&mid<max[i]);
    await steps.first().tap();
    assert.equal(await value(),mid-1,'switch from scrubbing to buttons');
    await page.waitForFunction(i=>{
      const el=document.querySelectorAll('.kpi-spark-block')[i];
      const status=el.closest('.chart-host').querySelector(':scope > [role=status]');
      return status.textContent.includes(el.querySelector('svg').getAttribute('aria-valuetext'));
    },i,{timeout:2000});
    await steps.last().tap();
    assert.equal(await value(),mid);
    await steps.last().press('Escape');
    assert.equal(await value(),max[i]);
    assert.ok(await plot.evaluate(el=>el===document.activeElement));
  }
  for(const width of [320,390,700,701,1200]){
    await page.setViewportSize({width,height:900});
    const issues=await page.evaluate(async width=>{
      await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)));
      const data=KpiData.DATA,sets=[data.daily.rev,data.daily.ord,data.hourly,data.daily.rev,data.monthly.rev];
      const errors=[];
      document.querySelectorAll('.kpi-spark-block').forEach((block,i)=>{
        const [left,right]=block.querySelectorAll('.kpi-step'),plot=block.querySelector('svg');
        const headline=block.parentElement.querySelector('.kpi-num'),expected=headline.textContent;
        const rv=block.querySelector('[data-k=rv]'),values=sets[i];
        for(const btn of [left,right]){
          const box=btn.getBoundingClientRect();
          if(width>700?box.width!==0:box.width<32||box.height<32)errors.push([i,'target',box.width,box.height]);
        }
        if(width>700)return;
        const y=plot.getBoundingClientRect().top;
        const read=j=>{
          const at=Number(plot.getAttribute('aria-valuenow'))-1;
          const amount=parseFloat(rv.querySelector('span').textContent.replaceAll(',',''));
          const stamp=i===2?String(j).padStart(2,'0')+':00':i===4?(j+1)+' 月':'9/'+(j+1);
          if(j!==at||amount!==values[j]||!rv.querySelector('b').textContent.startsWith(stamp))errors.push([i,j,'value',rv.textContent]);
          if(i===0&&j!==values.length-1){
            const group=plot.querySelector('g[aria-hidden=true]'),dot=group.querySelector('circle');
            const rule=group.querySelector('line').getBoundingClientRect(),point=dot.getBoundingClientRect();
            const screen=plot.getScreenCTM();
            const x=3+j*(plot.viewBox.baseVal.width-6)/(values.length-1);
            if(getComputedStyle(dot).visibility!=='visible'||Math.abs(rule.x-screen.a*x-screen.e)>1||
              Math.abs(point.x+point.width/2-rule.x)>1)errors.push([i,j,'guide']);
          }
          if(headline.textContent!==expected)errors.push([i,j,'headline']);
          if(left.getAttribute('aria-disabled')!==String(j===0)||
             right.getAttribute('aria-disabled')!==String(j===values.length-1))errors.push([i,j,'edge']);
          if(Math.abs(plot.getBoundingClientRect().top-y)>1||rv.scrollWidth>rv.clientWidth+1)errors.push([i,j,'layout']);
        };
        right.click();
        for(let j=values.length-1;j>=0;j--){read(j);left.click();}
        read(0);
        for(let j=1;j<values.length;j++){right.click();read(j);}
      });
      return errors.slice(0,3);
    },width);
    assert.deepEqual(issues,[],width+' '+JSON.stringify(issues));
  }
  // Reversing sort starts at the rendered positions. Replay cancels the
  // previous sort, including any animation that has not reached frame one.
  await page.emulateMedia({reducedMotion:'no-preference'});
  const rank=page.locator('#kpi_rank');
  await rank.scrollIntoViewIfNeeded();
  const report=await rank.evaluate(async card=>{
    const root=card.querySelector('.chart-host');
    const rows=[...root.querySelectorAll('.kpi-rank-row')];
    const before=()=>rows.map(el=>[el.style.transform,el.querySelector('i').style.left,el.querySelector('i').style.width]);
    const choose=key=>card.querySelector('[data-choice='+key+']').click();
    const frame=()=>new Promise(resolve=>requestAnimationFrame(resolve));
    ChartKit.finish(root);
    const initial=before();
    choose('growth');
    await frame();await frame();
    const halfway=before();
    choose('rev');
    const reversed=before();
    choose('growth');
    card.querySelector('.card-replay').click();
    ChartKit.finish(root);
    const restored=before();
    choose('growth');
    ChartKit.finish(root);
    const list=[...root.querySelectorAll('.kpi-rank-row')];
    const bounds=list.map(el=>el.getBoundingClientRect());
    return {initial,halfway,reversed,restored,
      order:list.map(el=>el.querySelector('.nm').textContent),
      current:list.map(el=>el.tabIndex),
      overlap:bounds.some((b,i)=>b.height<32||(i&&b.top<bounds[i-1].bottom-.1)),
      pending:list.some(el=>getComputedStyle(el).willChange!=='auto')};
  });
  assert.deepEqual(report.halfway,report.reversed,'sort continuity');
  assert.deepEqual(report.initial,report.restored,'replay after sort');
  assert.equal(report.overlap,false);
  assert.equal(report.pending,false);
  assert.deepEqual(report.order,['西南','华南','华东','华北','华中','其他']);
  assert.deepEqual(report.current,[0,-1,-1,-1,-1,-1]);
  await rank.locator('.kpi-rank-row').first().focus();
  for(const [key,name] of [['ArrowDown','华南'],['End','其他'],['ArrowUp','华中'],['Home','西南']]){
    await page.keyboard.press(key);
    assert.equal(await rank.locator('.kpi-rank-row:focus .nm').textContent(),name);
    assert.equal(await rank.locator('.metric-dock strong').textContent(),name);
  }
  assert.deepEqual(errors,[]);
  console.log('inline readings GREEN');
}finally{await b.close()}
