// The regular height tooltip may be taller than the space above or below a
// focused row in landscape. Check actual painted boxes, including the guide.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { PAGE,url } from '../lib.mjs';

const browser=await chromium.launch();
try{
  const page=await browser.newPage({viewport:{width:701,height:320},reducedMotion:'reduce'});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,120));});
  await page.goto(url(PAGE)+'#!t01=trend');await page.evaluate(()=>document.fonts.ready);
  await page.mouse.move(0,0);
  for(const [width,height] of [[701,280],[701,320],[812,361],[812,375],[1024,375],[1024,540],[701,541],[1101,570],[1320,720],[1320,870]]){
    await page.setViewportSize({width,height});
    const result=await page.evaluate(async()=>{
      const settle=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
      await settle();
      const failed=[];
      const panel=document.querySelector('.metric-panel');
      const top=document.querySelector('.topbar').getBoundingClientRect().bottom;
      const fire=(el,key)=>el.dispatchEvent(new KeyboardEvent('keydown',{key,bubbles:true,cancelable:true}));
      const at=async el=>{
        el.scrollIntoView({block:'center',behavior:'instant'});
        await settle();el.focus({preventScroll:true});await settle();
      };
      const check=id=>{
        const b=panel.getBoundingClientRect();
        if(panel.hidden||!b.width||b.left<0||b.right>innerWidth||b.top<top||b.bottom>innerHeight||
           panel.scrollWidth>panel.clientWidth+1||
           [...panel.querySelectorAll('dl>div,dd,dt,p,strong')].some(el=>el.scrollWidth>el.clientWidth+1)){
          failed.push(id+' bounds');
        }
        return b;
      };
      let samples=0;
      for(const id of ['focus','range','line','combo','kpi_hero','kpi_tabs','tab_line']){
        const {probe}=document.querySelector('#'+id+' .chart-host').inspector;
        const svg=probe.svg,n=probe.count();
        await at(svg);
        // Visit both endpoints and a point in the middle. On the time slider,
        // PageDown moves by one hour and updates the selected minute directly.
        fire(svg,'Home');
        for(const [key,steps,idx] of [['Home',1,0],['End',1,n-1],
          probe.current?['PageDown',4,240]:['ArrowLeft',Math.floor(n/2),n-1-Math.floor(n/2)]]){
          for(let i=0;i<steps;i++)fire(svg,key);
          await settle();
          const b=check(id);
          const m=svg.getScreenCTM(),pos=probe.min+idx/(n-1)*(probe.max-probe.min);
          const x=pos*m.a+m.e;
          if(panel.querySelector('strong')?.textContent!==probe.read(idx).title)failed.push(id+' '+key+' sample');
          const plot=svg.getBoundingClientRect();
          if(b.bottom>plot.top-4&&b.top<plot.bottom+4&&x>b.left-4&&x<b.right+4)failed.push(id+' '+key+' hidden marker');
          const room=Math.max(plot.top-top-8,innerHeight-4-plot.bottom);
          if(room>=b.height+11&&b.bottom>plot.top&&b.top<plot.bottom&&b.right>plot.left&&b.left<plot.right){
            failed.push(id+' '+key+' covered plot');
          }
          samples++;
        }
        fire(svg,'Escape');
      }
      for(const selector of ['#kpi_score tr[tabindex="0"]','#flt_link .fk-result','#flt_applied .fk-result',
        '#flt_panel .fk-wk','#tbl_detail tr[tabindex="0"]','#kpi_grid .kpi-cell:nth-child(2)']){
        const el=document.querySelector(selector);await at(el);
        const a=el.getBoundingClientRect(),b=check(selector);
        if(b.right>a.left&&b.left<a.right&&b.bottom>a.top&&b.top<a.bottom)failed.push(selector+' covered');
        fire(el,'Escape');
      }
      return {samples,failed};
    });
    assert.equal(result.samples,21);
    assert.deepEqual(result.failed,[],width+'×'+height+' '+result.failed.join(', '));
  }
  assert.deepEqual(errors,[]);
  console.log('short readings GREEN');
}finally{await browser.close()}
