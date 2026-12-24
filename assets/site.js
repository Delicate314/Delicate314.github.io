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
    $("meta[name=theme-color]").content = light && !$(".hero,.profile-mast") ? "#f3f8ff" : "#061124";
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
  let posts;
  function renderResults() {
    if (!posts) return;
    const words = input.value.trim().toLocaleLowerCase().split(/\s+/);
    const items = posts.filter(p => words.every(w => p.key.includes(w)));
    list.replaceChildren();
    const head = document.createElement("p");
    head.textContent = items.length ? (input.value.trim() ? "找到 " + items.length + " 篇文章" : "全部文章") : "没有匹配的文章，试试其他关键词。";
    list.append(head);
    for (const p of items) {
      const row = document.createElement("a"), meta = document.createElement("small");
      row.href = p.path;
      row.textContent = p.title;
      meta.textContent = p.label + "  ·  " + p.tags.join(" / ");
      row.append(meta);
      list.append(row);
    }
  }
  async function openSearch() {
    toggleNav(false);
    if (!dialog.open) dialog.showModal();
    input.value = "";
    input.focus();
    if (!posts) {
      list.textContent = "正在读取文章…";
      try {
        const res = await fetch("/search.json");
        if (!res.ok) throw Error();
        posts = (await res.json()).map(p => {
          const label = p.category === "tech" ? "技术博客" : "生活日志";
          const key = [label,p.title,p.text,p.tags.join(" "),p.summary].join(" ").toLocaleLowerCase();
          return {...p,label,key};
        });
      } catch {
        list.textContent = "文章索引加载失败，请检查网络后重新打开搜索。";
      }
    }
    renderResults();
  }
  $("#find").onclick = openSearch;
  input.oninput = renderResults;
  $("form", dialog).onsubmit = e => {
    e.preventDefault();
    if (e.submitter) dialog.close();
    else list.querySelector("a")?.click();
  };
  input.onkeydown = e => {
    if (e.isComposing) return;
    if (e.key === "Enter") {
      e.preventDefault();
      $("a",list)?.click();
    }
  };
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
    if (rss?.open || e.isComposing || e.target.matches("input,textarea,[contenteditable]")) return;
    if ((e.key === "/" && !e.metaKey && !e.ctrlKey) || ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k")) {
      e.preventDefault();
      openSearch();
    }
  });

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
  if ($("#progress")) {
    const bar = $("#progress");
    const update = () => {
      const fraction = scrollY / Math.max(1,root.scrollHeight - innerHeight);
      bar.style.transform = "scaleX(" + Math.min(1,Math.max(0,fraction)) + ")";
    };
    addEventListener("scroll",update,{passive:true});
    addEventListener("resize",update);
    update();
    $("#copy").onclick = async () => {
      const caption = $("#copy span");
      try {
        await navigator.clipboard.writeText(location.origin + location.pathname);
        caption.textContent = "链接已复制";
      } catch {
        window.prompt("复制文章链接",location.href);
      }
      setTimeout(() => { caption.textContent = "复制链接"; },1800);
    };
  }
  for (const btn of $$(".timeline button")) {
    btn.onclick = () => {
      select(btn.parentNode,btn);
      const figure = btn.closest("figure");
      figure.dataset.mode = btn.dataset.mode;
      $("figcaption",figure).textContent = btn.dataset.mode === "block"
        ? "示意数据 · 共 6 个时间单位，A 无需等待。"
        : "示意数据 · 共 9 个时间单位，A 等待 3 个单位。";
    };
  }

  // Keep particles anchored to the painting, including its mobile crop.
  if (!$("#sky")) return;
  const canvas = $("#sky"), ctx = canvas.getContext("2d");
  const motion = $("#motion"), reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const paint = canvas.parentElement, beacon = canvas.dataset.scene === "beacon";
  let raf = 0, visible = true, last = 0, elapsed = 0, width, height;
  let active = root.dataset.motion ? root.dataset.motion === "on" : !reduced.matches;
  if (!ctx) { motion.hidden = true; return; }
  let seed = 314;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const make = (n,fn) => Array.from({length:n},(_,i) => fn(i));
  const stars = make(104, () => [random(),random()*(beacon ? .26 : .36),random()*6.28,random()*2+1]);
  const fireflies = beacon
    ? make(19, i => [(i%2 ? .46 : .76)+random()*.17,.82+random()*.11,random()*6.28,1+random()*1.5])
    : make(28, () => [.64+random()*.35,.77+random()*.15,random()*6.28,1+random()*1.6]);
  const ripples = beacon ? make(50, i => {
    if (i%2) return [.773+random()*.04,.655+random()*.18,random()*6.28,random()*8+2];
    return [.45+random()*.18,.66+random()*.085,random()*6.28,random()*10+2];
  }) : make(70, () => {
    const y = .676+random()*.15;
    return [.502+random()*(.192-(y-.676)*.54),y,random()*6.28,random()*12+3];
  });

  function size() {
    width = paint.clientWidth;
    height = paint.clientHeight;
    const dpr = Math.min(devicePixelRatio, 2);
    canvas.width = Math.round(width*dpr);
    canvas.height = Math.round(height*dpr);
    ctx.setTransform(dpr,0,0,dpr,0,0);
  }
  new ResizeObserver(size).observe(paint);
  size();

  function lighthouse(t) {
    const x = width*.7935, y = height*.323, radius = height*.105;
    const pulse = Math.pow((1+Math.cos(t*.95))*.5,4);
    const halo = ctx.createRadialGradient(x,y,0,x,y,radius);
    halo.addColorStop(0,"#fffcce");
    halo.addColorStop(.29,"#ffb53d80");
    halo.addColorStop(1,"#ffb53d00");
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    ctx.globalAlpha = .22+pulse*.72;
    ctx.fillStyle = halo;
    ctx.fillRect(x-radius,y-radius,2*radius,2*radius);
    ctx.restore();
  }

  function frame(ts) {
    raf = requestAnimationFrame(frame);
    if (ts - last < 32) return;
    elapsed += Math.min(65,ts-last);
    last = ts;
    const t = elapsed / 1000;
    ctx.clearRect(0,0,width,height);
    if (beacon) lighthouse(t);
    ctx.fillStyle = "#fff5eb";
    for (const [x,y,p,s] of stars) {
      const k = (1+Math.sin(t*s*.78+p))*.5;
      ctx.globalAlpha = .2 + k*k*.72;
      const sx = Math.floor(x*width), sy = Math.floor(y*height);
      ctx.fillRect(sx,sy,s*.8,s*.8);
      if (s > 2.5 && k>.75) {
        const a = Math.round((k-.75)*16);
        ctx.fillRect(sx+0.5,sy-a,1,a*2+2);
        ctx.fillRect(sx-a,sy+0.5,a*2+2,1);
      }
    }
    const flight = (t+1.1)%9.3;
    if (flight < 1.75) {
      const i = flight/1.75;
      const x = ((beacon ? .725 : .65)-i*.19)*width,y = (.065+i*.28)*height;
      ctx.globalAlpha = Math.sin(i*Math.PI)*.94;
      const light = ctx.createLinearGradient(x,y,x+width*.075,y-height*.11);
      light.addColorStop(0,"#ffede2");
      light.addColorStop(1,"#9bbaff00");
      ctx.fillRect(x-1,y-1,3,3);
      ctx.fillStyle = light;
      ctx.beginPath();ctx.moveTo(x,y+2);ctx.lineTo(x+width*.075,y-height*.11);ctx.lineTo(x,y);ctx.fill();
    }
    for (const [x,y,p,s] of ripples) {
      const k = Math.max(0,Math.cos(t*(1+s*.06)+p));
      ctx.fillStyle = beacon && x>.75 ? "#ffe1a1" : "#bef3ff";
      ctx.globalAlpha = k*k*.6;
      ctx.fillRect(x*width+Math.sin(p+t)*5,y*height,s*k,1.2);
    }
    ctx.fillStyle = "#ffda96";
    ctx.shadowColor = "#ffbf59";
    ctx.shadowBlur = 7;
    for (const [x,y,p,s] of fireflies) {
      ctx.globalAlpha = Math.max(0,Math.sin(t*s*.58+p));
      ctx.fillRect(x*width+9*Math.sin(t*.62+p*7),y*height+10*Math.cos(t*.75+p*3),s,s);
    }
    ctx.shadowBlur = 0;
    ctx.globalAlpha = 1;
  }
  function sync() {
    cancelAnimationFrame(raf);
    root.dataset.motion = active ? "on" : "off";
    motion.setAttribute("aria-label", motion.title = active ? "暂停动效" : "开启动效");
    if (active && visible && !document.hidden) {
      last = performance.now();
      raf = requestAnimationFrame(frame);
    }
  }
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; sync(); }).observe(canvas);
  let override = false;
  try { override = !!localStorage.getItem("314-motion"); } catch {}
  reduced.addEventListener("change", () => { if (!override) { active = !reduced.matches; sync(); } });
  document.addEventListener("visibilitychange",sync);
  motion.onclick = () => {
    override = true;
    active = !active;
    remember("motion",active ? "on" : "off");
    sync();
  };
  sync();
})();
