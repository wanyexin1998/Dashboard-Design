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
  const entries=demos.map(([id,n,title,en,group,gesture])=>{
    const label=document.querySelector('[data-filter="'+group+'"]').firstChild.textContent;
    const words=[n,title,en,label,kinds[group],gesture].join(' ').normalize('NFKC').toLowerCase();
    return {id,n,title,en,words};
  });
  function render(){
    const terms=input.value.normalize('NFKC').toLowerCase().trim().split(/\s+/);
    const favorites=only.getAttribute('aria-pressed')==='true';
    list.replaceChildren();
    for(const {id,n,title,en,words} of entries){
      if(favorites&&!saved.has(id))continue;
      if(!terms.every(term=>words.includes(term)))continue;
      const button=document.createElement('button');
      button.innerHTML='<b>'+n+'</b>'+title+'<small>'+en+'</small>'+(saved.has(id)?' ★':'');
      button.onclick=()=>jump(id);
      list.append(button);
    }
    count.textContent='找到 '+list.childElementCount+' 个组件';
    if(!list.childElementCount){
      const hint=document.createElement('p');
      hint.textContent=favorites&&!saved.size?'点击卡片右上角的书签即可收藏。':'没有匹配的组件，试试编号或更短的关键词。';
      list.append(hint);
    }
    list.scrollTop=0;
  }
  function show(){
    showMenu(false);
    input.value='';
    only.setAttribute('aria-pressed','false');
    render();
    dialog.showModal();
    input.focus();
  }
  open.onclick=show;
  if(!/Mac|iPhone|iPad/.test(navigator.platform))open.querySelector('kbd').textContent='Ctrl K';
  only.onclick=()=>{
    only.setAttribute('aria-pressed',String(only.getAttribute('aria-pressed')!=='true'));
    render();
  };
  input.oninput=render;
  dialog.querySelector('form button').onclick=()=>dialog.close();
  dialog.querySelector('form').onsubmit=e=>{e.preventDefault();list.querySelector('button')?.click();};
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
    if(e.isComposing)return;
    // A search field otherwise consumes Escape to clear itself, leaving the modal open.
    if(e.key==='Escape'){e.preventDefault();dialog.close();return;}
    if(!['ArrowUp','ArrowDown'].includes(e.key))return;
    e.preventDefault();
    const next=e.key==='ArrowDown'?e.target.nextElementSibling:e.target.previousElementSibling;
    if(list.contains(e.target))(next||input).focus();
    else (e.key==='ArrowDown'?list.querySelector('button'):list.querySelector('button:last-child'))?.focus();
  });
  document.addEventListener('keydown',e=>{
    if(e.isComposing)return;
    if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){
      e.preventDefault();
      if(!dialog.open)show();else input.select();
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
