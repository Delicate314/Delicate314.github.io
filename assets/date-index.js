// The timeline decides which days are available and in what order.
// Read its visible elements only when the reader asks for a date.
(() => {
  "use strict";
  const root=document.getElementById("moments");
  const $=id=>document.getElementById(id);
  const dialog=$("day-index"), open=$("di-open"), list=$("di-links");
  if(!root||!open||!list||typeof dialog?.showModal!=="function")return;
  const year=$("di-year"), previous=$("di-prev"), next=$("di-next"), all=$("di-all");
  const months=Array.from($("di-months").querySelectorAll("button"));
  const platforms={w:"朋友圈",q:"QQ 说说",qw:"两边都有"};
  let pages,years,month,here;

  function collect() {
    const viewport=window.innerHeight;
    const edge=root.querySelector(".moment-index").getBoundingClientRect();
    const top=matchMedia("(max-width:760px)").matches?Math.max(0,edge.bottom):24;
    pages=new Map();
    let candidate,first;
    for(const el of root.querySelectorAll(".moment-year:not([hidden]) .moment:not([hidden])")){
      const date=el.querySelector("time").dateTime, y=date.slice(0,4);
      if(!pages.has(y))pages.set(y,[]);
      const row={el,date,month:date.slice(5,7),title:el.querySelector("h3").textContent};
      pages.get(y).push(row);
      const box=el.getBoundingClientRect();
      if(box.bottom<=top+6||box.top>=viewport)continue;
      if(location.hash==="#"+el.id)candidate=row;
      if(!first)first=row;
    }
    years=[...pages.keys()].sort();
    here=candidate||first;
  }

  function items() {
    const y=year.value;
    const rows=pages.get(y).filter(item=>!month||item.month===month);
    const header=$("year-"+y).querySelector("span");
    const when=month?Number(month)+" 月":header.hidden?y+" 年":header.textContent;
    $("di-count").textContent=when+" · "+rows.length+" 则";
    all.setAttribute("aria-pressed",String(!month));
    for(const b of months)b.setAttribute("aria-pressed",String(b.dataset.month===month));
    const frag=document.createDocumentFragment();
    const url=new URL(root.querySelector(".timeline-imprint a").href);
    let active;
    for(const row of rows){
      const a=document.createElement("a");
      url.hash=row.el.id;
      a.href=url.href;
      const d=document.createElement("time");
      d.dateTime=row.date;
      d.textContent=row.date.slice(5).replace("-",".");
      const label=document.createElement("b"), platform=document.createElement("small");
      label.textContent=row.title;
      platform.textContent=platforms[row.el.dataset.source];
      a.append(d,label,platform);
      if(rows.length<=3) {
        const preview=row.el.querySelector(".moment-copy p").cloneNode(true);
        preview.setAttribute("aria-hidden","true");
        a.append(preview);
      }
      if(row===here){
        a.setAttribute("aria-current","location");
        active=a;
      }
      frag.append(a);
    }
    list.dataset.size=Math.min(rows.length,4);
    list.replaceChildren(frag);
    list.scrollTop=active?active.offsetTop-Math.max(0,(list.clientHeight-active.offsetHeight)/2):0;
  }

  function turn(y) {
    if(!pages.has(y))return;
    year.value=y;
    $("di-year-text").textContent=y+" 年";
    const pos=years.indexOf(y), focused=document.activeElement;
    for(const [button,index] of [[previous,pos-1],[next,pos+1]]) {
      button.disabled=!years[index];
      if(!button.disabled)button.setAttribute("aria-label","查看 "+years[index]+" 年");
      else button.setAttribute("aria-label",button===previous?"已到最早一年":"已到最近一年");
      if(button.disabled&&button===focused)year.focus({preventScroll:true});
    }
    month="";
    for(const b of months){
      const key=b.dataset.month;
      const n=pages.get(y).filter(row=>row.month===key).length;
      b.disabled=!n;
      b.setAttribute("aria-label",Number(key)+" 月，"+(n?n+" 则":"无记录"));
      b.querySelector("span").style.setProperty("--notes",n);
    }
    items();
  }

  open.addEventListener("click",()=>{
    collect();
    if(!years.length)return;
    const selected=root.querySelector(".moment-years [aria-current]")?.textContent;
    year.replaceChildren(...[...pages].map(([y,rows])=>new Option(y+" 年 · "+rows.length+" 则",y)));
    const story=root.querySelector('.story-box:not([hidden]) [data-story]:not([hidden]) h2');
    const source=root.querySelector('[data-source-pick][aria-pressed="true"]');
    const scope=source?.dataset.sourcePick?source.textContent:"";
    $("di-scope").textContent=[story?.textContent,scope].filter(Boolean).join(" · ")||"朋友圈与说说";
    dialog.showModal();
    turn(here?.date.slice(0,4)||(pages.has(selected)?selected:year.value));
  });
  previous.addEventListener("click",()=>turn(years[years.indexOf(year.value)-1]));
  next.addEventListener("click",()=>turn(years[years.indexOf(year.value)+1]));
  year.addEventListener("change",()=>turn(year.value));
  for(const button of months)button.addEventListener("click",()=>{
    month=month===button.dataset.month?"":button.dataset.month;
    items();
  });
  all.addEventListener("click",()=>{month="";items();});
  list.addEventListener("click",e=>{
    const a=e.target.closest("a");
    if(!a||e.defaultPrevented||e.button||e.metaKey||e.shiftKey||e.ctrlKey||e.altKey)return;
    const target=$(a.hash.slice(1));
    if(!target||target.hidden)return;
    e.preventDefault();
    dialog.close();
    const focusDay=()=>target.querySelector(".date-pin").focus({preventScroll:true});
    if(location.hash!==a.hash) {
      addEventListener("hashchange",focusDay,{once:true});
      location.hash=a.hash;
    } else {
      target.scrollIntoView({block:"start",behavior:"instant"});
      focusDay();
    }
  });
  const close=()=>{if(dialog.open)dialog.close();};
  $("di-close").addEventListener("click",close);
  addEventListener("hashchange",close);
  addEventListener("popstate",close);
  addEventListener("pagehide",close);
  open.hidden=false;
})();
