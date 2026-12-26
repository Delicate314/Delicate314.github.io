(() => {
  "use strict";
  const $ = (selector, root=document) => root.querySelector(selector);
  const all = (selector, root=document) => [...root.querySelectorAll(selector)];
  const replace = (el, children) => { for (const child of children) el.append(child); };
  const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches ||
    document.documentElement.dataset.motion === "off";
  const target = () => document.getElementById(location.hash.slice(1));

  function catalogue(group) {
    const menu=$(".journal-tabs",group), links=all("[data-show]",menu);
    const entries=all("[data-kind]",group), tagView=$(".life-tag",group);
    const heading=$("#entries",group);
    const select=(align=false)=>{
      const tag=new URLSearchParams(location.search).get("tag");
      const selected=links.find(a=>a.hash===location.hash) || links[0];
      const part=selected.dataset.show;
      for(const a of links) {
        if(a===selected && !tag)a.setAttribute("aria-current","page");
        else a.removeAttribute("aria-current");
        // A modified click on a tab should open the same unfiltered category.
        if(tag) a.setAttribute("href", location.pathname+"#"+a.dataset.show);
        else a.setAttribute("href","#"+a.dataset.show);
      }
      let count=0;
      for(const item of entries) {
        item.hidden=tag ? !JSON.parse(item.dataset.tags).includes(tag) :
          part!=="entries" && item.dataset.kind!==part;
        if(!item.hidden)count++;
      }
      $("#log-count",group).textContent=String(count).padStart(2,"0");
      tagView.hidden=!tag;
      $("span",tagView).textContent=!tag ? "" : count ? "# "+tag : "没有找到对应标签的日志。";
      if(align) heading.scrollIntoView({block:"start",behavior:"instant"});
    };
    for(const link of links)link.addEventListener("click",e=>{
      if(e.defaultPrevented || e.button || e.metaKey || e.altKey || e.ctrlKey || e.shiftKey) return;
      e.preventDefault();
      const address=location.pathname+link.hash;
      if(location.pathname+location.search+location.hash!==address)history.pushState(null,"",address);
      select(heading.getBoundingClientRect().top<0);
    });
    menu.hidden=false;
    const known=()=>links.some(a=>a.hash===location.hash);
    select(known());
    addEventListener("hashchange",()=>select(known()));
    addEventListener("popstate",()=>select(false));
    addEventListener("pageshow",e=>{if(e.persisted)select(false);});
  }

  function share(button) {
    const label=$("span",button), initial=label.textContent;
    const input=document.createElement("input");
    input.hidden=true;
    input.readOnly=true;
    input.className="entry-address";
    input.setAttribute("aria-label","日志链接，长按或复制");
    button.after(input);
    let timer, attempt=0;
    label.setAttribute("role","status");
    button.hidden=false;
    button.onclick=async()=>{
      const seq=++attempt;
      const url=new URL(location.pathname,location.origin);
      if(button.dataset.shareNote)url.hash=button.dataset.shareNote;
      else if(target() && /^(?:day-\d{8}|year-\d{4}|take-[a-z0-9-]+|bicycle|liner|cover-bicycle|liked-[a-z0-9-]+|film-[a-z0-9-]+)$/.test(target().id))url.hash=target().id;
      clearTimeout(timer);
      input.hidden=true;
      try {
        await navigator.clipboard.writeText(url.href);
        if(seq!==attempt)return;
        label.textContent="已复制";
      } catch {
        if(seq!==attempt)return;
        label.textContent="手动复制";
        input.value=url.href;
        input.hidden=false;
        input.focus({preventScroll:true});
        input.select();
      }
      timer=setTimeout(()=>{label.textContent=initial;},2400);
    };
    const reset=()=>{attempt++;input.hidden=true;clearTimeout(timer);label.textContent=initial;};
    addEventListener("hashchange",reset);
    input.addEventListener("blur",reset);
  }

  function historyOfDays(root) {
    const toolbar=$(".moment-toolbar",root), counter=$("#moment-count",root);
    const sources=all("[data-source-pick]",toolbar),order=$("#time-order",toolbar);
    const index=$(".moment-years",root), stream=$("#moment-stream",root);
    const years=all(".moment-year",root).map(el=>({
      el, mark:$("h2",el), link:$('a[href="#'+$("h2",el).id+'"]',index),
      days:all(".moment",el), list:$("ol",el)
    }));
    const chronology=years.flatMap(year=>year.days);
    const jump=$("#jump-year",root);
    jump.parentElement.hidden=false;
    jump.addEventListener("change",()=>{
      const y=shown.find(v=>v.mark.id===jump.value);
      if(!y)return;
      if(location.hash===y.link.hash)y.mark.scrollIntoView({block:"start"});
      else location.hash=y.mark.id;
    });
    let source="", oldest=false, reversed=false, current=null, shown=years;
    const arrange=()=>{
      const sorted=items=>oldest ? items.slice().reverse() : items;
      if(oldest!==reversed){
        for(const y of years)replace(y.list,sorted(y.days));
        replace(stream,sorted(years).map(y=>y.el));
        replace(index,sorted(years).map(y=>y.link));
        reversed=oldest;
      }
      for(const b of sources)b.setAttribute("aria-pressed",String(b.dataset.sourcePick===source));
      order.setAttribute("aria-pressed",String(oldest));
      $("span",order).textContent=oldest ? "看最近的" : "从早到晚读";
      for(const item of chronology)item.hidden=!!source && !item.dataset.source.includes(source);
      for(const y of years)y.link.hidden=y.el.hidden=y.days.every(item=>item.hidden);
      shown=sorted(years).filter(y=>!y.el.hidden);
      jump.replaceChildren(...shown.map(y=>{
        const size=y.days.filter(d=>!d.hidden).length;
        return new Option(y.link.textContent+" 年 · "+size+" 则",y.mark.id);
      }));
      current?.link.removeAttribute("aria-current");
      current=null;
      counter.textContent=chronology.filter(el=>!el.hidden).length+" 则";
      sync();
    };
    let frame=0;
    function sync(){
      if(frame)return;
      frame=requestAnimationFrame(()=>{
        frame=0;
        const edge=matchMedia("(max-width:760px)").matches?120:92;
        let here=shown[0];
        for(const year of shown)if(year.mark.getBoundingClientRect().top<=edge)here=year;
        const last=shown[shown.length-1];
        if(last && last.el.getBoundingClientRect().bottom<=innerHeight+18)here=last;
        if(!here || here===current)return;
        current?.link.removeAttribute("aria-current");
        current=here;
        jump.value=here.mark.id;
        here.link.setAttribute("aria-current","location");
        if(index.scrollWidth>index.clientWidth+1){
          const a=here.link.getBoundingClientRect(),b=index.getBoundingClientRect();
          if(a.left<b.left+5||a.right>b.right-5)index.scrollLeft+=(a.left+a.right-b.left-b.right)/2;
        }else if(index.scrollHeight>index.clientHeight+1){
          const a=here.link.getBoundingClientRect(),b=index.getBoundingClientRect();
          if(a.top<b.top||a.bottom>b.bottom)index.scrollTop+=(a.top+a.bottom-b.top-b.bottom)/2;
        }
      });
    }
    const record=(fragment="")=>{
      const u=new URL(location.pathname,location.origin);
      if(source)u.searchParams.set("from",source);
      if(oldest)u.searchParams.set("order","old");
      u.hash=fragment;
      history.replaceState(null,"",u.href);
    };
    const read=(align=false)=>{
      const params=new URLSearchParams(location.search);
      source=["q","w"].includes(params.get("from")) ? params.get("from") : "";
      oldest=params.get("order")==="old";
      const wanted=target();
      if(wanted&&source) {
        const card=wanted.closest(".moment"), year=wanted.closest(".moment-year");
        if((card&&!card.dataset.source.includes(source)) ||
           (year&&!all(".moment",year).some(e=>e.dataset.source.includes(source)))){
          source="";
          record(wanted.id);
        }
      }
      arrange();
      if(align&&wanted?.closest(".moment-year"))wanted.scrollIntoView({behavior:"instant",block:"start"});
    };
    const apply=()=>{
      record();
      arrange();
      if(toolbar.getBoundingClientRect().top<0)toolbar.scrollIntoView({behavior:reduced()?"instant":"smooth"});
    };
    for(const button of sources)button.onclick=()=>{source=button.dataset.sourcePick;apply();};
    order.onclick=()=>{oldest=!oldest;apply();};
    toolbar.hidden=false;
    read(true);
    addEventListener("hashchange",()=>read(true));
    addEventListener("pageshow",e=>{if(e.persisted)read();});
    addEventListener("scroll",sync,{passive:true});
    addEventListener("resize",sync);
  }

  if($(".journal-list"))catalogue($(".journal-list"));
  if($("#link-entry"))share($("#link-entry"));
  for (const button of all("[data-share-note]"))share(button);
  if($("#moments"))historyOfDays($("#moments"));
})();
