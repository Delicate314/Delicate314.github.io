/* Progressive enhancement for the 2026 listening report. No audio, account requests or analytics. */
(() => {
  "use strict";
  const one = (s, parent=document) => parent.querySelector(s);
  const all = (s, parent=document) => [...parent.querySelectorAll(s)];
  const byId = id => document.getElementById(id);
  const page = one(".music-year main");
  if (!page) return;

  const current = (node, yes) => {
    if (yes) node.setAttribute("aria-current", "true");
    else node.removeAttribute("aria-current");
  };
  const move = (hash, replace=false) => {
    if (location.hash === hash) return;
    try {
      history[replace ? "replaceState" : "pushState"](history.state, "", hash);
    } catch { location.hash = hash; }
  };
  const show = (node, block="start") => node.scrollIntoView({block, behavior:"instant"});
  function arrowKeys(nodes, select, vertical=false) {
    nodes.forEach((el, pos) => el.addEventListener("keydown", e => {
      if (e.altKey || e.metaKey || e.ctrlKey || e.shiftKey) return;
      let i = pos;
      if (e.key === "Home") i=0;
      else if (e.key === "End") i=nodes.length-1;
      else if (e.key === (vertical ? "ArrowDown" : "ArrowRight")) i=(i+1)%nodes.length;
      else if (e.key === (vertical ? "ArrowUp" : "ArrowLeft")) i=(i+nodes.length-1)%nodes.length;
      else return;
      e.preventDefault();
      select(nodes[i]);
    }));
  }

  // Start with a complete illustration. Light and moving parts are optional.
  const hero = one(".sound-cover");
  const motion = byId("night-switch");
  const less = matchMedia("(prefers-reduced-motion: reduce)");
  const preference = () => document.documentElement.dataset.motion;
  let onScreen = true;
  function animate() {
    const allowed = preference() !== "off" && (!less.matches || preference()==="on");
    hero.classList.toggle("spinning", allowed && onScreen && !document.hidden);
    motion.setAttribute("aria-pressed", String(allowed));
    motion.title = allowed ? "暂停封面动效" : "开启封面动效";
  }
  motion.setAttribute("aria-label","封面动效");
  motion.hidden = false;
  motion.addEventListener("click", () => {
    const value = motion.getAttribute("aria-pressed")==="true" ? "off" : "on";
    document.documentElement.dataset.motion = value;
    try { localStorage.setItem("314-motion", value); } catch {}
    animate();
  });
  if (less.addEventListener) less.addEventListener("change", animate);
  if ("IntersectionObserver" in window) new IntersectionObserver(entries => {
    onScreen = entries[0].isIntersecting;
    animate();
  }).observe(hero);
  document.addEventListener("visibilitychange", animate);
  animate();
  const print = byId("year-paper");
  print.hidden = false;
  const printImages = () => {
    const images = all("img", page);
    images.forEach(image => { image.loading = "eager"; });
    return images;
  };
  window.addEventListener("beforeprint",printImages);
  print.addEventListener("click", async () => {
    print.disabled = true;
    try {
      const ready = printImages().map(img=>img.decode ? img.decode() : Promise.resolve());
      await Promise.race([Promise.allSettled(ready), new Promise(resolve => setTimeout(resolve,6000))]);
      window.print();
    } finally { print.disabled = false; }
  });

  // Reuse the rendered calendar. Dates are day numbers, independent of the device's timezone.
  const cells = all(".month-marks [data-id]");
  const months = all(".cal-month");
  const markers = all("[data-cue]");
  const dial = byId("cal-dial");
  const steps = all("[data-step]");
  let counted = 0;
  const days = cells.map(cell => {
    const month = cell.closest(".cal-month");
    const active = cell.classList.contains("on");
    if (active) counted++;
    return {cell, month, active, no:counted,
            m:Number(month.dataset.month), d:[...cell.parentNode.children].indexOf(cell)+1};
  });
  const two = val => String(val).padStart(2,"0");
  const code = ({m,d}) => two(m)+two(d);
  let previous;
  let pending, lastWrite = -Infinity;
  function addressDay(info) {
    // Browser history is rate-limited. Coalesce repeated keystrokes or fast taps.
    clearTimeout(pending);
    const origin = location.href;
    const update = () => {
      if (previous !== info || location.href !== origin) return;
      const url = new URL(origin);
      url.searchParams.set("day",code(info));
      url.hash = "calendar";
      if (location.href===url.href) return;
      try {
        history.replaceState(history.state,"",url);
        lastWrite = performance.now();
      } catch {}
    };
    const left = 420 - (performance.now()-lastWrite);
    if (left<=0) update();
    else pending = setTimeout(update,left);
  }
  function setDay(n, write=true) {
    const info = days[n-1];
    if (!info) return;
    const {active, month, cell, no, m, d} = info;
    if (previous) {
      previous.cell.classList.remove("tuned");
      previous.month.classList.remove("now-hearing");
    }
    previous = info;
    month.classList.add("now-hearing");
    cell.classList.add("tuned");
    dial.value = String(n);
    dial.style.setProperty("--filled", (100*(n-1)/(days.length-1))+"%");
    const status = active ? "第 "+no+" 个听歌日" : "这一天没有点亮";
    dial.setAttribute("aria-valuetext", m+" 月 "+d+" 日，"+status);
    byId("cal-stamp").textContent = two(m)+"."+two(d);
    byId("cal-stamp").dateTime = "2026-"+two(m)+"-"+two(d);
    byId("cal-ordinal").textContent = status;
    byId("cal-total").textContent = m+" 月亮了 "+all(".on",month).length+" 天"+(cell.classList.contains("chain") ? " · 连听第 "+(n-137)+" 天" : "");
    byId("cal-voice").textContent = month.dataset.artist;
    steps[0].disabled = n===1;
    steps[1].disabled = n===days.length;
    markers.forEach(btn => btn.setAttribute("aria-pressed",String(Number(btn.dataset.cue)===n)));
    if (write) addressDay(info);
  }
  function restoreDay() {
    clearTimeout(pending);
    const value = new URL(location.href).searchParams.getAll("day");
    const index = value.length===1 ? days.findIndex(x=>code(x)===value[0]) : -1;
    setDay(index===-1 ? 73 : index+1,false);
  }
  dial.addEventListener("input", () => setDay(Number(dial.value),false));
  dial.addEventListener("change", () => addressDay(previous));
  steps.forEach(btn => btn.addEventListener("click", () => setDay(Number(dial.value)+Number(btn.dataset.step))));
  markers.forEach(btn => btn.addEventListener("click", () => setDay(Number(btn.dataset.cue))));
  months.forEach(month => one(".month-marks",month).addEventListener("click",e => {
    if (!e.target.closest("[data-id]")) return;
    setDay(Number(e.target.closest("[data-id]").dataset.id));
    const box = byId("on-this-day").getBoundingClientRect();
    if (box.bottom<50 || box.top>innerHeight-60) show(byId("on-this-day"),"nearest");
  }));
  restoreDay();
  byId("calendar").classList.add("tunable");
  one(".cal-seek").hidden = false;

  // Each link also works as a fragment without script. Keep each note adjacent to its track on mobile.
  const tabs = all(".chart-tabs a");
  const groups = tabs.map(a => byId(a.hash.slice(1)));
  const tracks = all(".pick-track");
  const mobile = matchMedia("(max-width: 760px)");
  const eras = all(".era-key");
  const available = new Map();
  for (const link of [...tabs, ...tracks, ...eras]) available.set(link.hash, link);
  function chooseTrack(link) {
    const group = byId(link.hash.slice(1)).closest(".chart-group");
    const chosen = link.classList.contains("pick-track") ? link : one(".pick-track", group);
    groups.forEach((el,i) => {
      current(tabs[i], el===group);
      el.classList.toggle("on-deck", el===group);
    });
    tracks.forEach(row => current(row, row===chosen));
    return chosen;
  }
  function chooseEra(era) {
    const year = one("strong",era).textContent;
    const word = one(".era-word",era).textContent;
    const share = one(".era-pop",era).textContent;
    const hours = one(".era-meter b",era).textContent;
    eras.forEach(node => current(node,node===era));
    all("[data-wall]").forEach(cell => cell.classList.toggle("same-year",cell.dataset.wall===year));
    const albums = all(".wall-lane:not(.year-line)").filter(row => one(".same-year img",row)).map(row=>one(".wall-name",row).textContent);
    byId("chosen-era").textContent = year+" 年 · "+hours+" 小时";
    byId("era-text").textContent = (word==="—"?"年报未列关键词":"关键词「"+word+"」")+"，欧美流行占曲风图的 "+share+"。下面四张唱片里，这年上墙的有 "+albums.join("、")+"。";
  }
  function go(link, arrows=false, from=link) {
    const era = link.classList.contains("era-key");
    const direct = from===link;
    move(link.hash,arrows);
    if (era) {
      chooseEra(link);
      if (!direct) show(one(".era-panel"));
    } else {
      const chosen = chooseTrack(link);
      if (link.classList.contains("pick-track")) {
        const elem = mobile.matches ? chosen : byId("chart-nav");
        const rect = elem.getBoundingClientRect();
        if (mobile.matches || !direct || rect.top < -24 || rect.top > innerHeight*.45) show(elem);
      } else if (mobile.matches) show(chosen);
      else if (!direct) show(byId("chart-nav"));
    }
    if (arrows || !direct) link.focus({preventScroll:true});
    if (arrows) show(link,"nearest");
  }
  page.addEventListener("click", e => {
    if (e.defaultPrevented || e.button!==0 || e.altKey || e.metaKey || e.ctrlKey || e.shiftKey) return;
    const anchor = e.target.closest('a[href^="#"]');
    if (!anchor) return;
    const link = available.get(anchor.hash);
    if (link) { e.preventDefault(); go(link,false,anchor); }
  });
  arrowKeys(tabs,link=>go(link,true));
  groups.forEach(group => arrowKeys(all(".pick-track",group),link=>go(link,true),true));
  arrowKeys(eras,link=>go(link,true));
  chooseTrack(tabs[0]);
  chooseEra(eras[eras.length-1]);
  one(".era-readout").hidden = false;
  byId("charts").classList.add("chart-ready");

  function locate() {
    const link = available.get(location.hash);
    if (!link) return;
    if (link.classList.contains("era-key")) {
      chooseEra(link);
      show(one(".era-panel"));
    } else {
      const chosen = chooseTrack(link);
      // The mobile tab strip can already be pinned while the first row is offscreen.
      show(mobile.matches ? chosen : byId("chart-nav"));
    }
  }
  window.addEventListener("hashchange",locate);
  window.addEventListener("popstate",() => {
    restoreDay();
    // The browser may restore a scroll offset after the hash event.
    requestAnimationFrame(locate);
  });
  locate();
})();
