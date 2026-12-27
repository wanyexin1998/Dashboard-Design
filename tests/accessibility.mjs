// Static axe checks complement the keyboard, touch and live announcement tests.
// They do not test screen-reader output or the interpretation of chart graphics.
import { chromium } from 'playwright';
import { createRequire } from 'node:module';
import { PAGE, url } from './lib.mjs';

const require = createRequire(import.meta.url);
const browser = await chromium.launch();
try {
  const p = await browser.newPage({reducedMotion:'reduce'});
  await p.goto(url(PAGE));
  await p.addScriptTag({path:require.resolve('axe-core/axe.min.js')});
  for (const width of [1320,390]) {
    await p.setViewportSize({width,height:900});
    for (const theme of ['dark','light']) {
      await p.click('[data-theme-choice="'+theme+'"]');
      await p.evaluate(async () => {
        await document.fonts.ready;
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      });
      const issues = await p.evaluate(async () => {
        const tags=['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa'];
        const result = await axe.run({runOnly:{type:'tag',values:tags}});
        return result.violations.map(v => ({
          rule:v.id, count:v.nodes.length,
          examples:v.nodes.slice(0,5).map(n=>[n.target,n.failureSummary])
        }));
      });
      console.log(width,theme,JSON.stringify(issues));
      if (issues.length) process.exitCode=1;
      // Temporary views introduce a labelled range picker. Check it open
      // on the card in both themes as well as the default read-only example.
      await p.click('#tab_dyn [data-k=add]');
      await p.selectOption('#tab_dyn [role=tabpanel]:visible select','south');
      const view=await p.evaluate(async()=>{
        const result=await axe.run('#tab_dyn',{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']}});
        return result.violations.map(v=>[v.id,v.nodes[0].target]);
      });
      console.log('view',width,theme,JSON.stringify(view));
      if(view.length)process.exitCode=1;
      await p.click('#tab_dyn .card-replay');
      if (width===390) {
        await p.click('#flt_range [data-k=trig]');
        const calendar = await p.evaluate(async () => {
          const result=await axe.run('#flt_range .fk-pop',{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa','wcag22aa']}});
          return result.violations.map(v=>[v.id,v.nodes[0].target]);
        });
        console.log('calendar',theme,JSON.stringify(calendar));
        if (calendar.length) process.exitCode=1;
        await p.keyboard.press('Escape');
      }
    }
  }

  // System high contrast replaces CSS backgrounds. Check what is actually
  // painted, including mismatched system and chart themes. Do not opt all
  // text or the control surfaces out of the user's system palette.
  for (const width of [1320,390]) {
    await p.setViewportSize({width,height:900});
    for (const colorScheme of ['light','dark']) {
      await p.emulateMedia({forcedColors:'active', colorScheme, reducedMotion:'reduce'});
      for (const theme of ['dark','light']) {
        await p.locator('[data-theme-choice="'+theme+'"]').evaluate(button=>button.click());
        const issues = await p.evaluate(() => {
          const warnings=[];
          const style=(selector,pseudo)=>getComputedStyle(document.querySelector(selector),pseudo);
          const lightness=s=>s.match(/[\d.]+/g).slice(0,3).reduce((sum,n,i)=>{
            const c=+n/255;
            return sum+[.2126,.7152,.0722][i]*(c<=.04045?c/12.92:((c+.055)/1.055)**2.4);
          },0);
          const contrast=(a,b)=>(Math.max(a,b)+.05)/(Math.min(a,b)+.05);
          const clear='rgba(0, 0, 0, 0)';
          if(!matchMedia('(forced-colors: active)').matches)warnings.push('inactive media');
          for(const selector of ['.specimen-shell','.card-title','.card-caption','.save-study']){
            if(style(selector).forcedColorAdjust==='none')warnings.push('lost system colors '+selector);
          }
          for(const selector of ['#rings .chart-svg','#heatmap .chart-svg','#kpi_ring .kpi-ring']){
            const bg=style(selector).backgroundColor;
            if(bg===clear)warnings.push('missing chart background '+selector);
            const labels=document.querySelector(selector).querySelectorAll('text');
            if(!labels.length)warnings.push('no labels '+selector);
            for(const label of labels){
              const fill=getComputedStyle(label).fill;
              if(contrast(lightness(bg),lightness(fill))<4.5)warnings.push('low contrast '+selector+' '+label.textContent);
            }
          }
          for(const [a,b] of [['.kpi-fill','.kpi-track'],['.fk-cols i:not(.base)','.fk-cols i.base'],['.fk-dot.good','.fk-dot.bad']]){
            if(style(a).backgroundColor===style(b).backgroundColor)warnings.push('lost distinction '+a);
          }
          const chips=[...document.querySelectorAll('.palette-row .swatch')].map(el=>getComputedStyle(el).backgroundColor);
          if(new Set(chips).size<12)warnings.push('color swatches collapsed');
          for(const icon of ['.save-study','.card-replay']){
            const ink=style(icon,'::before').backgroundColor;
            if(ink===clear||ink===style('.specimen-shell').backgroundColor)warnings.push('missing icon '+icon);
          }
          return warnings;
        });
        console.log('forced',width,colorScheme,theme,JSON.stringify(issues));
        if(issues.length)process.exitCode=1;
      }
    }
  }
} finally { await browser.close(); }
