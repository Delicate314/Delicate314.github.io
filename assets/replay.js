(() => {
  "use strict";
  const root = document.getElementById("steam");
  if (!root) return;
  const share = document.getElementById("link-entry");
  const list = (el, selector) => [...el.querySelectorAll(selector)];
  const menu = root.querySelector(".replay-years");
  const pages = list(root, ".replay-page");
  const charts = list(root, ".replay-plot");
  const all = [...pages, ...charts];
  const targets = new Map(all.map(el => ["#" + el.id, el]));
  const links = list(root, ".replay-years a, .replay-games a");
  const calendar = root.querySelector("#saves");
  const picker = calendar?.querySelector(".save-picker");
  const picks = picker ? list(picker,"a") : [];
  const months = new Map(list(root,".save-month").map(el=>["#"+el.id,el]));
  const jump = root.querySelector(".save-jump");
  const records = list(root, "a[data-calendar]");
  const art = calendar?.querySelector(".save-window img");
  const back = document.createElement("a");
  back.className="save-return";
  const complete=calendar && picker && jump && picks.length===12 && months.size===12 &&
    picks.every(a=>months.has(a.hash)) && months.has(jump.hash) &&
    records.every(a=>targets.has(a.hash));
  if (!menu || !pages.length || !charts.length ||
      links.some(link => !targets.has(link.hash)) ||
      pages.some(page => !targets.has("#" + page.dataset.focus))) return;

  // All figures are ordinary, linkable HTML. Enhance only after the whole book
  // has loaded. Print styles show every year regardless of the current choice.
  function pointTo(id) {
    if(!share)return;
    share.dataset.shareNote=id;
    share.dispatchEvent(new Event("replaychange"));
  }
  function select(target, shareTarget, from) {
    const page = target.closest(".replay-page");
    const chart = page === target ? targets.get("#" + page.dataset.focus) : target;
    for (const item of all) item.classList.toggle("is-open", item === page || item === chart);
    for (const link of links) {
      const item = targets.get(link.hash);
      if (item === page || item === chart) link.setAttribute("aria-current", "true");
      else link.removeAttribute("aria-current");
    }
    clearPoint();
    if(complete && months.has(from) && target.matches(".replay-plot")){
      const n=Number(from.slice(-2));
      chart.querySelectorAll("li")[n-1]?.classList.add("save-point");
      back.href=from;
      back.textContent="回到"+months.get(from).querySelector("h4").firstChild.textContent+" ↑";
      chart.closest(".replay-data").after(back);
    }
    pointTo(shareTarget ? target.id : "");
  }
  function clearPoint(){
    root.querySelector(".save-point")?.classList.remove("save-point");
    back.remove();
  }
  function turn(hash, shareTarget) {
    if(!complete)return;
    const showing=months.get(hash) || months.get(jump.hash);
    for(const sheet of months.values())sheet.classList.toggle("is-open",sheet===showing);
    for(const a of picks) {
      if(a.hash==="#"+showing.id)a.setAttribute("aria-current","true");
      else a.removeAttribute("aria-current");
    }
    const windowPane=showing.querySelector(".save-window");
    if(art && windowPane && !windowPane.contains(art))windowPane.append(art.closest("picture")||art);
    if(shareTarget){
      clearPoint();
      pointTo(showing.id);
    }
  }
  function switchTo(link) {
    if(location.hash!==link.hash){
      try{history.pushState(null,"",link.hash);}
      catch{location.hash=link.hash;}
    }
    turn(link.hash,true);
    if(link===jump||link===back||picker.getBoundingClientRect().top<0)
      calendar.scrollIntoView({block:"start",behavior:"instant"});
    if(link===jump||link===back)picker.querySelector("[aria-current]")?.focus({preventScroll:true});
  }
  function restore() {
    const target = targets.get(location.hash);
    if(complete && months.has(location.hash)) turn(location.hash,true);
    else if (target || !location.hash || location.hash === "#steam"){
      if(!target)turn(jump?.hash,false);
      select(target || pages[0], !!target, history.state?.fromMonth);
    }
  }
  function open(link) {
    if(complete && months.has(link.hash)){switchTo(link);return;}
    const target = targets.get(link.hash);
    const sheet=link.closest(".save-month");
    const from=sheet?"#"+sheet.id:null;
    if (location.hash !== link.hash) {
      try {
        if(from&&location.hash!==from)history.replaceState(null,"",from);
        history.pushState(from?{fromMonth:from}:null, "", link.hash);
      } catch {
        location.hash = link.hash;
      }
    }
    select(target, true, from);
    if(from){
      const chart=target.closest(".replay-data");
      chart.scrollIntoView({block:"start",behavior:"instant"});
      chart.querySelector(".replay-games [aria-current]")?.focus({preventScroll:true});
      return;
    }
    // A pinned year can change while the reader is several paragraphs down.
    if (target.matches(".replay-page")) {
      const top = target.getBoundingClientRect().top;
      if (top < menu.offsetHeight || top > innerHeight * .48) {
        target.scrollIntoView({block:"start", behavior:"instant"});
      }
    }
    // Keep the game list and plot on screen together, where space allows.
    if (target.matches(".replay-plot")) {
      const block = target.closest(".replay-data");
      const box = block.getBoundingClientRect();
      if (box.bottom > innerHeight && box.height < innerHeight - 32) {
        block.scrollIntoView({block: "end", behavior: "instant"});
      }
    }
  }
  for (const link of complete?[...links,...picks,...records,jump,back]:links) {
    link.addEventListener("click", e => {
      if (e.defaultPrevented || e.button || e.altKey || e.ctrlKey || e.shiftKey || e.metaKey) return;
      e.preventDefault();
      open(link);
    });
    link.addEventListener("keydown", e => {
      if (link===jump||link===back||link.hasAttribute("data-calendar"))return;
      if (e.altKey || e.ctrlKey || e.shiftKey || e.metaKey) return;
      const group = list(link.parentElement, "a");
      const index = group.indexOf(link);
      const keys = {ArrowLeft: index - 1, ArrowRight: index + 1, Home: 0, End: group.length - 1};
      if (link.parentElement === picker) {
        const step=getComputedStyle(picker).gridTemplateColumns.split(" ").length;
        if(step<group.length){ keys.ArrowUp=index-step;keys.ArrowDown=index+step; }
      } else if (link.parentElement !== menu) {
        keys.ArrowUp = index - 1;
        keys.ArrowDown = index + 1;
      }
      if (!Object.prototype.hasOwnProperty.call(keys, e.key)) return;
      e.preventDefault();
      const next = group[(keys[e.key] + group.length) % group.length];
      next.focus({preventScroll: true});
      open(next);
    });
  }
  const target = targets.get(location.hash);
  select(target || pages[0], !!target, history.state?.fromMonth);
  if(complete){
    if(art){
      // Keep one decoded sheet when flipping months. The CSS window selects
      // a quarter of the illustration, so clicking does not fetch new scenery.
      for(const other of list(calendar,".save-window img"))if(other!==art)(other.closest("picture")||other).remove();
      const unavailable=()=>{for(const windowPane of list(calendar,".save-window"))windowPane.hidden=true;};
      if(art.complete&&!art.naturalWidth)unavailable();
      else art.addEventListener("error",unavailable,{once:true});
      art.decoding="sync";
    }
    turn(location.hash,months.has(location.hash));
    calendar.classList.add("saves-ready");
  }
  root.classList.add("replay-ready");
  // Give the browser a scroll margin for game fragments before its first
  // anchor scroll. The table above the graph is taller on narrow screens.
  function position() {
    const active = root.querySelector(".replay-plot.is-open");
    const top = active.getBoundingClientRect().top - active.closest(".replay-data").getBoundingClientRect().top;
    const room = innerHeight - active.offsetHeight - 135;
    root.style.setProperty("--rp-list", Math.max(0, Math.min(room, top)) + "px");
    if(complete){
      const sheet=calendar.querySelector(".save-month.is-open");
      const space=sheet.getBoundingClientRect().top-calendar.getBoundingClientRect().top+20;
      calendar.style.setProperty("--save-offset",Math.min(innerHeight*.38,space)+"px");
    }
  }
  position();
  if ("ResizeObserver" in window) {
    const observer = new ResizeObserver(position);
    for (const el of list(root, ".replay-data")) observer.observe(el);
    if(complete)observer.observe(picker);
  } else window.addEventListener("resize", position);
  window.addEventListener("hashchange", restore);
  window.addEventListener("popstate", restore);
  window.addEventListener("pageshow", restore);
})();
