// Catalogue navigation never changes the demo's #! state.
try {
  const dialog=document.querySelector('#catalog'), input=dialog.querySelector('input');
  const open=document.querySelector('.index-open'), only=dialog.querySelector('.catalog-head button');
  const list=dialog.querySelector('.catalog-list'), count=dialog.querySelector('[role=status]');
  const menu=document.querySelector('.menu-open'), nav=document.querySelector('#site-nav');
  const storageKey='chart-studies-bookmarks';
  const saved=new Set();
  try {
    const ids=JSON.parse(localStorage.getItem(storageKey));
    if(Array.isArray(ids))for(const id of ids)if(demos.some(d=>d[0]===id))saved.add(id);
  } catch {}
  function showMenu(on){
    menu.setAttribute('aria-expanded',String(on));
    nav.classList.toggle('open',on);
  }
  menu.onclick=()=>{
    showMenu(!nav.classList.contains('open'));
    if(nav.classList.contains('open'))nav.querySelector('a').focus();
  };
  // A regular fragment would discard the demo state on reload.
  document.querySelectorAll('.nav a,.brand').forEach(link=>link.addEventListener('click',event=>{
    if(!location.hash.startsWith('#!')||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
    event.preventDefault();
    const section=link.hash?document.querySelector(link.hash):document.querySelector('main');
    section.tabIndex=-1;
    section.focus({preventScroll:true});
    if(link.hash)section.scrollIntoView();else window.scrollTo(0,0);
  }));
  document.addEventListener('click',event=>{
    if(!menu.contains(event.target))showMenu(false);
  });
  document.addEventListener('focusin',event=>{
    if(!nav.contains(event.target)&&!menu.contains(event.target))showMenu(false);
  });
  for(const [id] of demos){
    const button=document.querySelector('#'+id+' .save-study');
    const paint=()=>{
      button.setAttribute('aria-pressed',String(saved.has(id)));
      button.title=saved.has(id)?'取消收藏':'收藏到组件索引';
    };
    paint();
    button.onclick=()=>{
      if(saved.has(id))saved.delete(id);else saved.add(id);
      paint();
      try{localStorage.setItem(storageKey,JSON.stringify([...saved]));}catch{}
    };
  }
  function jump(id){
    dialog.close();
    const card=document.getElementById(id);
    if(card.hidden)document.querySelector('[data-filter="all"]').click();
    card.querySelector('h2').focus({preventScroll:true});
    card.scrollIntoView({block:'start',behavior:ChartKit.reduced()||Math.abs(card.getBoundingClientRect().top)>innerHeight?'instant':'smooth'});
  }
  const kinds={
    progress:'图表 chart',time:'图表 chart',share:'图表 chart',structure:'图表 chart',
    kpi:'指标 KPI',filter:'筛选 filter',tabs:'页签 tab',table:'表格 table'
  };
  // Index the subject of each example as well as its formal name. The same
  // terms appear in the results so readers can tell why a card matched.
  const uses={
    '01':'运动消耗 · 千卡 · 超额完成',
    '02':'热力图 · 连续打卡 · 日历',
    '03':'专注分数 · 区间判定',
    '04':'专注时长 · 周月对比 · 日均',
    '05':'时间轴 · 深度专注 · 休息',
    '06':'步数趋势 · 周月年切换',
    '07':'步数目标 · 达标天数',
    '08':'时间分配 · 活动构成',
    '09':'屏幕时间 · 分类占比',
    '10':'活动时长 · 面积比较',
    '11':'活跃用户 · 平滑曲线',
    '12':'营收 · 成本 · 毛利率 · 双轴',
    '13':'利润变化 · 收支增减',
    '14':'市场份额 · 增长率 · 业务组合',
    '15':'营收拆分 · 层级关系',
    K01:'营收 · 订单 · 加载与重试',
    K02:'客单价 · 退款率 · 环比与同比',
    K03:'迷你趋势图 · 逐日营收与订单',
    K04:'营收达成率 · 时间进度 · 缺口',
    K05:'月度与年度目标 · 剩余业绩',
    K06:'交付及时率 · 响应时长 · 预警',
    K08:'区域排名 · 营收与增速',
    K09:'小时分布 · 日月年营收趋势',
    P01:'核心指标 · 环比与同比',
    P02:'累计营收 · 目标节奏 · 月底预测',
    P03:'营收 · 订单 · 客单价 · 退款率',
    P04:'经营概览 · 月季年对比',
    P05:'目标达成 · 状态 · 趋势排序',
    P07:'转化漏斗 · 访客到成交 · 流失',
    F01:'日期预设 · 滚动区间 · 月历',
    F02:'月历选区 · 本期与对比期',
    F03:'业务线 · 渠道比较 · 条形图',
    F04:'区域搜索 · 全选与半选',
    F05:'省市区 · 同名区县 · 地区路径',
    F06:'渠道与客群 · 交叉矩阵',
    F07:'移除条件 · 结果收窄 · 保留比例',
    F08:'省份 · 营收区间 · 批量应用',
    F09:'区域与渠道 · 交叉筛选 · 逐日营收',
    F10:'营收门槛 · 无结果 · 放宽条件',
    F11:'日历 · 截至日 · 目标巡检',
    T01:'概览与明细 · 趋势 · 七日均线',
    T02:'渠道 · 区域 · 营收与订单占比',
    T05:'待办计数 · 提醒 · 撤回',
    T06:'省份导航 · 更多菜单 · 区内排名',
    T07:'侧边导航 · 经营总览 · 渠道与区域',
    T08:'创建视图 · 关闭视图 · 加载 · 切换统计范围',
    B01:'区域明细 · 排序 · 下钻 · 跨页勾选',
    B03:'透视表 · 行列合计 · 逐格查看',
    B05:'区域与渠道 · 汇总 · 分组折叠',
    B06:'区域明细 · 省份占比 · 原位展开',
    B07:'本期与上月同期 · 营收与订单'
  };
  const fold=s=>s.normalize('NFKC').toLowerCase();
  const entries=demos.map(([id,n,title,en,group,gesture])=>{
    const label=document.querySelector('[data-filter="'+group+'"]').firstChild.textContent;
    const purpose=uses[n]||gesture;
    const extra=[gesture,label,...kinds[group].split(' ')];
    const visible=fold([n,title,en,purpose].join(' '));
    const words=visible+' '+fold(extra.join(' '));
    const button=document.createElement('button');
    button.type='button';
    button.innerHTML='<b></b><span class="catalog-copy"><span></span><span></span></span><small></small><span class="catalog-pin"><span class="sr-only">已收藏</span></span>';
    const [code,copy,english,pin]=button.children;
    button.onclick=()=>jump(id);
    function paint(terms){
      pin.hidden=!saved.has(id);
      highlight(code,n,terms);
      highlight(copy.firstChild,title,terms);
      highlight(english,en,terms);
      // An interaction or group name can be the only matching text.
      const details=terms.filter(t=>!visible.includes(t)).map(t=>extra.find(v=>fold(v).includes(t)));
      // Include the use case even when every result matches the same group.
      highlight(copy.lastChild,[...new Set([...details,purpose])].join(' · '),terms);
    }
    return {id,n,words,button,paint};
  });
  const empty=dialog.querySelector('.catalog-empty');
  const reset=empty.querySelector('button');
  const badge=only.querySelector('span');
  function highlight(field,value,terms){
    // Keep the search string out of HTML and regular expressions.
    const normalized=fold(value);
    const matches=[];
    for(const word of terms){
      const start=normalized.indexOf(word);
      if(start>=0)matches.push([start,start+word.length]);
    }
    if(!matches.length){field.textContent=value;return;}
    field.replaceChildren();
    let end=0;
    for(const [a,b] of matches.sort((x,y)=>x[0]-y[0]||y[1]-x[1])){
      if(a<end)continue;
      const mark=document.createElement('mark');
      mark.textContent=value.slice(a,b);
      field.append(value.slice(end,a),mark);end=b;
    }
    field.append(value.slice(end));
  }
  function render(){
    const terms=fold(input.value).trim().split(/\s+/).filter(Boolean).map(s=>s.replace(/^([kpfbt])(\d)$/,(_,prefix,i)=>prefix+'0'+i));
    const favorites=only.getAttribute('aria-pressed')==='true';
    const byNumber=terms.length===1&&/^\d{2}$/.test(terms[0]);
    const matches=entries.filter(e=>byNumber?e.n===terms[0]:terms.every(term=>e.words.includes(term)));
    const visible=favorites?matches.filter(e=>saved.has(e.id)):matches;
    const fragment=document.createDocumentFragment();
    for(const entry of visible){
      entry.paint(terms);
      fragment.append(entry.button);
    }
    list.replaceChildren(fragment);
    list.hidden=!visible.length;
    empty.hidden=!!visible.length;
    badge.textContent=saved.size?' '+saved.size:'';
    count.textContent='找到 '+visible.length+' 个组件';
    if(!visible.length){
      const none=favorites&&!saved.size,expand=favorites&&matches.length>0;
      empty.querySelector('strong').textContent=none?'还没有收藏':expand?'收藏中没有匹配项':'没有找到匹配项';
      empty.querySelector('p').textContent=none?'点击卡片右上角的书签，即可在这里找到它。':expand?
        '全部组件中有 '+matches.length+' 个匹配项。':'试试编号或用途，比如 K04、毛利率、跨页勾选。';
      reset.textContent=none?'浏览全部组件':expand?'查看全部匹配项':'清空搜索';
      reset.onclick=()=>{
        if(none||!expand)input.value='';
        if(none||expand)only.setAttribute('aria-pressed','false');
        render();input.focus();
      };
    }
    list.scrollTop=0;
  }
  function fitSearch(){
    if(!dialog.open)return;
    const view=ChartKit.keyboardViewport();
    dialog.classList.toggle('compact',(view?view.height:innerHeight)<300);
    dialog.style.marginBlockStart=view?view.top+8+'px':'';
    dialog.style.maxHeight=view?Math.max(0,view.height-16)+'px':'';
  }
  window.visualViewport?.addEventListener('resize',fitSearch);
  window.visualViewport?.addEventListener('scroll',fitSearch);
  function show(){
    showMenu(false);
    input.value='';
    only.setAttribute('aria-pressed','false');
    render();
    dialog.showModal();
    fitSearch();
    input.focus();
  }
  open.onclick=show;
  if(!/Mac|iPhone|iPad/.test(navigator.platform))open.querySelector('kbd').textContent='Ctrl K';
  only.onclick=()=>{
    only.setAttribute('aria-pressed',String(only.getAttribute('aria-pressed')!=='true'));
    render();
  };
  input.onfocus=()=>{list.scrollTop=0;};
  const editing=ChartKit.searchEvents(input,render);
  dialog.querySelector('form button').onclick=()=>dialog.close();
  dialog.querySelector('form').onsubmit=e=>{e.preventDefault();if(!editing(e))list.querySelector('button')?.click();};
  function onBackdrop(event){
    if(event.target!==dialog)return false;
    const r=dialog.getBoundingClientRect();
    return event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom;
  }
  let backdropDown=false;
  dialog.addEventListener('pointerdown',event=>{backdropDown=onBackdrop(event);});
  dialog.addEventListener('click',event=>{
    if(backdropDown&&onBackdrop(event))dialog.close();
    backdropDown=false;
  });
  dialog.addEventListener('keydown',e=>{
    if(editing(e))return;
    // A search field otherwise consumes Escape to clear itself, leaving the modal open.
    if(e.key==='Escape'){e.preventDefault();dialog.close();return;}
    if(!['ArrowUp','ArrowDown'].includes(e.key))return;
    e.preventDefault();
    const next=e.key==='ArrowDown'?e.target.nextElementSibling:e.target.previousElementSibling;
    if(list.contains(e.target))(next||input).focus();
    else (e.key==='ArrowDown'?list.querySelector('button'):list.querySelector('button:last-child'))?.focus();
  });
  document.addEventListener('keydown',e=>{
    if(editing(e))return;
    if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){
      e.preventDefault();
      if(!dialog.open)show();else{input.focus();input.select();list.scrollTop=0;}
    }
    if(e.key==='Escape'&&nav.classList.contains('open')){showMenu(false);menu.focus();}
  });
} catch(error) { console.error('组件索引',error); }

