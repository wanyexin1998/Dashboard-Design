
  /* ---------- table demos ---------- */
  const regionRows=()=>{const c=q({},'region'),b=qBase({},'region'),tot=q({}).rev;return REG.map(r=>({id:r.id,name:r.name,rev:c.get(r.id).rev,ord:c.get(r.id).ord,base:b.get(r.id).rev,baseOrd:b.get(r.id).ord,share:c.get(r.id).rev/tot}));};
  const provRows=rid=>{const reg=q({regions:[rid]}).rev;return GEO[rid].map(p=>{const g=FD.geo(rid+'.'+p[0]);return {id:rid+'.'+p[0],name:p[1],region:rid,rev:g.rev,ord:g.ord,base:g.base,share:g.rev/reg,kids:!!p[4]};});};
  const colAmount=(id,label,extra={})=>({id,label,num:true,sum:true,sortable:true,type:'amount',value:r=>r[id],...extra});
  const colCount=(id,label,extra={})=>({id,label,num:true,sum:true,sortable:true,type:'count',value:r=>r[id],...extra});
  const colDelta=(id,label,cur,base,extra={})=>({id,label,num:true,sortable:true,type:'delta',value:r=>dlt(r[cur],r[base]),sortValue:r=>r[base]?r[cur]/r[base]-1:null,...extra});

  /* ---------- B01 · detail table with configurable row action (decision D5) and paging (D7) ---------- */
  ChartDemos.tbl_detail=(root,C)=>{
    const ACTIONS=[['inspect','只读'],['drill','下钻'],['select','勾选'],['filter','联动']];
    let gran='region',action='inspect',drillTo=null,T=null,linked=[],picked=[];
    root.classList.add('ftt-host');
    root.innerHTML=`${bar('DETAIL','明细表',`
      <div class="tb-option"><span class="ftt-lab">粒度</span>${seg('粒度',[['region','区域'],['day','区域 × 日']],'region','g-gran')}</div>
      <div class="tb-option"><span class="ftt-lab">行点击</span>${seg('行点击',ACTIONS,'inspect','g-act')}</div>`)}
      <div class="tb-ctx" data-k="ctx"></div>
      <div data-k="tb"></div>
      <div class="ftt-panel" data-k="side" hidden><h4>LINKED<b>联动结果 · 渠道构成</b></h4><div class="fk-hbars" data-k="side-bars"></div></div>
      <p class="ftt-note" data-k="note"></p>`;
    caption(root);
    const setGran=segWire(root.querySelector('.g-gran'),g=>{gran=g;drillTo=null;linked=[];picked=[];if(gran==='day'&&action==='drill'){action='inspect';setAct('inspect');}build();say(root,g==='day'?'粒度：区域 × 日，超过 50 行自动分页':'粒度：区域');});
    const setAct=segWire(root.querySelector('.g-act'),a=>{if(gran==='day'&&a==='drill'){setAct(action);say(root,'逐日明细没有下级，不能下钻');return;}action=a;drillTo=null;linked=[];picked=[];build();say(root,`行点击：${ACTIONS.find(x=>x[0]===a)[1]}`);});
    const drill=root.querySelector('.g-act [data-choice=drill]');
    root.querySelector('.g-act [data-choice=filter]').dataset.focusHome='';
    const rowName=r=>r.day?r.date+' · '+r.name:r.name;
    const linkName=id=>rowName(T.rows().find(r=>r.id===id));
    const NOTES={
      inspect:'<b>只读模式</b>下，点选任一行查看明细。也可以用 ↑ ↓ 逐行浏览。',
      drill:'带有 <b>›</b> 的行可以展开明细。点击整行或按 Enter 进入下一级，点击上方路径返回。',
      select:'<b>勾选多行</b>查看合计。点击表头复选框全选，按空格键切换当前行。',
      filter:'<b>点选区域</b>后，下方的渠道构成会同步更新。再次点选即可移除。'
    };
    function rows(){if(gran==='day'){const E=AsOf.get(),out=[];for(let d=1;d<=E;d++)REG.forEach(r=>{const rev=FACT.regionDayRev[d-1][r.i]/10,ord=FACT.regionDayOrd[d-1][r.i];out.push({id:d+'-'+r.id,day:d,date:`9/${d} 周${WDN[wday(key(2026,9,d))]}`,name:r.name,region:r.id,rev,ord});});return out;}
      return drillTo?provRows(drillTo):regionRows();}
    function build(keepSort=false){
      const isDay=gran==='day',data=rows();
      // Row ids are compound (day + region) in the daily view. Discard only
      // rows that have fallen outside the reporting window.
      const valid=new Set(data.map(r=>r.id));
      linked=linked.filter(id=>valid.has(id));
      picked=picked.filter(id=>valid.has(id));
      drill.disabled=isDay;
      drill.title=isDay?'逐日明细没有下级':'按区域粒度时可下钻到省份';
      const cols=isDay?[{id:'date',label:'日期',rowHeader:true,value:r=>r.date,sortable:true,sortValue:r=>r.day*10+REG.findIndex(x=>x.id===r.region)},{id:'name',label:'区域',value:r=>r.name,cls:'mut'},colAmount('rev','营收（万元）'),colCount('ord','订单'),{id:'aov',label:'客单价（元）',num:true,sortable:true,type:'yuan',value:r=>aov(r.rev,r.ord)}]
        :[{id:'name',label:drillTo?'省份':'区域',rowHeader:true,value:r=>r.name},colAmount('rev','营收（万元）'),colCount('ord','订单'),{id:'aov',label:'客单价（元）',num:true,sortable:true,type:'yuan',value:r=>aov(r.rev,r.ord)},colDelta('mom','环比同期','rev','base'),{id:'share',label:drillTo?'占大区':'占比',type:'bar',value:r=>r.share}];
      T=TBK.create(qk(root,'tb'),{root,caption:isDay?'逐日 × 区域明细，可排序、分页':drillTo?`${regName(drillTo)}各省份明细`:'本月各区域明细',key:r=>r.id,rows:data,columns:cols,rowAction:action,
        rowName,selected:picked,filterOn:linked,sort:keepSort?T.sort():undefined,
        canDrill:r=>!drillTo&&!isDay,onDrill:r=>{drillTo=r.id;linked=[];build();T.el.tBodies[0].firstElementChild?.focus();say(root,`已下钻到 ${r.name}，共 ${T.rows().length} 个省份`);},
        onSelect:k=>{picked=k;ctx();},onFilter:k=>{linked=k;ctx();side();say(root,k.length?`已联动 ${k.map(linkName).join('、')}`:'已清除联动');},
        total:(rs,val)=>({[cols[0].id]:isDay?`合计 ${rs.length} 行`:'合计',rev:W(sum(rs.map(r=>val({id:'rev'},r)))),ord:N(sum(rs.map(r=>val({id:'ord'},r)))),aov:nf(Math.round(aov(sum(rs.map(r=>r.rev)),sum(rs.map(r=>r.ord))))),...(isDay?{}:{mom:deltaHTML(dlt(sum(rs.map(r=>r.rev)),sum(rs.map(r=>r.base)))),share:'100.0%'})}),
        read:r=>isDay?{title:`${r.date} · ${r.name}`,rows:[['营收',text(r.rev,'amount')],['订单',N(r.ord)+' 单'],['客单价',nf(Math.round(aov(r.rev,r.ord)))+' 元']],foot:'逐日明细来自区域 × 日事实表'}
          :{title:`${r.name} · 本月`,rows:[['营收',text(r.rev,'amount')],['订单',N(r.ord)+' 单'],['环比同期',dlt(r.rev,r.base).text],[drillTo?'占大区':'占全部',P(r.share)]],foot:action==='drill'&&!drillTo?'Enter 或点击整行下钻到省份':drillTo?'省份值 = 大区营收 × 该省占比':'同期 = 8 月相同天数'},
        onRender:()=>{}});
      const note=isDay&&action==='filter'?'点击行即可联动下方的渠道构成。多选按实际选中的日期和区域逐行汇总。':NOTES[action];
      qk(root,'note').innerHTML=note+(isDay?` 超过 50 行时自动分页，每页显示 20 行。`:'');
      ctx();side();}
    function ctx(){const el=qk(root,'ctx');
      el.classList.toggle('fk-applied',action==='filter');
      if(action==='drill')el.innerHTML=`<span class="crumb">${drillTo?`<button type="button" data-k="up">全部区域</button><span aria-hidden="true">›</span><b>${regName(drillTo)}</b>`:'<b>全部区域</b><span class="mut">· 点击有 › 的行下钻</span>'}</span>`;
      else if(action==='select'){const rs=T.rows().filter(r=>picked.includes(r.id));el.innerHTML=rs.length?`<span>已选 <b>${rs.length}</b> 行</span> · <span>合计 <b>${W(sum(rs.map(r=>r.rev)))}</b> 万元</span> · <span><b>${N(sum(rs.map(r=>r.ord)))}</b> 单</span> <button type="button" class="fk-btn ghost" data-k="clr">清除</button>`:'<span class="mut">勾选后显示营收和订单合计</span>';}
      else if(action==='filter'){el.innerHTML='';FK.applied(el,{items:linked.map(id=>({id,dash:true,label:`${gran==='day'?'日期与区域':'区域'} = <b>${linkName(id)}</b> · 来自 明细表`,aria:`联动：${linkName(id)}，来自明细表`})),onRemove:id=>{linked=linked.filter(x=>x!==id);T.setFilterOn(linked);ctx();side();},onClear:()=>{linked=[];T.setFilterOn([]);ctx();side();},empty:'点任一行联动下方渠道构成'});}
      else el.innerHTML=`<span class="mut">${gran==='day'?`每日分区域 · ${AsOf.get()*6} 行`:`按区域汇总 · ${REG.length} 个区域`}</span>`;
      el.querySelector('[data-k="up"]')?.addEventListener('click',()=>{const from=drillTo;drillTo=null;build();[...T.el.tBodies[0].rows].find(tr=>tr.dataset.key===from)?.focus();say(root,'已返回全部区域');});
      el.querySelector('[data-k="clr"]')?.addEventListener('click',()=>{
        T.clearSelection();
        T.el.querySelector('[data-k=all]')?.focus();
      });}
    function side(){
      const box=qk(root,'side');
      box.hidden=action!=='filter';
      if(box.hidden)return;
      // A union of day-region pairs must not be expanded into a Cartesian product.
      const series=gran==='day'&&linked.length
        ? T.rows().filter(r=>linked.includes(r.id)).map(r=>q({from:r.day,to:r.day,regions:[r.region]},'channel'))
        : [q({regions:linked.length?linked:null},'channel')];
      const values=FD.apportion(CH.map(c=>sum(series.map(s=>s.get(c.id).rev))));
      hbars(qk(root,'side-bars'),CH.map((c,i)=>({id:c.id,name:c.name,v:values[i]})));
    }
    AsOf.on(()=>build(true));
    root.inspector={targets:[],lookup:el=>T.lookup(el),placeholder:'轻点任一行查看读数'};
    function reset(){gran='region';action='inspect';drillTo=null;linked=[];picked=[];setGran('region');setAct('inspect');build();}
    build();
    return {reset};
  };

  /* ---------- B03 · cross tab with a size threshold (FineBI's warning) ---------- */
  ChartDemos.tbl_cross=(root,C)=>{
    const LIMIT=60,cells=new WeakMap();let dim='channel',forced=false,T=null;
    root.classList.add('ftt-host');
    root.innerHTML=`${bar('CROSS TAB','交叉表',`<span class="ftt-lab">列维度</span>${seg('列维度',[['channel','渠道'],['week','周'],['day','日']],'channel')}`)}
      <div class="tb-banner" data-k="banner" hidden></div>
      <div data-k="tb"></div>
      <p class="ftt-note">方向键可以逐格查看。右侧为各行小计，底部为各列合计。<b>合计按可见数值相加</b>。超过 ${LIMIT} 格时可自行决定是否展开。</p>`;
    caption(root,()=>'营收（万元） · '+monthSpan());
    const setDim=segWire(root.querySelector('.ftt-bar'),d=>{if(d==='day'&&!forced&&REG.length*colsFor(d).length>LIMIT){showBanner(d);setDim(dim);return;}dim=d;build();say(root,`列维度：${{channel:'渠道',week:'周',day:'日'}[d]}`);});
    function colsFor(d){const E=AsOf.get();if(d==='channel')return CH.map(c=>({id:c.id,label:c.name,f:{channels:[c.id]}}));
      if(d==='week'){const w=[];for(let a=1;a<=E;a+=7){const b=Math.min(a+6,E);w.push({id:'w'+a,label:shortSpan(key(2026,9,a),key(2026,9,b))+(b-a<6?'（未满）':''),f:{from:a,to:b}});}return w;}
      return Array.from({length:E},(_,i)=>({id:'d'+(i+1),label:`9/${i+1}`,f:{from:i+1,to:i+1}}));}
    function showBanner(d,focus=true){const n=REG.length*colsFor(d).length,b=qk(root,'banner');b.hidden=false;
      b.innerHTML=`<span>行 × 列 = ${REG.length} × ${colsFor(d).length} = <b>${n}</b> 格，超过 ${LIMIT} 格。按周查看更便于比较，也可以展开全部日期。</span><span class="fk-row"><button type="button" class="fk-btn" data-k="wk">改看周</button><button type="button" class="fk-btn" data-k="go">仍然展开</button></span>`;
      b.querySelector('[data-k="wk"]').addEventListener('click',()=>{b.hidden=true;dim='week';setDim('week');build();root.querySelector('.segmented [data-choice="week"]').focus();});
      b.querySelector('[data-k="go"]').addEventListener('click',()=>{b.hidden=true;forced=true;dim='day';setDim('day');build();root.querySelector('.segmented [data-choice=day]').focus();say(root,`已展开 ${colsFor(d).length} 列，可横向滚动`);});
      if(focus)b.querySelector('button').focus();}
    function build(){qk(root,'banner').hidden=true;const C_=colsFor(dim);
      // display-first aggregation: cells rounded, subtotals and totals are sums of displayed cells
      const rows=REG.map(r=>{const o={id:r.id,name:r.name};C_.forEach(c=>{o[c.id]=Math.round(q({...c.f,regions:[r.id]}).rev*10)/10;});o.sub=Math.round(sum(C_.map(c=>o[c.id]))*10)/10;return o;});
      const cols=[{id:'name',label:'区域 / '+{channel:'渠道',week:'周',day:'日'}[dim],rowHeader:true,value:r=>r.name},...C_.map(c=>({id:c.id,label:c.label,num:true,type:'amount',value:r=>r[c.id]})),{id:'sub',label:'小计',num:true,type:'amount',sortable:true,value:r=>r.sub,cls:'subtot'}];
      // The footer and all cell shares use the same displayed amounts.
      // Rebuild their lookup only when the dimension or reporting date changes.
      const totals=Object.fromEntries(cols.slice(1).map(c=>[c.id,Math.round(sum(rows.map(r=>r[c.id]))*10)/10]));
      const labels=new Map(rows.map(r=>[String(r.id),r]));
      T=TBK.create(qk(root,'tb'),{root,caption:`区域 × ${{channel:'渠道',week:'周',day:'日'}[dim]}营收交叉表（万元）`,key:r=>r.id,rows,columns:cols,
        total:()=>({name:'合计',...Object.fromEntries(Object.entries(totals).map(([k,v])=>[k,W(v)]))}),
        read:r=>({title:`${r.name} · 小计`,rows:[['小计',text(r.sub,'amount')],['占全部',P(totals.sub?r.sub/totals.sub:0)]],foot:'轻点数值查看交叉明细'}),
        onRender(){
          for(const el of tbHost.querySelectorAll('tbody td.num')){
            el.dataset.metricTarget='true';el.tabIndex=-1;
            const r=labels.get(el.parentElement.dataset.key),c=cols[el.cellIndex];
            const v=r[c.id],total=totals[c.id];
            let reading;
            cells.set(el,{el,read:()=>reading??={
              title:`${r.name} × ${c.label}`,
              rows:[['营收',text(v,'amount')],['占本行',P(r.sub?v/r.sub:0)],['占本列',P(total?v/total:0)]],
              foot:'十字高亮所在行列；小计与合计由显示值相加'
            }});
          }
        }
      });
    }
    const tbHost=qk(root,'tb');
    function highlight(td){
      tbHost.querySelectorAll('.xh,.xhit').forEach(x=>x.classList.remove('xh','xhit'));
      if(!td)return;
      for(const row of T.el.rows)row.cells[td.cellIndex]?.classList.add('xh');
      td.classList.replace('xh','xhit');
    }
    tbHost.addEventListener('pointerover',e=>highlight(e.target.closest('tbody td.num')));
    tbHost.addEventListener('pointerleave',()=>highlight(tbHost.querySelector('tbody td.num:focus-visible')));
    tbHost.addEventListener('focusin',e=>highlight(e.target.closest('tbody td.num')));
    tbHost.addEventListener('focusout',()=>highlight(null));
    // The entire body remains one Tab stop. Right enters a row and Left returns to the row header.
    tbHost.addEventListener('keydown',e=>{
      const row=e.target.closest('tbody tr');
      if(!row||e.altKey||e.metaKey||e.ctrlKey||e.shiftKey)return;
      const cell=e.target.closest('td.num');
      if(!cell&&e.key!=='ArrowRight')return;
      const rows=T.el.tBodies[0].rows;
      let i=row.sectionRowIndex,j=cell?.cellIndex||0;
      switch(e.key){
        case 'ArrowLeft':j--;break;
        case 'ArrowRight':j++;break;
        case 'ArrowUp':i--;break;
        case 'ArrowDown':i++;break;
        case 'Home':j=1;break;
        case 'End':j=row.cells.length-1;break;
        default:return;
      }
      e.preventDefault();e.stopPropagation();
      const next=rows[Math.max(0,Math.min(rows.length-1,i))];
      const target=j>0?next.cells[Math.min(j,next.cells.length-1)]:next;
      target.focus({preventScroll:true});
      target.scrollIntoView({block:'nearest',inline:'nearest'});
    });
    AsOf.on(()=>{
      // A change elsewhere can push an already-open daily grid over the limit.
      // Keep the keyboard on the initiating control and offer the same choice here.
      if(dim==='day'&&!forced&&REG.length*colsFor(dim).length>LIMIT){
        dim='week';setDim(dim);build();showBanner('day',false);
        say(root,'日维度已超过 '+LIMIT+' 格，暂按周显示，可选择仍然展开。');
      }else build();
    });
    root.inspector={targets:[],lookup:el=>cells.get(el)||T.lookup(el),placeholder:'轻点数值查看行列交叉处的明细'};
    function reset(){dim='channel';forced=false;setDim('channel');build();}
    build();
    return {reset};
  };

  /* ---------- B05 · grouped rows with subtotals (one tbody per group, th scope=rowgroup) ---------- */
  // Hand-built tables (B05 / B06) follow TableKit's rule: the scroll box becomes a named, focusable region only while it overflows.
  // One tab stop for the visible hierarchy. Never move focus into a collapsed row.
  function rowNavigation(table){
    let current;
    const rows=()=>[...table.querySelectorAll('tbody tr:not([hidden])')];
    const item=row=>row.querySelector('.tb-exp')||row;
    function mark(row){
      current=row.dataset.key;
      rows().forEach(r=>item(r).tabIndex=r===row?0:-1);
    }
    table.addEventListener('focusin',e=>{
      const row=e.target.closest('tbody tr');
      if(row)mark(row);
    });
    table.addEventListener('keydown',e=>{
      if(e.altKey||e.metaKey||e.ctrlKey)return;
      const row=e.target.closest('tbody tr');
      if(!row)return;
      const visible=rows(),i=visible.indexOf(row);
      let next;
      if(e.key==='Home')next=0;
      else if(e.key==='End')next=visible.length-1;
      else if(e.key==='ArrowDown')next=i+1;
      else if(e.key==='ArrowUp')next=i-1;
      else if(e.key==='ArrowLeft'&&item(row)===row){
        next=i-1;
        while(next>0&&item(visible[next])===visible[next])next--;
      }else if(e.key==='ArrowRight'&&item(row).getAttribute('aria-expanded')==='true')next=i+1;
      else return;
      e.preventDefault();
      e.stopPropagation();
      if(visible[next])item(visible[next]).focus();
    },true);
    return ()=>{
      const visible=rows();
      if(visible.length)mark(visible.find(r=>r.dataset.key===current)||visible[0]);
    };
  }
  function scrollRegion(wrap,capId){
    const syncRows=rowNavigation(wrap.querySelector('table'));
    const viewport=tableViewport(wrap,capId);
    return ()=>{syncRows();viewport.fit();};
  }
  ChartDemos.tbl_group=(root,C)=>{
    let open=new Set(['east','south']);
    const cap=nid('grp');
    root.classList.add('ftt-host');
    root.innerHTML=`${bar('GROUPED','分组小计','<button type="button" class="fk-btn" data-k="all">全部展开</button><button type="button" class="fk-btn" data-k="none">全部收起</button>')}
      <div class="tb-wrap"><table class="tb" data-k="t"><caption id="${cap}" class="sr-only">区域 × 渠道分组表，组头含小计</caption><thead><tr><th scope="col">区域 / 渠道</th><th scope="col" class="num">营收（万元）</th><th scope="col" class="barcol">组内占比</th><th scope="col" class="num">占全部</th><th scope="col" class="num">订单</th></tr></thead></table></div>
      <p class="ftt-note"><b>组头始终显示小计。</b>展开后先看渠道在组内的占比，再比较各组在全部营收中的占比。↑ ↓ 逐行查看，← 返回组头或收起。</p>`;
    caption(root);
    const table=qk(root,'t'),fit=scrollRegion(table.parentElement,cap);let data=[];
    function render(){const tot=q({}),byR=q({},'region');data=REG.map(r=>{const c=q({regions:[r.id]},'channel'),members=CH.map(x=>({id:r.id+'-'+x.id,name:x.name,rev:c.get(x.id).rev,ord:c.get(x.id).ord})).sort((a,b)=>b.rev-a.rev);
        const rv=FD.apportion(members.map(m=>m.rev)),ov=FD.apportion(members.map(m=>m.ord),1);members.forEach((m,i)=>{m.rv=rv[i];m.ov=ov[i];});return {r,members,rev:sum(rv),ord:sum(ov)};});
      const grand=sum(data.map(g=>g.rev)),grandO=sum(data.map(g=>g.ord));
      table.querySelectorAll('tbody,tfoot').forEach(x=>x.remove());
      data.forEach(g=>{const tb=document.createElement('tbody'),gid=`${cap}-${g.r.id}`,isOpen=open.has(g.r.id);
        tb.innerHTML=`<tr class="grp" data-key="${g.r.id}" data-metric-target="true"><th scope="rowgroup" id="${gid}"><button type="button" class="tb-exp" aria-expanded="${isOpen}" aria-controls="${g.members.map(m=>gid+'-'+m.id).join(' ')}" aria-label="${isOpen?'收起':'展开'} ${g.r.name}">▸</button>${g.r.name} <span class="sub">${g.members.length} 个渠道 · 小计</span></th><td class="num">${W(g.rev)}</td><td class="barcol"></td><td class="num">${P(g.rev/grand)}</td><td class="num">${N(g.ord)}</td></tr>`+
          g.members.map(m=>`<tr class="member" id="${gid}-${m.id}" data-key="${m.id}" aria-label="${g.r.name} · ${m.name}，营收 ${WU(m.rv)}，订单 ${N(m.ov)} 单" data-metric-target="true" tabindex="-1"${isOpen?'':' hidden'}><th scope="row">${m.name}</th><td class="num">${W(m.rv)}</td><td class="barcol"><span class="tb-bar"><i style="width:${(m.rv/g.rev*100).toFixed(1)}%"></i></span><span class="tb-barv">${P(m.rv/g.rev)}</span></td><td class="num mut">${P(m.rv/grand)}</td><td class="num">${N(m.ov)}</td></tr>`).join('');
        table.appendChild(tb);});
      const tf=document.createElement('tfoot');tf.innerHTML=`<tr><th scope="row">合计</th><td class="num">${W(grand)}</td><td class="barcol"></td><td class="num">100.0%</td><td class="num">${N(grandO)}</td></tr>`;table.appendChild(tf);
      table.querySelectorAll('.tb-exp').forEach(b=>{b.addEventListener('click',()=>toggle(b.closest('tr').dataset.key,b));b.addEventListener('keydown',e=>{if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();e.stopPropagation();const k=b.closest('tr').dataset.key;if((e.key==='ArrowRight')!==open.has(k))toggle(k,b);}});});fit();}
    function toggle(k,btn){open.has(k)?open.delete(k):open.add(k);render();table.querySelector(`tr.grp[data-key="${k}"] .tb-exp`)?.focus();say(root,`${regName(k)} 已${open.has(k)?'展开':'收起'}`);}
    qk(root,'all').addEventListener('click',()=>{open=new Set(REG.map(r=>r.id));render();say(root,'已全部展开');});
    qk(root,'none').addEventListener('click',()=>{open.clear();render();say(root,'已全部收起');});
    AsOf.on(render);
    root.inspector={lookup:el=>{
      if(!el.matches('tr.grp,tr.member'))return null;
      const [region]=el.dataset.key.split('-'),g=data.find(x=>x.r.id===region);
      if(el.classList.contains('grp'))return {el,read:()=>({
        title:g.r.name+' · 区域小计',
        rows:[['营收',text(g.rev,'amount')],['占全部',P(g.rev/sum(data.map(x=>x.rev)))],
          ['订单',N(g.ord)+' 单'],['客单价',N(aov(g.rev,g.ord))+' 元']],
        foot:'含'+g.members.map(m=>m.name).join('、')+'。折叠不影响合计。'
      })};
      const m=g.members.find(x=>x.id===el.dataset.key);
      return {el,read:()=>({
        title:g.r.name+' · '+m.name,rows:[['营收',text(m.rv,'amount')],
          ['组内占比',P(m.rv/g.rev)],['组小计',text(g.rev,'amount')],['订单',N(m.ov)+' 单']],
        foot:'组内占比按所属区域的营收计算。'
      })};
    },placeholder:'轻点区域查看小计，轻点渠道查看组内占比'};
    function reset(){open=new Set(['east','south']);render();}
    render();
    return {reset};
  };

  /* ---------- B06 · expandable rows (separate expand button; the row itself does not drill) ---------- */
  ChartDemos.tbl_expand=(root,C)=>{
    let open=new Set(['east']);const cap=nid('exp');
    root.classList.add('ftt-host');
    root.innerHTML=`${bar('EXPANDABLE','可展开行','按 → 展开，按 ← 收起')}
      <div class="tb-wrap"><table class="tb" data-k="t"><caption id="${cap}" class="sr-only">区域可展开到省份</caption><thead><tr><th scope="col">区域 / 省份</th><th scope="col" class="num">营收（万元）</th><th scope="col" class="num">订单</th><th scope="col" class="num">环比同期</th><th scope="col" class="barcol">占比</th></tr></thead><tbody></tbody><tfoot></tfoot></table></div>
      <p class="ftt-note">点击区域左侧的箭头查看省份。<b>省份占比以所属区域为分母</b>，区域占比以总营收为分母。↑ ↓ 逐行查看，← 返回上级。</p>`;
    caption(root);
    const table=qk(root,'t'),tbody=table.tBodies[0],fit=scrollRegion(table.parentElement,cap);let rows=[],kids=new Map();
    function render(focusKey=null){rows=regionRows();const tot=sum(rows.map(r=>r.rev)),mx=Math.max(...rows.map(r=>r.rev));kids=new Map(rows.map(r=>[r.id,provRows(r.id)]));
      const rv=FD.apportion(rows.map(r=>r.rev)),ov=FD.apportion(rows.map(r=>r.ord),1);rows.forEach((r,i)=>{r.rv=rv[i];r.ov=ov[i];});
      tbody.innerHTML=rows.map(r=>{const ks=kids.get(r.id),isOpen=open.has(r.id),pv=FD.apportion(ks.map(k=>k.rev)),po=FD.apportion(ks.map(k=>k.ord),1);
        return `<tr data-key="${r.id}" aria-label="${r.name}，营收 ${WU(r.rv)}，订单 ${N(r.ov)} 单" data-metric-target="true" tabindex="-1"><th scope="row"><button type="button" class="tb-exp" aria-expanded="${isOpen}" aria-controls="${ks.map(k=>cap+'-'+k.id.replace('.','-')).join(' ')}" aria-label="${isOpen?'收起':'展开'} ${r.name} 的 ${ks.length} 个省份">▸</button>${r.name}</th><td class="num">${W(r.rv)}</td><td class="num">${N(r.ov)}</td><td class="num">${deltaHTML(dlt(r.rev,r.base))}</td><td class="barcol"><span class="tb-bar"><i style="width:${(r.rev/mx*100).toFixed(1)}%"></i></span><span class="tb-barv">${P(r.rv/tot)}</span></td></tr>`
          +ks.map((k,i)=>`<tr class="child" id="${cap}-${k.id.replace('.','-')}" data-key="${k.id}" aria-label="${r.name} · ${k.name}，营收 ${WU(pv[i])}，订单 ${N(po[i])} 单" data-metric-target="true" tabindex="-1"${isOpen?'':' hidden'}><th scope="row">${k.name}</th><td class="num">${W(pv[i])}</td><td class="num">${N(po[i])}</td><td class="num">${deltaHTML(dlt(k.rev,k.base))}</td><td class="barcol"><span class="tb-barv mut">占${r.name} ${P(pv[i]/r.rv)}</span></td></tr>`).join('');}).join('');
      table.tFoot.innerHTML=`<tr><th scope="row">合计</th><td class="num">${W(sum(rows.map(r=>r.rv)))}</td><td class="num">${N(sum(rows.map(r=>r.ov)))}</td><td class="num">${deltaHTML(dlt(sum(rows.map(r=>r.rev)),sum(rows.map(r=>r.base))))}</td><td class="barcol"></td></tr>`;
      tbody.querySelectorAll('.tb-exp').forEach(b=>{const k=b.closest('tr').dataset.key;b.addEventListener('click',()=>toggle(k));
        b.addEventListener('keydown',e=>{if(e.key==='ArrowRight'&&!open.has(k)||e.key==='ArrowLeft'&&open.has(k)){e.preventDefault();e.stopPropagation();toggle(k);}});});
      fit();if(focusKey)tbody.querySelector(`tr[data-key="${focusKey}"] .tb-exp`)?.focus();}
    function toggle(k){open.has(k)?open.delete(k):open.add(k);render(k);say(root,`${regName(k)} 已${open.has(k)?`展开 ${kids.get(k).length} 个省份`:'收起'}`);}
    AsOf.on(()=>render());
    root.inspector={targets:[],lookup:el=>{if(el.tagName!=='TR'||!tbody.contains(el))return null;const k=el.dataset.key,isKid=k.includes('.'),r=isKid?kids.get(k.split('.')[0]).find(x=>x.id===k):rows.find(x=>x.id===k);
      return r?{el,read:()=>({title:`${r.name} · 本月`,rows:[['营收',text(r.rev,'amount')],['订单',N(r.ord)+' 单'],['环比同期',dlt(r.rev,r.base).text]],foot:isKid?'省份值 = 大区营收 × 该省占比':'点行头的 ▸ 展开省份'})}:null;},placeholder:'点 ▸ 展开省份，轻点一行查看读数'};
    function reset(){open=new Set(['east']);render();}
    render();
    return {reset};
  };

  /* ---------- B07 · comparison column groups: real colspan headers + headers/id (decision D6), five states ---------- */
  ChartDemos.tbl_compare=(root,C)=>{
    const ST=C.stateChoices;let T=null;
    root.classList.add('ftt-host');
    root.innerHTML=`${bar('COLUMN GROUPS','对比列组',`<span class="ftt-lab">状态</span>${seg('表格状态',ST,'ok')}`)}
      <div data-k="tb"></div>
      <p class="ftt-note">按区域对照本期与上月同期。<b>每组列共用一个表头</b>，可直接比较营收与订单的变化。切换右上角的状态可预览加载、延迟和重试。</p>`;
    caption(root,()=>'营收及差额 · 万元');
    let pending;
    function changeState(s,delay=1600){
      clearTimeout(pending);
      T.setState(s);
      setSt(s);
      if(s==='loading')pending=setTimeout(()=>changeState('ok'),delay);
      say(root,'表格状态：'+ST.find(x=>x[0]===s)[1]);
    }
    const setSt=segWire(root.querySelector('.ftt-bar'),s=>changeState(s));
    function build(){const rows=regionRows().map(r=>({...r,diff:r.rev-r.base}));
      T=TBK.create(qk(root,'tb'),{root,caption:`本期 ${monthSpan()} 与基期 ${monthSpan(8)} 对比`,key:r=>r.id,rows,
        groups:[{id:'cur',label:`本期 ${monthSpan()}`,cols:['rev','ord'],tone:'a'},{id:'base',label:`基期 ${monthSpan(8)}`,cols:['base','baseOrd'],tone:'b'},{id:'chg',label:'变化',cols:['diff','mom'],tone:'c'}],
        columns:[{id:'name',label:'区域',rowHeader:true,value:r=>r.name},colAmount('rev','营收'),colCount('ord','订单'),colAmount('base','营收',{cls:'mut'}),colCount('baseOrd','订单',{cls:'mut'}),
          {id:'diff',label:'差额（万元）',num:true,sortable:true,value:r=>r.diff,render:(r,v)=>(v>=0?'+':K.MINUS)+W(Math.abs(v))},colDelta('mom','环比','rev','base')],
        total:(rs,val)=>{const a=sum(rs.map(r=>val({id:'rev'},r))),b=sum(rs.map(r=>val({id:'base'},r)));return {name:'合计',rev:W(a),ord:N(sum(rs.map(r=>val({id:'ord'},r)))),base:W(b),baseOrd:N(sum(rs.map(r=>val({id:'baseOrd'},r)))),diff:(a-b>=0?'+':K.MINUS)+W(Math.abs(a-b)),mom:deltaHTML(dlt(a,b))};},
        read:r=>({title:`${r.name} · 本期 vs 基期`,rows:[['本期营收',text(r.rev,'amount')],['基期营收',text(r.base,'amount')],['差额',(r.diff>=0?'+':K.MINUS)+text(Math.abs(r.diff),'amount')],['环比',dlt(r.rev,r.base).text],['订单',`${N(r.ord)} vs ${N(r.baseOrd)}`]],foot:'差额与环比由两个列组派生，不单独给数据'}),
        staleLabel:'数据延迟 8 小时',staleText:`上次更新 ${DATA.asOf.stale} · 显示上次成功获取的数据`,
        errorText:'数据源超时，已保留当前排序与截至日。',emptyText:'该时段没有可对比的区域（示例）',onRetry:()=>{changeState('loading',900);root.querySelector('[data-choice=loading]').focus();}});
      T.setExits([{label:'恢复正常数据',run:()=>{changeState('ok');root.querySelector('[data-choice=ok]').focus();}}]);}
    AsOf.on(()=>{const s=T.host.querySelector('.tb-stack').dataset.state,sort=T.sort();build();T.setSort(sort);T.setState(s);});
    root.inspector={targets:[],lookup:el=>T.lookup(el),placeholder:'轻点一行对照本期与基期'};
    function reset(){clearTimeout(pending);setSt('ok');build();}
    build();
    return {reset};
  };

  /* ---------- P05 · scorecard moved onto TableKit (three-state sort, look unchanged; decision D2) ---------- */
  ChartDemos.kpi_score=(root,C)=>{
    const {SC,MET}=KD,S=SC.month,M=S.cur,TM=DATA.target.month,SEV={bad:0,warn:1,good:2},{pace,band}=K;
    const YB=(b=>({...b,aov:b.rev*1e4/b.ord,refund:b.ref/b.ord}))(DATA.base.yoyM);
    const perDay=arr=>arr.map((v,i)=>v/MO.days[i]);
    const ROWS=[
      {id:'rev',cur:M.rev,target:TM.rev,ach:S.rate,trend:perDay(MO.rev),trendNote:'日均营收（未满月不吃亏）',status:()=>{const p=pace(S.rate,S.time);return {tone:p.tone==='warn'?'warn':'good',why:`达成 ${K.fmt(S.rate,'rate').num} vs 时间进度 ${K.fmt(S.time,'rate').num} → ${p.label}`};},tText:text(TM.rev,'amount',{short:true})},
      {id:'ord',cur:M.ord,target:TM.ord,ach:M.ord/TM.ord,trend:perDay(MO.ord),trendNote:'日均订单',status:()=>{const p=pace(M.ord/TM.ord,S.time);return {tone:p.tone==='warn'?'warn':'good',why:`达成 ${K.fmt(M.ord/TM.ord,'rate').num} vs 时间进度 ${K.fmt(S.time,'rate').num} → ${p.label}`};},tText:nf(TM.ord)},
      {id:'aov',cur:M.aov,target:TM.aov,ach:M.aov/TM.aov,trend:MO.rev.map((r,i)=>r*1e4/MO.ord[i]),trendNote:'月客单价',status:()=>{const r=M.aov/TM.aov;return {tone:r>=1?'good':r>=.95?'warn':'bad',why:`达成 ${K.fmt(r,'rate').num}：≥100% 正常 · 95–100% 关注 · <95% 异常`};},tText:nf(TM.aov)+' 元'},
      {id:'margin',cur:M.margin,target:TM.margin,ach:M.margin/TM.margin,trend:MO.margin,trendNote:'月毛利率',status:()=>{const r=M.margin/TM.margin;return {tone:r>=1?'good':r>=.95?'warn':'bad',why:`达成 ${K.fmt(r,'rate').num}：≥100% 正常 · 95–100% 关注 · <95% 异常`};},tText:'≥ '+K.fmt(TM.margin,'rate').num},
      {id:'refund',cur:M.refund,target:TM.refund,ach:TM.refund/M.refund,trend:MO.ref.map((r,i)=>r/MO.ord[i]),trendNote:'月退款率',status:()=>({tone:M.refund<=TM.refund?'good':M.refund<=TM.refund*1.2?'warn':'bad',why:`${K.fmt(M.refund,'rate',{d:2}).num} ≤ 上限 ${K.fmt(TM.refund,'rate').num}；减少为好，达成 = 上限 ÷ 实际`}),tText:'≤ '+K.fmt(TM.refund,'rate').num},
      {id:'ontime',cur:M.ontime,target:TM.ontime,ach:M.ontime/TM.ontime,trend:MO.ontime,trendNote:'月及时率',status:()=>({tone:band(M.ontime,[.95,TM.ontime],'up'),why:`原始值 ${nf(M.ontime*100,2)}%：≥98% 正常 · 95–98% 关注 · <95% 异常`}),tText:'≥ '+K.fmt(TM.ontime,'rate').num}
    ];
    ROWS.forEach(r=>{r.m=MET[r.id];r.st=r.status();r.d=change(r.cur,YB[r.id],r.m);});
    root.classList.add('kpi-host','kpi-wide');
    root.innerHTML=`<div class="kpi-bar"><span class="eyebrow">SCORECARD · 本月记分卡</span><div class="kpi-bar-end"><span class="kpi-period">${S.span} · 时间进度 ${K.fmt(S.time,'rate').num}</span></div></div><div data-k="tb"></div>`;
    const T=TBK.create(qk(root,'tb'),{root,caption:'本月记分卡，达成与状态列可排序（默认 → 降序 → 升序 → 默认）',key:r=>r.id,rows:ROWS,
      columns:[{id:'name',label:'指标',rowHeader:true,value:r=>r.m.name},
        {id:'cur',label:'本月',num:true,value:r=>r.cur,render:r=>text(r.cur,r.m.kind,{unit:r.m.unit,short:true})},
        {id:'target',label:'目标',num:true,value:r=>r.target,render:r=>r.tText},
        {id:'ach',label:'达成',num:true,sortable:true,value:r=>r.ach,render:r=>K.fmt(r.ach,'rate').num},
        {id:'yoy',label:'同比',num:true,value:r=>r.d,render:r=>deltaHTML(r.d)},
        {id:'trend',label:'1–9 月',value:r=>r.trend,render:r=>TBK.sparkSVG(r.trend,'var(--s-blue)',76,20,2.2)},
        {id:'status',label:'状态',sortable:true,value:r=>r.st.tone,render:r=>statusChip(r.st.tone),compare:(a,b,dir)=>{const v=(SEV[a.st.tone]-SEV[b.st.tone])||(a.ach-b.ach);return dir==='descending'?v:-v;}}],
      rowLabel:r=>`${r.m.name}，本月 ${text(r.cur,r.m.kind,{unit:r.m.unit})}，目标 ${r.tText}，达成 ${K.fmt(r.ach,'rate').num}，同比${r.d.dir} ${r.d.text.replace(K.MINUS,'')}，${K.STATUS[r.st.tone].label}`,
      read:r=>{const o={unit:r.m.unit,d:2};return {title:r.m.name+' · 本月',rows:[['本月',text(r.cur,r.m.kind,o)],['目标',r.tText],['达成',K.fmt(r.ach,'rate').num],['同比 '+YB.span,r.d.text+' · '+r.d.verdict],['状态',K.STATUS[r.st.tone].label,`var(--st-${r.st.tone})`]],foot:r.st.why+'。走势：'+r.trendNote+'，1–9 月。'};}});
    root.inspector={targets:[],lookup:T.lookup,placeholder:'轻点任一行查看判定依据'};
    function reset(){T.reset();}
    return {reset};
  };
  } catch (err) { try { const c=typeof console==='undefined'?null:console,f=c&&(c.error||c.log); if(typeof f==='function')f.call(c,'[筛选 / 页签 / 表格] 模块初始化失败',err); } catch (e) {} }
})();
