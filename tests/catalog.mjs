// Collection and cross-component regressions. Run with node tests/catalog.mjs.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { url, PAGE } from './lib.mjs';

const browser = await chromium.launch();
const errors = [];
async function page(width, hash = '') {
  const p = await browser.newPage({viewport: {width, height: 900}, reducedMotion: 'reduce'});
  p.on('pageerror', e => errors.push(e.message));
  await p.goto(url(PAGE) + hash);
  await p.waitForSelector('.specimen:last-child .chart-host.has-inspector');
  return p;
}
try {
  const p = await page(1320, '#!asof=0914');
  assert.equal(await p.locator('.card-error').count(), 0);
  assert.equal(await p.locator('article .save-study').count(), 51);
  assert.equal(await p.locator('article .chart-host > [role=status]').count(), 51);
  const theme=await p.getAttribute('html','data-chart-theme');
  const swatches=p.locator('.palettes .swatch');
  assert.equal(await swatches.count(),18);
  assert.ok(await swatches.evaluateAll(nodes=>nodes.every(el=>
    /^#[A-F0-9]{6}$/.test(el.dataset.hex)&&getComputedStyle(el).getPropertyValue(el.dataset.token).trim().toUpperCase()===el.dataset.hex)));
  await p.click('.palette-row[data-chart-theme=dark] [data-token="--s-gold"]');
  assert.equal(await p.locator('.color-info code').innerText(),'#EAC34D');
  assert.equal(await p.getAttribute('html','data-chart-theme'),theme);
  await p.evaluate(()=>Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async text=>{window.__copy=text;}}}));
  await p.click('.copy-color');
  assert.equal(await p.evaluate(()=>window.__copy),'#EAC34D');
  await p.evaluate(()=>Object.defineProperty(navigator,'clipboard',{value:null}));
  await p.click('.palette-row[data-chart-theme=light] [data-token="--s-gold"]');
  await p.click('.copy-color');
  assert.equal(await p.evaluate(()=>window.getSelection().toString()),'#D2AB17');
  assert.equal(await p.locator('.swatch[aria-pressed=true]').count(),1);
  const details={all:'tree',progress:'goal',time:'waterfall',share:'bubble'};
  for (const filter of await p.locator('.filter').all()) {
    await filter.click();
    const id=details[await filter.getAttribute('data-filter')];
    const visible=p.locator('.chart-detail:visible');
    assert.equal(await visible.count(),id?1:0);
    if(id){
      assert.ok(await p.locator('#'+id+' .chart-detail').isVisible());
      assert.equal(await visible.evaluate(el=>el.scrollWidth>el.clientWidth+1),false);
    }
    assert.equal(await p.locator('article:visible').count(), Number(await filter.locator('small').innerText()));
  }
  await p.keyboard.press('Control+k');
  const input = p.locator('#catalog input');
  await input.fill('图表');
  assert.deepEqual(await p.locator('.catalog-list b').allTextContents(),[
    ...Array.from({length:15},(_,i)=>String(i+1).padStart(2,'0')),'P02','P03','F09'
  ]);
  await input.fill('KPI');
  assert.equal(await p.locator('.catalog-list button').count(),14);
  await input.fill('图表 拖动');
  assert.ok(await p.locator('.catalog-list button').count());
  assert.equal(await p.locator('#catalog form button').evaluate(el=>el.clientHeight<48),true);
  await input.press('Escape');
  assert.ok(await p.locator('#catalog').isHidden());
  await p.click('.index-open');
  await p.mouse.click(10,10);
  assert.ok(await p.locator('#catalog').isHidden());
  assert.ok(await p.locator('.index-open:focus').count());
  await p.keyboard.press('Control+k');
  await input.fill('ＨＥＡＴＭＡＰ');
  assert.equal(await p.locator('.catalog-list button').count(), 1);
  await input.press('Enter');
  assert.equal(await p.evaluate(() => document.activeElement.id), 'title-heatmap');
  assert.match(p.url(), /#!asof=0914/);
  await p.click('#heatmap .save-study');
  await p.reload();
  await p.click('.index-open');
  await p.click('.catalog-head button');
  assert.equal(await p.locator('.catalog-list button').count(), 1);
  await input.fill('unknown');
  assert.equal(await p.locator('.catalog-list button').count(), 0);
  await input.fill('02');
  await input.press('ArrowDown');
  await p.keyboard.press('Enter');
  await p.click('#heatmap .save-study');
  await p.click('#gauge [data-score="92"]');
  assert.match(await p.locator('#gauge [role=status]').innerText(), /92/);
  await p.click('#bars [data-range=month]');
  await p.locator('#bars .bbar[tabindex="0"]').focus();
  await p.keyboard.press('End');
  assert.match(await p.locator('#bars .bbar:focus').getAttribute('aria-label'),/9\/28/);
  await p.keyboard.press('ArrowLeft');
  assert.equal(await p.locator('#bars .bbar[tabindex="0"]').count(),1);
  await p.click('#range [data-range=week]');
  assert.equal(await p.locator('.range-metric').innerText(), '7.5');
  await p.click('#range [data-range=year]');
  await p.locator('.range-svg').focus();
  await p.keyboard.press('End');
  await p.click('#range [data-range=week]');
  await p.locator('.range-svg').focus();
  assert.match(await p.locator('#range [role=status]').innerText(), /9 月 14 日/);

  const assistant=p.locator('#matrix .ext-action').nth(1);
  await assistant.click();
  await p.click('#matrix [data-choice=q2]');
  assert.equal(await assistant.getAttribute('aria-pressed'),'true');
  assert.match(await p.locator('#matrix .ext-note').innerText(),/明星.*Q1/);
  await assistant.focus();
  assert.match(await p.locator('#matrix .metric-dock').textContent(),/Q1 问题 → Q2 明星/);
  await p.keyboard.press('Escape');
  await p.locator('#waterfall .ext-action').last().focus();
  assert.match(await p.locator('#waterfall .metric-dock').textContent(),/实际 − 预算−26 万元/);
  await p.locator('#tree [data-node="5"]').click();
  assert.equal(await p.locator('#tree path[stroke-width="2.4"]').count(),2);
  assert.match(await p.locator('#tree .chart-detail tbody .marked').innerText(),/团队版.*62\.5%.*31\.3%/s);
  await p.click('[data-filter=progress]');
  const goal=p.locator('#goal .goal-control');
  await goal.focus();
  await goal.press('Home');
  assert.match(await p.locator('#goal .chart-detail p').innerText(),/7 天达到每日 2,000 步/);
  const grip=await goal.locator('rect').last().boundingBox();
  const x=grip.x+grip.width*.4,y=grip.y+grip.height*.25;
  await p.mouse.move(x,y);
  await p.mouse.down();
  assert.equal(await goal.getAttribute('aria-valuenow'),'2000','grabbing the edge must preserve the target');
  await p.mouse.move(x,y-30,{steps:4});
  await p.mouse.up();
  assert.ok(Number(await goal.getAttribute('aria-valuenow'))>2000);
  await p.click('[data-filter=time]');
  await p.click('#waterfall [data-choice=plan]');
  assert.equal(await p.locator('#waterfall .chart-detail thead .marked').innerText(),'预算');
  await p.click('[data-filter=share]');
  await p.locator('#bubble .demo-c-target').first().click();
  assert.match(await p.locator('#bubble .chart-detail .marked').innerText(),/步行/);
  await p.click('[data-filter=all]');

  for (const [id,child] of [['tbl_group','member'],['tbl_expand','child']]) {
    const table=p.locator('#'+id+' table');
    const button=table.locator('.tb-exp').first();
    await button.focus();
    await p.keyboard.press('ArrowDown');
    assert.equal(await table.locator('tr.'+child+':focus').count(), 1);
    await p.keyboard.press('ArrowLeft');
    await p.keyboard.press('ArrowLeft');
    assert.equal(await button.getAttribute('aria-expanded'), 'false');
    await p.keyboard.press('ArrowDown');
    assert.equal(await table.locator('.tb-exp:focus').count(), 1);
    await p.keyboard.press('Home');
    await p.keyboard.press('ArrowRight');
    assert.equal(await button.getAttribute('aria-expanded'), 'true');
    await p.keyboard.press('End');
    assert.equal(await table.locator('tbody [tabindex="0"]').count(), 1);
  }
  await p.click('#tbl_compare [data-choice=error]');
  await p.click('#tbl_compare [data-k=retry]');
  await p.click('#tbl_compare [data-choice=empty]');
  await p.waitForTimeout(1050); // An old retry must not overwrite a new state after 900ms.
  assert.equal(await p.locator('#tbl_compare .tb-stack').getAttribute('data-state'), 'empty');
  await p.close();

  const phone=await page(390);
  await phone.click('.menu-open');
  assert.ok(await phone.locator('.nav').isVisible());
  await phone.keyboard.press('Escape');
  assert.ok(await phone.locator('.menu-open:focus').count());
  await phone.click('.index-open');
  await phone.locator('#catalog input').fill('B07');
  await phone.locator('#catalog input').press('Enter');
  assert.ok(await phone.locator('#tbl_compare h2:focus').count());
  for (const width of [360,390,430,700,701,800,850,851,900,901,960,961,1024,1100,1101,1199,1200,1320,1600,320]) {
    await phone.setViewportSize({width,height:900});
    const result = await phone.evaluate(async () => {
      await document.fonts.ready;
      await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
      return {
        width:document.documentElement.scrollWidth,
        detached:[...document.querySelectorAll('.tb-option .ftt-lab, #tbl_cross .ftt-bar .ftt-lab')].filter(label=>{
          const first=label.getBoundingClientRect(),control=label.nextElementSibling.getBoundingClientRect();
          return first.right>control.left||first.bottom<=control.top||first.top>=control.bottom;
        }).map(el=>el.textContent),
        clipped:[...document.querySelectorAll('.card-top, .toolbar, .topbar-inner, .chart-host, .ftt-bar, .ftt-heading, .ftt-scope, #kpi_ring .kpi-head')].filter(el=>el.scrollWidth>el.clientWidth+1).map(el=>el.id||el.className)
      };
    });
    assert.deepEqual(result,{width,detached:[],clipped:[]},'width '+width+' '+JSON.stringify(result));
  }
  // A resize from desktop must not apply the fixed-viewBox label scaler to fluid charts.
  await phone.waitForFunction(()=>[...document.querySelectorAll('.kpi-tab-chart,.kpi-hero-chart')].every(
    svg=>Math.abs(svg.viewBox.baseVal.width-svg.getBoundingClientRect().width)<=1));
  const sizes=await phone.locator('.kpi-tab-chart text').evaluateAll(nodes=>nodes.map(el=>parseFloat(getComputedStyle(el).fontSize)));
  assert.ok(sizes.length>0&&sizes.every(size=>size>=9&&size<=12),JSON.stringify(sizes));
  const tiny=await phone.locator('article:not(.kpi-spec,.ftt-spec) .chart-host svg text').evaluateAll(labels=>labels.filter(text=>{
    if(!text.getClientRects().length||!text.textContent||!Number(getComputedStyle(text).opacity))return false;
    const font=parseFloat(getComputedStyle(text).fontSize);
    return font*Math.abs(text.getScreenCTM().a)<9.9;
  }).map(text=>text.closest('article').id+' '+text.textContent));
  assert.deepEqual(tiny,[]);
  const slider=phone.locator('#goal .goal-control');
  await slider.press('End');
  const geometry=await slider.evaluate(el=>{
    const box=node=>node.getBoundingClientRect();
    const label=box(el.querySelector('text')),grip=box(el.querySelectorAll('rect')[1]);
    const bars=[...el.closest('svg').querySelectorAll('g:not(.goal-control) > rect')];
    return {fits:label.left>grip.left&&label.right<box(el.querySelector('circle')).left,
      visibleBars:bars.filter(bar=>box(bar).right<=grip.left).length};
  });
  assert.deepEqual(geometry,{fits:true,visibleBars:7});
  assert.equal(await slider.getAttribute('aria-valuenow'),'10000');
  assert.deepEqual(errors, []);
  console.log('catalog GREEN');
} finally { await browser.close(); }
