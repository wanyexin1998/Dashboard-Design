// Stutter loop for 读数浮层: sweep the mouse steadily across each chart (one step per frame) and check, after every step,
// that a visible panel sits where position() would put it for the current pointer.
//   frozen = panel visible but left/top not at the expected spot for this pointer (it stopped following)
//   blink  = panel visible → hidden → visible again during one continuous sweep
// Usage: node stutter.mjs [file] [ids,comma] [stepPx]
import { chromium } from 'playwright';
import { PAGE, url } from '../lib.mjs';
import { readingTarget } from './target.mjs';
const FILE=process.argv[2]||PAGE,ONLY=(process.argv[3]||'').split(',').filter(Boolean),STEP=+(process.argv[4]||6);
const b=await chromium.launch();const p=await b.newPage({viewport:{width:1320,height:900}});p.setDefaultTimeout(5000);
const perr=[];p.on('pageerror',e=>perr.push(e.message));
await p.goto(url(FILE));await p.waitForTimeout(700);
await p.addStyleTag({content:'html,body{scroll-behavior:auto!important}'});
let ids=await p.evaluate(()=>[...document.querySelectorAll('.specimen')].map(a=>a.id));if(ONLY.length)ids=ids.filter(i=>ONLY.includes(i));
// sample after the next frame: where is the panel, where should it be
const sample=(x,y)=>p.evaluate(([x,y])=>new Promise(res=>requestAnimationFrame(()=>{
  const f=document.querySelector('.metric-panel');if(!f||f.hidden)return res({vis:false});
  const owner=document.querySelector('.has-inspector.metric-inspecting');if(!owner)return res({vis:true,odd:'no owner'});
  const b=owner.closest('.specimen-shell').getBoundingClientRect(),tb=(document.querySelector('.topbar')?.getBoundingClientRect().bottom||0)+8;
  const w=f.offsetWidth,h=f.offsetHeight,fr=f.getBoundingClientRect();
  const left=Math.max(8,b.left+8),right=Math.min(innerWidth-8,b.right-8),top=Math.max(tb,b.top+8),bottom=Math.min(innerHeight-8,b.bottom-8);
  let ex=x+14,ey=y-h-14;if(ex+w>right)ex=x-w-14;if(ey<top)ey=y+14;
  ex=Math.min(Math.max(ex,left),Math.max(left,right-w));ey=Math.min(Math.max(ey,top),Math.max(top,bottom-h));
  res({vis:true,dx:+(fr.left-ex).toFixed(1),dy:+(fr.top-ey).toFixed(1)});
})),[x,y]);
const rows=[];
for(const id of ids){
  await p.evaluate(id=>{const el=document.getElementById(id);el.scrollIntoView({block:'start'});window.scrollBy(0,-90);},id);
  await p.mouse.move(4,500);await p.keyboard.press('Escape');await p.waitForTimeout(1300);
  const t=await p.evaluate(readingTarget,{id});
  if(!t)throw Error(id+' has no visible data target');
  const row={id,n:0,vis:0,frozen:0,blink:0,worst:0};
  for(const dir of ['h','v']){
    const horizontal=dir==='h';
    const [left,right]=horizontal?[t.x0,t.x1]:[t.y0,t.y1];
    const origin=horizontal?t.x:t.y;
    const [near,far]=origin-left<right-origin?[left,right]:[right,left];
    // Start on a verified mark. Crossing a tiny point at speed can take
    // less time than the intentional hover delay, leaving no panel to test.
    await p.mouse.move(t.x,t.y);await p.waitForTimeout(250);
    if(!(await sample(t.x,t.y)).vis)throw Error(id+' did not open its reading');
    for(const [from,to] of [[origin,near],[near,far]]){
      const steps=Math.max(1,Math.ceil(Math.abs(to-from)/STEP));
      let was=null;
      for(let k=1;k<=steps;k++){
        const a=from+(to-from)*k/steps,x=horizontal?a:t.x,y=horizontal?t.y:a;
        await p.mouse.move(x,y);
        const s=await sample(x,y);row.n++;
        if(s.odd)throw Error(id+' '+s.odd);
        if(s.vis){
          row.vis++;
          const off=Math.max(Math.abs(s.dx),Math.abs(s.dy));
          if(off>1.5){row.frozen++;row.worst=Math.max(row.worst,Math.round(off));}
          if(was===false&&row.seen)row.blink++;
          row.seen=true;
        }
        was=s.vis;
      }
      row.seen=false;
    }
    await p.mouse.move(4,500);await p.waitForTimeout(300);
  }
  if(!row.vis)throw Error(id+' never displayed a reading during the sweep');
  delete row.seen;rows.push(row);
}
const bad=rows.filter(r=>r.frozen);
console.log(`扫动步长 ${STEP}px（每步一帧）；frozen = 面板可见但没跟到指针处的采样数`);
rows.filter(r=>r.frozen||r.blink).sort((a,b)=>b.frozen-a.frozen).forEach(r=>console.log(`  ${r.id.padEnd(12)} samples=${String(r.n).padStart(3)} visible=${String(r.vis).padStart(3)} frozen=${String(r.frozen).padStart(3)} (最大偏差 ${r.worst}px) blink=${r.blink}`));
const tot=rows.reduce((s,r)=>({n:s.n+r.n,vis:s.vis+r.vis,frozen:s.frozen+r.frozen,blink:s.blink+r.blink}),{n:0,vis:0,frozen:0,blink:0});
console.log(`合计 ${rows.length} 张卡：samples=${tot.n} visible=${tot.vis} frozen=${tot.frozen} blink=${tot.blink}`);
console.log('pageerrors',perr.length?perr.slice(0,3):'none');
const failed=tot.frozen||perr.length||rows.length!==(ONLY.length||51);
console.log(failed?'RED':'GREEN');
if(failed)process.exitCode=1;
await b.close();
