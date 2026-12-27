// Keep the reference chapters below the fold until the inline demos are
// available. Theme changes must still reach all 51 cards synchronously.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {chromium} from 'playwright';
import {PAGE,url} from './lib.mjs';

const browser=await chromium.launch();
const errors=[];
try{
  const plain=await browser.newPage({javaScriptEnabled:false,viewport:{width:390,height:844}});
  await plain.goto(url(PAGE));
  assert.ok(await plain.locator('.offline-note').isVisible());
  assert.ok(await plain.locator('#demo-grid').isHidden());
  assert.ok(await plain.locator('#tokens').isVisible());
  assert.ok(await plain.locator('.copy-color').isHidden());
  assert.equal(await plain.locator('.static-palette li:visible').count(),4);
  await plain.close();
  const page=await browser.newPage({reducedMotion:'no-preference',viewport:{width:1320,height:900}});
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,120));});
  const shell=readFileSync(PAGE,'utf8').split('<script>/* Shared SVG')[0];
  assert.ok(!shell.includes('window.ChartDemos'));
  await page.setContent(shell+'</body></html>');
  for(const width of [1320,390]){
    await page.setViewportSize({width,height:900});
    assert.ok((await page.locator('#tokens').boundingBox()).y>=900);
  }
  await page.goto(url(PAGE)+'#!asof=0914');
  await page.evaluate(()=>document.fonts.ready);
  const check=async(theme,animate)=>page.evaluate(({theme,animate})=>{
    const cards=[...document.querySelectorAll('article.specimen')];
    const changed=cards.filter(el=>!el.hidden&&el.getBoundingClientRect().bottom>=0&&el.getBoundingClientRect().top<=innerHeight).map(el=>el.id);
    const target=document.querySelector('[data-theme-choice='+theme+']');
    target.click();
    const rootStyle=getComputedStyle(document.documentElement);
    const expected=rootStyle.getPropertyValue('--c-surface').trim();
    const issues=[];
    for(const card of cards){
      const shell=card.querySelector('.specimen-shell');
      const style=getComputedStyle(shell);
      if(style.getPropertyValue('--c-surface').trim()!==expected)issues.push('token '+card.id);
      const moving=style.transitionProperty.split(', ').includes('fill')&&style.transitionDuration.split(', ').some(x=>parseFloat(x)>0);
      if(moving!==(animate&&changed.includes(card.id)))issues.push('transition '+card.id);
    }
    return {issues,count:cards.length,pressed:target.getAttribute('aria-pressed'),theme:document.documentElement.dataset.chartTheme,visible:changed.length};
  },{theme,animate});
  for(const width of [390,1320]){
    await page.setViewportSize({width,height:900});
    await page.evaluate(()=>window.scrollTo(0,0));
    await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))));
    for(const [theme,animate] of [['light',true],['dark',true],['light',false],['dark',false]]){
      const toggle=page.locator('#reduce-motion');
      if(await toggle.isChecked()===animate)await toggle.click();
      const state=await check(theme,animate);
      assert.deepEqual(state.issues,[],width+' '+theme+' '+state.issues.join(', '));
      assert.equal(state.count,51);
      assert.equal(state.pressed,'true');
      assert.equal(state.theme,theme);
      assert.ok(state.visible>=1&&state.visible<6);
      assert.match(page.url(),/#!asof=0914/);
    }
  }
  await page.waitForFunction(()=>!document.documentElement.classList.contains('theme-switching'));
  assert.equal(await page.locator('.theme-active').count(),0);
  assert.deepEqual(errors,[]);
  console.log('theme window GREEN');
}finally{await browser.close()}
