// Calendar endpoints, changing data sources, and keyboard access to compact
// charts that used to have only a summary. The visual text is checked too.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { PAGE, url } from './lib.mjs';

const browser=await chromium.launch();
try{
  const page=await browser.newPage({viewport:{width:320,height:900},hasTouch:true,reducedMotion:'reduce'});
  page.setDefaultTimeout(6000);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,120));});
  const $=sel=>page.locator(sel);
  const link=hash=>page.evaluate(hash=>new Promise(done=>{
    addEventListener('hashchange',()=>done(),{once:true});location.hash='!'+hash;
  }),hash);
  await page.goto(url(PAGE));await page.evaluate(()=>document.fonts.ready);
  const examine=()=>page.evaluate(()=>{
    const sets={
      quick:'.fk-cols .pair',range:'.fk-cols .pair',single:'.fk-hbar',multi:'.fk-hbar',
      cascade:'.fk-hbar',facet:'.fk-mx .c',applied:'.fk-step',link:'.fk-cols .pair',
      result:'.fk-strip span',panel:'.fk-wk'
    };
    const values={};
    for(const [id,selector] of Object.entries(sets)){
      const card=document.querySelector('#flt_'+id);
      const nodes=[...card.querySelectorAll(selector)];
      const dock=card.querySelector('.metric-dock');
      const stops=()=>nodes.filter(el=>el.tabIndex===0);
      if(stops().length!==1)throw Error(id+' Tab order');
      const rows=[];
      for(const el of nodes){
        el.focus({preventScroll:true});
        if(document.activeElement!==el||stops()[0]!==el||stops().length!==1||el.getAttribute('aria-describedby')!==dock.id){
          throw Error(id+' missed focus '+rows.length);
        }
        const title=dock.querySelector('strong')?.textContent;
        const data=[...dock.querySelectorAll('dd')].map(x=>x.textContent);
        if(!title||!data.length||/NaN|Infinity|undefined|\[object/.test(dock.textContent)||
           dock.clientWidth+1<dock.scrollWidth)throw Error(id+' invalid reading '+rows.length);
        rows.push([title,...data]);
      }
      for(const [key,idx] of [['Home',0],['ArrowRight',1],['ArrowLeft',0],['End',nodes.length-1]]){
        document.activeElement.dispatchEvent(new KeyboardEvent('keydown',{key,bubbles:true,cancelable:true}));
        if(document.activeElement!==nodes[idx])throw Error(id+' '+key);
      }
      values[id]=rows;
    }
    return values;
  });
  const values=await examine();
  assert.deepEqual(Object.fromEntries(Object.entries(values).map(([k,v])=>[k,v.length])),{
    quick:23,range:22,single:3,multi:6,cascade:2,facet:6,applied:5,link:22,result:22,panel:4
  });
  const amount=row=>parseFloat(row[1].replaceAll(',',''));
  assert.deepEqual(values.single.map(amount),[556.1,402.7,327.6]);
  assert.deepEqual(values.multi.map(amount),[412.6,298.3,236.5,171.2,102.4,65.4]);
  assert.deepEqual(values.cascade.map(amount),[21.8,23.9]);
  assert.deepEqual(values.facet.map(amount),[198,164.2,146.8,358.1,238.5,180.8]);
  const expected=await page.evaluate(()=>window.KpiData.DATA.daily.rev);
  assert.deepEqual(values.quick.slice(0,22).map(amount),expected);
  assert.equal(values.quick[22][1],'暂无数据');
  for(const series of ['range','link','result'])assert.deepEqual(values[series].map(amount),expected,series);
  // A channel change may dim its peers but must not rescale the bars.
  for(let day=1;day<=22;day++){
    const selected=await page.evaluate(i=>FilterData.CH[i%3].id,day);
    await link('asof=09'+String(day).padStart(2,'0')+'&f03='+selected);
    const mismatches=await page.evaluate(async id=>{
      await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)));
      const root=document.querySelector('#flt_single');
      const current=FilterData.q({},'channel'),previous=FilterData.qBase({},'channel');
      const peak=Math.max(...[...current.values(),...previous.values()].map(v=>v.rev));
      const items=[...root.querySelectorAll('.fk-hbar')];
      if(items.length!==3)throw Error('Missing channel');
      return items.flatMap(item=>{
        const key=item.dataset.id;
        const now=current.get(key).rev,then=previous.get(key).rev;
        const track=item.querySelector('.track');
        const rect=track.getBoundingClientRect();
        const tick=parseFloat(getComputedStyle(track,'::after').left);
        const length=track.querySelector('i').getBoundingClientRect().width;
        const errors=[];
        if(!Number.isFinite(tick)||Math.abs(tick-rect.width*then/peak)>1.1)errors.push('marker');
        if(!length||Math.abs(length-rect.width*now/peak)>1)errors.push('bar');
        if(item.classList.contains('dim')!==(key!==id))errors.push('selection');
        item.focus({preventScroll:true});
        const read=[...root.querySelectorAll('.metric-dock dd')].map(el=>el.textContent);
        if(read.length!==5||Math.abs(parseFloat(read[1])-then)>.051)errors.push('baseline');
        if(!item.querySelector('.x').textContent.includes(read[2]))errors.push('difference');
        return errors.map(label=>key+' '+label);
      });
    },selected);
    assert.deepEqual(mismatches,[],'F03 day '+day+' '+mismatches.join(', '));
  }
  await link('asof=0922');
  await $('#flt_facet .fk-mx .c').first().press('ArrowDown');
  assert.equal(await $('#flt_facet .metric-dock strong').textContent(),'直营 · 复购');
  await $('#flt_result .fk-strip span').first().press('ArrowDown');
  assert.match(await $('#flt_result .metric-dock strong').textContent(),/9 月 12 日/);
  await $('#flt_result .fk-strip span').nth(11).press('ArrowUp');
  assert.match(await $('#flt_result .metric-dock strong').textContent(),/9 月 1 日/);

  await $('#flt_quick .fk-chip[data-id=year]').tap();
  const bars=$('#flt_quick .fk-cols .pair');
  assert.equal(await bars.count(),9);
  await bars.last().focus();
  assert.match(await $('#flt_quick .metric-dock strong').textContent(),/9 月.*9\/22/);
  assert.match(await $('#flt_quick .metric-dock').innerText(),/1,286.4 万元/);
  await $('#flt_quick .metric-stepper button').first().tap();
  assert.match(await $('#flt_quick .metric-dock').innerText(),/1,656.4 万元/);

  await link('f01=c0801-0922&f02=0801-0922.mom');
  const compare=$('#flt_range .fk-cols .pair');
  assert.equal(await compare.count(),53);
  await compare.first().focus();
  assert.match(await $('#flt_range .metric-dock').innerText(),/暂无数据/);
  await compare.last().focus();
  assert.match(await $('#flt_range .metric-dock').innerText(),/8\/22/);
  for(const theme of ['light','dark']){
    await $('[data-theme-choice='+theme+']').tap();
    for(const width of [320,360,390,414,700,701,901,961,1320]){
      await page.setViewportSize({width,height:910});
      const layout=await page.evaluate(()=>{
        const custom=document.querySelector('#flt_quick [data-k=custom]');
        const inverse=document.querySelector('#flt_result .fk-chip[aria-checked=true]');
        const charts=['#flt_range','#flt_quick'].map(sel=>document.querySelector(sel+' .fk-cols'));
        return {selected:custom.classList.contains('on')&&getComputedStyle(custom).color===getComputedStyle(inverse).color,
          fit:charts.every(c=>c.childElementCount===53&&c.scrollWidth<=c.clientWidth+1&&
            [...c.querySelectorAll('i')].every(b=>b.getBoundingClientRect().width>=1)&&
            [...c.children].every((el,i)=>!i||
              el.getBoundingClientRect().left<=el.previousElementSibling.getBoundingClientRect().right+.02))};
      });
      assert.deepEqual(layout,{selected:true,fit:true},theme+' '+width);
    }
  }
  await page.setViewportSize({width:320,height:900});
  await link('asof=0901&f02=0901-0901.yoy&f09=lr%3Deast%3Blc%3Donline');
  assert.equal(await compare.count(),1);
  await compare.first().focus();
  assert.match(await $('#flt_range .metric-dock').innerText(),/去年 9\/1/);
  assert.equal(await $('#flt_range .metric-stepper').count(),0);
  const linked=$('#flt_link .fk-cols .pair');
  assert.equal(await linked.count(),1);
  await linked.focus();
  const row=await $('#flt_link .metric-dock dd').allTextContents();
  assert.equal(row[1],'55.7 万元');
  assert.equal(parseFloat(row[0]),parseFloat(await $('#flt_link .fk-result b').nth(1).textContent()));
  assert.deepEqual(errors,[]);
  console.log('filter series GREEN');
}finally{await browser.close()}
