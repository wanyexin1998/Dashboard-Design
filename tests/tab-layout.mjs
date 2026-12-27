// Guard the tab indicator, deep links into a long strip and manual activation
// with more views than fit on the phone. None of these should scroll the page
// until the user navigates to the example.
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { PAGE, url } from './lib.mjs';

const browser=await chromium.launch();
try{
  const page=await browser.newPage({viewport:{width:320,height:844},hasTouch:true,isMobile:true,reducedMotion:'reduce'});
  page.setDefaultTimeout(6000);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,160));});
  const $=s=>page.locator(s);
  const settle=()=>page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))));
  const verify=async(expected,top=false)=>{
    await settle();
    const report=await page.evaluate(()=>{
      const active={},problems=[];
      for(const id of ['tab_line','tab_pill','tab_badge','tab_over','tab_vert','tab_dyn']){
        const card=document.getElementById(id);
        const tab=card.querySelector('[role=tab][aria-selected=true]');
        const row=tab.closest('[role=tablist]'),rail=row.closest('.tk-scroll')||row;
        const area=rail.getBoundingClientRect(),target=(tab.closest('.tk-item')||tab).getBoundingClientRect();
        active[id]=tab.dataset.id;
        if(target.left<area.left-1||target.right>area.right+1)problems.push([id,'partly visible']);
        const ink=row.querySelector('.tk-ink');
        if(!ink)continue;
        const line=ink.getBoundingClientRect(),item=tab.getBoundingClientRect();
        const axes=row.getAttribute('aria-orientation')==='vertical'?['top','height']:['left','width'];
        for(const axis of axes)if(Math.abs(line[axis]-item[axis])>1)problems.push([id,axis,line[axis],item[axis]]);
      }
      return {scroll:scrollY,active,problems};
    });
    assert.deepEqual(report.problems,[]);
    if(top)assert.equal(report.scroll,0,'restoring a tab moved the page');
    for(const [id,value] of Object.entries(expected))assert.equal(report.active[id],value,id);
  };
  const dynamic=$('#tab_dyn'),rail=dynamic.locator('[role=tablist]');
  await page.goto(url(PAGE));await page.evaluate(()=>document.fonts.ready);
  const last=await $('#tab_over [role=tab]').last().getAttribute('data-id');
  const initial={tab_line:'detail',tab_pill:'segment',tab_badge:'all',tab_over:last,tab_vert:'service',tab_dyn:'online'};
  const hash='#!t01=detail&t02=segment&t05=all&t06='+last+'&t07=service&t08=online';
  await page.goto(url(PAGE)+hash);
  await page.waitForFunction(value=>document.querySelector('#tab_over [aria-selected=true]').dataset.id===value,last);
  await verify(initial,true);
  await page.reload();
  for(const width of [320,390,700,701,901,1320,320]){
    await page.setViewportSize({width,height:844});
    await verify(initial,true);
    assert.ok(await rail.evaluate(el=>el.scrollWidth<=el.clientWidth+1),'default views should fit '+width);
  }
  await $('#replay-all').click();await settle();
  await verify({tab_badge:'todo',tab_dyn:'mine'});
  const todo=$('#tab_badge [data-p=todo] [data-a=done]');
  assert.equal(await todo.count(),5);
  // The list's gradient covers the last 36px while more items are below.
  // Tab must bring each action above that area, in both directions.
  await $('#tab_badge [data-id=todo][role=tab]').focus();
  for(const key of ['Tab','Shift+Tab']){
    let reached=0;
    for(let i=0;i<12;i++){
      await page.keyboard.press(key);await settle();
      const target=await page.evaluate(()=>{
        const el=document.activeElement,panel=el.closest('#tab_badge [data-p=todo]');
        if(!panel)return null;
        if(!el.matches('[data-a=done]'))return 'reading';
        const row=el.closest('.tk-alert').getBoundingClientRect(),r=panel.getBoundingClientRect();
        const more=panel.scrollHeight-panel.scrollTop-panel.clientHeight>2;
        const guard=more?parseFloat(getComputedStyle(panel).scrollPaddingBottom):0;
        return row.top>=r.top-1&&row.bottom<=r.bottom-guard+1;
      });
      if(target===null)break;
      if(target==='reading')continue;
      assert.ok(target,key+' focused action behind the fade');
      reached++;
    }
    assert.equal(reached,5,key);
  }
  for(let n=5;n>0;n--){
    await todo.first().click();
    assert.equal(await todo.count(),n-1);
    await verify({tab_badge:'todo'});
  }
  assert.equal(await $('#tab_badge [data-k=n-todo]').isVisible(),false);
  assert.equal(await $('#tab_badge [role=tab][data-id=todo]:focus').count(),1);

  const add=dynamic.locator('[data-k=add]');
  for(let i=4;i<=6;i++){
    await add.tap();
    assert.equal(await rail.locator('[role=tab]').count(),i);
    await verify({});
    assert.equal(await rail.locator('.tk-item.on .tk-x').isVisible(),true);
  }
  assert.ok(await add.isDisabled());
  assert.match(await add.innerText(),/6\s*\/\s*6/);
  const end=await rail.locator('[aria-selected=true]').getAttribute('data-id');
  await rail.locator('[aria-selected=true]').press('Home');
  await settle();
  assert.equal(await rail.locator('[role=tab]:focus').getAttribute('data-id'),'mine');
  assert.equal(await rail.locator('[aria-selected=true]').getAttribute('data-id'),end);
  await page.keyboard.press('Enter');await verify({tab_dyn:'mine'});
  // Pan until the label of the second item is fully clipped but its close
  // control would otherwise be tappable at the left edge.
  await rail.evaluate(list=>{list.scrollLeft=list.children[1].querySelector('.tk-x').offsetLeft+list.children[1].offsetLeft;});
  const east=rail.locator('[data-v=east] .tk-x');
  await east.waitFor({state:'hidden'});
  await rail.locator('[data-id=mine]').press('End');
  await page.keyboard.press('Enter');await verify({tab_dyn:end});
  await rail.locator('.tk-item.on .tk-x').tap();
  assert.equal(await rail.locator('[role=tab]').count(),5);
  assert.equal(await rail.locator('[role=tab]:focus[aria-selected=true]').count(),1);
  assert.ok(await add.isEnabled());

  const busy=await dynamic.evaluate(card=>{
    document.querySelector('#reduce-motion').click();
    const [first,second,third]=card.querySelectorAll('[role=tab]');
    first.click();second.click();third.click();
    return [...card.querySelectorAll('[aria-busy=true]')].map(el=>el.closest('[role=tabpanel]').dataset.p);
  });
  assert.deepEqual(busy,['online']);
  await dynamic.locator('[aria-busy=true]').waitFor({state:'detached'});
  assert.equal(await dynamic.locator('.tk-skel').count(),0);
  await verify({tab_dyn:'online'});
  // In-page history can restore a query before its controls are visible.
  // An entrance observer must never replay the controls over that state.
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.goto('about:blank');
  await page.goto(url(PAGE));await page.evaluate(()=>document.fonts.ready);await settle();
  assert.equal(await $('#reduce-motion').isChecked(),false);
  const link='#!asof=0905&f01=d7&f03=online&t01=detail&t02=segment&t05=watch&t06='+last+'&t07=service&t08=online';
  await page.evaluate(link=>{location.hash=link;},link);
  await page.waitForFunction(()=>document.querySelector('#asof-pill b').textContent==='9/5');
  for(const id of ['flt_quick','flt_single','flt_panel','tab_line','tab_badge','tab_over','tab_vert','tab_dyn']){
    await $('#'+id).evaluate(card=>card.scrollIntoView({block:'center',behavior:'instant'}));
    await settle();
    assert.equal(await page.evaluate(()=>location.hash),link,'changed on entering '+id);
  }
  assert.equal(await $('#flt_quick .fk-chip[aria-checked=true]').getAttribute('data-id'),'d7');
  assert.ok((await $('#flt_single [role=option][aria-selected=true]').getAttribute('id')).endsWith('-online'));
  assert.equal(await $('#asof-pill b').textContent(),'9/5');
  await page.evaluate(()=>document.querySelector('#reduce-motion').click());
  await verify({...initial,tab_badge:'watch'});
  assert.deepEqual(errors,[]);
  console.log('tab layout GREEN');
}finally{await browser.close()}
