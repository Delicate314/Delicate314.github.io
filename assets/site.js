// Share only the numeric settings of one demonstration. Never forward the current query.
function addExperimentLink(root, fields, valid, restore, current) {
  const template=document.getElementById("experiment-copy");
  if (!template) return;
  const key=root.id.replace(/-demo$/, "");
  const params=new URLSearchParams(location.search).getAll(key);
  const panel=template.content.firstElementChild.cloneNode(true);
  const action=panel.querySelector("button"), label=action.querySelector("span");
  const note=panel.querySelector(".trial-notice");
  const isValid=values=>values.length===fields && values.every(Number.isSafeInteger) && valid(values);
  const address=()=>{
    const settings=current();
    if(!isValid(settings))return "";
    const link=new URL(location.pathname,location.origin);
    link.searchParams.set(key,settings.join("."));
    link.hash=root.id;
    return link.href;
  };
  if (location.hash==="#"+root.id && params.length) {
    const value=params[0];
    const values=params.length===1 && /^-?\d{1,4}(?:\.-?\d{1,4}){1,4}$/.test(value)
      ? value.split(".").map(Number) : [];
    if(isValid(values)){
      restore(values);
      note.textContent="已载入链接中的设置";
    } else {
      note.textContent="链接参数无效，已用示例值";
    }
  }
  const host=root.querySelector(".estimate-controls") || root;
  host.append(panel);
  const initial=label.textContent;
  let timer, fallback;
  const reset=()=>{
    clearTimeout(timer);
    note.textContent="";
    label.textContent=initial;
    if(fallback)fallback.hidden=true;
  };
  for (const type of ["input","change","click"]) {
    root.addEventListener(type,event=>{
      if(!panel.contains(event.target)) reset();
    });
  }
  action.addEventListener("click", async()=>{
    reset();
    const link=address();
    if(!link){
      note.textContent="请重新选择一组参数";
      return;
    }
    try {
      await navigator.clipboard.writeText(link);
      if (link!==address()) return;
      label.textContent="演示链接已复制";
      timer=setTimeout(reset,2200);
    } catch {
      if(link!==address())return;
      if(!fallback){
        fallback=document.createElement("input");
        fallback.readOnly=true;
        fallback.setAttribute("aria-label","当前演示链接");
        panel.append(fallback);
        fallback.addEventListener("keydown",e=>{
          if(e.key==="Escape"){reset();action.focus();}
        });
      }
      note.textContent="请手动复制";
      fallback.value=link;
      fallback.hidden=false;
      fallback.focus();
      fallback.select();
    }
  });
  return reset;
}


