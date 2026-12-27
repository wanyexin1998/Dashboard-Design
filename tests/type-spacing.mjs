// Increased spacing in desktop two-up cards must never remove the end
// of a number, period or label. Check the actual visible text boxes.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {PAGE,url} from './lib.mjs';

const b=await chromium.launch();
try{
  const p=await b.newPage({viewport:{width:1200,height:910},reducedMotion:'reduce'});
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.goto(url(PAGE));
  await p.evaluate(()=>document.fonts.ready);
  const bands=await p.evaluate(()=>{
    const test=(samples,limits,dir)=>samples.map(v=>KpiKit.band(v,limits,dir));
    return [test([.94999,.95,.97999,.98],[.95,.98],'up'),test([4,4.001,8,8.001],[4,8],'down')];
  });
  assert.deepEqual(bands,[['bad','warn','warn','good'],['good','warn','warn','bad']]);
  const card=p.locator('#kpi_status');
  for(const [key,tones] of [['week',['good','warn']],['last',['bad','bad']],['month',['warn','good']]]){
    await card.locator('[data-choice='+key+']').click();
    const rows=await card.locator('.kpi-card').evaluateAll(tiles=>tiles.map(el=>{
      const active=el.querySelectorAll('[data-band].active');
      const chip=el.querySelector('[data-k=chip]');
      if(active.length!==1||!active[0].textContent.includes(chip.textContent.trim().slice(-2)))return null;
      return active[0].dataset.band;
    }));
    assert.deepEqual(rows,tones);
  }
  for(const extra of [false,true]){
    if(extra)await p.addStyleTag({content:`
      body *:not(svg *){line-height:1.5!important;letter-spacing:.12em!important;word-spacing:.16em!important}
      p{margin-bottom:2em!important}
    `});
    for(const width of [320,370,371,390,701,901,1199,1200,1320,1536]){
      await p.setViewportSize({width,height:910});
      const result=await p.evaluate(async()=>{
        await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)));
        const clipped=[];
        const targets='.kpi-eyebrow,.kpi-period,.kpi-cmp-base,.kpi-readout [data-k=rv],.kpi-foot [data-band]';
        const fields=document.querySelectorAll(targets);
        const range=new Range();
        for(const el of fields){
          if(!el.offsetWidth)continue;
          range.selectNodeContents(el);
          const text=range.getBoundingClientRect();
          const parent=el.closest('.kpi-card,.kpi-cell,.kpi-trio>div')||el.parentElement;
          const bounds=parent.getBoundingClientRect();
          if(el.scrollWidth>el.clientWidth+1||text.right>bounds.right+2||text.left<bounds.left-2){
            clipped.push([el.closest('article')?.id,el.textContent]);
          }
        }
        const rows=new Map();
        for(const cell of document.querySelectorAll('.kpi-cell')){
          const row=cell.getBoundingClientRect().top;
          const top=cell.querySelector('.kpi-value').getBoundingClientRect().top;
          if(rows.has(row)&&Math.abs(rows.get(row)-top)>1)clipped.push(['kpi_grid','value alignment']);
          rows.set(row,top);
        }
        const nums=[...document.querySelectorAll('#kpi_status .kpi-value')].map(el=>el.getBoundingClientRect().top);
        return {clipped,fields:fields.length,offset:nums[1]-nums[0]};
      });
      assert.ok(result.fields>=20);
      assert.deepEqual(result.clipped,[],width+' spacing '+extra+' '+JSON.stringify(result.clipped));
      if(width>700)assert.ok(Math.abs(result.offset)<1,width+' status alignment');
    }
  }
  assert.deepEqual(errors,[]);
  console.log('type spacing GREEN');
}finally{await b.close()}
