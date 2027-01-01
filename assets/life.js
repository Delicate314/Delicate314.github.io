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
    // Both spellings occur in older posts, so either link should find the timeline.
    const key=value=>value.trim().replace(/\s+/g," ").toLowerCase().replace(/^qq ?说说$/,"说说");
    const topics=new Map(entries.map(item=>[item,JSON.parse(item.dataset.tags).map(key)]));
    const select=(align=false)=>{
      const tag=(new URLSearchParams(location.search).get("tag") || "").trim();
      const filter=key(tag);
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
        item.hidden=tag ? !topics.get(item).includes(filter) :
          part!=="entries" && item.dataset.kind!==part;
        if(!item.hidden)count++;
      }
      // The shelf and the chronological entries share filters. Never leave
      // an empty heading, blank row or jump to a group hidden by a filter.
      for (const section of all(".log-group",group)) {
        const n=all("[data-kind]:not([hidden])",section).length;
        section.hidden=n===0;
        $("[data-quantity]",section).textContent=String(n).padStart(2,"0");
        for (const grid of all(".feature-posters,.feature-shelf",section)) {
          const visible=all("[data-kind]:not([hidden])",grid).length;
          grid.hidden=visible===0;
          grid.dataset.size=String(visible);
        }
      }
      for(const a of all(".log-jump",group)) a.hidden=!!tag||part!=="entries";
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
    menu.dispatchEvent(new Event("journalready"));
    addEventListener("hashchange",()=>select(known()));
    addEventListener("popstate",()=>select(false));
    addEventListener("pageshow",e=>{if(e.persisted)select(false);});
  }

  function share(button, address) {
    const label=$("span",button), initial=label.textContent;
    const input=document.createElement("input");
    input.hidden=true;
    input.readOnly=true;
    input.className="entry-address";
    input.setAttribute("aria-label","日志链接，长按或复制");
    button.after(input);
    let timer, attempt=0;
    // Keep the visible text in the button name while announcing copy progress.
    label.setAttribute("aria-live","polite");
    button.hidden=false;
    button.onclick=async()=>{
      const seq=++attempt;
      const url=address?address():new URL(location.pathname,location.origin);
      if(button.dataset.shareNote)url.hash=button.dataset.shareNote;
      else if(!address && target() && /^(?:take-[a-z0-9-]+|bicycle|liner|cover-bicycle|liked-[a-z0-9-]+|film-[a-z0-9-]+)$/.test(target().id))url.hash=target().id;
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
    addEventListener("popstate",reset);
    button.addEventListener('foldchange',reset);
    button.addEventListener('catchange',reset);
    button.addEventListener('replaychange',reset);
    // Hiding the input on blur moves the next button between touchstart and click.
    document.addEventListener("click",e=>{
      if(!input.hidden&&e.target!==input&&!button.contains(e.target))reset();
    });
    input.addEventListener("keydown",e=>{
      if(e.key==="Escape"){reset();button.focus({preventScroll:true});}
    });
  }

  function historyOfDays(root) {
    const toolbar=$(".moment-toolbar",root), counter=$("#moment-count",root);
    const sources=all("[data-source-pick]",toolbar),order=$("#time-order",toolbar);
    const index=$(".moment-years",root), stream=$("#moment-stream",root);
    const box=$(".story-box",root), storyMark=$("#stories",root), pageTitle=document.title;
    const picks=all(".story-print",root), stories=new Map();
    for(const intro of all("[data-story]",box)){
      const key=intro.dataset.story;
      stories.set(key,{key,intro,dates:new Set(intro.dataset.days.split(" ")),
        chapters:JSON.parse(intro.dataset.chapters),tail:$('[data-end-story="'+key+'"]',root)});
    }
    const years=all(".moment-year",root).map(el=>{
      const mark=$("h2",el), caption=$("span",mark);
      return {el,mark,caption,title:caption.textContent,link:$('a[href="#'+mark.id+'"]',index),
        days:all(".moment",el),list:$("ol",el)};
    });
    const chronology=years.flatMap(year=>year.days);
    let story=null, source="", oldest=false, reversed=false, current=null, shown=years;
    const inStory=item=>!story||story.dates.has(item.id.slice(4));
    const matches=item=>inStory(item)&&(!source||item.dataset.source.includes(source));
    const references=all('.moment-more[href^="#day-"]',root).map(a=>[a,document.getElementById(a.hash.slice(1))]);
    const address=(fragment="",group=story,from=source)=>{
      // Share only the visible reading options. Drop unrelated URL parameters.
      const u=new URL(location.pathname,location.origin);
      if(group)u.searchParams.set("story",group.key);
      if(from)u.searchParams.set("from",from);
      if(oldest!==!!group)u.searchParams.set("order",oldest?"old":"new");
      u.hash=fragment||(group?"stories":"");
      return u;
    };
    share($("#link-entry"),()=>address(target()?.closest(".moment,.moment-year h2")?.id));
    share($("#link-story"),()=>address());
    const jump=$("#jump-year",root);
    jump.parentElement.hidden=false;
    jump.addEventListener("change",()=>{
      const y=shown.find(v=>v.mark.id===jump.value);
      if(!y)return;
      if(location.hash===y.link.hash)y.mark.scrollIntoView({block:"start"});
      else location.hash=y.mark.id;
    });
    const present=()=>{
      box.hidden=!story;
      for(const s of stories.values())s.intro.hidden=s.tail.hidden=s!==story;
      for(const a of picks){
        if(a.dataset.pickStory===story?.key)a.setAttribute("aria-current","true");
        else a.removeAttribute("aria-current");
      }
      document.title=story ? $("h2",story.intro).textContent+" · "+pageTitle : pageTitle;
      for(const y of years)y.caption.textContent=story?.chapters[y.mark.id.slice(5)]||y.title;
    };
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
      let previous;
      for(const item of sorted(chronology)){
        item.hidden=!matches(item);
        const gap=$(".story-gap",item);
        if((!story&&source!=="qw")||item.hidden){
          gap?.remove();
          continue;
        }
        const stamp=Date.parse($("time",item).dateTime);
        if(previous!==undefined){
          const tag=gap||document.createElement("small");
          tag.className="story-gap";
          tag.textContent=Math.abs(stamp-previous)/86400000+(oldest?" 天后":" 天前");
          if(!gap)$(".moment-by",item).append(tag);
        }else gap?.remove();
        previous=stamp;
      }
      // A printed selection can only link internally to a day it contains.
      for(const [a,day] of references){
        if(!day)continue;
        const view=inStory(day)?story:null, from=day.dataset.source.includes(source)?source:"";
        a.setAttribute("href",day.hidden?address(day.id,view,from).href:"#"+day.id);
      }
      for(const y of years){
        y.link.hidden=y.el.hidden=y.days.every(item=>item.hidden);
        // A year caption can describe a different day from the one left in view.
        y.caption.hidden=!!source && y.days.some(item=>inStory(item)&&item.hidden);
      }
      shown=sorted(years).filter(y=>!y.el.hidden);
      jump.replaceChildren(...shown.map(y=>{
        const size=y.days.filter(d=>!d.hidden).length;
        return new Option(y.link.textContent+" 年 · "+size+" 则",y.mark.id);
      }));
      current?.link.removeAttribute("aria-current");
      current=null;
      const visible=chronology.filter(el=>!el.hidden).length;
      const total=story?story.dates.size:chronology.length;
      counter.textContent=visible+(visible===total?"":" / "+total)+" 则";
      if(story)root.dataset.storyActive=story.key;
      else delete root.dataset.storyActive;
      $(".timeline-imprint a",root).href=address().href;
      $(".timeline-imprint span",root).textContent=
        (source?sources.find(b=>b.dataset.sourcePick===source).textContent+" · ":"")+
        counter.textContent+(oldest?" · 从早到晚":" · 从近到远");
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
        const bottom=scrollY>0 && scrollY+innerHeight>=document.documentElement.scrollHeight-2;
        if(bottom&&last)here=last;
        // The last two years can both fit above the footer, even at the scroll limit.
        const mark=target(), chosen=mark?.closest(".moment-year");
        if(chosen&&!chosen.hidden){
          const y=mark.getBoundingClientRect().top;
          if(y>=0&&y<(bottom?innerHeight:edge))here=shown.find(item=>item.el===chosen)||here;
        }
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
    const read=(align=false)=>{
      const params=new URLSearchParams(location.search);
      story=stories.get(params.get("story"))||null;
      source=["q","w","qw"].includes(params.get("from")) ? params.get("from") : "";
      const orderParam=params.get("order");
      oldest=orderParam==="old"||(!!story&&orderParam!=="new");
      const wanted=target();
      // A cross-reference may point outside the current story or source.
      // Reveal the requested day first and keep every compatible option.
      const card=wanted?.closest(".moment"), year=wanted?.closest(".moment-year");
      if(year){
        const anchors=card?[card]:all(".moment",year);
        if(!anchors.some(matches)){
          if(!anchors.some(inStory))story=null;
          if(!anchors.some(matches))source="";
          history.replaceState(history.state,"",address(wanted.id));
        }
      }
      const paired=sources.find(b=>b.dataset.sourcePick==="qw");
      paired.hidden=!chronology.some(item=>inStory(item)&&item.dataset.source==="qw");
      if(source==="qw"&&paired.hidden){
        source="";
        history.replaceState(history.state,"",address(wanted?.id));
      }
      present();
      arrange();
      if(align&&(year||wanted===storyMark||wanted===root||wanted?.id==="by-source"))wanted.scrollIntoView({behavior:"instant",block:"start"});
    };
    const apply=()=>{
      history.replaceState(history.state,"",address());
      arrange();
      if(toolbar.getBoundingClientRect().top<0)toolbar.scrollIntoView({behavior:reduced()?"instant":"smooth"});
    };
    for(const a of all("[data-pick-story],[data-all-stories]",root)){
      a.addEventListener("click",e=>{
        if(e.defaultPrevented||e.button||e.metaKey||e.altKey||e.ctrlKey||e.shiftKey)return;
        e.preventDefault();
        if(a.href!==location.href)history.pushState(null,"",a.href);
        read(true);
        (story?storyMark:root).focus({preventScroll:true});
      });
    }
    for(const button of sources)button.onclick=()=>{source=button.dataset.sourcePick;apply();};
    order.onclick=()=>{oldest=!oldest;apply();};
    toolbar.hidden=false;
    read(true);
    addEventListener("popstate",()=>read(true));
    addEventListener("hashchange",()=>read(true));
    addEventListener("pageshow",e=>{if(e.persisted)read();});
    addEventListener("scroll",sync,{passive:true});
    addEventListener("resize",sync);
  }

  if($(".journal-list"))catalogue($(".journal-list"));
  if($("#link-entry")&&!$("#moments")) {
    const desk=$("#same-day");
    if($("#blue-cat"))share($("#link-entry"),()=>{
      const url=new URL(location.pathname,location.origin);
      const page=$("#blue-cat.active .cat-print:not([hidden])") || target()?.closest(".cat-print");
      if(page)url.hash=page.id;
      return url;
    });
    else if(!desk)share($("#link-entry"));
    else share($("#link-entry"),()=>{
      const url=new URL(location.pathname,location.origin);
      const page=$(".fold-sheet:not([hidden])",desk);
      if(desk.classList.contains("active")&&page)url.hash=page.id;
      else if(target()?.classList.contains("fold-sheet"))url.hash=target().id;
      return url;
    });
  }
  for (const button of all("[data-share-note]"))share(button);
  if($("#moments"))historyOfDays($("#moments"));
})();