(() => {
  "use strict";
  const $ = (s, scope = document) => scope.querySelector(s);
  const $$ = (s, scope = document) => Array.from(scope.querySelectorAll(s));
  const root = document.documentElement;

  function remember(name, value) {
    root.dataset[name] = value;
    try { localStorage.setItem("314-" + name, value); } catch {}
  }

  function paintTheme() {
    const light = root.dataset.theme === "light";
    const btn = $("#theme");
    btn.setAttribute("aria-label", btn.title = light ? "切换到深色" : "切换到浅色");
    $("meta[name=theme-color]").content = light && !$(".hero,.chapter") ? "#f3f8ff" : "#061124";
  }
  $("#theme").onclick = () => {
    remember("theme",root.dataset.theme === "light" ? "dark" : "light");
    paintTheme();
  };
  paintTheme();

  const menu = $("#menu"), nav = $("#nav");
  function toggleNav(open) {
    menu.setAttribute("aria-expanded", String(open));
    nav.classList.toggle("open",open);
  }
  menu.onclick = () => toggleNav(!nav.classList.contains("open"));
  document.addEventListener("click", e => { if (!menu.contains(e.target)) toggleNav(false); });
  document.addEventListener("focusin", e => { if (!e.target.closest(".bar")) toggleNav(false); });
  window.matchMedia("(max-width: 760px)").addEventListener("change", () => toggleNav(false));

  const dialog = $("#searchbox"), input = $("input",dialog), list = $("#search-results");
  const count = $("#search-count");
  const node = (tag, text) => {
    const el = document.createElement(tag);
    if (text !== undefined) el.textContent = text;
    return el;
  };
  let records = [], ready = false, loading = false;
  const clean = text => String(text).normalize("NFKC").toLowerCase();
  function highlight(el, text, words) {
    const lower = text.toLowerCase();
    let start = 0, match;
    while (start < text.length) {
      match = null;
      for (const word of words) {
        const i = lower.indexOf(word, start);
        if (i >= 0 && (!match || i < match.i)) match = {i, length: word.length};
      }
      if (!match) break;
      el.append(text.slice(start,match.i), node("mark",text.slice(match.i,match.i+match.length)));
      start = match.i + match.length;
    }
    el.append(text.slice(start));
  }
  function snippet(record, words) {
    const body = record.text || "", summary = record.summary || "";
    const word = words.find(w => !record.heading.includes(w) && !clean(summary).includes(w) && clean(body).includes(w));
    if (!word) return summary || body;
    const i = Math.max(0, clean(body).indexOf(word)-18);
    return (i ? "…" : "") + body.slice(i, i+106) + (body.length > i+106 ? "…" : "");
  }
  function renderResults() {
    if (loading) return;
    const words = [...new Set(clean(input.value).trim().split(/\s+/).filter(Boolean))];
    const results = [];
    for (const record of records) {
      if (!words.every(w => record.key.includes(w))) continue;
      let rank = 0;
      for (const w of words) {
        rank += record.name.startsWith(w) ? 10 : record.name.includes(w) ? 7 : record.heading.includes(w) ? 4 : 1;
      }
      results.push({record,rank});
    }
    results.sort((a,b) => b.rank-a.rank);
    const label = words.length ? "找到 " + results.length + " 条结果" : "站内索引";
    count.textContent = !records.length ? "暂时无法读取索引" : label + (ready ? "" : " · 部分索引未加载");
    list.replaceChildren();
    list.scrollTop = 0;
    if (!results.length) {
      list.append(node("p", records.length ? "换一个关键词，或试试空格分词。" : "请检查网络后重新打开搜索。"));
    }
    if (!words.length || !results.length) {
      const suggestions = node("div");
      suggestions.className = "suggestions";
      for (const tag of ["GDN","推理","CANN","随笔","红心","吉他","像素","星空"]) {
        const btn = node("button",tag);
        btn.type = "button";
        btn.onclick = () => { input.value = tag; input.focus(); renderResults(); };
        suggestions.append(btn);
      }
      if (records.length) list.append(suggestions);
    }
    for (const {record} of results.slice(0,50)) {
      const row = node("a"), title = node("strong"), line = node("small");
      row.href = record.path;
      highlight(title,record.title,words);
      highlight(line,snippet(record,words).slice(0,165),words);
      row.append(node("span",record.label),title,line);
      list.append(row);
    }
    if (results.length > 50) list.append(node("p","仅显示前 50 项，可输入更多关键词缩小范围。"));
  }
  async function getIndex(file) {
    const url = "/" + file + ".json?v=" + encodeURIComponent(document.body.dataset.revision);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(),9000);
    let entries;
    try {
      const res = await fetch(url, {cache:"no-cache",signal:controller.signal});
      if (!res.ok) throw Error();
      entries = await res.json();
    } finally { clearTimeout(timer); }
    return entries.filter(r => typeof r.title === "string" && /^\/(?![\/\\])/.test(r.path)
      && new URL(r.path,location.href).origin === location.origin).map(r => {
      const label = r.label || (r.category === "tech" ? "技术博客" : "生活日志");
      const name = clean(r.title);
      const heading = clean([label,r.title,(r.tags || []).join(" ")].join(" "));
      const key = heading + " " + clean([r.text,r.summary].join(" "));
      return {...r,name,label,heading,key};
    });
  }
  async function openSearch() {
    toggleNav(false);
    if (!dialog.open) dialog.showModal();
    input.value = "";
    input.focus();
    if (loading) return;
    if (!ready) {
      loading = true;
      count.textContent = "正在读取索引…";
      const sources = await Promise.allSettled(["search","guide"].map(getIndex));
      records = sources.flatMap(result => result.value || []);
      ready = sources.every(result => result.status === "fulfilled");
      loading = false;
    }
    renderResults();
  }
  $("#find").onclick = openSearch;
  $("#close-search").onclick = () => dialog.close();
  input.oninput = renderResults;
  list.addEventListener("click",e => {
    if (e.target.closest("a") && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) dialog.close();
  });
  $("form",dialog).onsubmit = e => {
    e.preventDefault();
    $("a",list)?.click();
  };
  dialog.addEventListener("keydown", e => {
    if (e.isComposing || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    const rows = [input,...$$("a",list)];
    const i = rows.indexOf(document.activeElement);
    if (i < 0 || rows.length < 2) return;
    e.preventDefault();
    const next = rows[(i+(e.key === "ArrowDown" ? 1 : -1)+rows.length) % rows.length];
    next.focus({preventScroll:true});
    if (next === input) list.scrollTop = 0;
    else next.scrollIntoView({block:"nearest",behavior:"instant"});
  });
  const rss = $("#rss-panel");
  if (rss && typeof rss.showModal === "function") {
    const address = $("#rss-address"), copy = $("#rss-copy"), feedback = $("#rss-feedback");
    let resetTimer, copyVersion = 0;
    function resetCopy() {
      copyVersion++;
      clearTimeout(resetTimer);
      copy.classList.remove("copied");
      $("span",copy).textContent = "复制地址";
      feedback.textContent = "";
    }
    // Keep the feed URL available to readers and the browser's Copy Link command.
    $("#rss-open").onclick = e => {
      if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      resetCopy();
      rss.showModal();
      rss.scrollTop = 0;
    };
    $("#rss-close").onclick = () => rss.close();
    address.onclick = () => address.select();
    copy.onclick = async () => {
      resetCopy();
      const attempt = copyVersion;
      try {
        await navigator.clipboard.writeText(address.value);
      } catch {
        if (!rss.open || attempt !== copyVersion) return;
        address.focus();
        address.select();
        feedback.textContent = "浏览器未能自动复制。请手动复制上方选中的地址。";
        return;
      }
      if (!rss.open || attempt !== copyVersion) return;
      copy.classList.add("copied");
      $("span",copy).textContent = "已复制";
      resetTimer = setTimeout(resetCopy,2400);
    };
  }
  for (const modal of $$("dialog")) {
    modal.onclick = e => {
      if (e.target !== modal) return;
      const rect = modal.getBoundingClientRect();
      if (e.clientX < rect.left || e.clientX > rect.right ||
          e.clientY < rect.top || e.clientY > rect.bottom) modal.close();
    };
  }
  document.addEventListener("keydown", e => {
    if (e.key === "Escape" && nav.classList.contains("open")) {
      toggleNav(false);
      menu.focus();
    }
    if ($("dialog[open]") || e.isComposing || e.target.matches("input,textarea,[contenteditable]")) return;
    if ((e.key === "/" && !e.metaKey && !e.ctrlKey) || ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k")) {
      e.preventDefault();
      openSearch();
    }
  });

  // Full photographs are requested only on demand. The links still work without JS.
  const viewer = $("#photo-view");
  if (viewer && typeof viewer.showModal === "function") {
    const links = $$("a[data-roll]"), stage = $("#photo-stage");
    const status = $("span",stage), ordinal = $("#photo-ordinal");
    const desc = $("#photo-description"), steps = $$("[data-turn]",viewer);
    let group = [], position = 0, origin, gesture;
    const zoom = $("#photo-size");
    let enlarged = false;
    function sizing(expand=false,event=null) {
      const img = $("img",stage);
      const w=img?.naturalWidth || 0, h=img?.naturalHeight || 0;
      const canZoom = w>stage.clientWidth || h>stage.clientHeight;
      const rect = img?.getBoundingClientRect();
      const scale = w && h && rect ? Math.min(rect.width/w,rect.height/h) : 0;
      const [fx,fy] = (group[position]?.dataset.point || "0.5 0.5").split(" ").map(Number);
      const x=scale && event ? .5+(event.clientX-rect.left-rect.width/2)/(w*scale) : fx;
      const y=scale && event ? .5+(event.clientY-rect.top-rect.height/2)/(h*scale) : fy;
      if (!canZoom && document.activeElement===zoom) $("#close-photo").focus({preventScroll:true});
      enlarged = expand && canZoom && !!img && !img.hidden;
      zoom.hidden = !canZoom || !img || img.hidden;
      zoom.setAttribute("aria-pressed",String(enlarged));
      $("span",zoom).textContent = enlarged ? "适应窗口" : "原尺寸";
      stage.classList.toggle("native",enlarged);
      stage.classList.toggle("magnifiable",!zoom.hidden);
      stage.tabIndex = enlarged ? 0 : -1;
      if (!img || !w) return;
      // Cap enlargement of small paper fragments in the fitted view.
      img.style.maxWidth = w+"px";
      img.style.maxHeight = h+"px";
      if (enlarged) {
        stage.scrollLeft=x*w-stage.clientWidth/2;
        stage.scrollTop=y*h-stage.clientHeight/2;
        if (!event) stage.focus({preventScroll:true});
      } else {
        stage.scrollTop=stage.scrollLeft=0;
      }
    }
    zoom.onclick = () => sizing(!enlarged);
    stage.addEventListener("click", e => {
      if (!zoom.hidden && e.target.tagName==="IMG" && !e.defaultPrevented) sizing(!enlarged,e);
    });
    if (window.ResizeObserver) new ResizeObserver(()=>{
      if (viewer.open && !stage.hasAttribute("aria-busy")) sizing(enlarged);
    }).observe(stage);
    const fmt = i => String(i).padStart(2,"0");
    function show(index) {
      position = (index+group.length)%group.length;
      const item = group[position], preview = $("img",item);
      const number = fmt(position+1)+" / "+fmt(group.length);
      ordinal.textContent = group.length>1 ? number : "PHOTO";
      steps.forEach(button => button.hidden = group.length === 1);
      $("span",desc).textContent = item.dataset.caption;
      $("p",desc).textContent = preview.alt;
      const full = new Image();
      full.alt = preview.alt;
      full.decoding = "async";
      full.draggable = false;
      status.hidden = true;
      stage.setAttribute("aria-busy","true");
      const done = () => {
        if (!stage.contains(full)) return;
        stage.removeAttribute("aria-busy");
        sizing();
      };
      full.onerror = () => {
        if (!stage.contains(full)) return;
        if (full.src !== preview.src && preview.naturalWidth) {
          full.src = preview.src;
        } else {
          full.hidden = true;
          status.hidden = false;
          done();
        }
      };
      full.onload = done;
      stage.replaceChildren(status,full);
      sizing();
      full.src = item.href;
    }
    links.forEach(link => {
      link.setAttribute("aria-haspopup","dialog");
      link.addEventListener("click", e => {
        if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
        e.preventDefault();
        origin = link;
        group = links.filter(a=>a.dataset.roll===link.dataset.roll);
        show(group.indexOf(link));
        viewer.showModal();
      });
    });
    steps.forEach(b=>b.onclick=()=>show(position+Number(b.dataset.turn)));
    $("#close-photo").onclick = () => viewer.close();
    viewer.addEventListener("close", () => {
      stage.replaceChildren(status);
      stage.removeAttribute("aria-busy");
      group = [];
      gesture = null;
      if (origin?.isConnected) origin.focus({preventScroll:true});
    });
    viewer.addEventListener("keydown", e => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.isComposing) return;
      if (enlarged && e.target===stage && (e.key==="Enter" || e.key===" ")) {
        e.preventDefault();
        sizing();
        zoom.focus({preventScroll:true});
        return;
      }
      if (group.length<2) return;
      if (enlarged && e.target===stage) return;
      const target = {ArrowLeft:position-1, ArrowRight:position+1, Home:0, End:group.length-1}[e.key];
      if (typeof target === "number") {
        e.preventDefault();
        show(target);
      }
    });
    stage.addEventListener("pointerdown", e => {
      gesture = !enlarged && e.pointerType==="touch" && e.isPrimary && group.length>1 &&
        (window.visualViewport?.scale ?? 1)<=1.01 ? [e.pointerId,e.clientX,e.clientY] : null;
    });
    stage.addEventListener("pointercancel", () => { gesture=null; });
    stage.addEventListener("pointerup", e => {
      const from=gesture;
      gesture=null;
      if (!from || from[0]!==e.pointerId) return;
      const x=e.clientX-from[1], y=e.clientY-from[2];
      if (Math.abs(x)>54 && Math.abs(x)>Math.abs(y)*1.5) show(position+(x<0?1:-1));
    });
  }


  function select(group, button) {
    for (const btn of $$("button",group)) btn.setAttribute("aria-pressed", String(btn === button));
  }
  for (const btn of $$("[data-filter]")) {
    btn.onclick = () => {
      select(btn.parentNode,btn);
      const kind = btn.dataset.filter;
      for (const item of $$(".card")) item.hidden = kind !== "all" && item.dataset.type !== kind;
    };
  }

  if ($("#print")) $("#print").onclick = () => window.print();
  root.dataset.ui = "ready";

  const chosen = $(".chosen-tag"), tag = new URL(location.href).searchParams.get("tag");
  if (chosen && tag) {
    let hits = 0;
    for (const card of $$(".archive .card")) {
      card.hidden = !JSON.parse(card.dataset.tags).includes(tag);
      if (!card.hidden) hits++;
    }
    $(".archive-head small").textContent = String(hits).padStart(2,"0");
    $("span",chosen).textContent = hits ? "# " + tag : "没有找到对应标签的文章。";
    chosen.hidden = false;
  }
})();
