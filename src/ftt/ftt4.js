
  /* ---------- tab demos: content comes from the same cube, so every panel follows the page as-of date ---------- */
  const tabHash=(KEY,ids)=>({hashKey:KEY,ids:i=>ids()[i]===ids()[0]?null:ids()[i],fromHash:v=>ids().indexOf(v)});
  // Stretchable sparkline for tiles: decorative (aria-hidden); the numbers live in the tile and in the inspector.
  const tspark=(v,o={})=>{if(!v||v.length<2)return '';const lo=o.lo??Math.min(...v),hi=o.hi??Math.max(...v),n=v.length,Y=x=>(21-(x-lo)/((hi-lo)||1)*17).toFixed(2),pts=v.map((x,i)=>`${(i/(n-1)*100).toFixed(2)},${Y(x)}`).join('L');
    return `<svg class="ftt-tspark" viewBox="0 0 100 24" preserveAspectRatio="none" aria-hidden="true"><path class="a" d="M${pts}L100,24L0,24Z"/>${o.target!==undefined?`<line class="t" x1="0" x2="100" y1="${Y(o.target)}" y2="${Y(o.target)}"/>`:''}<path class="l" d="M${pts}"/></svg>`;};
  const tiles=items=>`<div class="ftt-tiles">${items.map(t=>`<div class="ftt-tile" data-k="${t.k}"><span class="lab">${t.label}</span><span class="val"><b>${t.v}</b><small>${t.u||''}</small></span><span class="dl">${t.d||''}</span>${t.sp?tspark(t.sp):''}</div>`).join('')}</div>`;
  // Daily series 9/1 → as-of for one filter (tile sparklines); 日均 is the running average.
  function daySeries(f={}){const m=q(f,'day'),E=AsOf.get(),rev=[],ord=[],av=[],avg=[];let cum=0;
    for(let d=1;d<=E;d++){const v=m.get(d)||{rev:0,ord:0};rev.push(v.rev);ord.push(v.ord);av.push(v.ord?v.rev/v.ord:0);cum+=v.rev;avg.push(cum/d);}
    return {rev,ord,aov:av,avg};}
  // The tiles and the inspector use one snapshot. Discard it on the next
  // date or scope change. Hovering should not re-query the entire month.
  function monthly(f={},spark=false,context='本月'){
    const total=q(f),base=qBase(f),days=AsOf.get(),lines=spark?daySeries(f):{};
    const period=monthSpan(),previous=monthSpan(8),readings={};
    function tile(k,label,unit,get,format,full,foot='同期 = 8 月相同天数'){
      const cur=get(total),prev=get(base),delta=dlt(cur,prev);
      readings[k]={
        title:label+' · '+context,rows:[
          [period,full(cur)],[previous,full(prev)],['环比同期',delta.text]
        ],foot
      };
      return {k,label,u:unit,v:format(cur),d:deltaHTML(delta),sp:lines[k]};
    }
    const amount=x=>text(x,'amount');
    const items=[
      tile('rev','营收','万元',x=>x.rev,W,amount),
      tile('ord','订单','单',x=>x.ord,N,x=>N(x)+' 单'),
      tile('aov','客单价','元',x=>aov(x.rev,x.ord),N,x=>N(x)+' 元','客单价 = 营收 ÷ 订单，逐期重算，不平均'),
      tile('avg','日均营收','万元',x=>x.rev/days,W,amount,`日均 = 营收 ÷ ${days} 天`)
    ];
    return {items,total,base,read:el=>readings[el.dataset.k]};
  }
  // Stacked share bars, one per metric (items: {id,name,rev,ord}); where 营收 and 订单 shares differ, the gap is the ticket size.
  const MIXC=['var(--s-blue)','var(--s-sage)','var(--s-gold)','var(--s-purple)','var(--s-orange)','var(--s-graphite)'];
  function mixBars(items,tot,ms=['rev','ord'],kind='c'){
    const bars=ms.map(m=>`<div class="tk-mixrow"><span class="m">${m==='rev'?'营收':'订单'}</span><div class="tk-stack">${items.map((x,i)=>`<span class="seg" data-metric-target="true" tabindex="-1" aria-label="${x.name}，${m==='rev'?'营收':'订单'}占比 ${P(x[m]/tot[m])}" data-kind="${kind}" data-m="${m}" data-id="${x.id}" style="flex:${x[m].toFixed(2)};background:${MIXC[i]}"></span>`).join('')}</div></div>`).join('');
    return bars+`<div class="fk-legend">${items.map((x,i)=>`<span><i class="fk-dot" style="background:${MIXC[i]};border-radius:2px"></i>${x.name} ${P(x[ms[0]]/tot[ms[0]])}${ms.length>1?` <em>/ ${P(x[ms[1]]/tot[ms[1]])}</em>`:''}</span>`).join('')}</div>`;}
  const aovNote=items=>{const a=items.map(x=>({...x,a:aov(x.rev,x.ord)})).sort((x,y)=>y.a-x.a),hi=a[0],lo=a[a.length-1];
    return `<p class="tk-mixnote">${hi.name}客单价 <b>${nf(Math.round(hi.a))}</b> 元最高、${lo.name} <b>${nf(Math.round(lo.a))}</b> 元最低——两条的错位就是客单价的差</p>`;};
  const segRead=el=>{const k=el.dataset.kind,id=el.dataset.id,t=q({}),v=k==='r'?q({regions:[id]}):k==='c'?q({channels:[id]}):q({segs:[id]}),name=k==='r'?regName(id):k==='c'?chName(id):SEG.find(s=>s.id===id).name;
    return mixRead(name,v,t);
  };
  function mixRead(name,v,t){
    return {title:`${name} · 本月`,rows:[['营收',text(v.rev,'amount')],['订单',N(v.ord)+' 单'],['营收占比',P(v.rev/t.rev)],['订单占比',P(v.ord/t.ord)],['客单价',nf(Math.round(aov(v.rev,v.ord)))+' 元']],foot:'营收占比高于订单占比，表示客单价高于整体。'};
  }
  // A set of related values in a tab panel takes one stop in the Tab order.
  // Cache only for the lifetime of the rendered data, including reused bars.
  function tabReadings(root){
    const values=new WeakMap(),selector='[data-tab-reading]';
    function connect(panel,marks,describe){
      const nodes=[...panel.querySelectorAll(marks)];
      const selected=nodes.includes(document.activeElement)?document.activeElement:nodes[0];
      for(const el of nodes){
        el.dataset.tabReading='';
        el.dataset.metricTarget='true';
        el.tabIndex=el===selected?0:-1;
        el.setAttribute('role','group');
        const tile=el.querySelector('.lab');
        if(tile)el.setAttribute('aria-label',tile.textContent+'，'+el.querySelector('.val').textContent);
        if(el.classList.contains('tk-alert-copy'))el.setAttribute('aria-label',el.firstElementChild.textContent);
        if(describe){
          let reading;
          values.set(el,{el,read:()=>reading??=describe(el)});
        }
      }
      if(nodes.length)panel.removeAttribute('tabindex');
      else if(!panel.querySelector(FOCUSABLE))panel.tabIndex=0;
    }
    function neighbors(el){
      return [...el.closest('[role=tabpanel]').querySelectorAll(selector)];
    }
    readingKeys(root,selector,neighbors);
    return {connect,lookup:el=>values.get(el)};
  }

  /* ---------- T01 · page-level line tabs ---------- */
  ChartDemos.tab_line=(root,C)=>{
    const IDS=['overview','trend','mix','detail'],NAMES=['总览','趋势','结构','明细'],KEY='t01';
    root.classList.add('ftt-host');
    root.innerHTML=`${bar('LINE TABS','页面级页签','所选页签随链接保存')}
      <div class="tk-list" data-k="list">${NAMES.map((n,i)=>`<button type="button" class="tk-tab" data-id="${IDS[i]}">${n}</button>`).join('')}</div>
      <div class="tk-panels" data-k="panels">
        <div data-p="overview"><div data-k="tiles"></div><div class="tk-prog" data-k="prog"></div><ul class="tk-points" data-k="points"></ul></div>
        <div data-p="trend"><svg class="tk-trend" data-k="trend" aria-label="9 月逐日营收柱与 7 日均线"><g data-k="plot"></g></svg><div class="fk-legend" style="margin-top:4px"><span><i class="fk-dot" style="background:var(--s-blue);border-radius:2px"></i>逐日营收</span><span><i class="fk-dot" style="background:var(--s-gold)"></i>7 日均线</span><span data-k="tcap"></span></div></div>
        <div data-p="mix"><div class="tk-mix" data-k="mix"></div></div>
        <div data-p="detail"><div data-k="table"></div></div></div>
      <p class="ftt-note">按 ← → 切换面板，Home / End 跳到首尾，Tab 进入内容区。<b>复制链接即可保留当前页签。</b></p>`;
    caption(root);
    const list=qk(root,'list'),tabs=[...list.children],panels=[...qk(root,'panels').children];
    const values=tabReadings(root);
    const TK1=TK.create(list,{tabs,panels,activation:'auto',...tabHash(KEY,()=>IDS),onSelect:i=>{
      say(root,`${NAMES[i]}页签`);
      if(IDS[i]==='trend')drawTrend();
      if(IDS[i]==='detail')tbl.fit();
    }});
    // Trend: drawn at its real pixel width (viewBox = rendered size), so labels stay 9–10px at any width.
    const svg=qk(root,'trend'),plot=qk(root,'plot'),G={L:34,R:630,T:16,B:222,H:248};let trendBars=[];
    const bw=()=>(G.R-G.L)/22;
    function drawTrend(){const w=Math.round(svg.getBoundingClientRect().width);if(!w)return;G.R=w-10;svg.setAttribute('viewBox',`0 0 ${w} ${G.H}`);plot.replaceChildren();
      const E=AsOf.get(),vals=DY.rev.slice(0,E),max=80,{L,R,T,B}=G,b=bw(),y=v=>B-(v/max)*(B-T);
      [0,40,80].forEach(v=>{C.s('line',{x1:L,x2:R,y1:y(v),y2:y(v),stroke:'var(--c-grid)','stroke-dasharray':v?'3 4':'none'},plot);C.s('text',{x:L-8,y:y(v)+3,'text-anchor':'end','font-size':9,fill:'var(--c-text-4)',text:String(v)},plot);});
      trendBars=vals.map((v,i)=>C.s('rect',{x:L+i*b+b*.2,width:b*.6,y:y(v),height:B-y(v),rx:2,fill:'var(--s-blue)'},plot));
      for(let i=E;i<22;i++)C.s('rect',{x:L+i*b+b*.2,width:b*.6,y:B-2,height:2,rx:1,fill:'var(--c-rule)'},plot);   // days after the as-of date: no data yet
      const avg=vals.map((_,i)=>i<6?null:sum(vals.slice(i-6,i+1))/7);
      C.s('path',{d:avg.map((v,i)=>v===null?'':`${i===6?'M':'L'}${(L+i*b+b/2).toFixed(1)},${y(v).toFixed(1)}`).join(''),fill:'none',stroke:'var(--s-gold)','stroke-width':2,'stroke-linejoin':'round'},plot);
      [1,8,15,22].forEach(d=>C.s('text',{x:L+(d-1)*b+b/2,y:B+16,'text-anchor':'middle','font-size':9,fill:'var(--c-text-4)',text:'9/'+d},plot));
      C.s('text',{x:L-8,y:T-6,'text-anchor':'start','font-size':9,fill:'var(--c-text-4)',text:'万元'},plot);}
    new ResizeObserver(()=>{if(TK1.index()===1)drawTrend();}).observe(svg);
    const tbl=TBK.create(qk(root,'table'),{root,caption:'本月各区域明细',key:r=>r.id,rows:[],
      columns:[{id:'name',label:'区域',rowHeader:true,value:r=>r.name},{id:'rev',label:'营收（万元）',num:true,sum:true,sortable:true,type:'amount',value:r=>r.rev},{id:'ord',label:'订单',num:true,sum:true,sortable:true,type:'count',value:r=>r.ord},
        {id:'aov',label:'客单价（元）',num:true,sortable:true,type:'yuan',value:r=>aov(r.rev,r.ord)},
        {id:'mom',label:'环比同期',num:true,sortable:true,type:'delta',value:r=>dlt(r.rev,r.base),sortValue:r=>r.rev/r.base-1},{id:'share',label:'占比',type:'bar',value:r=>r.share}],
      total:(rows,val)=>({name:'合计',rev:W(sum(rows.map(r=>val({id:'rev'},r)))),ord:N(sum(rows.map(r=>val({id:'ord'},r)))),aov:nf(Math.round(aov(sum(rows.map(r=>r.rev)),sum(rows.map(r=>r.ord))))),mom:deltaHTML(dlt(sum(rows.map(r=>r.rev)),sum(rows.map(r=>r.base)))),share:'100.0%'}),
      read:r=>({title:`${r.name} · 本月`,rows:[['营收',text(r.rev,'amount')],['订单',N(r.ord)+' 单'],['客单价',nf(Math.round(aov(r.rev,r.ord)))+' 元'],['环比同期',dlt(r.rev,r.base).text],['占比',P(r.share)]],foot:'同期 = 8 月相同天数'})});
    // 结构: 区域只有营收一条；渠道、客群各两条（营收 / 订单）。
    function mixHTML(){const c=q({},'region'),cc=q({},'channel'),tot=q({}),sg=SEG.map(s=>({id:s.id,name:s.name,...q({segs:[s.id]})}));
      const dims=[{t:'区域',k:'r',ms:['rev'],items:REG.map(r=>({id:r.id,name:r.name,...c.get(r.id)}))},{t:'渠道',k:'c',ms:['rev','ord'],items:CH.map(x=>({id:x.id,name:x.name,...cc.get(x.id)}))},{t:'客群',k:'s',ms:['rev','ord'],items:sg}];
      return dims.map(D=>`<div class="tk-mixblk"><span class="tk-mixdim">${D.t}</span><div class="tk-mixbars">${mixBars(D.items,tot,D.ms,D.k)}${D.ms.length>1?aovNote(D.items):''}</div></div>`).join('')+`<p class="ftt-span" style="margin:2px 0 0">图例数字 = 营收占比 <em>/ 订单占比</em></p>`;}
    // 总览要点: generated from the same cube, so they follow the as-of date.
    function pointsHTML(c,b,t,tb){
      const rs=REG.map(r=>({r,cur:c.get(r.id).rev,base:b.get(r.id).rev})).map(x=>({...x,d:x.cur/x.base-1})).sort((x,y)=>y.d-x.d),best=rs[0],worst=rs[rs.length-1],neg=rs.filter(x=>x.d<0);
      const dr=t.rev/tb.rev-1,dor=t.ord/tb.ord-1;
      return [`<b>${best.r.name}</b> 环比同期 ${deltaHTML(dlt(best.cur,best.base))}，六个大区里涨得最快`,
        neg.length?`<b>${worst.r.name}</b> 环比同期 ${deltaHTML(dlt(worst.cur,worst.base))}，${neg.length===1?'唯一下滑的大区':`${neg.length} 个大区下滑，它跌得最多`}`:`六个大区全部增长，最慢的 <b>${worst.r.name}</b> ${deltaHTML(dlt(worst.cur,worst.base))}`,
        `客单价 ${deltaHTML(dlt(aov(t.rev,t.ord),aov(tb.rev,tb.ord)))}：订单${dor>dr?'涨得比营收快':'涨得比营收慢'}（${dlt(t.ord,tb.ord).text} 对 ${dlt(t.rev,tb.rev).text}）`].map(x=>`<li>${x}</li>`).join('');}
    function render(){const c=q({},'region'),b=qBase({},'region'),month=monthly({},true),tot=month.total.rev;
      qk(root,'tiles').innerHTML=tiles(month.items);
      values.connect(panels[0],'.ftt-tile',month.read);
      const m=KD.scAt(AsOf.get()).month,pc=K.pace(m.rate,m.time);
      qk(root,'prog').innerHTML=`<div class="lab">营收目标达成 <b>${P(m.rate)}</b> · 时间进度 <b>${P(m.time)}</b> ${K.chipHTML(pc.tone,pc.icon,pc.label)}<span class="mut">目标 ${WU(m.target)} · 剩余 ${m.left} 天</span></div><div class="bar" aria-hidden="true"><i style="width:${(Math.min(1,m.rate)*100).toFixed(1)}%"></i><span class="mk" style="left:${(m.time*100).toFixed(1)}%"></span></div>`;
      qk(root,'points').innerHTML=pointsHTML(c,b,month.total,month.base);
      tbl.update(REG.map(r=>({id:r.id,name:r.name,rev:c.get(r.id).rev,ord:c.get(r.id).ord,base:b.get(r.id).rev,share:c.get(r.id).rev/tot})));
      qk(root,'mix').innerHTML=mixHTML();
      values.connect(panels[2],'.seg',segRead);
      qk(root,'tcap').textContent=`${monthSpan()} · 截至日之后为空`;
      if(TK1.index()===1)drawTrend();}
    AsOf.on(render);
    root.inspector={targets:[],probe:{svg,unit:'day',get min(){return G.L+bw()/2;},get max(){return G.L+(AsOf.get()-.5)*bw();},top:G.T,bottom:G.B,count:()=>AsOf.get(),
        hover:i=>trendBars.forEach((r,j)=>r.setAttribute('opacity',i<0||i===j?1:.35)),
        read:i=>({title:`9 月 ${i+1} 日 · 周${WDN[wday(key(2026,9,i+1))]}`,rows:[['营收',text(DY.rev[i],'amount'),'var(--s-blue)'],['7 日均',i<6?'—':text(sum(DY.rev.slice(i-6,i+1))/7,'amount'),'var(--s-gold)']],foot:'7 日均 = 当天及前 6 天平均'})},
      lookup:lookups(tbl.lookup,values.lookup),placeholder:'轻点任一数字、色段或行查看读数'};
    function reset(){TK1.select(0,{source:'api',silent:true});Hash.set(KEY,null,{push:false});render();}
    if(Hash.get(KEY))touched(root);render();
    return {reset};
  };

  /* ---------- T02 · pill tabs inside a card + a segmented parameter (two levels max, D5) ---------- */
  ChartDemos.tab_pill=(root,C)=>{
    const IDS=['channel','region','segment'],NAMES=['渠道','区域','客群'],KEY='t02';let metric='rev';
    root.classList.add('ftt-host');
    root.innerHTML=`${bar('PILL TABS','卡内页签',seg('指标',[['rev','营收'],['ord','订单']],'rev'))}
      <div><div class="tk-pills" data-k="list">${NAMES.map((n,i)=>`<button type="button" class="tk-tab" data-id="${IDS[i]}">${n}</button>`).join('')}</div></div>
      <div data-k="panels" class="tk-pillpanels">${IDS.map(id=>`<div data-p="${id}"><div class="ftt-big tk-sum" data-k="s-${id}"></div><div class="fk-hbars" data-k="b-${id}"></div><div class="tk-mixbars tk-share" data-k="m-${id}"></div></div>`).join('')}</div>
      <p class="ftt-note">用页签切换分析维度，用右上角的控件切换营收和订单。<b>切换维度时保留当前指标。</b></p>`;
    const values=tabReadings(root);
    const list=qk(root,'list'),TK2=TK.create(list,{tabs:[...list.children],panels:[...qk(root,'panels').children],activation:'auto',ink:false,...tabHash(KEY,()=>IDS),onSelect:i=>say(root,`${NAMES[i]}页签`)});
    const setSeg=segWire(root.querySelector('.ftt-bar'),m=>{metric=m;render();say(root,m==='rev'?'按营收':'按订单');});
    function render(){const f=metric==='rev'?W:N,u=metric==='rev'?'万元':'单';
      const c=q({},'channel'),r=q({},'region'),cb=qBase({},'channel'),rb=qBase({},'region'),sg=SEG.map(s=>({id:s.id,name:s.name,cur:q({segs:[s.id]}),base:qBase({segs:[s.id]})})),t=q({}),tb=qBase({});
      // Keep the chart and its readout on the same aggregates. Looking up
      // an existing bar must not query the full cube during a pointer sweep.
      const data={channel:CH.map(x=>({id:x.id,name:x.name,v:c.get(x.id)[metric],b:cb.get(x.id)[metric]})),region:REG.map(x=>({id:x.id,name:x.name,v:r.get(x.id)[metric],b:rb.get(x.id)[metric]})).sort((a,b)=>b.v-a.v),segment:sg.map(x=>({id:x.id,name:x.name,v:x.cur[metric],b:x.base[metric]}))};
      IDS.forEach((id,i)=>{hbars(qk(root,'b-'+id),data[id],{fmt:v=>f(v),target:true,extra:it=>deltaHTML(dlt(it.v,it.b)),label:it=>`${it.name} ${f(it.v)} ${u}，环比同期 ${dlt(it.v,it.b).text}`});
        qk(root,'s-'+id).innerHTML=`<span class="v">${f(t[metric])}</span><span class="u">${u}</span><span class="u">· ${data[id].length} 个${NAMES[i]} · ${monthSpan()} · 环比同期</span>${deltaHTML(dlt(t[metric],tb[metric]))}`;
        // 结构条：同一指标的占比（条形看大小，结构条看份额）
        const raw={channel:CH.map(x=>({id:x.id,name:x.name,...c.get(x.id)})),region:REG.map(x=>({id:x.id,name:x.name,...r.get(x.id)})).sort((a,b)=>b[metric]-a[metric]),segment:sg.map(x=>({id:x.id,name:x.name,...x.cur}))}[id];
        qk(root,'m-'+id).innerHTML=mixBars(raw,t,[metric],{channel:'c',region:'r',segment:'s'}[id]);
        const parts=new Map(raw.map(item=>[item.id,item]));
        values.connect(qk(root,'m-'+id).closest('[role=tabpanel]'),'.fk-hbar,.seg',el=>{
          const v=parts.get(el.dataset.id);
          if(el.classList.contains('seg'))return mixRead(v.name,v,t);
          const byOrders=metric==='ord';
          return {title:v.name+' · 本月',rows:[
            ['营收',text(v.rev,'amount')],['订单',N(v.ord)+' 单'],
            ['客单价',N(aov(v.rev,v.ord))+' 元'],
            [byOrders?'订单占比':'营收占比',P(v[metric]/t[metric])]
          ],foot:byOrders?'订单数取整显示，占比按取整前的数据计算。':'营收占比按全部区域、渠道和客群的营收计算。'};
        });
      });
    }
    AsOf.on(render);
    root.inspector={lookup:values.lookup,placeholder:'轻点条形或色段查看当前指标的占比'};
    function reset(){TK2.select(0,{silent:true});metric='rev';setSeg('rev');Hash.set(KEY,null,{push:false});render();}
    if(Hash.get(KEY))touched(root);render();
    return {reset};
  };

  /* ---------- T05 · badge tabs (count only; hidden at zero) ---------- */
  ChartDemos.tab_badge=(root,C)=>{
    const IDS=['todo','watch','done','all'],NAMES=['待办','关注','已处理','全部'],KEY='t05';
    const values=tabReadings(root),handled=new Map();
    const stateName={todo:'待办',watch:'关注',done:'已处理'};
    let items=[];
    function seed(){
      const bad=Array.from({length:AsOf.get()},(_,i)=>key(2026,9,i+1)).filter(k=>dayStatus(k)==='bad');
      const current=q({}),target=DATA.target.month;
      const price=aov(current.rev,current.ord),goal=aov(target.rev,target.ord);
      const regions=q({},'region'),previous=qBase({},'region');
      const down=REG.filter(r=>regions.get(r.id).rev<previous.get(r.id).rev).length;
      const central=regions.get('central').rev,before=previous.get('central').rev;
      const ontime=MO.ontime[8];
      items=[
        ...bad.map(k=>{
          const v=dayAt(k),t=dayTarget(k),name=md(k)+' 周'+WDN[wday(k)];
          return {id:'d'+k,orig:'todo',name:name+' · 营收',
            title:name+' 营收 <b>'+W(v.rev)+' 万</b>，未达日目标',
            desc:'日目标 '+W(t)+' 万 · 达成 '+P(v.rev/t),
            rows:[['当日营收',WU(v.rev)],['日目标',WU(t)],['距目标',WU(t-v.rev)],['达成率',P(v.rev/t)]]};
        }),
        {id:'w1',orig:'watch',name:'华中 · 营收',title:'华中营收环比 <b>'+dlt(central,before).text+'</b>',
          desc:down?'6 个区域中有 '+down+' 个较上月同期下降':'6 个区域的营收均未下降',
          rows:[['本月',WU(central)],['上月同期',WU(before)],['环比同期',dlt(central,before).text]]},
        {id:'w2',orig:'watch',name:'交付及时率',title:'交付及时率 <b>'+P(ontime)+'</b>，低于 '+P(target.ontime,0)+' 目标',
          desc:'9 月履约数据 · 关注区间 95%–98%',
          rows:[['9 月及时率',P(ontime)],['月目标',P(target.ontime)],['距目标',nf(100*(target.ontime-ontime),1)+' 个百分点']],
          foot:'履约数据按月更新，不随截至日变化。'},
        {id:'w3',orig:'watch',name:'客单价',title:'客单价达成 <b>'+P(price/goal)+'</b>',
          desc:'本期 '+N(price)+' 元 · 目标 '+N(goal)+' 元',
          rows:[['本月客单价',N(price)+' 元'],['目标客单价',N(goal)+' 元'],['达成率',P(price/goal)]],
          foot:'目标客单价由月营收目标除以订单目标得出。'},
        {id:'x1',orig:'watch',name:'8/31 · 退款率',title:'8/31 退款率 <b>2.2%</b> 超上限',
          desc:'大促退货已复核',rows:[['当日退款率','2.2%'],['上限',P(target.refund)]]},
        {id:'x2',orig:'todo',name:'8/28 · 华南物流',title:'8/28 华南物流延迟',
          desc:'承运商已切换',rows:[['区域','华南'],['处置','切换承运商']]}
      ];
      for(const item of items)item.st=handled.get(item.id)??(item.id.startsWith('x')?'done':item.orig);
    }
    root.classList.add('ftt-host');
    root.innerHTML=`${bar('BADGE TABS','徽标页签')}
      <div class="tk-list" data-k="list">${NAMES.map((n,i)=>`<button type="button" class="tk-tab" data-id="${IDS[i]}">${n}<span class="tk-badge${IDS[i]==='watch'?' warn':''}" data-k="n-${IDS[i]}" aria-hidden="true"></span></button>`).join('')}</div>
      <div data-k="panels">${IDS.map(id=>`<div data-p="${id}" class="tk-scrollpanel"><div class="tk-item-list" data-k="l-${id}"></div></div>`).join('')}</div>
      <p class="ftt-note">处理一条待办后，各页签的计数会同步更新。<b>数量为零时隐藏徽标</b>，仍可进入该页签。</p>`;
    caption(root,()=>'经营数据 · '+monthSpan());
    const list=qk(root,'list'),tabsEl=[...list.children];
    const TK5=TK.create(list,{tabs:tabsEl,panels:[...qk(root,'panels').children],activation:'auto',...tabHash(KEY,()=>IDS),onSelect:i=>{fade();say(root,`${NAMES[i]}，${count(IDS[i])} 项`);}});
    const count=id=>id==='all'?items.length:items.filter(x=>x.st===id).length;
    const ACT={todo:[['done','标记已处理']],watch:[['done','移出关注']],done:[['back','撤回']]};
    function render(){
      IDS.forEach((id,i)=>{const n=count(id),b=qk(root,'n-'+id);b.textContent=n;b.hidden=!n||id==='all';tabsEl[i].setAttribute('aria-label',`${NAMES[i]}，${n} 项`);
        const L=qk(root,'l-'+id),rows=id==='all'?items:items.filter(x=>x.st===id);
        L.innerHTML=rows.length?rows.map(x=>`<div class="tk-alert"><span class="kpi-chip ${x.st==='todo'?'bad':x.st==='watch'?'warn':'good'}"><i aria-hidden="true">${x.st==='todo'?'✕':x.st==='watch'?'!':'✓'}</i>${stateName[x.st]}</span><div class="tk-alert-copy" data-issue="${x.id}" aria-label="${x.name}，${stateName[x.st]}"><div>${x.title}</div><div class="d">${x.desc}</div></div>${id==='all'?'':(ACT[x.st]||[]).map(([a,l])=>`<button type="button" class="fk-btn" data-a="${a}" data-id="${x.id}" aria-label="${esc(l+'，'+x.name)}">${l}</button>`).join('')}</div>`).join('')
          :`<div class="ftt-empty"><div class="big">${id==='todo'?'待办都处理完了':'这里是空的'}</div><div class="sub">${id==='todo'?'新出现的未达标日会重新出现在这里':'—'}</div></div>`;
        values.connect(L.closest('[role=tabpanel]'),'.tk-alert-copy',el=>{
          const item=items.find(x=>x.id===el.dataset.issue);
          return {title:item.name,rows:[...item.rows,['状态',stateName[item.st]]],foot:item.foot};
        });
      });
      // Removing a zero badge changes tab widths without resizing the list.
      TK5.refreshInk();fade();
    }
    qk(root,'panels').addEventListener('click',e=>{const b=e.target.closest('[data-a]');if(!b)return;const x=items.find(i=>i.id===b.dataset.id);if(!x)return;
      // Read everything off the button before render() replaces it.
      const from=x.st,pid=b.closest('[data-p]').dataset.p,at=[...qk(root,'l-'+pid).querySelectorAll('.tk-alert')].indexOf(b.closest('.tk-alert'));
      x.st=b.dataset.a==='back'?x.orig:'done';handled.set(x.id,x.st);render();touched(root);
      // Focus stays in place: the row that moved up into this position (or the new last row); an emptied list sends focus to its tab.
      const left=[...qk(root,'l-'+pid).querySelectorAll('.tk-alert')].filter(r=>r.querySelector('[data-a]'));
      const next=left.length?left[Math.min(Math.max(at,0),left.length-1)].querySelector('[data-a]'):tabsEl[IDS.indexOf(pid)];next.focus();
      say(root,`${x.name}，${stateName[x.st]}。${NAMES[IDS.indexOf(from)]}剩余 ${count(from)} 项`);});
    // Fixed-height panels scroll; a bottom fade says "more below" and goes away at the end.
    function measureFade(){
      const panel=qk(root,'panels').querySelector('.tk-scrollpanel:not([hidden])');
      if(!panel)return;
      const more=panel.scrollHeight-panel.scrollTop-panel.clientHeight>2;
      return ()=>panel.classList.toggle('fade-b',more);
    }
    function fade(){C.arrange(measureFade);}
    qk(root,'panels').querySelectorAll('.tk-scrollpanel').forEach(p=>p.addEventListener('scroll',fade,{passive:true}));
    // The browser considers the faded edge visible. Keep the focused row
    // fully readable there, without moving the page or a pointer press.
    qk(root,'panels').addEventListener('focusin',e=>{
      const row=e.target.closest('.tk-alert');
      if(!row||!e.target.matches(':focus-visible'))return;
      const panel=row.closest('.tk-scrollpanel'),view=panel.getBoundingClientRect();
      const bottom=view.bottom-parseFloat(getComputedStyle(panel).scrollPaddingBottom);
      const box=row.getBoundingClientRect(),target=box.height<=bottom-view.top?box:e.target.getBoundingClientRect();
      if(target.top<view.top)panel.scrollTop+=target.top-view.top;
      else if(target.bottom>bottom)panel.scrollTop+=target.bottom-bottom;
    });
    new ResizeObserver(fade).observe(qk(root,'panels'));
    AsOf.on(()=>{seed();render();});
    root.inspector={lookup:values.lookup,placeholder:'轻点事项查看数值和处理状态'};
    function reset(){handled.clear();TK5.select(0,{silent:true});Hash.set(KEY,null,{push:false});seed();render();}
    if(Hash.get(KEY))touched(root);seed();render();
    return {reset};
  };

  /* ---------- T06 · overflow: scroll + fading edges + arrows + "more" menu ---------- */
  ChartDemos.tab_over=(root,C)=>{
    const KEY='t06',PV=REG.flatMap(r=>GEO[r.id].map(p=>({id:r.id+'.'+p[0],name:p[1],region:r.id,m:p[2]}))).sort((a,b)=>b.m-a.m);   // data-generated order: by revenue
    const menuId=nid('menu');
    root.classList.add('ftt-host');
    root.innerHTML=`${bar('OVERFLOW','页签溢出',`${PV.length} 个省份`)}
      <div class="tk-over" data-k="over"><button type="button" class="tk-arrow" data-dir="-1" tabindex="-1" aria-label="向左浏览省份"><svg viewBox="0 0 16 16"><path d="M10 3.5 5.5 8l4.5 4.5"/></svg></button>
        <div class="tk-scroll" data-k="scroll"><div class="tk-list" data-k="list">${PV.map(p=>`<button type="button" class="tk-tab" data-id="${p.id}">${p.name}</button>`).join('')}</div></div>
        <button type="button" class="tk-arrow" data-dir="1" tabindex="-1" aria-label="向右浏览省份"><svg viewBox="0 0 16 16"><path d="m6 3.5 4.5 4.5L6 12.5"/></svg></button>
        <span class="tk-more"><button type="button" class="fk-btn ghost" data-k="more" aria-haspopup="menu" aria-expanded="false" aria-controls="${menuId}">更多 ▾</button>
          <div class="tk-menu" role="menu" id="${menuId}" aria-label="全部省份" data-k="menu" hidden></div></span></div>
      <div data-k="panels">${PV.map(p=>`<div data-p="${p.id}"></div>`).join('')}</div>
      <p class="ftt-note">左右滑动或用方向键浏览省份，选中项会自动滚入视野。也可以打开<b>「更多」</b>直接定位。</p>`;
    caption(root);
    const list=qk(root,'list'),scroller=qk(root,'scroll'),over=qk(root,'over'),panels=[...qk(root,'panels').children];
    const [back,forward]=over.querySelectorAll('.tk-arrow');
    const TK6=TK.create(list,{
      scroller,edgeGap:28,
      onEdges(before,after){
        if(back.disabled===before)back.disabled=!before;
        if(forward.disabled===after)forward.disabled=!after;
      },
      tabs:[...list.children],panels,activation:'auto',...tabHash(KEY,()=>PV.map(p=>p.id)),
      onSelect:i=>{fill(i);say(root,PV[i].name);}
    });
    over.querySelectorAll('.tk-arrow').forEach(b=>b.addEventListener('click',()=>scroller.scrollBy({left:+b.dataset.dir*scroller.clientWidth*.7})));
    // "More" is a menu button (W3C APG): Enter / Space / ↓ opens, ↑ ↓ move, Enter picks, Esc closes and returns focus.
    const more=qk(root,'more'),menu=qk(root,'menu');
    menu.innerHTML=REG.map(r=>`<div class="grp" role="presentation">${r.name}</div>${PV.filter(p=>p.region===r.id).map(p=>`<button type="button" role="menuitemradio" tabindex="-1" data-id="${p.id}" aria-checked="false">${p.name}</button>`).join('')}`).join('');
    const mItems=[...menu.querySelectorAll('[role="menuitemradio"]')];
    function openMenu(at=null){menu.hidden=false;more.setAttribute('aria-expanded','true');const cur=PV[TK6.index()].id;mItems.forEach(m=>m.setAttribute('aria-checked',String(m.dataset.id===cur)));
      // Flip above if possible. On a short viewport, reveal the whole menu before focusing an option.
      menu.classList.remove('up');const mr=menu.getBoundingClientRect(),br=more.getBoundingClientRect(),tb=document.querySelector('.topbar')?.getBoundingClientRect().bottom||0;
      if(mr.bottom>innerHeight-8&&br.top-mr.height-12>tb)menu.classList.add('up');
      else if(mr.bottom>innerHeight-8||mr.top<tb)menu.scrollIntoView({block:'nearest'});
      const it=at==='last'?mItems[mItems.length-1]:mItems.find(m=>m.dataset.id===cur)||mItems[0];it.focus({preventScroll:true});it.scrollIntoView({block:'nearest'});root.closest('.specimen').classList.add('fk-raised');}
    function closeMenu(back=true){menu.hidden=true;more.setAttribute('aria-expanded','false');root.closest('.specimen').classList.remove('fk-raised');if(back)more.focus();}
    more.addEventListener('click',()=>menu.hidden?openMenu():closeMenu());
    more.addEventListener('keydown',e=>{if(['ArrowDown','ArrowUp'].includes(e.key)){e.preventDefault();e.stopPropagation();openMenu(e.key==='ArrowUp'?'last':null);}});
    menu.addEventListener('keydown',e=>{const i=mItems.indexOf(document.activeElement);let j=null;
      if(e.key==='ArrowDown')j=(i+1)%mItems.length;else if(e.key==='ArrowUp')j=(i-1+mItems.length)%mItems.length;else if(e.key==='Home')j=0;else if(e.key==='End')j=mItems.length-1;
      else if(e.key==='Escape'){e.preventDefault();e.stopPropagation();closeMenu();return;}else if(e.key==='Tab'){closeMenu(false);return;}
      else if(e.key.length===1){const k=mItems.findIndex((m,x)=>x>i&&m.textContent.startsWith(e.key))??-1;if(k>=0)j=k;else return;}else return;
      e.preventDefault();e.stopPropagation();mItems[j].focus();});
    menu.addEventListener('click',e=>{const m=e.target.closest('[role="menuitemradio"]');if(!m)return;closeMenu(false);TK6.select(PV.findIndex(p=>p.id===m.dataset.id),{focus:true,source:'menu'});});
    document.addEventListener('pointerdown',e=>{if(!menu.hidden&&!menu.contains(e.target)&&e.target!==more)closeMenu(false);},true);
    const values=tabReadings(root);
    function fill(i){
      const p=PV[i],g=FD.geo(p.id),reg=q({regions:[p.region]}),province=GEO[p.region];
      const node=province.find(x=>p.id.endsWith('.'+x[0]));
      const rank=1+province.filter(x=>x[2]>node[2]).length;
      const kids=node[4]?.map(c=>{
        const id=p.id+'.'+c[0],city=FD.geo(id);
        return {id,name:c[1],v:city.rev,base:city.base};
      }).sort((a,b)=>b.v-a.v);
      const share='占'+regName(p.region)+'营收';
      panels[i].innerHTML=tiles([
        {k:'rev',label:'营收 · 万元',v:W(g.rev),d:deltaHTML(dlt(g.rev,g.base))},
        {k:'share',label:share,v:P(g.rev/reg.rev)},
        {k:'rank',label:'大区内排名',v:String(rank),u:' / '+province.length}
      ])+(kids?'<div class="fk-hbars" style="margin-top:10px" data-k="kids"></div>':
        '<p class="ftt-note" style="margin-top:10px">'+p.name+'没有下级城市数据。</p>');
      if(kids)hbars(panels[i].querySelector('[data-k="kids"]'),kids);
      values.connect(panels[i],'.ftt-tile,.fk-hbar',el=>{
        const city=kids?.find(c=>c.id===el.dataset.id);
        if(city)return {title:p.name+' · '+city.name,rows:[
          ['城市营收',WU(city.v)],['占'+p.name,P(city.v/g.rev)],['环比同期',dlt(city.v,city.base).text]
        ]};
        const revenue=['营收',WU(g.rev)],part=[share,P(g.rev/reg.rev)];
        const regional=[regName(p.region)+'营收',WU(reg.rev)];
        const order=['大区内排名',rank+' / '+province.length];
        const rows=el.dataset.k==='rev'?[revenue,['上月同期',WU(g.base)],['环比同期',dlt(g.rev,g.base).text]]:
          el.dataset.k==='share'?[revenue,regional,part]:[order,revenue,part];
        return {title:p.name+' · '+el.querySelector('.lab').textContent,rows,foot:monthSpan()};
      });
    }
    AsOf.on(()=>fill(TK6.index()));
    root.inspector={lookup:values.lookup,placeholder:'轻点指标或城市查看营收明细'};
    function reset(){closeMenu(false);TK6.select(0,{silent:true});Hash.set(KEY,null,{push:false});fill(0);}
    if(Hash.get(KEY))touched(root);fill(TK6.index());
    return {reset};
  };

  /* ---------- T07 · vertical tabs (collapse to horizontal scrolling at ≤700px) ---------- */
  ChartDemos.tab_vert=(root,C)=>{
    const IDS=['overview','channel','region','segment','service'],NAMES=['经营总览','渠道','区域','客群','履约'],KEY='t07';
    root.classList.add('ftt-host');
    root.innerHTML=`${bar('VERTICAL','纵向页签','<span data-k="basis"></span>')}
      <div class="tk-vert"><div class="tk-list" data-k="list">${NAMES.map((n,i)=>`<button type="button" class="tk-tab" data-id="${IDS[i]}">${n}</button>`).join('')}</div>
        <div data-k="panels">${IDS.map(id=>`<div data-p="${id}"></div>`).join('')}</div></div>
      <p class="ftt-note">宽屏用 ↑ ↓ 切换内容。窄屏下页签排成一行，改用 <b>← →</b> 切换。</p>`;
    const list=qk(root,'list'),panels=[...qk(root,'panels').children];
    const mq=matchMedia('(max-width:700px)');
    const values=tabReadings(root);
    function period(i){
      qk(root,'basis').textContent=IDS[i]==='service'?'按周更新 · '+DATA.service.week.span:monthSpan();
    }
    const TK7=TK.create(list,{tabs:[...list.children],panels,activation:'auto',orientation:mq.matches?'horizontal':'vertical',...tabHash(KEY,()=>IDS),onSelect:i=>{period(i);say(root,NAMES[i]);}});
    mq.addEventListener('change',()=>TK7.setOrientation(mq.matches?'horizontal':'vertical'));
    function render(){const S=DATA.service,MO_=DATA.monthly,E=AsOf.get(),month=monthly(),t=month.total,ds=daySeries({});
      period(TK7.index());
      // 经营总览：三块数 + 逐日营收（截至日之后留空位）
      panels[0].innerHTML=tiles(month.items.slice(0,3))+`<div class="tk-daily"><div class="fk-cols" data-k="d0" aria-hidden="true"></div><div class="tk-axis"><span>9/1</span><span>每日营收（万元） · 环比上月同期</span><span>9/22</span></div></div>`;
      cols(panels[0].querySelector('[data-k="d0"]'),Array.from({length:22},(_,i)=>i<E?{v:ds.rev[i]}:{v:0,cls:'miss'}));
      // 渠道：营收与环比 + 营收 / 订单结构
      const c=q({},'channel'),cb=qBase({},'channel'),ci=CH.map(x=>({id:x.id,name:x.name,...c.get(x.id)}));
      panels[1].innerHTML=`<div class="fk-hbars" data-k="c"></div><div class="tk-mixbars" style="margin-top:12px">${mixBars(ci,t,['rev','ord'],'c')}${aovNote(ci)}</div>`;
      hbars(panels[1].querySelector('[data-k="c"]'),CH.map(x=>({id:x.id,name:x.name,v:c.get(x.id).rev,b:cb.get(x.id).rev})),{extra:it=>deltaHTML(dlt(it.v,it.b)),label:it=>`${it.name} ${WU(it.v)}，环比同期 ${dlt(it.v,it.b).text}`});
      // 区域：营收与环比
      const r=q({},'region'),rb=qBase({},'region');
      panels[2].innerHTML=`<div class="fk-hbars" data-k="r"></div>`;
      hbars(panels[2].firstChild,REG.map(x=>({id:x.id,name:x.name,v:r.get(x.id).rev,b:rb.get(x.id).rev})).sort((a,b)=>b.v-a.v),{extra:it=>deltaHTML(dlt(it.v,it.b)),label:it=>`${it.name} ${WU(it.v)}，环比同期 ${dlt(it.v,it.b).text}`});
      // 客群：两块数 + 各渠道复购占营收
      const sg=SEG.map(s=>({s,...q({segs:[s.id]})}));
      panels[3].innerHTML=tiles(sg.map(x=>({k:x.s.id,label:x.s.name,v:W(x.rev),u:'万元',d:`${N(x.ord)} 单 · 客单价 ${nf(Math.round(aov(x.rev,x.ord)))} 元`})))+`<p class="ftt-lab" style="margin:12px 0 4px">各渠道复购占营收</p><div class="fk-hbars" data-k="s"></div>`;
      hbars(panels[3].querySelector('[data-k="s"]'),CH.map(x=>({id:x.id,name:x.name,v:q({channels:[x.id],segs:['repeat']}).rev/c.get(x.id).rev})),{max:1,fmt:v=>P(v),label:it=>`${it.name} 复购占营收 ${P(it.v)}`});
      // 履约：按周更新，不跟截至日
      panels[4].innerHTML=tiles([{k:'on',label:`及时率 · ${S.week.label}`,v:P(S.week.ontime),u:'',d:S.week.span},{k:'resp',label:'响应时长 · 本周',v:nf(S.week.response,1),u:'小时',d:`本月 ${nf(S.month.response,1)} · 上月 ${nf(S.last.response,1)}`},{k:'mon',label:'及时率 · 9 月',v:P(MO_.ontime[8]),u:'',d:'目标 ≥ 98.0%'}])
        +`<div class="tk-daily"><p class="ftt-lab" style="margin:0 0 4px">交付及时率 · 1–9 月（虚线 = 98% 目标）</p>${tspark(MO_.ontime.slice(0,9),{target:.98,lo:.94,hi:1})}<div class="tk-axis"><span>1 月 ${P(MO_.ontime[0])}</span><span>履约按周更新，不随截至日变化</span><span>9 月 ${P(MO_.ontime[8])}</span></div></div>`;
      values.connect(panels[0],'.ftt-tile',month.read);
      const breakdown=(v,b,total)=>[
        ['营收',WU(v.rev)],['环比同期',dlt(v.rev,b.rev).text],
        ['占总营收',P(v.rev/total.rev)],['订单',N(v.ord)+' 单']
      ];
      values.connect(panels[1],'.fk-hbar,.seg',el=>{
        if(el.classList.contains('seg'))return segRead(el);
        const id=el.dataset.id;
        return {title:chName(id)+' · 渠道',rows:breakdown(c.get(id),cb.get(id),t)};
      });
      values.connect(panels[2],'.fk-hbar',el=>{
        const id=el.dataset.id;
        return {title:regName(id)+' · 区域',rows:breakdown(r.get(id),rb.get(id),t)};
      });
      values.connect(panels[3],'.ftt-tile,.fk-hbar',el=>{
        if(el.dataset.k){
          const group=sg.find(x=>x.s.id===el.dataset.k);
          return {title:group.s.name+' · 客群',rows:[
            ['营收',WU(group.rev)],['占总营收',P(group.rev/t.rev)],
            ['订单',N(group.ord)+' 单'],['客单价',N(aov(group.rev,group.ord))+' 元']
          ]};
        }
        const id=el.dataset.id,all=c.get(id).rev,repeat=q({channels:[id],segs:['repeat']}).rev;
        return {title:chName(id)+' · 复购',rows:[
          ['复购营收',WU(repeat)],['渠道营收',WU(all)],['占渠道营收',P(repeat/all)]
        ]};
      });
      values.connect(panels[4],'.ftt-tile',el=>{
        const key=el.dataset.k;
        if(key==='resp')return {title:'响应时长',rows:[S.week,S.month,S.last].map(v=>[v.label,nf(v.response,1)+' 小时'])};
        return {title:'交付及时率',rows:[
          [S.week.span,P(S.week.ontime)],['9 月',P(MO_.ontime[8])],['8 月',P(MO_.ontime[7])],['目标',P(DATA.target.month.ontime)]
        ],foot:'履约数据按周更新，不随截至日变化。'};
      });
    }
    AsOf.on(render);
    root.inspector={lookup:values.lookup,placeholder:'轻点指标、条形或色段查看明细'};
    function reset(){TK7.select(0,{silent:true});Hash.set(KEY,null,{push:false});render();}
    if(Hash.get(KEY))touched(root);render();
    return {reset};
  };

  /* ---------- T08 · dynamic tabs: add / close, manual activation (new views need fetching, D2) ---------- */
  ChartDemos.tab_dyn=(root,C)=>{
    const KEY='t08',MAX=6;
    const SEED=()=>[{id:'mine',name:'我的视图',f:{},fixed:true},{id:'east',name:'华东复盘',f:{regions:['east']}},{id:'online',name:'电商专题',f:{channels:['online']}}];
    const values=tabReadings(root);
    let views=SEED(),seq=0,pending=null,clipObserver=null;
    root.classList.add('ftt-host');
    root.innerHTML=`${bar('DYNAMIC','动态页签','<button type="button" class="fk-btn tk-add" data-k="add">＋ 新建视图</button>')}
      <div class="tk-dyn"><div class="tk-list" data-k="list"></div></div>
      <div data-k="panels"></div>
      <p class="ftt-note">用方向键定位，按 <b>Enter 或空格</b>加载。新建视图可独立选择范围，刷新后清除。按 Delete 或点 × 关闭。</p>`;
    caption(root);
    let list=qk(root,'list');const panelsEl=qk(root,'panels');let TK8=null;
    const vf=v=>[v.f.regions?'区域 '+v.f.regions.map(regName).join('、'):null,v.f.channels?'渠道 '+v.f.channels.map(chName).join('、'):null].filter(Boolean).join(' · ')||'全部区域 · 全部渠道';
    // The selected dimension filters the whole view. The other dimension
    // remains available for the breakdown, including when only one day is in scope.
    const scopes=[
      {id:'all',label:'全部业务',f:{}},
      ...REG.map(r=>({id:r.id,label:'区域 · '+r.name,name:r.name,f:{regions:[r.id]}})),
      ...CH.map(c=>({id:c.id,label:'渠道 · '+c.name,name:c.name,f:{channels:[c.id]}}))
    ];
    function selection(v){
      if(!v.custom)return `<span class="ftt-span">${vf(v)}</span>`;
      const items=scopes.map(s=>`<option value="${s.id}"${s.id===v.scope?' selected':''}>${esc(s.label)}</option>`);
      return `<label class="tk-scope">范围<span class="tk-select">
        <select class="fk-field" data-view="${v.id}" aria-label="范围，${esc(v.base)}">
          ${items[0]}<optgroup label="按区域">${items.slice(1,1+REG.length).join('')}</optgroup>
          <optgroup label="按渠道">${items.slice(1+REG.length).join('')}</optgroup>
        </select>
        <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="m2.5 4.4 3.5 3.5 3.5-3.5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>
      </span></label>`;
    }
    panelsEl.addEventListener('change',e=>{
      const control=e.target.closest('select[data-view]');
      const i=TK8.index(),v=views[i];
      if(!v.custom||control?.dataset.view!==v.id)return;
      const scope=scopes.find(s=>s.id===control.value);
      if(!scope||scope.id===v.scope)return;
      beforeQuery(root);
      v.scope=scope.id;v.f=scope.f;
      v.name=scope.name?v.base+' · '+scope.name:v.base;
      // Keep the native picker mounted and focused. Only the analysis
      // underneath it and the current tab caption need to change.
      const tab=TK8.tabs()[i];
      tab.textContent=v.name;
      tab.nextElementSibling.title='关闭 '+v.name;
      TK8.panels()[i].querySelector('[data-close]').setAttribute('aria-label','关闭此视图，'+v.name);
      TK8.refreshInk();
      const total=load(i,false);
      touched(root);say(root,`${v.base}，${scope.label}，营收 ${WU(total.rev)}`);
    });
    function build(sel=0,focus=false,loading=false){
      root.dispatchEvent(new Event('metric-hide'));
      const fresh=list.cloneNode(false);list.replaceWith(fresh);list=fresh;   // drop the previous TabKit's listeners
      // The tablist contains only tabs. The cross is a pointer shortcut
      // for the panel's named Close button and the tab's Delete key.
      list.innerHTML=views.map(v=>`<span class="tk-item" role="none" data-v="${v.id}"><button type="button" class="tk-tab" data-id="${v.id}"${v.fixed?'':' aria-keyshortcuts="Delete"'}>${esc(v.name)}</button>${v.fixed?'':`<span class="tk-x" aria-hidden="true" data-close="${v.id}" title="关闭 ${esc(v.name)}">×</span>`}</span>`).join('');
      panelsEl.innerHTML=views.map(v=>`<div data-p="${v.id}" class="tk-dynpanel"><div class="ftt-row" style="justify-content:space-between">${selection(v)}${v.fixed?'':`<button type="button" class="fk-btn ghost" data-close="${v.id}" aria-label="关闭此视图，${esc(v.name)}">关闭此视图</button>`}</div><div class="tk-body" data-k="body-${v.id}"></div></div>`).join('');
      // Never leave an isolated close button for a tab whose name has
      // scrolled out of view. Keyboard removal still works with Delete.
      clipObserver?.disconnect();
      clipObserver=new IntersectionObserver(entries=>{
        for(const entry of entries)entry.target.classList.toggle('clipped',entry.intersectionRatio<.98);
      },{root:list,threshold:.98});
      for(const item of list.children)clipObserver.observe(item);
      const tabs=[...list.querySelectorAll('.tk-tab')],panels=[...panelsEl.children];
      TK8=TK.create(list,{tabs,panels,activation:'manual',ink:false,edgeGap:20,selected:sel,onSelect:(i,prev,src)=>{load(i);paintItems();if(src!=='hash')Hash.set(KEY,i?views[i].id:null);say(root,`${views[i].name}，已切换`);},
        onKey:(e,i)=>{if(e.key==='Delete'&&!views[i].fixed){e.preventDefault();e.stopPropagation();close(views[i].id);}}});
      paintItems();load(TK8.index(),loading);if(focus)tabs[TK8.index()].focus();
      const add=qk(root,'add');
      add.disabled=views.length>=MAX;
      add.textContent=add.disabled?`视图已满 · ${MAX}/${MAX}`:'＋ 新建视图';
      add.title=add.disabled?'关闭其他视图后可继续新建':'';}
    function paintItems(){list.querySelectorAll('.tk-item').forEach((it,i)=>it.classList.toggle('on',i===TK8.index()));}
    function cancelLoad(){
      if(!pending)return;
      clearTimeout(pending.timer);
      pending.body.removeAttribute('aria-busy');
      pending.body.replaceChildren();
      pending=null;
    }
    function load(i,skel=true){
      cancelLoad();
      const v=views[i],body=qk(root,'body-'+v.id);
      const draw=()=>{
        const f=v.f,month=monthly(f,true,v.name),total=month.total;
        const parts=q(f,f.regions?'channel':'region');
        const rows=(f.regions?CH:REG).map(x=>({
          id:x.id,name:x.name,v:parts.get(x.id)?.rev||0
        })).filter(x=>x.v>0);
        if(!f.regions)rows.sort((a,b)=>b.v-a.v);
        body.innerHTML=`<div>${tiles(month.items.slice(0,3))}</div><div class="fk-hbars"></div>`;
        hbars(body.querySelector('.fk-hbars'),rows);
        values.connect(body.closest('[role=tabpanel]'),'.ftt-tile,.fk-hbar',el=>{
          if(el.dataset.k)return month.read(el);
          const id=el.dataset.id,part=parts.get(id);
          return {title:v.name+' · '+(f.regions?chName(id):regName(id)),rows:[
            ['营收',WU(part.rev)],['占本视图',P(part.rev/total.rev)],
            ['订单',N(part.ord)+' 单'],['客单价',N(aov(part.rev,part.ord))+' 元']
          ],foot:monthSpan()+' · '+vf(v)};
        });
        return total;
      };
      if(!skel||reduced()){body.removeAttribute('aria-busy');return draw();}body.innerHTML=`<div class="tk-skel" aria-hidden="true"><i style="width:72%"></i><i style="width:88%"></i><i style="width:64%"></i></div>`;body.setAttribute('aria-busy','true');
      pending={body,timer:setTimeout(()=>{
        pending=null;body.removeAttribute('aria-busy');draw();
      },380)};
    }
    function close(id){const i=views.findIndex(v=>v.id===id);if(i<0||views[i].fixed)return;const wasSel=i===TK8.index();views.splice(i,1);
      const next=wasSel?Math.min(i,views.length-1):TK8.index()>i?TK8.index()-1:TK8.index();build(next,true);if(wasSel)TK8.select(next,{source:'key'});
      Hash.set(KEY,next===0?null:views[next].id);touched(root);say(root,`已关闭视图，当前 ${views[TK8.index()].name}`);}
    root.addEventListener('click',e=>{const b=e.target.closest('[data-close]');if(b){close(b.dataset.close);}});
    qk(root,'add').addEventListener('click',()=>{
      if(views.length>=MAX)return;
      const id='v'+(++seq),base='视图 '+seq;
      views.push({id,base,name:base,custom:true,scope:'all',f:{}});
      build(views.length-1,true,true);
      Hash.set(KEY,id);touched(root);
      say(root,`已新建 ${base}，可选择统计范围`+(views.length===MAX?`，已达到 ${MAX} 个视图上限`:''));
    });
    AsOf.on(()=>load(TK8.index(),false));
    root.inspector={lookup:values.lookup,placeholder:'轻点指标或条形查看当前视图的明细'};
    function reset(){cancelLoad();views=SEED();seq=0;Hash.set(KEY,null,{push:false});build(0);}
    const h=Hash.get(KEY);build(Math.max(0,views.findIndex(v=>v.id===h)));if(h)touched(root);
    Hash.on(KEY,v=>{const i=views.findIndex(x=>x.id===v);TK8.select(i<0?0:i,{source:'hash'});});
    return {reset};
  };
