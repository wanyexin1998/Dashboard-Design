// A reader may know an example by its subject, its gesture or its exact ID.
// Exercise those paths with a keyboard and a touch-sized viewport.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { PAGE, url } from './lib.mjs';

const browser=await chromium.launch();
const errors=[];
try{
  for(const [width,height] of [[1320,900],[390,844],[320,568],[812,375]]){
    const p=await browser.newPage({viewport:{width,height},hasTouch:width<900,reducedMotion:'reduce'});
    p.setDefaultTimeout(5000);
    p.on('pageerror',e=>errors.push(e.message));
    p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,120));});
    await p.goto(url(PAGE)+'#!asof=0914');
    await p.evaluate(()=>document.fonts.ready);
    const box=p.locator('#catalog'),input=box.locator('input');
    const filter=box.locator('.catalog-head button'),reset=box.locator('.catalog-empty button');
    const list=box.locator('.catalog-list'),codes=list.locator('b');
    const search=async q=>{await input.fill(q);return codes.allTextContents();};
    const top=async()=>Math.round((await input.boundingBox()).y);
    await p.keyboard.press('Control+k');
    const initial=await top();
    assert.equal(await codes.count(),51);
    const dimensions=async()=>assert.deepEqual(await box.evaluate(el=>{
      const bad=[];
      const rect=el.getBoundingClientRect();
      if(rect.left<0||rect.right>innerWidth||rect.top<0||rect.bottom>innerHeight)bad.push('bounds');
      for(const item of [el,...el.querySelectorAll('form,.catalog-head,.catalog-list,.catalog-list button,.catalog-copy,.catalog-empty')]){
        if(item.clientWidth&&item.scrollWidth>item.clientWidth+1)bad.push(item.className+' '+item.textContent.slice(0,32));
      }
      return bad;
    }),[],width+'×'+height);
    await dimensions();
    if(width===1320){
      const ids=await p.locator('.card-title small').allTextContents();
      assert.equal(ids.length,51);
      for(const id of ids){
        assert.deepEqual(await search(id),[id]);
        assert.ok((await list.locator('.catalog-copy>span+span').textContent()).length>3,id);
      }
      assert.deepEqual(await search('图表 拖动'),['05','07']);
      assert.ok(await list.locator('mark').count()>=4);
      assert.deepEqual(await search('ｂ７'),['B07']);
      assert.deepEqual(await search('k4'),['K04']);
      // An unfinished Chinese input sequence cannot trigger a jump.
      await input.evaluate(el=>{
        el.dispatchEvent(new CompositionEvent('compositionstart',{bubbles:true}));
        el.value='z';
        el.dispatchEvent(new InputEvent('input',{isComposing:true,bubbles:true}));
        el.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',isComposing:true,bubbles:true}));
      });
      assert.deepEqual(await codes.allTextContents(),['K04']);
      await input.evaluate(el=>{
        el.value='访客';
        el.dispatchEvent(new CompositionEvent('compositionend',{bubbles:true}));
      });
      assert.deepEqual(await codes.allTextContents(),['P07']);
    }
    for(const [q,code] of [['毛利率','12'],['跨页勾选','B01'],['交付及时率','K06'],['转化漏斗','P07'],['增长率','14'],['退款率','P03'],['ＨＥＡＴＭＡＰ','02']]){
      assert.ok((await search(q)).includes(code),q);
      assert.ok(await list.locator('mark:visible').count(),q);
      assert.equal(await top(),initial);
    }
    await dimensions();
    await input.press('ArrowUp');
    assert.ok(await list.locator('button:focus').count());
    await p.keyboard.press('Control+k');
    assert.ok(await box.locator('input:focus').count());
    assert.deepEqual(await search('<mark> & * ( ['),[]);
    assert.equal(await box.locator('mark').count(),0);
    await reset.click();
    assert.equal(await codes.count(),51);
    assert.equal(await input.inputValue(),'');
    await filter.click();
    assert.equal(await box.locator('.catalog-empty strong').textContent(),'还没有收藏');
    await dimensions();
    await reset.click();
    assert.equal(await filter.getAttribute('aria-pressed'),'false');
    await input.press('ArrowUp');
    assert.equal(await list.locator('button:focus b').textContent(),'B07');
    await p.keyboard.press('ArrowDown');
    assert.equal(await list.evaluate(el=>el.scrollTop),0);
    await search('毛利率');
    await input.press('Enter');
    assert.equal(await p.evaluate(()=>document.activeElement.id),'title-combo');
    assert.match(p.url(),/#!asof=0914/);
    await p.locator('#combo .save-study').click();
    await p.keyboard.press('Control+k');
    await filter.click();
    assert.deepEqual(await codes.allTextContents(),['12']);
    assert.equal(await list.locator('.catalog-pin:visible').count(),1);
    await search('转化漏斗');
    assert.equal(await reset.textContent(),'查看全部匹配项');
    await reset.click();
    assert.equal(await input.inputValue(),'转化漏斗');
    assert.deepEqual(await codes.allTextContents(),['P07']);
    await input.press('ArrowDown');
    await p.keyboard.press('Enter');
    assert.equal(await p.evaluate(()=>document.activeElement.id),'title-kpi_chain');
    await p.close();
  }
  assert.deepEqual(errors,[]);
  console.log('find study GREEN');
}finally{await browser.close();}
