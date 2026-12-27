// The same charts must work when mounted out of view, revealed after
// a resize, scrubbed from edge to edge or stopped in mid-animation.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { PAGE, url } from './lib.mjs';

const browser=await chromium.launch();
try {
  const page=await browser.newPage({viewport:{width:1320,height:900},reducedMotion:'reduce'});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  await page.goto(url(PAGE));
  await page.evaluate(()=>document.fonts.ready);
  const selector='#bubble svg[data-fluid-labels],.kpi-spark,.kpi-hero-chart,.kpi-tab-chart';
  const filter=id=>page.evaluate(id=>document.querySelector('[data-filter="'+id+'"]').click(),id);
  const frames=()=>page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))));
  for(const width of [1320,320,701,390,1101,1600]){
    await filter('progress');
    await frames();
    assert.equal(await page.locator(selector).first().isVisible(),false);
    await page.setViewportSize({width,height:900});
    await frames();await filter('all');await frames();
    const readings=await page.evaluate(selector=>{
      const plots=[...document.querySelectorAll(selector)],problems=[];
      for(const svg of plots){
        const id=svg.closest('article').id,view=svg.viewBox.baseVal,b=svg.getBoundingClientRect();
        if(b.width<=1||b.height<=1||/NaN|undefined|Infinity/.test(svg.outerHTML))problems.push(id+' invalid size or numbers');
        if(id==='bubble'){
          if(!(svg.querySelector('circle').r.baseVal.value>0))problems.push('empty bubbles');
          continue;
        }
        if(Math.abs(view.width-b.width)>.1||Math.abs(view.height-b.height)>.1)problems.push(id+' stale viewBox');
        if(!svg.matches('.kpi-spark'))continue;
        const at=x=>svg.dispatchEvent(new PointerEvent('pointermove',{bubbles:true,pointerType:'mouse',clientX:x,clientY:b.top+b.height/2}));
        at(b.left+1);
        if(svg.getAttribute('aria-valuenow')!=='1')problems.push(id+' missed first sample');
        at(b.right-1);
        if(svg.getAttribute('aria-valuenow')!==svg.getAttribute('aria-valuemax'))problems.push(id+' missed last sample');
        svg.dispatchEvent(new PointerEvent('pointerleave',{pointerType:'mouse'}));
      }
      const partial=document.querySelector('#kpi_trio [data-col=year] rect:last-of-type');
      const tab=document.querySelector('.kpi-tab-chart');
      const label=[...tab.querySelectorAll('text')].find(el=>el.textContent.startsWith('日目标'));
      return {plots:plots.length,problems,partial:[partial.getAttribute('opacity'),partial.getAttribute('stroke-dasharray')],
        labelOutside:label.getAttribute('opacity')==='1',space:tab.getBoundingClientRect().width>=570};
    },selector);
    assert.equal(readings.plots,8);
    assert.deepEqual(readings.problems,[],'width '+width+' '+readings.problems.join(', '));
    assert.deepEqual(readings.partial,['0.45','2 2']);
    assert.equal(readings.labelOutside,readings.space);
  }
  // Use the real replay controls. The observer must supply current sizes
  // throughout the replay, even when a second tab switch interrupts the first.
  const audit=await page.evaluate(async selector=>{
    const svgs=[...document.querySelectorAll(selector)];
    const replay=()=>[...new Set(svgs.map(s=>s.closest('article')))].forEach(card=>card.querySelector('.card-replay').click());
    const reduce=document.querySelector('#reduce-motion');
    const facts=()=>svgs.map(svg=>[...svg.querySelectorAll('path,circle,rect')].map(mark=>
      ['d','y','width','height','r','cy','cx','opacity','stroke-dashoffset'].map(attr=>mark.getAttribute(attr))));
    const reads=[];
    const frame=()=>new Promise(r=>requestAnimationFrame(()=>r()));
    const initial=facts();
    for(const svg of svgs){
      const read=svg.getBoundingClientRect.bind(svg);
      svg.getBoundingClientRect=()=>{reads.push(svg.closest('article').id);return read();};
    }
    reduce.click();
    replay();
    document.querySelector('#heatmap .card-replay').click();
    const opacities=()=>[...document.querySelectorAll('#heatmap .hm-a-cell')].map(el=>{
      let opacity=1;
      for(let node=el;node!==el.ownerSVGElement;node=node.parentElement){
        opacity*=Number(node.getAttribute('opacity')??1);
      }
      return opacity;
    });
    const days=opacities();
    const dimmed=days.length===140&&days.every(v=>v===.15);
    const started=JSON.stringify(initial)!==JSON.stringify(facts());
    await frame();await frame();
    document.querySelector('#kpi-tab-refund').click();
    await frame();
    document.querySelector('#kpi-tab-ord').click();
    await frame();
    reduce.click();
    await frame();
    const tab=document.querySelector('.kpi-tab-chart');
    const orderAxis=tab.getAttribute('aria-label').includes('订单')&&
      ![...tab.querySelectorAll('text')].some(t=>t.textContent.includes('%')&&t.getAttribute('opacity')!=='0');
    replay();await frame();
    const clear=opacities().every(v=>v===1);
    const end=facts();
    const changed=svgs.filter((_,i)=>JSON.stringify(initial[i])!==JSON.stringify(end[i])).map(svg=>svg.closest('article').id);
    return {started,dimmed,clear,orderAxis,changed,reads};
  },selector);
  assert.deepEqual(audit,{started:true,dimmed:true,clear:true,orderAxis:true,changed:[],reads:[]});
  assert.deepEqual(errors,[]);
  console.log('plot layout GREEN');
} finally {
  await browser.close();
}
