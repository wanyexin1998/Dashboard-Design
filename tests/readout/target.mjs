// Runs in the browser. Use the visible panel, never an off-screen tab,
// an inert layer or an element obscured by the toolbar.
export function readingTarget({id,selector,preferProbe=false}){
  const root=document.querySelector('#'+id+' .chart-host');
  const host=root.getBoundingClientRect(),topbar=document.querySelector('.topbar').getBoundingClientRect();
  const candidates=[...root.querySelectorAll(selector||'svg[data-metric-probe],[data-metric-target]')];
  if(preferProbe&&!selector)candidates.sort((a,b)=>Number(b.hasAttribute('data-metric-probe'))-Number(a.hasAttribute('data-metric-probe')));
  for(const el of candidates){
    if(el.closest('[hidden],[inert],[aria-hidden=true]'))continue;
    const r=el.getBoundingClientRect();
    if(r.width<4||r.height<4)continue;
    const x=r.x+r.width/2,y=r.y+r.height/2;
    if(x<3||x>innerWidth-3||y<topbar.bottom+5||y>innerHeight-10)continue;
    const top=document.elementFromPoint(x,y);
    if(!top||!el.contains(top))continue;
    const shape=(el.closest('svg')||el).getBoundingClientRect();
    const w=Math.min(host.width*.8,shape.width>60?shape.width*.9:host.width*.8);
    const center=Math.max(host.left+w/2+4,Math.min(host.right-w/2-4,shape.left+shape.width/2));
    return {x,y,w,center,rx:Math.min(15,r.width/4),ry:Math.min(4,r.height/5),
      x0:host.left+12,x1:host.right-12,y0:Math.max(110,host.top+8),y1:Math.min(innerHeight-12,host.bottom-8),
      ey:host.top+6,ex0:host.left+20,ex1:host.right-20,
      d:el.tagName.toLowerCase()+'.'+String(el.className.baseVal??el.className).split(' ')[0]};
  }
  return null;
}
