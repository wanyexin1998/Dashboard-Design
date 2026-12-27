// One action can re-render many linked cards. Only the final result should reach a live region.
// Measure the browser's DOM writes here. This is not an assertion about a screen reader's speech.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { PAGE, url } from './lib.mjs';

const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1320, height: 940 }, reducedMotion: 'reduce' });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto(url(PAGE));
  await page.waitForSelector('#flt_panel');
  const reports = await page.evaluate(async () => {
    const $ = s => document.querySelector(s);
    const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
    const results = {};
    let records = [];
    const observer = new MutationObserver(changes => {
      // Multiple child mutations of one region in a single DOM update represent one message.
      const seen = new Set();
      for (const { target } of changes) {
        const el = target.nodeType === Node.TEXT_NODE ? target.parentElement : target;
        const region = el?.closest('[role=status],[aria-live]');
        if (!region?.isConnected || region.getAttribute('aria-live') === 'off' || region.closest('[hidden],[aria-hidden=true]')) continue;
        if (!region.textContent.trim() || seen.has(region)) continue;
        seen.add(region);
        records.push([region.closest('article')?.id || region.id, region.textContent.trim()]);
      }
    });
    async function check(name, run, delay = 160) {
      results[name] = records = [];
      run();
      await wait(delay);
    }
    await wait(200);
    observer.observe(document.body, { subtree: true, childList: true, characterData: true });
    const pick = () => $('#flt_panel td[data-k="2026-09-05"]').click();
    const apply = () => $('#flt_panel [data-k=asof]').click();
    const replay = () => $('#replay-all').click();
    await check('single', () => $('#flt_multi .card-replay').click());
    await check('replay', replay);
    await check('pick', pick);
    await check('apply', apply);
    await check('latest', () => $('#asof-pill button').click());
    await check('quick', () => $('#flt_quick [data-id=today]').click());
    await check('rapid', () => {
      $('#flt_quick [data-id=month]').click();
      $('#flt_quick [data-id=today]').click();
    });
    await check('nested', () => {
      pick();
      apply();
      replay();
    });
    // F10 defers its summary until 500ms after the last slider movement.
    await check('superseded', () => {
      const slider = $('#flt_result input[type=range]');
      slider.value = '10';
      slider.dispatchEvent(new Event('input', { bubbles: true }));
      $('#flt_result .card-replay').click();
    }, 650);
    observer.disconnect();
    return results;
  });

  const expectOne = (name, owner, match) => {
    const list = reports[name];
    assert.equal(list.length, 1, name + ' ' + JSON.stringify(list));
    assert.equal(list[0][0], owner, name);
    assert.match(list[0][1], match, name);
  };
  expectOne('single', 'flt_multi', /多选下拉已恢复初始状态/);
  expectOne('replay', 'page-status', /重播全部组件/);
  expectOne('pick', 'flt_panel', /9\/5，营收/);
  expectOne('apply', 'flt_panel', /截至日已设为 9\/5/);
  expectOne('latest', 'page-status', /联动数据截至 9\/22/);
  expectOne('quick', 'flt_quick', /9\/23 暂无数据/);
  expectOne('rapid', 'flt_quick', /9\/23 暂无数据/);
  expectOne('nested', 'page-status', /重播全部组件/);
  expectOne('superseded', 'flt_result', /结果条与空态已恢复初始状态/);
  assert.deepEqual(errors, []);
  console.log('announcements GREEN');
} finally {
  await browser.close();
}
