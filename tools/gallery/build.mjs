// Generate the offline visual index from the real cards, their live captions
// and the same review notes used by maintainers. No external assets or server
// are needed to open the resulting directory.
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';
import { ROOT, PAGE, url } from '../../tests/lib.mjs';

const dest = path.join(ROOT, 'dist', 'chart-studies-gallery');
const template = readFileSync(new URL('template.html', import.meta.url), 'utf8');
const notes = new Map();
for (const line of readFileSync(path.join(ROOT, 'docs', 'studies-02.md'), 'utf8').split(/\r?\n/)) {
  const match = line.match(/^\|\s*([A-Z]?\d{2} [^|]+?)\s*\|\s*([^|]+?)\s*\|$/);
  if (match) notes.set(match[1], match[2]);
}
const devices = {desktop:1320, mobile:390};
const scale = 1.5;
const errors = [];
const browser = await chromium.launch();
let cards, groups, logo;

try {
  for (const [device, width] of Object.entries(devices)) {
    const page = await browser.newPage({
      viewport:{width, height:1100}, deviceScaleFactor:scale, hasTouch:width<700,
      reducedMotion:'reduce'
    });
    page.on('pageerror', err => errors.push(err.message));
    page.on('console', msg => { if (msg.type()==='error') errors.push(msg.text()); });
    await page.goto(url(PAGE));
    await page.waitForSelector('.specimen:last-child .chart-host.has-inspector');
    const catalog = await page.evaluate(async () => {
      await document.fonts.ready;
      // Let the sticky header scroll away before capturing an individual card.
      document.querySelector('header').style.position='relative';
      document.documentElement.style.scrollBehavior='auto';
      const label = el => [...el.childNodes].filter(n => n.nodeType===Node.TEXT_NODE)
        .map(n => n.textContent).join('').trim();
      const groups = Object.fromEntries([...document.querySelectorAll('.filter[data-filter]')]
        .map(button => [button.dataset.filter, label(button)]));
      const entries = [...document.querySelectorAll('article.specimen')].map(card => ({
        n:card.querySelector('.card-title small').textContent,
        title:label(card.querySelector('.card-title')),
        group:card.dataset.group, id:card.id,
        subtitle:card.querySelector('.card-caption p').textContent
      }));
      return {groups, entries, logo:document.querySelector('.brand svg').outerHTML};
    });
    if (!cards) {
      ({groups, logo} = catalog);
      cards = catalog.entries.map(c => {
        assert.match(c.id, /^[a-z][a-z0-9_]*$/);
        assert.match(c.n, /^[A-Z]?\d{2}$/);
        const note = notes.get(c.n+' '+c.title);
        assert.ok(note && groups[c.group], '缺少分组或验收说明 '+c.n+' '+c.title);
        return {...c, note, file:c.n+'-'+c.id+'.png', size:{}};
      });
      assert.equal(cards.length, notes.size);
      assert.equal(new Set(cards.map(c=>c.n)).size, cards.length);
    } else {
      assert.deepEqual(catalog.entries.map(c=>c.id), cards.map(c=>c.id));
    }
    for (const theme of ['dark','light']) {
      const dir = device+'/'+theme;
      mkdirSync(path.join(dest, dir), {recursive:true});
      await page.locator('[data-theme-choice='+theme+']').evaluate(btn=>btn.click());
      await page.mouse.move(1,1);
      for (const card of cards) {
        const element = page.locator('article#'+card.id);
        const valid = await element.evaluate(async node => {
          node.scrollIntoView({block:'start', behavior:'instant'});
          await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)));
          return node.scrollWidth<=node.clientWidth+1 && !node.querySelector('.card-error')
            && !/NaN|undefined|Infinity/.test(node.innerText);
        });
        assert.ok(valid, dir+' '+card.n+' 渲染异常');
        const png = await element.screenshot({
          path:path.join(dest,dir,card.file), animations:'disabled', type:'png'
        });
        // The first two PNG IHDR fields are the pixel width and height.
        card.size[dir] = [png.readUInt32BE(16), png.readUInt32BE(20)];
      }
      console.log('✓',dir,width+'px',cards.length,'张');
    }
    await page.close();
  }
  assert.deepEqual(errors, []);
  const json = JSON.stringify({cards,groups,devices,scale}).replaceAll('<','\\u003c');
  const html = template.replace('__LOGO__',()=>logo).replace('__DATA__',()=>json);
  writeFileSync(path.join(dest,'index.html'),html);
  console.log('✓ dist/chart-studies-gallery/index.html');
} finally {
  await browser.close();
}
