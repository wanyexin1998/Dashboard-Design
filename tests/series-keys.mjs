// Keyboard traversal of static charts, paired legends, grids and detail rows.
// The reading and the Tab stop must move together, including on SVG elements.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {PAGE,url} from './lib.mjs';

const browser=await chromium.launch();
try{
  const p=await browser.newPage({viewport:{width:1320,height:880},reducedMotion:'reduce'});
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.goto(url(PAGE));
  await p.evaluate(()=>document.fonts.ready);
  const $=sel=>p.locator(sel);
  for(const width of [1320,320]){
    await p.setViewportSize({width,height:880});
    const report=await p.evaluate(async()=>{
      const fail=[];
      let steps=0,groups=0;
      const press=(el,key)=>el.dispatchEvent(new KeyboardEvent('keydown',{key,bubbles:true,cancelable:true}));
      const settle=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
      await settle();
      for(const id of ['rings','goal','stacked','share','bubble','line','combo','waterfall','matrix',
        'kpi_strip','kpi_hero','kpi_grid','kpi_chain','kpi_ring']){
        const root=document.querySelector('#'+id+' .chart-host');
        const reading=innerWidth>700?document.querySelector('.metric-panel'):root.querySelector('.metric-dock');
        const targets=root.inspector.targets,marks=targets.map(d=>d.el);
        const pair=['rings','stacked','share'].includes(id);
        let sets=[marks];
        if(pair)sets=[marks.filter((_,i)=>!(i%2)),marks.filter((_,i)=>i%2)];
        if(id==='goal')sets=[marks.slice(0,-1)];
        if(id==='kpi_hero')sets=[marks.slice(0,5)];
        if(id==='kpi_ring')sets=[marks.slice(0,4),marks.slice(5,9)];
        for(const list of sets){
          const all=pair?marks:list;
          if(list.length<3||all.filter(el=>el.tabIndex===0).length!==1)fail.push([id,'entry']);
          groups++;
          list[0].scrollIntoView({block:'center',behavior:'instant'});await settle();
          list[0].focus();
          const check=i=>{
            const el=list[i];
            const selected=all.filter(x=>x.tabIndex===0);
            const actual=reading.querySelector('strong')?.textContent;
            const expected=targets.find(d=>d.el===el).read().title;
            if(document.activeElement!==el||selected.length!==1||selected[0]!==el||actual!==expected)
              fail.push([id,i,selected.length,actual,expected]);
            steps++;
          };
          check(0);
          for(let i=1;i<list.length;i++){press(list[i-1],'ArrowRight');check(i);}
          press(list.at(-1),'Home');check(0);
          press(list[0],'End');check(list.length-1);
          for(let i=list.length-2;i>=0;i--){press(list[i+1],'ArrowLeft');check(i);}
          if(id==='kpi_grid'||id==='kpi_strip'){
            const columns=innerWidth<=700?2:id==='kpi_grid'?3:6;
            if(list.length>columns){
              press(list[0],'ArrowDown');check(columns);
              press(list[columns],'ArrowUp');check(0);
            }
          }
          press(list[0],'Escape');
        }
      }
      return {groups,steps,fail:fail.slice(0,3)};
    });
    assert.equal(report.groups,18);
    assert.ok(report.steps>165);
    assert.deepEqual(report.fail,[],width+' '+JSON.stringify(report));
    // Check a real Tab in both directions through a paired group.
    const first=$('#stacked .demo-c-target').first();
    await first.focus();await p.keyboard.press('ArrowRight');
    const entered=await p.evaluate(()=>document.activeElement.getAttribute('aria-label'));
    await p.keyboard.press('Tab');
    assert.equal(await $('#stacked .demo-c-target:focus').count(),0);
    await p.keyboard.press('Shift+Tab');
    assert.equal(await p.evaluate(()=>document.activeElement.getAttribute('aria-label')),entered);
    await p.keyboard.press('Enter');
    assert.equal(await $('#stacked .demo-c-target[aria-pressed=true]').count(),2);
    await p.keyboard.press('Enter');
    assert.equal(await $('#stacked .demo-c-target[aria-pressed=true]').count(),0);
    // Tree traversal follows the drawn axes and skips hidden descendants.
    const tree=$('#tree'),node=i=>tree.locator(`[data-node="${i}"]`);
    for(const mode of ['horizontal','vertical']){
      const [ahead,back,prev,next]=mode==='horizontal'
        ?['ArrowRight','ArrowLeft','ArrowUp','ArrowDown']
        :['ArrowDown','ArrowUp','ArrowLeft','ArrowRight'];
      await tree.locator(`[data-choice="${mode}"]`).click();
      await node(0).focus();
      for(const [key,index] of [[ahead,1],[next,2],['Enter',2],[ahead,2],
        [prev,1],[ahead,4],[next,5],[next,8],[prev,5],[back,1],[back,0],
        ['End',9],[back,3],['Space',3],['End',5],[back,1],['Enter',1],['End',3],
        ['Enter',3],[prev,2],['Enter',2],[prev,1],['Enter',1],['Home',0],
        ['End',9],['Home',0],['Escape',0]]){
        await p.keyboard.press(key);
        const el=tree.locator('[data-node]:focus');
        assert.equal(await el.getAttribute('data-node'),String(index),mode+' '+key);
        assert.equal(await el.getAttribute('aria-hidden'),'false');
      }
    }
    console.log(width,report.groups,'groups',report.steps,'positions');
  }

  // Identically worded actions must announce the row or period they affect.
  const todos=$('#tab_badge [data-p=todo] [data-a=done]');
  const names=await todos.evaluateAll(btns=>btns.map(b=>b.getAttribute('aria-label')));
  assert.ok(names.length>=2&&names.every(s=>s?.startsWith('标记已处理，')));
  assert.equal(new Set(names).size,names.length);
  await todos.first().click();
  await p.waitForFunction(name=>document.querySelector('#tab_badge .chart-host > [role=status]').textContent.includes(name),names[0].split('，')[1]);
  assert.equal(await $('#tab_badge [data-a=done]:focus').count(),1);
  for(const name of ['全部渠道','全部客群']){
    assert.equal(await $('#flt_facet').getByRole('button',{name,exact:true}).count(),1);
  }
  for(const id of ['flt_applied','flt_panel']){
    const list=$('#'+id+' :is(.fk-step,.fk-wk)');
    assert.ok(await list.count()>1);
    assert.ok(await list.evaluateAll(els=>els.every(el=>el.getAttribute('aria-label')?.length>5)));
  }
  const compare=$('#tbl_compare');
  for(const period of ['本期','基期']){
    const sort=compare.getByRole('button',{name:new RegExp('^营收（'+period)});
    await sort.click();
    assert.equal(await sort.evaluate(el=>el.parentElement.getAttribute('aria-sort')),'descending');
    await p.waitForFunction(name=>document.querySelector('#tbl_compare .chart-host > [role=status]').textContent.includes(name),period);
  }
  const dyn=$('#tab_dyn');
  const closable=dyn.locator('[role=tab][aria-keyshortcuts=Delete]').first();
  const name=await closable.innerText();
  await closable.click();
  await dyn.getByRole('button',{name:'关闭此视图，'+name,exact:true}).click();
  assert.equal(await dyn.getByRole('tab',{name,exact:true}).count(),0);
  assert.equal(await dyn.locator('[role=tab]:focus').count(),1);
  assert.deepEqual(errors,[]);
  console.log('series keys GREEN');
}finally{await browser.close()}
