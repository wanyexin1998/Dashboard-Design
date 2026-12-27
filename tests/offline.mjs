// A standalone document with an opaque origin cannot rely on storage or HTTP.
// Pass the artifact path as a second file to validate the embedded fragment too.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { chromium } from 'playwright';
import { PAGE } from './lib.mjs';

const files=process.argv.length>2?process.argv.slice(2):[PAGE];
const browser=await chromium.launch();
try{
  for(const file of files){
    const p=await browser.newPage({reducedMotion:'reduce'});
    const errors=[],requests=[];
    p.on('pageerror',e=>errors.push(e.message));
    await p.route('**/*',route=>{
      requests.push(route.request().url());
      return route.abort();
    });
    await p.setContent(readFileSync(file,'utf8'));
    assert.equal(await p.evaluate(()=>{
      try{return localStorage.length>=0;}catch{return false;}
    }),false,'The restricted host must not have persistent storage');
    assert.equal(await p.locator('.chart-host.has-inspector').count(),51);
    assert.equal(await p.locator('.card-error').count(),0);
    await p.click('#rings .save-study');
    await p.click('.index-open');
    await p.click('.catalog-head button');
    assert.equal(await p.locator('.catalog-list button').count(),1);
    await p.keyboard.press('Escape');
    await p.click('[data-theme-choice=light]');
    assert.equal(await p.getAttribute('html','data-chart-theme'),'light');
    assert.deepEqual(requests,[]);
    assert.deepEqual(errors,[]);
    console.log(file,'offline GREEN');
    await p.close();
  }
}finally{await browser.close();}