// Read the same tokens as the live charts, including local theme overrides.
try {
  const palettes=document.querySelector('.palettes'),copy=document.querySelector('.copy-color');
  const info=document.querySelector('.color-info'),label=info.querySelector('span'),code=info.querySelector('code');
  const brand=[['松绿','--pine'],['纸白','--paper'],['墨色','--ink'],['次要文字','--muted'],['浅绿','--tint'],['金色','--brass']];
  const chart=[['画布','--c-surface'],['金黄','--s-gold'],['鼠尾草绿','--s-sage'],['雾蓝','--s-blue'],['淡紫','--s-purple'],['橙色','--s-orange']];
  let selected=null,resetTimer;
  function pick(button){
    clearTimeout(resetTimer);
    selected?.setAttribute('aria-pressed','false');
    selected=button;
    selected.setAttribute('aria-pressed','true');
    label.textContent=selected.dataset.name+' · '+selected.dataset.token;
    code.textContent=selected.dataset.hex;
    copy.textContent='复制色值';
  }
  const group=document.createDocumentFragment();
  for(const [theme,name,colors] of [['brand','品牌',brand],['dark','深色',chart],['light','浅色',chart]]){
    const row=document.createElement('div');
    row.className='palette-row';
    if(theme!=='brand')row.dataset.chartTheme=theme;
    const title=document.createElement('span');title.className='palette-name';title.textContent=name;row.append(title);
    for(const [color,token] of colors){
      const button=document.createElement('button');
      button.type='button';button.className='swatch';
      button.dataset.token=token;button.dataset.name=name+' '+color;
      button.style.backgroundColor='var('+token+')';
      button.setAttribute('aria-pressed','false');
      row.append(button);
    }
    group.append(row);
  }
  palettes.append(group);
  const buttons=[...palettes.querySelectorAll('button')];
  for(const button of buttons){
    const hex=getComputedStyle(button).getPropertyValue(button.dataset.token).trim().toUpperCase();
    button.dataset.hex=hex;
    button.title=button.dataset.name+' '+hex;
    button.setAttribute('aria-label',button.title);
  }
  pick(buttons[0]);
  palettes.addEventListener('click',e=>{
    const button=e.target.closest('button');
    if(button)pick(button);
  });
  copy.onclick=async()=>{
    const value=code.textContent;
    clearTimeout(resetTimer);
    try {
      await navigator.clipboard.writeText(value);
      if(value!==code.textContent)return;
      copy.textContent='已复制';
      label.textContent=selected.dataset.name+' · 色值已复制';
    } catch {
      if(value!==code.textContent)return;
      window.getSelection()?.selectAllChildren(code);
      label.textContent='已选中色值，请手动复制';
    }
    resetTimer=setTimeout(()=>{
      copy.textContent='复制色值';
      label.textContent=selected.dataset.name+' · '+selected.dataset.token;
    },2300);
  };
} catch(error){console.error('设计规范配色',error);}
