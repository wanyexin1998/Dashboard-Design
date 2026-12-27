// Regressions that need a sequence of operations across controls or cards.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { PAGE, url } from './lib.mjs';

const browser=await chromium.launch();
const errors=[];
try {
  const page=await browser.newPage({viewport:{width:1320,height:900},reducedMotion:'reduce'});
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(url(PAGE));
  const value=page.locator('#kpi_value'), detail=page.locator('#tbl_detail');
  const cross=page.locator('#tbl_cross'), compare=page.locator('#tbl_compare');
  const choose=(card,key)=>card.locator('[data-choice="'+key+'"]').click();
  const asOf=async day=>{
    await page.click('#flt_panel td[data-k="2026-09-'+day+'"]');
    await page.click('#flt_panel [data-k=asof]');
    await page.waitForFunction(d=>document.querySelector('#asof-pill').textContent.includes('9/'+Number(d)),day);
  };
  const readMoney=async selector=>detail.locator(selector).evaluateAll(cells=>
    cells.reduce((total,cell)=>total+Math.round(Number(cell.innerText.replace(/,/g,''))*10),0));
  const linkedRevenue=()=>readMoney('[data-k=side-bars] .v');

  // Invalid data must not be visible or operable in loading, empty and error states.
  for(const state of ['empty','error','loading','ok','stale']){
    await choose(value,state);
    const valid=['ok','stale'].includes(state);
    const note=await value.locator('.kpi-foot').last().innerText();
    assert.equal(note.includes('复购'),valid);
    assert.equal(await value.locator('[data-layer=data][inert]').count(),valid?0:2);
    assert.equal(await value.locator('[data-k=avg]:visible').count(),state==='ok'?2:0);
  }
  await choose(value,'error');
  await value.locator('.kpi-retry').first().click();
  await choose(value,'empty');
  await page.waitForTimeout(1050);
  assert.equal(await value.locator('[data-state=empty]').count(),2);

  // Daily cross-filtering is a union of date/region pairs, not two independent filters.
  await choose(detail,'day');
  assert.ok(await detail.locator('[data-choice=drill]').isDisabled());
  await choose(detail,'filter');
  const rows=detail.locator('tbody tr');
  await rows.nth(0).click();
  assert.equal(await detail.locator('.fk-tag.dash').count(),1);
  assert.match(await detail.locator('.tb-ctx').innerText(),/9\/1.*华东/);
  assert.equal(await linkedRevenue(),await readMoney('tbody tr.is-on td.num:nth-child(3)'));
  await rows.nth(7).click();
  assert.equal(await detail.locator('.fk-tag.dash').count(),2);
  assert.equal(await linkedRevenue(),await readMoney('tbody tr.is-on td.num:nth-child(3)'));
  assert.equal(await detail.locator('tbody tr[tabindex="0"]').count(),1);
  await detail.locator('.tb-pages [aria-label="第 2 页"]').focus();
  await page.keyboard.press('Enter');
  assert.ok(await detail.locator('[aria-current=page]:focus').count());
  await rows.nth(18).click();
  assert.equal(await detail.locator('.fk-tag.dash').count(),3);
  await asOf('05');
  assert.equal(await detail.locator('.fk-tag.dash').count(),2);
  assert.equal(await detail.locator('tbody tr.is-on').count(),2);
  assert.equal(await linkedRevenue(),await readMoney('tbody tr.is-on td.num:nth-child(3)'));
  assert.equal(await rows.count(),30);
  assert.ok(await detail.locator('.tb-pager').isHidden());

  // The warning should be a real threshold, not a special case for the day dimension.
  await choose(cross,'day');
  assert.equal(await cross.locator('thead th').count(),7);
  assert.ok(await cross.locator('[data-k=banner]').isHidden());
  await cross.locator('tbody tr').first().focus();
  await page.keyboard.press('ArrowRight');
  assert.equal(await cross.locator('td.xhit:focus').count(),1);
  assert.match(await cross.locator('.metric-dock').textContent(),/华东 × 9\/1/);
  await page.keyboard.press('ArrowDown');
  assert.match(await cross.locator('.metric-dock').textContent(),/华南 × 9\/1/);
  await page.keyboard.press('End');
  assert.match(await cross.locator('.metric-dock').textContent(),/占本行100.0%/);
  await page.keyboard.press('Home');
  await page.keyboard.press('ArrowLeft');
  assert.equal(await cross.locator('tbody tr:focus').count(),1);
  await choose(cross,'week');
  await page.click('#asof-pill button');
  assert.equal(await page.locator('#asof-pill:focus').count(),1);
  await asOf('10');
  await choose(cross,'day');
  assert.equal(await cross.locator('thead th').count(),12);
  assert.ok(await cross.locator('[data-k=banner]').isHidden());
  await page.click('#asof-pill button');
  assert.ok(await cross.locator('[data-k=banner]').isVisible());
  assert.equal(await cross.locator('[data-k=banner] :focus').count(),0);
  assert.equal(await cross.locator('thead th').count(),6);
  await cross.locator('[data-k=wk]').click();
  await choose(cross,'day');
  assert.ok(await cross.locator('[data-k=banner]').isVisible());
  await cross.locator('[data-k=go]').click();
  assert.equal(await cross.locator('thead th').count(),24);
  assert.equal(await cross.locator('[data-choice=day]:focus').count(),1);

  // Keep selection, sorting and meaningful focus when the dataset is refreshed.
  await choose(detail,'select');
  assert.ok(await detail.locator('table.zebra').count());
  await rows.nth(0).click();
  await detail.locator('.tb-pages [aria-label="第 2 页"]').click();
  await rows.nth(1).click();
  assert.match(await detail.locator('.tb-ctx').innerText(),/已选 2 行/);
  await compare.locator('[data-col=diff]').click();
  await asOf('14');
  assert.equal(await compare.locator('[aria-sort=descending] [data-col=diff]').count(),1);
  assert.equal(await detail.locator('tbody input:checked').count(),1);
  await detail.locator('.tb-pages [aria-label="第 2 页"]').click();
  assert.equal(await detail.locator('tbody input:checked').count(),1);
  await detail.locator('[data-k=clr]').click();
  assert.ok(await detail.locator('[data-k=all]:focus').count());
  assert.equal(await detail.locator('tbody input:checked').count(),0);
  assert.match(await detail.locator('.tb-pager').innerText(),/第 2 /);
  await choose(compare,'empty');
  await compare.locator('[data-k=exits] button').click();
  assert.ok(await compare.locator('[data-choice=ok]:focus').count());
  await choose(compare,'stale');
  assert.match(await compare.locator('.tb-stale').innerText(),/9\/23 01:30/);
  assert.deepEqual(errors,[]);
  console.log('data states GREEN');
} finally {await browser.close();}
