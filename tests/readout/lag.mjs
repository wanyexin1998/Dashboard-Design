// Jank loop: sweep the pointer across each card with the CPU throttled (slower machine / artifact viewer),
// record time spent in pointermove handlers and the length of every frame during the sweep.
import { chromium } from 'playwright';
import { PAGE, url } from '../lib.mjs';
import { readingTarget } from './target.mjs';
const FILE=process.argv[2]||PAGE,ONLY=(process.argv[3]||'').split(',').filter(Boolean),RATE=+(process.argv[4]||6);
const b=await chromium.launch();const p=await b.newPage({viewport:{width:1320,height:900}});
const perr=[];p.on('pageerror',e=>perr.push(e.message));
await p.addInitScript(()=>{
  window.__mv=[];
  let sample=null,host,panel;
  addEventListener('pointermove',e=>{
    sample={start:performance.now(),ms:0,target:e.target};
  },true);
  // Include UI work queued by the event for the next paint. Attribute it to
  // the move that requested the frame, without counting time spent waiting.
  const frame=window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame=callback=>{
    const owner=sample;
    if(!owner)return frame(callback);
    return frame(t=>{
      const start=performance.now();
      try{return callback(t);}
      finally{
        owner.ms+=performance.now()-start;
        // Check coverage outside the measured callback. Only credit a move
        // over a mark while the corresponding card is actually showing data.
        if(host&&panel&&!panel.hidden&&host.classList.contains('metric-inspecting')&&
            owner.target.closest('[data-metric-probe],[data-metric-target]'))owner.visible=true;
      }
    });
  };
  document.addEventListener('DOMContentLoaded',()=>addEventListener('pointermove',()=>{
    if(!sample)return;
    sample.ms+=performance.now()-sample.start;
    window.__mv.push(sample);
    sample=null;
  }));
  window.__frames=[];
  let last=0,on=false;
  window.__startFrames=id=>{
    host=document.querySelector('#'+id+' .chart-host');
    panel=document.querySelector('.metric-panel');
    window.__frames=[];on=true;last=performance.now();
    const tick=t=>{
      if(!on)return;
      window.__frames.push(t-last);last=t;
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  };
  window.__stopFrames=()=>{on=false;host=null;};
});
await p.goto(url(FILE));await p.waitForTimeout(700);
await p.addStyleTag({content:'html,body{scroll-behavior:auto!important}'});
const cdp=await p.context().newCDPSession(p);
let ids=await p.evaluate(()=>[...document.querySelectorAll('.specimen')].map(a=>a.id));if(ONLY.length)ids=ids.filter(i=>ONLY.includes(i));
// Wide and local sweeps use separate p95 checks so moving within a
// single target can never hide an expensive transition between marks.
async function measure(id,t,point){
  await p.mouse.move(t.x-1,t.y);
  await p.waitForTimeout(200);
  await p.waitForFunction(id=>document.querySelector('#'+id+' .chart-host.metric-inspecting')&&
    !document.querySelector('.metric-panel').hidden,id,{timeout:2000});
  await p.evaluate(id=>{window.__mv.length=0;window.__startFrames(id);},id);
  for(let k=0;k<=40;k++){
    const [x,y]=point(k);
    await p.mouse.move(x,y);
  }
  await p.waitForTimeout(150);
  const result=await p.evaluate(()=>{
    window.__stopFrames();
    const a=window.__mv.map(s=>s.ms).sort((x,y)=>x-y),f=window.__frames.slice(1);
    const n=a.length,hits=window.__mv.filter(s=>s.visible).length;
    return {
      n,hits,
      avg:n?+(a.reduce((s,v)=>s+v,0)/n).toFixed(1):0,
      p95:n?+a[Math.floor(n*.95)].toFixed(1):0,
      max:n?+a[n-1].toFixed(1):0,
      frames:f.length,long:f.filter(x=>x>34).length,
      worst:f.length?+Math.max(...f).toFixed(0):0
    };
  });
  if(!result.n||!result.hits)throw Error(id+' received no pointer moves with visible data');
  return result;
}
const rows=[];
for(const id of ids){
  await cdp.send('Emulation.setCPUThrottlingRate',{rate:1});
  await p.evaluate(id=>{const el=document.getElementById(id);el.scrollIntoView({block:'start'});window.scrollBy(0,-90);},id);
  await p.mouse.move(4,500);await p.waitForTimeout(1300);
  const t=await p.evaluate(readingTarget,{id,selector:process.env.SEL,preferProbe:true});
  if(!t)throw Error(id+' has no visible data target');
  await cdp.send('Emulation.setCPUThrottlingRate',{rate:RATE});
  // Start on real data, move to the closer edge, then cross the full
  // chart. A horizontal line through a sparse SVG's centre can miss every mark.
  const left=Math.min(t.x,t.center-t.w/2),right=Math.max(t.x,t.center+t.w/2);
  const [near,far]=t.x-left<right-t.x?[left,right]:[right,left];
  const approach=Math.abs(t.x-near),distance=approach+right-left;
  const wide=await measure(id,t,k=>{
    const d=distance*k/40;
    const x=d<approach?t.x+Math.sign(near-t.x)*d:near+Math.sign(far-near)*(d-approach);
    return [x,t.y+Math.sin(k/3)*6];
  });
  let local=null;
  if(wide.hits<8){
    // A sparse scatter plot or small info button warrants an additional
    // series that stays on the mark. Require data on at least half the moves.
    local=await measure(id,t,k=>[t.x+Math.sin(k/4)*t.rx,t.y+Math.sin(k/3)*t.ry]);
    if(local.hits<21)throw Error(id+' insufficient local readings: '+local.hits);
  }
  rows.push({id,wide,local,p95:Math.max(wide.p95,local?.p95??0)});
  await p.mouse.move(4,500);await p.keyboard.press('Escape');
}
await cdp.send('Emulation.setCPUThrottlingRate',{rate:1});
rows.sort((a,b)=>b.p95-a.p95);
console.log(`CPU ×${RATE}  pointermove 和帧回调执行耗时（ms）与扫动期间的帧`);
function print(label,r){
  console.log(`  ${label.padEnd(16)} moves=${String(r.n).padStart(2)} hits=${String(r.hits).padStart(2)}`+
    ` avg=${String(r.avg).padStart(5)} p95=${String(r.p95).padStart(5)} max=${String(r.max).padStart(5)}`+
    ` | frames=${r.frames} >34ms=${r.long} worst=${r.worst}`);
}
for(const {id,wide,local} of rows){
  print(id,wide);
  if(local)print(id+' · 局部',local);
}
const worst=rows[0];
if(worst)console.log('P95 最高',worst.id,worst.p95+'ms',worst.local&&worst.local.p95>worst.wide.p95?'局部':'全宽');
const bad=rows.filter(r=>r.p95>16);
console.log('p95 > 16ms 的卡片：',bad.length,bad.map(r=>r.id+' ('+r.p95+'ms)').join(' '));
const total=k=>rows.reduce((n,x)=>n+x.wide[k]+(x.local?.[k]??0),0);
console.log('实测卡片',rows.length,'总移动次数',total('n'),'命中读数',total('hits'));
await b.close();
if(perr.length)throw Error(perr[0]);
if(!rows.length||rows.length!==(ONLY.length||51)||bad.length)process.exitCode=1;
