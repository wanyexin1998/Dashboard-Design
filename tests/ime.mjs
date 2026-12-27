// Check composition boundaries and the part of the page left above a
// software keyboard. Both viewport behaviours are simulated in Chromium.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {PAGE,url} from './lib.mjs';

const browser=await chromium.launch(),errors=[];
try{
  for(const [width,height,visible,offset,layout] of [
    [320,568,278,0,false],[390,844,440,93,false],
    [812,375,205,0,false],[812,375,205,0,true]
  ]){
    const label=width+'×'+height+' '+(layout?'layout':'visual');
    const p=await browser.newPage({viewport:{width,height},isMobile:true,hasTouch:true,reducedMotion:'reduce'});
    p.setDefaultTimeout(6000);
    p.on('pageerror',e=>errors.push(e.message));
    await p.goto(url(PAGE));
    const frame=()=>p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))));
    await p.evaluate(()=>document.fonts.ready);
    assert.equal(await p.locator('#flt_range [data-k=cmp-tag] .t b').textContent(),'上月同期');
    async function keyboard(open){
      const h=open?visible:height,top=open?offset:0;
      if(layout)await p.setViewportSize({width,height:h});
      else await p.evaluate(([height,offsetTop])=>{
        for(const [key,value] of Object.entries({height,offsetTop,scale:1})){
          Object.defineProperty(visualViewport,key,{value,configurable:true});
        }
        visualViewport.dispatchEvent(new Event('resize'));
      },[h,top]);
      await frame();
    }
    async function check(panel,selectors){
      await frame();
      const issues=await panel.evaluate((root,{y,end,selectors})=>{
        const issues=[];
        if(root.scrollHeight>root.clientHeight+1||root.scrollWidth>root.clientWidth+1)issues.push('overflow');
        for(const q of selectors){
          const el=root.querySelector(q);
          if(!el){issues.push('missing '+q);continue;}
          const r=el.getBoundingClientRect();
          if(!r.height||r.top<y-1||r.bottom>end+1||r.left<0||r.right>innerWidth+1)issues.push('outside '+q);
          const front=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
          if(!el.contains(front))issues.push('covered '+q);
        }
        return issues;
      },{y:offset,end:offset+visible,selectors});
      assert.deepEqual(issues,[],label);
    }
    const catalog=p.locator('#catalog'),query=catalog.locator('input');
    await p.locator('.index-open').tap();
    await keyboard(true);
    await query.fill('指标');
    const captions=await catalog.locator('.catalog-copy>span+span').allTextContents();
    assert.ok(new Set(captions).size>5,'group search must show distinct uses');
    await check(catalog,['input','.catalog-list button','.catalog-head button']);
    await query.fill('没有这个组件');
    await check(catalog,['input','.catalog-empty button']);
    await catalog.locator('.catalog-empty button').tap();
    assert.equal(await query.inputValue(),'');
    await keyboard(false);
    await query.press('Escape');
    assert.equal(await catalog.isVisible(),false);

    for(const id of ['flt_multi','flt_link']){
      const root=p.locator('#'+id),trigger=root.locator('.fk-field').first();
      const panel=root.locator('.fk-pop-list'),input=panel.locator('input');
      const controls=['input','.fk-all','[data-k=clear]','[data-k=done]'];
      const active=()=>input.getAttribute('aria-activedescendant');
      const count=()=>panel.locator('[data-k=count]').textContent();
      await trigger.tap();
      await keyboard(true);
      assert.ok(await input.evaluate(el=>parseFloat(getComputedStyle(el).fontSize)>=16));
      await check(panel,[...controls,'.fk-list .active']);
      const initial=await count(),first=await active();
      await input.evaluate(el=>{
        const key=(key,props)=>el.dispatchEvent(new KeyboardEvent('keydown',{bubbles:true,cancelable:true,key,...props}));
        key('Enter',{keyCode:229});
        key('ArrowDown',{isComposing:true});
        el.dispatchEvent(new CompositionEvent('compositionstart',{bubbles:true}));
        el.value='huazhong';
        el.dispatchEvent(new InputEvent('input',{isComposing:true,bubbles:true}));
        for(const k of ['Enter','ArrowDown','Escape'])key(k,{});
      });
      assert.equal(await panel.isVisible(),true);
      assert.equal(await active(),first);
      assert.equal(await count(),initial);
      assert.equal(await input.inputValue(),'huazhong');
      await input.evaluate(el=>{
        el.value='华中';
        el.dispatchEvent(new CompositionEvent('compositionend',{data:el.value,bubbles:true}));
      });
      assert.match(await active(),/-central$/);
      assert.equal(await count(),initial);
      await input.fill('无人');
      assert.equal(await active(),null);
      await check(panel,[...controls,'.fk-empty-row','.fk-erase']);
      await input.fill('华中');
      assert.match(await active(),/-central$/);
      const selected=()=>panel.locator('[data-id=central]').getAttribute('aria-selected');
      const before=await selected();
      await input.press('Enter');
      assert.notEqual(await selected(),before);
      const changed=await count();
      assert.notEqual(changed,initial);
      await panel.locator('.fk-erase').tap();
      assert.equal(await input.inputValue(),'');
      assert.ok(await input.evaluate(el=>document.activeElement===el));
      assert.equal(await count(),changed);
      await input.press('PageDown');
      await check(panel,[...controls,'.fk-list .active']);
      await input.press('PageUp');
      await check(panel,[...controls,'.fk-list .active']);
      await input.press('Control+a');
      assert.equal(await count(),'已选 6 / 6');
      await input.fill('北');
      await input.press('Escape');
      assert.equal(await input.inputValue(),'');
      assert.equal(await panel.isVisible(),true);
      await panel.locator('[data-k=done]').tap();
      assert.equal(await panel.isVisible(),false);
      await keyboard(false);
      assert.equal(await trigger.getAttribute('aria-expanded'),'false');
    }
    console.log(label,'ok');
    await p.close();
  }
  assert.deepEqual(errors,[]);
  console.log('ime GREEN');
}finally{
  await browser.close();
}
