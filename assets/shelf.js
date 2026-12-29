// Only an explicit press creates a bookmark. Store public path fragments, never
// a URL query, comments, the visitor's selection or a log of opened pages.
(() => {
  "use strict";
  const $=s=>document.querySelector(s), all=s=>Array.from(document.querySelectorAll(s));
  const dialog=$("#shelf"), launch=$("#shelf-open");
  if(!launch || typeof dialog?.showModal!=="function" || !$("#shelf-list"))return;
  const list=$("#shelf-list"), notice=$("#shelf-note"), undo=$("#shelf-note button");
  const add=$("#shelf-add"), empty=$("#shelf-empty"), tip=$("#shelf-tip");
  const {shelfPath:path,name,kind,stops}=dialog.dataset;
  const article=path?.startsWith("/posts/");
  const STORE="314-bookmarks-v1", unavailable="浏览器没有保存书签。可以先复制页面链接。";
  const pins=[], sections=[];
  const goodPath=x=>typeof x==="string" && /^\/(?:posts|life)\/[a-z0-9-]+\/$/.test(x);
  const goodSpot=x=>typeof x==="string" && /^[\p{L}\p{N}_-]{1,240}$/u.test(x);
  const valid=x=>x && goodPath(x.path) && typeof x.name==="string" &&
    typeof x.kind==="string" && x.kind.length<40 &&
    (!x.spot || (goodSpot(x.spot)&&typeof x.label==="string"));
  const node=(tag,copy)=>{
    const el=document.createElement(tag);
    if(copy)el.textContent=copy;
    return el;
  };
  // A saved run is independent of the article bookmark. Store only public
  // labels and the numbers accepted by its existing copy-link validator.
  const RUNS="314-examples-v1", stages=new Map();
  // Saved charts are available from the directory as well as from an article.
  const charts=new Map([
    ["decode-window",["/posts/batch-cliff/",[1,8,16,32,64,128,192,256]]],
    ["prefill-window",["/posts/batch-cliff/",[2048,4096,8192,16384,32768]]],
    ["pro-flight",["/posts/paper-planes/",[1,8,16,32,48,64,96]]],
    ["pro-decode",["/posts/paper-planes/",[1,8,32,64,96,128,256,304,384,448]]],
    ["pro-prefill",["/posts/paper-planes/",[128,2048,8192]]]
  ]);
  const SINGLE_IDS=new Set(["estimate","pace","starry",...charts.keys()]);
  const listModes=node("div"),modes=[node("button"),node("button")];
  listModes.className="shelf-switch";
  listModes.hidden=true;
  listModes.setAttribute("role","group");
  listModes.setAttribute("aria-label","书签类型");
  for(const [i,button] of modes.entries()){
    button.type="button";
    button.setAttribute("aria-controls","shelf-list");
    button.addEventListener("click",()=>{
      showingRuns=Boolean(i);
      render();
      $(".shelf-inner").scrollTop=0;
    });
    listModes.append(button);
  }
  $(".shelf-inner").before(listModes);
  let runs=[],showingRuns=false,runError=false;
  const validRun=m=>m && typeof m.path==="string" &&
    (m.key==="estimate"?m.path==="/tech/":m.key==="starry"?m.path==="/life/starry/":
      goodPath(m.path)&&m.path.startsWith("/posts/")) &&
    typeof m.key==="string" &&
    typeof m.name==="string" && m.name.length>0 && m.name.length<=250 &&
    typeof m.label==="string" && m.label.length<=300 &&
    Array.isArray(m.values) && (charts.has(m.key)?
      m.path===charts.get(m.key)[0] && charts.get(m.key)[1].includes(m.values[0]) &&
      (m.values.length===1 || (m.key==="decode-window" && m.values.length===2 && [1,2].includes(m.values[1])) ||
       (m.key==="pro-flight" && m.values.length===2 && Number.isSafeInteger(m.values[1]) &&
        m.values[1]>=0 && m.values[1]<=800 && m.values[1]%10===0) ||
       (m.key==="pro-decode" && m.values.length===3 && m.values.every(Number.isSafeInteger) &&
        m.values[1]>=0 && m.values[1]<=2000000 && m.values[2]>=0 && m.values[2]<=30000 && (m.values[1]||m.values[2]))):
      /^[a-z]{2,24}$/.test(m.key) && m.values.length>=2 && m.values.length<=5 &&
        m.values.every(x=>Number.isInteger(x)&&Math.abs(x)<=9999));
  const runLink=m=>m.path+"?"+m.key+"="+m.values.join(".")+"#"+m.key+(SINGLE_IDS.has(m.key)?"":"-demo");
  const itemKey=(m,run)=>run?runLink(m):m.path;
  function readRuns(){
    try{
      const items=JSON.parse(localStorage.getItem(RUNS)||"[]");
      if(!Array.isArray(items))throw Error();
      runs=items.filter(validRun);
      runError=false;
    }catch{runError=true}
  }
  function storeRuns(items){
    try{
      if(runError)throw Error();
      localStorage.setItem(RUNS,JSON.stringify(items));
      runs=items;
      return true;
    }catch{
      feedback("浏览器没有保存这组设置，可以复制演示链接。");
      runError=true;
      return false;
    }
  }
  function keep(trial){
    const here=trial.snapshot(), values=trial.parse(here);
    const entry=values&&{path:path||"/tech/",key:trial.key,values,
      name:name||"三次算子实验",label:trial.describe(values)};
    if(!validRun(entry)||runLink(entry)!==here)return feedback("请重新选择一组参数。");
    readRuns();
    if(runs.some(m=>runLink(m)===here)){
      open(true,here);
      feedback("这组设置已经在书签里了。");
      return;
    }
    if(!storeRuns([entry,...runs]))return;
    showingRuns=true;
    removed=null;
    buttons();
    feedback("已存入「我的书签」里的演示，仅本机可见。");
  }
  function connect(panel){
    const trial=panel.trial;
    if(!trial||stages.has(trial.key))return;
    if(!path && (location.pathname!=="/tech/"||trial.key!=="estimate"))return;
    stages.set(trial.key,trial);
    const b=node("button");
    b.type="button";
    b.className="trial-pin";
    b.title="把当前演示存入这个浏览器的书签";
    b.setAttribute("aria-label","存这组设置到本机书签");
    b.append(launch.querySelector("svg").cloneNode(true),node("span","存这组"));
    b.addEventListener("click",()=>keep(trial));
    panel.querySelector(".trial-copy").after(b);
  }
  // A normal navigation would discard a half-written comment. Reuse the live
  // controls on this page, including when the address is already identical.
  function recall(event,m){
    if(event.defaultPrevented||event.button!==0||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
    const trial=stages.get(m.key),href=runLink(m);
    if(!trial||!trial.parse(href))return;
    const before=trial.snapshot();
    if(!trial.recall(href))return;
    event.preventDefault();
    if(dialog.open)dialog.close();
    // The controls can already match a saved example while the address
    // still describes the example we came from. Keep archive filters on
    // this device only. The bookmark and the copy button stay canonical.
    const next=new URL(href,location.origin);
    if(trial.key==="estimate"){
      const query=new URLSearchParams(location.search);
      for(const k of ["topic","tag","view"])if(query.has(k))next.searchParams.set(k,query.get(k));
    }
    if(before&&(before!==href||location.href!==next.href)){
      try{
        if(before===href&&location.hash===next.hash){
          history.replaceState({...history.state,localExample:href},"",next.href);
        }else{
          history.replaceState({...history.state,localExample:before},"");
          history.pushState({localExample:href},"",next.href);
        }
      }catch{/* Retain the working controls on browsers with restricted history. */}
    }
    trial.root.tabIndex=-1;
    trial.root.focus({preventScroll:true});
    trial.root.scrollIntoView({block:"start",behavior:"instant"});
  }
  window.addEventListener("popstate",e=>{
    const href=e.state?.localExample;
    if(typeof href==="string")for(const trial of stages.values())if(trial.recall(href))break;
  });
  document.addEventListener("trialready",e=>connect(e.target));
  for(const panel of all(".trial-share"))connect(panel);

  // Reuse the same parser and back/forward restoration for links in the
  // article itself. A normal reload loses any unsubmitted comment.
  if(article)$("#article-content")?.addEventListener("click",event=>{
    const link=event.target.closest("a[href]");
    if(!link||link.target||link.hasAttribute("download")||!link.search||
       link.origin!==location.origin||link.pathname!==path||location.pathname!==path)return;
    const key=link.hash.slice(1).replace(/-demo$/,"");
    const trial=stages.get(key);
    const href=path+link.search+link.hash;
    const values=trial?.parse(href);
    if(values&&runLink({path,key,values})===href)recall(event,{path,key,values});
  });

  let marks=[],removed=null,failed=false,flashTimer,scrollTimer,dirty=false;
  const saved=()=>marks.find(m=>m.path===path);
  function read() {
    try {
      const data=JSON.parse(localStorage.getItem(STORE)||"[]");
      if(!Array.isArray(data))throw Error();
      marks=data.filter(valid);
      failed=false;
    } catch { failed=true; }
  }
  function feedback(text) {
    if(dialog.open) {
      notice.hidden=!text;
      notice.querySelector("span").textContent=text;
      undo.hidden=!removed;
    } else {
      clearTimeout(flashTimer);
      tip.textContent=text;
      flashTimer=setTimeout(()=>{tip.textContent="";},3800);
    }
  }
  function write(next) {
    try {
      if(failed)throw Error();
      localStorage.setItem(STORE,JSON.stringify(next));
      marks=next;
      return true;
    } catch {
      if(!failed||dialog.open||!saved())feedback(unavailable);
      failed=true;
      return false;
    }
  }

  // Only IDs generated by the Markdown renderer or listed in the published
  // guide are eligible. No visit to a heading changes an unmarked page.
  if(article) {
    for(const h of all("#article-content :is(h2,h3)[id]")) {
      if(goodSpot(h.id))sections.push({el:h,spot:h.id,label:h.textContent.trim()});
    }
  } else if(path && stops) {
    for(const [spot,text] of Object.entries(JSON.parse(stops))) {
      const el=document.getElementById(spot);
      if(el && goodSpot(spot)) {
        const date=spot.match(/^day-(\d{4})(\d{2})(\d{2})$/);
        const label=date?date.slice(1).join(".")+" · "+text:text;
        sections.push({el,spot,label});
      }
    }
  }
  function position() {
    if(article && $("#article-content")?.getBoundingClientRect().bottom<0)return;
    const cut=Math.max(104,innerHeight*.35);
    if(path==="/life/2026/") {
      const era=sections.find(s=>s.el.matches(".era-key[aria-current]"));
      const notes=$("#tape-notes");
      if(era&&notes) {
        const frame=notes.getBoundingClientRect();
        const picked=location.hash.startsWith("#year-")||notes.contains(document.activeElement);
        if(frame.bottom>0&&(frame.top<cut||picked&&era.el.closest(".era-panel").getBoundingClientRect().top<innerHeight))return era;
      }
    }
    if(path==="/life/steam/") {
      const page=sections.find(s=>s.el.matches(".save-month.is-open"));
      if(page){
        const frame=page.el.getBoundingClientRect();
        if(location.hash==="#"+page.spot||(frame.top<cut&&frame.bottom>0))return page;
      }
    }
    let selected, nearest=-Infinity;
    for(const section of sections) {
      const {el}=section;
      if(el.hidden)continue;
      if(el.matches(".era-key"))continue;
      if(el.matches("details:not([open])"))continue;
      // The album and record rack use display: contents. Their active wrapper
      // has no box even though the photograph or the liner notes are visible.
      if(el.matches(".keepsake,.selection") && !el.closest("[hidden]") &&
        document.querySelectorAll("."+el.classList[0]+":not([hidden])").length===1)return section;
      const rect=el.getBoundingClientRect();
      if(!rect.width || !rect.height)continue;
      if(el.matches(".keepsake,.fold-sheet,.replay-page,.cat-print,.selection,.take-note[open]")) {
        if(el.matches(".take-note") && (rect.top>innerHeight||rect.bottom<0))continue;
        selected=section;
        if(location.hash==="#"+el.id)return selected;
        continue;
      }
      if(rect.top>cut || rect.top<=nearest)continue;
      if(!article && rect.bottom<0)continue;
      nearest=rect.top;
      selected=section;
    }
    return selected;
  }
  function checkpoint() {
    clearTimeout(scrollTimer);
    if(!dirty||!path||!sections.length||$("dialog[open]"))return;
    dirty=false;
    const here=position();
    if(!here)return;
    // A normal link starts with the first slide (or this month's calendar).
    // A fresh visit must not replace the reader's deliberate choice.
    if(!location.hash && (scrollY<=1 || here.el.matches(".keepsake,.replay-page,.cat-print,.selection,.fold-sheet,.era-key")))return;
    const existing=saved();
    if(!existing||existing.spot===here.spot)return;
    read();
    if(!saved()||failed)return;
    const {spot,label}=here;
    write(marks.map(m=>m.path===path?{name,path,kind,spot,label}:m));
  }
  function moved(event) {
    if(event?.target?.closest?.(".bar,dialog,footer"))return;
    if(document.hidden||!saved()||!sections.length||dialog.open)return;
    dirty=true;
    clearTimeout(scrollTimer);
    scrollTimer=setTimeout(checkpoint,300);
  }
  function buttons() {
    const count=marks.length+runs.length;
    launch.title=count?"我的书签（"+count+"）":"我的书签";
    launch.setAttribute("aria-label",launch.title);
    launch.classList.toggle("has-marks",count>0);
    const marked=!!saved();
    for(const el of pins) {
      el.classList.toggle("is-marked",marked);
      el.lastElementChild.textContent=marked?"已夹书签":"夹书签";
      el.title=marked?"已夹书签，查看这篇的书签":"夹书签，在这个浏览器记住读到的位置";
      el.setAttribute("aria-label",el.title);
      if(marked)el.setAttribute("aria-haspopup","dialog");
      else el.removeAttribute("aria-haspopup");
    }
  }
  function insert() {
    read();
    if(!path||!goodPath(path)||!name)return;
    if(saved())return open(false);
    const current={name,path,kind};
    const section=position();
    if(section) Object.assign(current,{spot:section.spot,label:section.label});
    if(!write([current,...marks]))return;
    showingRuns=false;
    removed=null;
    buttons();
    if(dialog.open){render();list.querySelector("a").focus({preventScroll:true});}
    feedback("已夹书签，点右上角的书签接着读。");
  }
  function remove(mark,isRun){
    if(isRun)readRuns();else read();
    const entries=isRun?runs:marks;
    const index=entries.findIndex(m=>itemKey(m,isRun)===itemKey(mark,isRun));
    if(index<0)return render();
    const next=entries.slice();
    const [found]=next.splice(index,1);
    if(!(isRun?storeRuns(next):write(next)))return;
    removed={mark:found,index,isRun};
    buttons();
    render();
    feedback(isRun?"已取下这组演示。":"已取下这枚书签。");
    undo.focus({preventScroll:true});
  }
  undo.addEventListener("click",()=>{
    if(!removed)return;
    const {mark,index,isRun}=removed;
    if(isRun)readRuns();else read();
    const next=(isRun?runs:marks).slice();
    const match=m=>itemKey(m,isRun)===itemKey(mark,isRun);
    if(!next.some(match))next.splice(index,0,mark);
    if(!(isRun?storeRuns(next):write(next)))return;
    removed=null;
    showingRuns=isRun;
    buttons();
    render();
    feedback(isRun?"已放回这组演示。":"已放回书签。");
    list.children[next.findIndex(match)]?.querySelector("a").focus();
  });
  const info=$("#shelf-info"),originalHint=info.textContent;
  function render(){
    if(!runs.length)showingRuns=false;
    listModes.hidden=!runs.length;
    info.textContent=showingRuns?"保存在这个浏览器里，点开就能回到当时的设置。":originalHint;
    modes[0].textContent="阅读位置 "+marks.length;
    modes[1].textContent="演示参数 "+runs.length;
    for(const [i,button]of modes.entries())button.setAttribute("aria-pressed",String(Boolean(i)===showingRuns));
    add.hidden=showingRuns||!path||!!saved();
    empty.hidden=showingRuns||!!path||!!marks.length;
    list.replaceChildren();
    const inRuns=showingRuns;
    for(const mark of inRuns?runs:marks){
      const li=node("li"),a=node("a"),x=node("button");
      const caption=node("small",inRuns?"演示":mark.kind);
      if(inRuns)li.classList.add("shelf-run");
      else if(mark.kind==="技术博客")li.classList.add("shelf-tech");
      else if(mark.kind==="琴边"||mark.kind.includes("听歌")||mark.kind.includes("唱片"))li.classList.add("shelf-music");
      if(mark.path===location.pathname) {
        li.classList.add("shelf-current");
        caption.append(" · 当前页");
      }
      if(inRuns){
        a.href=runLink(mark);
        a.append(caption,node("strong",mark.label),node("span",mark.name));
        if(mark.path===location.pathname)a.addEventListener("click",e=>recall(e,mark));
      }else{
        a.href=mark.path+(mark.spot?"#"+encodeURIComponent(mark.spot):"");
        a.append(caption,node("strong",mark.name));
        if(mark.spot)a.append(node("span",mark.label));
      }
      x.type="button";
      x.textContent="取下";
      x.setAttribute("aria-label",inRuns?"取下《"+mark.name+"》的演示，"+mark.label:"取下《"+mark.name+"》的书签");
      x.addEventListener("click",()=>remove(mark,inRuns));
      li.append(a,x);
      list.append(li);
    }
  }
  function open(chooseRuns,focusLink){
    checkpoint();
    read();
    readRuns();
    showingRuns=chooseRuns??(showingRuns||!marks.length);
    buttons();
    render();
    tip.textContent="";
    removed=null;
    if(!dialog.open)dialog.showModal();
    feedback((showingRuns?runError:failed)?unavailable:"");
    $(".shelf-inner").scrollTop=0;
    const home=focusLink?all("#shelf-list a").find(a=>a.getAttribute("href")===focusLink):list.querySelector(".shelf-current");
    if(home){
      home.scrollIntoView({block:"nearest",behavior:"instant"});
      if(focusLink)home.focus({preventScroll:true});
    }
  }
  function refresh() {
    dirty=false;
    clearTimeout(scrollTimer);
    read();
    readRuns();
    buttons();
    if(dialog.open) {
      const before=document.activeElement?.closest("#shelf-list li")?.querySelector("a")?.href;
      const type=document.activeElement?.tagName;
      render();
      if(before) {
        const match=Array.from(list.children).find(el=>el.querySelector("a").href===before);
        (match?.querySelector(type)||$("#shelf-close")).focus({preventScroll:true});
      }
    }
  }
  function pin(place,mode) {
    if(!place)return;
    const button=node("button");
    button.className="shelf-pin "+mode;
    button.type="button";
    button.append(launch.querySelector("svg").cloneNode(true),node("span"));
    button.addEventListener("click",insert);
    if(mode==="first"&&!place.classList.contains("post-tools"))place.prepend(button);
    else place.append(button);
    pins.push(button);
  }
  if(path) {
    pin($(".post-tools")||$(".post-heading"),"first");
    pin($(".contents"),"at-contents");
    pin($(".entry-crumb"),"at-entry");
    pin($(".tape-tools"),"at-tape");
    if(sections.length) {
      for(const step of ["scroll","hashchange","popstate","keyup","click","touchend","change"]) {
        window.addEventListener(step,moved,{passive:true});
      }
      if(!article && "MutationObserver" in window) {
        const changed=new MutationObserver(moved);
        for(const {el} of sections) {
          if(el.matches(".keepsake,.fold-sheet,.replay-page,.save-month,.cat-print,.selection,.take-note"))
            changed.observe(el,{attributes:true,attributeFilter:["hidden","open","class"]});
        }
      }
      window.addEventListener("pagehide",checkpoint);
      document.addEventListener("visibilitychange",()=>{if(document.hidden)checkpoint();});
    }
  }
  window.addEventListener("storage",e=>{if(e.key===STORE||e.key===RUNS||!e.key)refresh();});
  window.addEventListener("pageshow",e=>{if(e.persisted)refresh();});
  launch.addEventListener("click",()=>open());
  launch.hidden=false;
  add.addEventListener("click",insert);
  $("#shelf-close").addEventListener("click",()=>dialog.close());
  dialog.addEventListener("close",()=>{removed=null;});
  dialog.addEventListener("click",e=>{
    if(e.target.closest("a")&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!e.shiftKey)dialog.close();
  });
  refresh();
  // A linked slide may be selected before this deferred script starts. In a
  // display:contents album, such a fragment produces no scroll or hashchange.
  if(location.hash && saved())moved();
})();
