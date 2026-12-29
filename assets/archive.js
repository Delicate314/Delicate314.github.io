// One set of articles, in editorial order. The compact directory reuses each
// real demo destination and miniature from the full view.
(() => {
  "use strict";
  const root=document.querySelector(".archive");
  const controls=root?.querySelector(".tech-controls");
  if(!controls || root.dataset.view)return;

  function setup() {
    const tabs=Array.from(controls.querySelectorAll("[data-topic]"));
    const toggle=controls.querySelector(".tech-toggle"), heading=root.querySelector("#entries");
    const status=controls.querySelector(".tech-feedback"), total=heading.querySelector("small");
    const cue=root.querySelector(".chosen-tag"), clear=cue.querySelector("a");
    const demos=root.querySelector("#demos"), links=Array.from(root.querySelectorAll(".demo-links a"));
    const cards=Array.from(root.querySelectorAll("#tech-cards .card"),el=>({
      el, path:el.querySelector("a").pathname, key:el.dataset.subject, tags:JSON.parse(el.dataset.tags)
    }));
    const shortcuts=new Map();
    const estimate=links.find(a=>a.dataset.try==="estimate");

    for(const {el,path,key} of cards) {
      const primary=el.querySelector("a");
      primary.classList.add("read-article");
      const label=tabs.find(tab=>tab.dataset.topic===key)?.firstChild?.textContent;
      if(label) {
        const subject=document.createElement("span");
        subject.textContent=label;
        subject.className="short-category";
        el.querySelector(".meta").prepend(subject);
      }
      const hits=links.filter(a=>a.pathname===path);
      if(!hits.length)continue;
      const box=document.createElement("div");
      box.className="short-demos";
      for(const a of hits) {
        const copy=a.cloneNode(true);
        copy.dataset.shortcut=copy.dataset.try;
        copy.removeAttribute("data-try");
        copy.setAttribute("aria-label","直接试试"+a.getAttribute("aria-label"));
        box.append(copy);
        shortcuts.set(a,el);
      }
      el.append(box);
    }

    const extra=estimate?.cloneNode(true);
    if(extra) {
      extra.className="short-extra";
      extra.removeAttribute("data-try");
      extra.querySelector("span").textContent="试算一次请求能省多少时间";
      root.querySelector("#tech-cards").after(extra);
    }
    // When the reader has narrowed the page down to one area, replace repeated
    // area names with a concrete tag that is already in the article.
    const terms=new Set(["b300","gdn","mtp","vllm","topk","klineage","catlass","blas","cann",
      "srgb","datamate","css","区间合并","triton","sglang"]);
    for(const card of cards) {
      card.label=card.el.querySelector(".short-category");
      card.category=card.label?.textContent;
      card.term=card.tags.find(t=>terms.has(t.toLowerCase()))||card.tags.find(t=>t&&t.length<=10);
    }
    function link(topic,tag,list) {
      const u=new URL("/tech/",location.origin);
      if(tag)u.searchParams.set("tag",tag);
      else if(topic!=="all")u.searchParams.set("topic",topic);
      if(list)u.searchParams.set("view","list");
      return u.pathname+u.search+"#entries";
    }
    let last="";
    function render(announce=false) {
      // Direct links to the original demo shelf always reveal the whole shelf.
      const query=new URLSearchParams(location.hash==="#demos"?"":location.search);
      const tag=query.get("tag")||"";
      const active=tag?null:tabs.find(a=>a.dataset.topic===query.get("topic"))||tabs[0];
      const topic=active?.dataset.topic||"all", list=query.get("view")==="list";
      const identity=link(topic,tag,list);
      if(identity===last)return;
      last=identity;
      root.dataset.view=list?"list":"cards";
      root.dataset.topic=tag?"tag":topic;
      for(const a of tabs) {
        if(a===active)a.setAttribute("aria-current","true");
        else a.removeAttribute("aria-current");
        a.setAttribute("href",link(a.dataset.topic,"",list));
      }
      const label=list?"卡片":"列表";
      toggle.setAttribute("href",link(topic,tag,!list));
      toggle.setAttribute("aria-label","切换到"+label+"视图");
      toggle.querySelector("span").textContent=label;
      let visible=0;
      for(const card of cards) {
        const show=tag?card.tags.includes(tag):topic==="all"||card.key===topic;
        card.el.hidden=!show;
        if(card.label)card.label.textContent=topic!=="all"&&card.term?card.term:card.category;
        if(show)visible++;
      }
      total.textContent=String(visible).padStart(2,"0");
      cue.hidden=!tag;
      clear.setAttribute("href",link("all","",list));
      cue.querySelector("span").textContent=!tag?"":visible?"# "+tag:"没有找到对应标签的文章。";
      let applicable=0;
      for(const a of links) {
        a.hidden=a===estimate?!!tag || !["all","inference"].includes(topic):!!shortcuts.get(a)?.hidden;
        if(!a.hidden)applicable++;
      }
      if(extra)extra.hidden=!list||estimate.hidden;
      if(demos) {
        demos.hidden=list||applicable===0;
        demos.dataset.count=String(applicable);
      }
      if(announce)status.textContent=(tag||active.firstChild.textContent)+"，"+visible+" 篇文章，"+(list?"列表":"卡片")+"视图。";
    }
    for(const a of [...tabs,toggle,clear])a.addEventListener("click",e=>{
      if(e.defaultPrevented||e.button||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey)return;
      if(a.getAttribute("href")!==location.pathname+location.search+location.hash) {
        try{history.pushState(null,"",a.getAttribute("href"));}catch{return;}
      }
      e.preventDefault();
      render(true);
      if(a===clear)tabs[0].focus({preventScroll:true});
      if(heading.getBoundingClientRect().top<0)heading.scrollIntoView({behavior:"instant",block:"start"});
    });
    for(const event of ["popstate","hashchange","pageshow"])addEventListener(event,()=>render());
    render();
  }
  // If the separate stylesheet times out, fall back to the ordinary cards
  // and let the base script continue handling the exact article tags.
  function start() {
    if(getComputedStyle(root).getPropertyValue("--tech-view").trim()!=="ready")return;
    setup();
    controls.hidden=false;
    document.removeEventListener("load",retry,true);
  }
  function retry(e) {
    if(e.target.matches?.('link[rel=stylesheet][href^="/assets/archive.css"]'))start();
  }
  if(!document.querySelector('link[rel=stylesheet][href^="/assets/archive.css"]'))return;
  document.addEventListener("load",retry,true);
  start();
})();
