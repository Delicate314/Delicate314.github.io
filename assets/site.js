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
    if (rss?.open || $("#gallery-view[open]") || e.isComposing || e.target.matches("input,textarea,[contenteditable]")) return;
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

  const canvas = $("#sky");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");

  // Still wallpapers change only on request. Load the other illustrations on demand.
  const gallery = $("#gallery-view");
  if (gallery) {
    const hero = $(".hero"), pictures = $$(".wallpaper"), tools = $(".cover-tools");
    const title = $("#scene-name"), thumbs = $(".thumbnails", tools);
    const full = new Image();
    gallery.prepend(full);
    let current = 0, pending = 0, request = 0;
    function view() {
      full.src = pictures[current].src;
      full.alt = pictures[current].alt;
    }
    async function choose(index) {
      const id = ++request;
      pending = index;
      const next = pictures[pending];
      next.loading = "eager";
      if (next.complete && !next.naturalWidth) next.src = next.getAttribute("src");
      try { await next.decode(); } catch {
        if (id === request) {
          pending = current;
          title.textContent = "加载失败，请重试";
        }
        return;
      }
      if (id !== request) return;
      pictures[current].hidden = true;
      next.hidden = false;
      current = pending;
      title.textContent = next.dataset.name;
      select(thumbs,thumbs.children[current]);
      canvas.dataset.scene = next.dataset.key;
      if (ctx) {
        fitArt();
        ctx.clearRect(0,0,hero.clientWidth,hero.clientHeight);
      }
      if (gallery.open) view();
    }
    const change = step => choose((pending + step + pictures.length) % pictures.length);
    $$(".mini",thumbs).forEach((button,index) => { button.onclick = () => choose(index); });
    for (const btn of $$("[data-step]",hero)) btn.onclick = () => change(+btn.dataset.step);
    document.addEventListener("keydown", e => {
      if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
      if (e.altKey || e.metaKey || e.ctrlKey || e.isComposing || e.repeat ||
          dialog.open || rss?.open || nav.classList.contains("open") ||
          (!gallery.open && hero.getBoundingClientRect().bottom < innerHeight*.45)) return;
      e.preventDefault();
      change(e.key === "ArrowRight" ? 1 : -1);
      if (thumbs.contains(document.activeElement)) thumbs.children[pending].focus({preventScroll:true});
    });
    let origin;
    hero.addEventListener("touchstart", e => {
      origin = e.touches.length === 1 && !e.target.closest("a, button") ? e.touches[0] : null;
    },{passive:true});
    hero.addEventListener("touchend", e => {
      if (!origin) return;
      const dx = e.changedTouches[0].clientX-origin.clientX;
      const dy = e.changedTouches[0].clientY-origin.clientY;
      origin = null;
      if (Math.abs(dx) > Math.max(50,Math.abs(dy)*2)) change(dx < 0 ? 1 : -1);
    },{passive:true});
    $("#view-art").onclick = () => { view(); gallery.showModal(); };
    $("#close-art").onclick = () => gallery.close();
    tools.hidden = false;
  }

  // The sky is an independent layer. No transforms are applied to the stills.
  const motion = $("#motion"), reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const paint = canvas.parentElement, beacon = canvas.dataset.scene === "beacon";
  let raf = 0, visible = true, last = 0, elapsed = 0, width, height;
  let active = root.dataset.motion ? root.dataset.motion === "on" : !reduced.matches;
  if (!ctx) { motion.hidden = true; return; }
  let seed = 314;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const make = (n,fn) => Array.from({length:n},(_,i) => fn(i));
  const stars = make(beacon ? 104 : 0, () => [random(),random()*.26,random()*6.28,random()*2+1]);
  const fireflies = make(beacon ? 19 : 0, i => [(i%2 ? .46 : .76)+random()*.17,.82+random()*.11,random()*6.28,1+random()*1.5]);
  const ripples = make(beacon ? 50 : 0, i => {
    if (i%2) return [.773+random()*.04,.655+random()*.18,random()*6.28,random()*8+2];
    return [.45+random()*.18,.66+random()*.085,random()*6.28,random()*10+2];
  });
  const specks = make(beacon ? 0 : 126, () => [random(),random(),random()*6.28,random()]);
  const pointer = {x: 0, y: 0, targetX: 0, targetY: 0};
  if (gallery) $(".hero").addEventListener("pointermove", e => {
    pointer.targetX = e.clientX/innerWidth - .5;
    pointer.targetY = e.clientY/innerHeight - .5;
  },{passive:true});

  // Map the sea and skylight to the actual crop used by object-fit: cover.
  const art = {};
  function fitArt() {
    const image = $(".wallpaper:not([hidden])");
    if (!image) return;
    const w = image.naturalWidth || Number(image.getAttribute("width"));
    const h = image.naturalHeight || Number(image.getAttribute("height"));
    const scale = Math.max(image.clientWidth/w,image.clientHeight/h);
    const [x,y] = getComputedStyle(image).objectPosition.split(" ").map(parseFloat);
    art.w = w*scale;
    art.h = h*scale;
    art.left = (image.clientWidth-art.w)*x/100;
    art.top = (image.clientHeight-art.h)*y/100;
    art.portrait = image.clientHeight < height;
  }
  function size() {
    width = paint.clientWidth;
    height = paint.clientHeight;
    if (gallery) fitArt();
    const dpr = Math.min(devicePixelRatio, 2, Math.sqrt(3600000 / Math.max(1,width*height)));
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

  function sunlight(t) {
    ctx.fillStyle = "#fff3bf";
    const sun = art.left + art.w*.513;
    for (let i = 0; i < 36; i++) {
      const [u,v,phase,d] = specks[i];
      const glint = Math.max(0,Math.sin(t*(1.8+1.4*d)+phase));
      const x = sun + art.w*((u-.5)*.029+.002*Math.sin(t+phase));
      const y = art.top + art.h*(.628 + v*.051);
      ctx.globalAlpha = glint*glint*.86;
      ctx.fillRect(x,y,art.w*.008*glint,1.4);
    }
  }
  function weather(t) {
    const key = canvas.dataset.scene;
    const isRain = key === "rain-guitar", isCity = key === "shutter-blue";
    const count = (isRain ? 126 : isCity ? 48 : 42) * Math.min(1,.45+width/1700);
    const wrap = (value,period) => ((value % period)+period) % period;
    ctx.save();
    pointer.x += .08*(pointer.targetX-pointer.x);
    pointer.y += .08*(pointer.targetY-pointer.y);
    if (!isRain && !isCity) sunlight(t);
    // On the wide cover the rain follows the diagonal of the skylight.
    if (isRain) {
      ctx.beginPath();
      if (art.portrait) {
        ctx.moveTo(0,0); ctx.lineTo(.4*width,0); ctx.lineTo(0,.39*height);
      } else {
        ctx.moveTo(0,0); ctx.lineTo(art.left+.61*art.w,0);
        ctx.lineTo(art.left+.505*art.w,art.top+.34*art.h); ctx.lineTo(0,art.top+.406*art.h);
      }
      ctx.clip();
      ctx.lineWidth = 1.05;
      ctx.strokeStyle = "#a4daff";
    }
    for (let i=0; i<count; i++) {
      const [u,v,phase,d] = specks[i];
      if (isRain) {
        const y = wrap(v*height+t*(100+d*210),height*.46)-20;
        const x = u*width*(art.portrait ? .47 : .6)-y*.14;
        ctx.globalAlpha = .18+.36*d;
        ctx.beginPath(); ctx.moveTo(x,y); ctx.lineTo(x-1.9*d,y+13*d); ctx.stroke();
      } else if (isCity) {
        const glow = .5+.5*Math.sin(phase+t*(.54+d));
        ctx.globalAlpha = .61*glow*glow;
        ctx.fillStyle = i%3 ? "#76eeff" : "#ffbeaf";
        ctx.shadowColor = ctx.fillStyle;
        ctx.shadowBlur = 10;
        ctx.beginPath();
        const x = (art.portrait && i%2 ? 1-u*.15 : u*.4)*width;
        const y = art.portrait ? (.4+.18*v)*height : art.top + (.565+.25*v)*art.h;
        ctx.arc(x+Math.sin(t*.28+phase)*4,y,1+d*d*4,0,Math.PI*2);
        ctx.fill();
      } else {
        const y = wrap(v*height+t*(15+d*18)+pointer.y*d*18,height+48)-24;
        const x = wrap(u*width-t*(14+d*9)+23*Math.sin(t*.65+phase)+pointer.x*d*35,width+54)-27;
        const fade = art.portrait ? 1 : Math.min(1,Math.max(0,(Math.abs(x/width-.766)-.175)*12));
        if (!fade) continue;
        const r = (3.6+d*d*9)*(width < 550 ? .76 : 1);
        ctx.save();
        ctx.translate(x,y);
        ctx.rotate(Math.sin(t*.82+phase)*.93-.5);
        ctx.scale(r,r*(.21+.78*Math.abs(Math.sin(phase+t*.85))));
        ctx.globalAlpha = (.35+.6*d)*fade;
        ctx.fillStyle = i%3 ? "#ffcadb" : "#fff3ee";
        ctx.beginPath();
        ctx.moveTo(-1,0); ctx.bezierCurveTo(-.25,-.85,.88,-.7,1,-.16);
        ctx.lineTo(.74,0); ctx.lineTo(.98,.19); ctx.quadraticCurveTo(.4,1,-1,0);
        ctx.fill();
        ctx.restore();
      }
    }
    ctx.restore();
  }

  function frame(ts) {
    raf = requestAnimationFrame(frame);
    if (ts - last < 32) return;
    elapsed += Math.min(65,ts-last);
    last = ts;
    const t = elapsed / 1000;
    ctx.clearRect(0,0,width,height);
    if (!beacon) {
      weather(t);
      return;
    }
    lighthouse(t);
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
      const x = (.725-i*.19)*width,y = (.065+i*.28)*height;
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
      ctx.fillStyle = x>.75 ? "#ffe1a1" : "#bef3ff";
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
    if (active && visible && !document.hidden && !gallery?.open) {
      last = performance.now();
      raf = requestAnimationFrame(frame);
    }
  }
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; sync(); }).observe(canvas);
  let override = false;
  try { override = !!localStorage.getItem("314-motion"); } catch {}
  reduced.addEventListener("change", () => { if (!override) { active = !reduced.matches; sync(); } });
  document.addEventListener("visibilitychange",sync);
  gallery?.addEventListener("toggle",sync);
  gallery?.addEventListener("close",sync);
  motion.onclick = () => {
    override = true;
    active = !active;
    remember("motion",active ? "on" : "off");
    sync();
  };
  sync();
})();
