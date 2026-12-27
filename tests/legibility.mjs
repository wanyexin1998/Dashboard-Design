// A CSS size in an SVG is not the size a reader sees. Check the projected
// type, node boundaries and area encodings at both sides of the breakpoints.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {PAGE,url} from './lib.mjs';

const browser=await chromium.launch();
try{
  const p=await browser.newPage({viewport:{width:320,height:900},reducedMotion:'reduce'});
  p.setDefaultTimeout(6000);
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.goto(url(PAGE));
  await p.evaluate(()=>document.fonts.ready);
  const settled=()=>p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))));
  for(const width of [320,390,700,701,901,1101,1320]){
    await p.setViewportSize({width,height:900});
    await settled();
    const check=await p.evaluate(()=>{
      const issues=[];
      let count=0;
      const walker=document.createTreeWalker(document.querySelector('#demo-grid'),NodeFilter.SHOW_TEXT);
      const range=new Range();
      for(let node;(node=walker.nextNode());){
        const el=node.parentElement;
        if(!/[a-z0-9\u3400-\u9fff]/i.test(node.data)||!el.closest('article'))continue;
        if(el.closest('script,style,defs,.sr-only,[hidden]'))continue;
        range.selectNodeContents(node);
        const b=range.getBoundingClientRect();
        if(b.width<2||b.height<1)continue;
        const style=getComputedStyle(el);
        if(style.visibility!=='visible'||style.opacity==='0')continue;
        const svg=el instanceof SVGElement,ctm=svg&&el.getScreenCTM();
        const size=parseFloat(style.fontSize)*(ctm?Math.hypot(ctm.c,ctm.d):1);
        if(size<10.95)issues.push([el.closest('article').id,node.data.trim().slice(0,24),size]);
        count++;
      }
      for(const note of document.querySelectorAll('.ext-note')){
        const bottom=note.closest('.specimen-shell').getBoundingClientRect().bottom;
        if(note.getBoundingClientRect().bottom>bottom+1)issues.push(['caption',note.textContent]);
      }
      for(const n of document.querySelectorAll('#flt_cascade .fk-hbar .n')){
        if(n.scrollWidth>n.clientWidth+1)issues.push(['district',n.textContent]);
      }
      // Both cards share the same five controls. The first button was
      // clipped on the left even when document.scrollWidth looked normal.
      for(const host of document.querySelectorAll('#kpi_value .chart-host,#tbl_compare .chart-host')){
        const b=host.getBoundingClientRect(),buttons=host.querySelectorAll('.segmented button');
        if(buttons.length!==5)issues.push(host.id+' options');
        for(const button of buttons){
          const r=button.getBoundingClientRect();
          if(r.left<b.left+4||r.right>b.right-4||r.height<32||button.clientWidth<button.scrollWidth-1){
            issues.push([host.id,button.textContent,r.left,r.right]);
          }
        }
      }
      const paired=new Map();
      for(const el of document.querySelectorAll('.specimen:not([hidden])')){
        const row=el.getBoundingClientRect().top,caption=el.querySelector('.card-caption').getBoundingClientRect().top;
        if(paired.has(row)&&Math.abs(paired.get(row)-caption)>1)issues.push(el.id+' caption');
        paired.set(row,caption);
        if(el.scrollWidth>el.clientWidth+1)issues.push(el.id+' overflow');
      }
      return {count,issues};
    });
    assert.ok(check.count>1500,String(width));
    assert.deepEqual(check.issues,[],String(width));

    for(const [quarter,amounts] of [['q1',[72,34,100,22]],['q2',[88,48,110,28]]]){
      await p.locator('#matrix [data-choice='+quarter+']').evaluate(el=>el.click());
      await settled();
      const ratios=await p.locator('#matrix .ext-action').evaluateAll((points,values)=>points.map((g,i)=>{
        const c=g.querySelector('circle'),r=c.r.baseVal.value,letter=g.querySelector('text');
        const b=c.getBoundingClientRect(),t=letter.getBoundingClientRect();
        const centerX=b.x+b.width/2,centerY=b.y+b.height/2;
        if(Math.abs(t.x+t.width/2-centerX)>2||Math.abs(t.y+t.height/2-centerY)>3)return 0;
        return r*r/values[i];
      }),amounts);
      assert.equal(ratios.length,4);
      for(const n of ratios)assert.ok(Math.abs(n-2.95**2)<.001,quarter+' '+width+' '+n);
    }
    for(const direction of ['vertical','horizontal']){
      await p.locator('#tree [data-choice='+direction+']').evaluate(el=>el.click());
      await settled();
      const nodes=await p.locator('#tree [data-node]').evaluateAll((nodes,dir)=>{
        const bounds=nodes.map(g=>g.querySelector('rect').getBoundingClientRect());
        const issues=[];
        for(const [i,node] of nodes.entries()){
          const rect=bounds[i],amount=node.querySelector('.tree-value');
          for(const text of [node.querySelector('.tree-name'),amount]){
            const b=text.getBoundingClientRect();
            if(!b.width||b.left<rect.left-1||b.right>rect.right+1)issues.push(text.textContent);
            if(node.querySelector('circle')&&b.right>node.querySelector('circle').getBoundingClientRect().left)issues.push('icon');
          }
          if(i>4){
            const prev=bounds[i-1];
            const gap=dir==='horizontal'?rect.top-prev.bottom:rect.left-prev.right;
            if(gap<5)issues.push('siblings');
          }
        }
        return {amounts:nodes.map(g=>Number(g.querySelector('.tree-value').textContent)),issues};
      },direction);
      assert.deepEqual(nodes.amounts,[240,120,80,40,45,75,50,30,24,16]);
      assert.deepEqual(nodes.issues,[],direction+' '+width);
    }
    console.log(width,check.count,'labels');
  }
  await p.locator('[data-filter=structure]').click();
  await settled();
  const tops=await p.locator('.specimen:not([hidden]) .card-caption').evaluateAll(els=>els.map(el=>el.getBoundingClientRect().top));
  assert.equal(tops.length,2);
  assert.ok(Math.abs(tops[0]-tops[1])<=1,'matrix and tree');
  assert.deepEqual(errors,[]);
  console.log('legibility GREEN');
}finally{await browser.close()}
