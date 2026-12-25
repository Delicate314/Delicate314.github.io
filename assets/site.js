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
        ctx.clearRect(0,0,width,height);
      }
      if (gallery.open) view();
      syncPortrait();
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
    $("#view-art").onclick = () => {
      view();
      gallery.showModal();
      if (!ctx) return;
      full.after(canvas);
      size();
      sync();
    };
    $("#close-art").onclick = () => gallery.close();
    gallery.addEventListener("close", () => {
      if (!ctx) return;
      paint.append(canvas);
      size();
      sync();
    });
    tools.hidden = false;
    if (new URLSearchParams(location.search).get("cover") === "bay") choose(1);
  }

  // The weather canvas and the portrait share the same frame clock.
  const motion = $("#motion"), reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const paint = canvas.parentElement, beacon = canvas.dataset.scene === "beacon";
  let raf = 0, visible = true, last = 0, elapsed = 0, width, height;
  let active = root.dataset.motion ? root.dataset.motion === "on" : !reduced.matches;
  if (!ctx) {
    motion.hidden = true;
    if (gallery) $("#art-motion").hidden = true;
    return;
  }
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
    if (gallery.open) {
      const fit = Math.min(width/w,height/h);
      art.w = w*fit;
      art.h = h*fit;
      art.left = (width-art.w)*.5;
      art.top = (height-art.h)*.5;
      art.portrait = false;
      return;
    }
    const scale = Math.max(image.clientWidth/w,image.clientHeight/h);
    const [x,y] = getComputedStyle(image).objectPosition.split(" ").map(parseFloat);
    art.w = w*scale;
    art.h = h*scale;
    art.left = (image.clientWidth-art.w)*x/100;
    art.top = (image.clientHeight-art.h)*y/100;
    art.portrait = image.clientHeight < height;
      const bar=$(".cover-tools");
      // Leave the moving tail entirely visible, even with a letterboxed
      // cover. The controls keep all four scenes and both action buttons.
      const edge=Math.floor(art.left+art.w*644/1672);
      const wide=innerWidth>innerHeight && !art.portrait &&
        canvas.dataset.scene==="sakura-breeze" && art.top+art.h*.865<height-10;
      const room=edge-parseFloat(getComputedStyle($(".hero-content")).marginLeft);
      const layout=!wide || room>=469 ? "" :
        edge<289 ? "below" : room<384 || innerWidth<=1080 ? "small" : "fit";
      if (bar.dataset.placement!==layout)bar.dataset.placement=layout;
      if(layout)bar.style.setProperty("--cat-edge",edge+"px");
  }
  function size() {
    const surface = gallery?.open ? gallery : paint;
    width = surface.clientWidth;
    height = surface.clientHeight;
    if (gallery) fitArt();
    const dpr = Math.min(devicePixelRatio, 2, Math.sqrt(3600000 / Math.max(1,width*height)));
    canvas.width = Math.round(width*dpr);
    canvas.height = Math.round(height*dpr);
    ctx.setTransform(dpr,0,0,dpr,0,0);
    if (gallery) syncPortrait();
  }
  const observer = new ResizeObserver(size);
  observer.observe(paint);
  if (gallery) observer.observe(gallery);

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

  // Environmental effects use the two paintings' source coordinates. The image
  // element remains unchanged, including when the full illustration is shown.
  const TAU = Math.PI * 2;
  const mod = (n, period) => n - Math.floor(n/period)*period;
  const saturate = x => Math.min(1,Math.max(0,x));
  const glitter = make(195,()=>[random(),random(),random()*TAU,random()]);
  const lamps = {
    port: [[562,643],[431,676],[161,773],[275,751],[652,716],[630,665],[916,625],[967,613],[623,587],[198,589],[329,588],[517,686]],
    bay: [[167,593],[321,577],[498,605],[484,656],[370,688],[531,636],[427,621],[591,622],[389,611],[570,687],[489,722],[332,633]]
  };
  function halo(x,y,r,rgb,a) {
    if (a < .01 || r < .01) return;
    const brush = ctx.createRadialGradient(x,y,0,x,y,r);
    brush.addColorStop(0,'rgba('+rgb+',1)');
    brush.addColorStop(.24,'rgba('+rgb+',.44)');
    brush.addColorStop(1,'rgba('+rgb+',0)');
    ctx.globalAlpha = a;
    ctx.fillStyle = brush;
    ctx.fillRect(x-r,y-r,2*r,2*r);
  }

  function tide(t,bay) {
    const x0 = bay ? 1029 : 859, y0 = bay ? 569 : 589;
    const sunY = bay ? 532 : 547;
    const path = bay ? 139 : 52;
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    halo(x0,sunY,82,'255,160,58',.2+.09*Math.sin(.88*t));
    halo(x0,sunY,25,'255,224,136',.37+.19*Math.sin(1.82*t));
    halo(x0,y0+15,45,'255,168,72',.20+.1*Math.cos(1.7*t));
    for (let i=0;i<glitter.length;i++) {
      const [u,v,p,d] = glitter[i];
      const lit = i < (bay ? 96 : 64);
      const depth = v*v;
      let x,y,size;
      if (lit) {
        y = y0 + 2 + depth*path;
        x = x0 + (u-.5)*(49+depth*(bay?58:18)) + 3*Math.sin(t*1.6+p);
        if (!bay && y>601 && x>874) continue;
        if (bay && y>665 && x>1052) continue;
        size = 3 + (3+depth*14)*d;
      } else if (bay) {
        x = 711 + u*268;
        y = 582 + 78*v;
        if (x<775 && y<631) continue;
        size = d*16+2;
      } else {
        x = 12 + u*670;
        y = 595 + 87*v;
        if (x>536 && y>644 || x<185 && y>604+x*.3) continue;
        size = 3 + d*17;
      }
      const a = Math.pow(.5+.5*Math.sin(p + y*.58+t*(1.7+2.4*d)),3);
      ctx.globalAlpha = a*(lit ? .94 : .4);
      ctx.fillStyle = lit ? (d<.45?"#ffc080":"#fff6bc") : (bay ? "#ffcfac":"#74ceff");
      ctx.fillRect(x-size*.5+Math.sin(p+t)*2,y+1.3*Math.sin(.8*t+p),size*(.25+.75*a),.55+depth*.85);
    }
    (bay?lamps.bay:lamps.port).forEach(([x,y],i)=>{
      const power = !bay && i===0 ? Math.pow(.5+.5*Math.cos(t*2.8),6) : .24+.24*Math.sin((.55+i*.076)*t+i*2.4);
      halo(x,y,i===0 && !bay ? 14 : 5+i%4,'255,167,74',power);
      ctx.globalAlpha = power+.15;
      ctx.fillStyle = '#fff0ba';
      ctx.fillRect(x-1.15,y-.92,2.3,1.85);
    });
    if (bay) {
      const sweep = Math.sin(.71*t);
      const glow = Math.pow(.5+.5*Math.cos(.71*t),6);
      const cone = ctx.createLinearGradient(669,0,669+(sweep||.001)*154,0);
      cone.addColorStop(0,"#ffe4a4");
      cone.addColorStop(1,"#ffd99800");
      ctx.fillStyle = cone;
      ctx.globalAlpha = .28*Math.abs(sweep);
      ctx.beginPath();ctx.moveTo(669,583);ctx.lineTo(669+sweep*154,560);ctx.lineTo(669+sweep*154,594);ctx.fill();
      halo(669,584,17+18*glow,'255,188,116',.35+.6*glow);
      halo(669,584,5,'255,248,214',.6+.4*glow);
    }
    ctx.restore();
  }

  function ferry(t,bay) {
    // Travel along the far side of the breakwater. A dappled wake follows the hull.
    const q = mod(t/(bay ? 41 : 49)+.59,1);
    const x = bay ? 925-q*215 : 50+q*638;
    const y = (bay ? 643 : 619)+8*q+Math.sin(t*2.2)*.4;
    ctx.save();
    ctx.translate(x,y);
    ctx.scale(bay?-1:1,1);
    const a = saturate(Math.min(q,1-q)*11);
    ctx.fillStyle = bay ? '#ffe6c7' : '#c2edff';
    for (let i=0; i<51; i++) {
      const [u,v,p] = glitter[i];
      const tail = mod(t*19+p*11,60);
      ctx.globalAlpha = (.22+.36*u)*a*(1-tail/60);
      ctx.fillRect(-tail-9,1+tail*(v-.48)*.16+Math.sin(p+t)*.42,2+u*7,.95);
    }
    ctx.globalAlpha = a*.92;
    ctx.fillStyle = '#22375b';ctx.beginPath();ctx.moveTo(-12,-2);
    ctx.lineTo(14,-2.4);ctx.lineTo(9,1.6);ctx.lineTo(-10,1);ctx.fill();
    ctx.fillStyle = '#fcddbd';ctx.fillRect(-8,-5,15,3);
    ctx.fillRect(-12,-2.5,25,.94);ctx.fillRect(2,-8,.8,4);
    ctx.fillStyle = '#39435c';
    for(let i=0;i<4;i++) ctx.fillRect(-7+3.4*i,-4.4,2.5,1.5);
    halo(5,-3,4,'255,199,111',a*.83);
    for(let k=0;k<4;k++){
      ctx.globalAlpha=a*(.24+.21*Math.cos(t*4+k))*(1-.16*k);
      ctx.fillStyle='#ffda98';ctx.fillRect(3.4+Math.sin(t*3+k*2),k*1.8+3,3.3,.85);
    }
    ctx.restore();
  }

  function gulls(t,bay) {
    const stage = mod(t+5,23);
    if (stage>20) return;
    const x0 = (bay?994:902)-stage*52;
    const y0 = (bay?299:257)-5.2*stage+Math.sin(stage*.56)*13;
    for (let i=0;i<5;i++) {
      const phase = t+i*1.173;
      const order = [0,1,-1,2,-2][i];
      const x = x0+Math.abs(order)*42+i*4+3*Math.sin(phase*.74);
      const y = y0+order*16+6*Math.cos(phase*.72);
      const r = [17,12,14,9,10][i];
      const power = saturate((Math.cos(phase*1.5)-.24)*2.2);
      const stroke = Math.sin(phase*10.7)*power;
      const bank = .14*Math.cos(phase*.86);
      ctx.save();
      ctx.translate(x,y);
      ctx.rotate(bank);
      ctx.scale(r,r);
      ctx.globalAlpha = .86*saturate(((bay?1025:902)-x)/125)*saturate((20-stage)*1.4);
      ctx.fillStyle = i%2 ? '#ffe0c6' : '#ffefd7';
      for (const sign of [-1,1]) {
        ctx.save();
        ctx.scale(sign, 1);
        const joint = -.28+.38*stroke;
        const tip = -.33+stroke*.6-.17*Math.sin(phase*10.7-.72)*power+sign*bank;
        ctx.beginPath();ctx.moveTo(-.07,.025);
        ctx.quadraticCurveTo(.28,joint-.16,.58,joint);
        ctx.quadraticCurveTo(.76,joint+.03,1,tip);
        ctx.quadraticCurveTo(.78,joint+.125,.50,joint+.085);
        ctx.quadraticCurveTo(.22,joint+.06,0,.09);ctx.fill();ctx.restore();
      }
      ctx.restore();
    }
  }
  function nightSky(t) {
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    for (let i=0;i<107;i++) {
      const [u,v,p,d] = specks[i];
      const x = 840*u, y = v*(300-u*160);
      const twinkle = Math.pow(.5+.5*Math.cos(1.5*t+p+t*d),3);
      ctx.globalAlpha = twinkle*.94;
      ctx.fillStyle = i%2 ? '#ffedda':'#b1dcff';
      ctx.fillRect(x,y,1.2+d,1.2+d);
      if (d>.91 && twinkle>.74) halo(x,y,6,'191,216,255',.45*twinkle);
    }
    halo(430,149,22,'255,218,157',.31+.25*Math.cos(t*2.2));
    const pass = mod(t+2.8,11);
    if (pass<1.82) {
      const q = pass/1.82;
      const x = 838-q*392, y=66+q*151;
      const streak = ctx.createLinearGradient(x,y,x+183,y-70);
      streak.addColorStop(0,"#fff8dc");streak.addColorStop(.23,'#ffebcbaa');streak.addColorStop(1,'#8cd5ff00');
      ctx.fillStyle = streak;
      ctx.globalAlpha = Math.sin(q*Math.PI)*.97;
      ctx.beginPath();ctx.moveTo(x-1,y+1);ctx.lineTo(x+183,y-70);ctx.lineTo(x+5,y-3);ctx.fill();
      halo(x,y,7,'255,223,170',ctx.globalAlpha);
    }
    ctx.restore();
  }

  // Petals have different depths and tip over as they descend. Pointer movement
  // adds a little local wind without moving, scaling or sampling either artwork.
  const flurry = make(66,()=>[random(),random(),random()*TAU,random()]);
  let gustTime = -10;
  if (gallery) $(".hero").addEventListener("pointerdown", e => {
    if (!active || e.target.closest("a,button") || e.button>0) return;
    gustTime=elapsed/1000;
  },{passive:true});
  function breeze(t,bay) {
    const age = t-gustTime;
    const impulse = age>=0 && age<4 ? 74*age*Math.exp(-age*1.65) : 0;
    const slide = t*45 + 22*Math.sin(.94*t) + 8*Math.sin(t*1.61);
    for (let i=0; i<(art.portrait ? flurry.length : 46);i++) {
      const [u,v,ang,far] = flurry[i];
      const z = far*far;
      const phase = t*(.67+far*.43)+ang;
      const x = mod(u*1824-slide*(.62+z)+39*Math.sin(phase)+pointer.x*z*42-impulse*z*3,1824)-78;
      const y = mod(v*1050+(14+31*z)*t+14*Math.sin(phase*1.47)+pointer.y*z*35-impulse*z,1050)-52;
      const away = saturate((Math.hypot((x-1228)/382,(y-330)/331)-.83)*3);
      const screenX = art.left+art.w*x/1672;
      const screenY = art.top+art.h*y/941;
      if (screenX < -42 || screenX>width+42) continue;
      if (!bay && (screenY< -42 || screenY>height+42 || !away)) continue;
      const readable = gallery.open ? 1 : art.portrait ? saturate((height*.73-screenY)/125) :
         .26+.74*saturate((Math.hypot((screenX/width-.23)/.25,(screenY/height-.47)/.21)-.72)*2.3);
      if (bay) {
        const pulse = Math.pow(.5+.5*Math.sin(phase*2),2);
        const at = 718+v*244+Math.sin(t*.78+ang)*24;
        if (x>1010 || at>937 || x>671 && x<842) continue;
        halo(x,at,4+z*7,'255,203,93',pulse*.62);
        ctx.globalAlpha = pulse*.98;
        ctx.fillStyle = '#fff1b4';ctx.beginPath();ctx.arc(x,at,1+z*1.4,0,TAU);ctx.fill();
        continue;
      }
      ctx.save();
      ctx.translate(x,y);
      ctx.rotate(-.67+.88*Math.cos(phase) + .23*Math.sin(t*.83+u*TAU));
      const r = (3.2+13*z)*(i%10===1 ? 1.55 : 1);
      const twist = Math.sin(phase*1.36+.3*Math.cos(ang+t));
      ctx.scale(r,r*(.14+.85*Math.abs(twist)));
      ctx.globalAlpha = readable*away*(.42+.55*far);
      const color = ctx.createLinearGradient(-1,0,1,0);
      color.addColorStop(0,twist>0?'#f2799a':'#da7998');
      color.addColorStop(.53,'#ffbfce');
      color.addColorStop(1,'#ffefdf');
      ctx.fillStyle=color;
      ctx.beginPath();
      ctx.moveTo(-1,0);ctx.bezierCurveTo(-.38,-.74,.89,-.77,1,-.17);
      ctx.quadraticCurveTo(.99,-.11,.74,0);ctx.quadraticCurveTo(1.03,.13,.98,.2);
      ctx.bezierCurveTo(.72,.74,-.23,.81,-1,0);ctx.fill();
      ctx.globalAlpha*=.5;
      ctx.fillStyle='#fff3dd';ctx.beginPath();
      ctx.moveTo(-1,0);ctx.quadraticCurveTo(.22,-.2,.74,0);ctx.quadraticCurveTo(.2,.04,-1,0);ctx.fill();
      ctx.restore();
    }
  }
  function harbour(t,bay) {
    pointer.x += .07*(pointer.targetX-pointer.x);
    pointer.y += .07*(pointer.targetY-pointer.y);
    ctx.translate(art.left,art.top);
    ctx.scale(art.w/1672,art.h/941);
    ctx.beginPath();
    ctx.rect(0,0,1672,941);
    ctx.clip();
    if (bay) nightSky(t);
    tide(t,bay);
    ferry(t,bay);
    gulls(t,bay);
    breeze(t,bay);
  }
  function weather(t) {
    const key = canvas.dataset.scene;
    const isRain = key === "rain-guitar";
    const count = (isRain ? 126 : 48) * Math.min(1,.45+width/1700);
    const wrap = (value,period) => ((value % period)+period) % period;
    ctx.save();
    pointer.x += .08*(pointer.targetX-pointer.x);
    pointer.y += .08*(pointer.targetY-pointer.y);
    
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
      } else {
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
      }
    }
    ctx.restore();
  }

  // Portrait animation. All coordinates are in the uploaded 1672 x 941 cover.
  // The image is always present as a fallback. Only this cover has a rig.
  function createPortrait(image) {
    const surface = document.createElement("canvas");
    surface.className = "sakura-live";
    surface.setAttribute("aria-hidden","true");
    surface.width=1672;
    surface.height=941;
    surface.hidden=true;
    const pen=surface.getContext("2d");
    if (!pen) return null;
    const {sin,cos,PI,pow,min,max,abs,exp,sqrt} = Math;
    const clamp = v => min(1,max(0,v));
    const mix = (a,b,k)=>a+(b-a)*k;
    function smooth(v) { const x=clamp(v); return x*x*(3-2*x); }
    const range=(lo,hi,x)=>smooth((x-lo)/(hi-lo));
    function gradient(x0,y0,x1,y1,...colors) {
      const g=pen.createLinearGradient(x0,y0,x1,y1);
      colors.forEach((c,i)=>g.addColorStop(i/(colors.length-1),c));
      return g;
    }
    function fill(path,ink) {
      pen.fillStyle=ink;
      pen.fill(new Path2D(path));
    }
    const tilt = -24*PI/180;
    // Coordinates in the plane of each eye, temporal canthus on the left.
    // Upper lash, waterline and crease are separate curves. The pupil retains its diameter.
    const eyes = [
      {x:1141,y:315,side:1,cx:7.55,cy:-.8,rx:16.9,ry:16.6,
       lid:[-26.2,3.4,-22,-7,-8,-14,3,-14.3,14,-14.8,23,-8,27,0],
       rim:[-26.2,3.4,-19,17,-14,12,-3,11,10,9,18,8,22.5,8,24.5,7.4,27,4,27,0],
       shut:[-32,5,-24,10.9,-12,12,-3,10.3,9,9.4,21,6,28,2.3],
       cover:"M-39 -11 Q-37 -19 -25 -21 C-6 -31 6 -31 18 -24 Q23 -16 32 -6 L32 7 Q16 14 -2 15 L-22 18 Q-37 14 -39 1 Z",
       skin:["#ebac9f","#e9aaa6","#ebacaa","#ebabaa"]},
      {x:1258,y:264,side:-1,cx:.12,cy:.2,rx:17.9,ry:17.65,
       lid:[-30.4,4.8,-24,-3,-11,-13.8,1.8,-14.3,14,-14.9,27,-10.8,34.8,-2.8],
       rim:[-30.4,4.8,-26.4,13,-22.3,15.6,-11,12.8,0,10.4,14,8.5,22.4,7.4,28.5,7.2,32.6,3.4,34.8,-2.8],
       shut:[-34,7,-26,11.8,-14,12.6,-3,11,11,9.8,26,6.8,34,1.2],
       cover:"M-41 4 L-33 -10 Q-22 -17 -16 -24 C0 -34 27 -31 39 -15 L40 -8 L36 8 Q15 17 -9 16 Q-33 20 -37 8 Z",
       skin:["#e3a2a0","#e8aaa8","#eaaead","#edacac"]}
    ];
    // Only the iris/sclera inside the original lashes is redrawn during a glance.
    function drawEye(e,blink,dx,dy,light) {
      const right=e.side<0;
      const b=blink;
      const k=range(.003,.105,b);
      const up=e.lid.map((v,i)=>mix(v,e.shut[i],b));
      const low=e.rim.map((v,i)=>mix(v,i<8?e.shut[i]:i<14?e.shut[i]:e.shut[i%2?13:12],b));
      const path=new Path2D();
      path.moveTo(up[0],up[1]);path.bezierCurveTo(...up.slice(2,8));path.bezierCurveTo(...up.slice(8));
      path.bezierCurveTo(low[16],low[17],low[14],low[15],low[12],low[13]);
      path.bezierCurveTo(low[10],low[11],low[8],low[9],low[6],low[7]);
      path.bezierCurveTo(low[4],low[5],low[2],low[3],low[0],low[1]);
      path.closePath();
      pen.save();
      pen.translate(e.x,e.y);pen.rotate(tilt);pen.scale(e.side,1);
      if (k>0) {
        pen.save();
        pen.globalAlpha=k;
        pen.shadowColor=e.skin[2]; pen.shadowBlur=2.2;
        fill(e.cover,gradient(-35,-14,15,14,...e.skin));
        pen.restore();
        pen.save();pen.clip(new Path2D(e.cover));
        const shade=pen.createRadialGradient(-3,up[7]-4,0,-3,up[7]-4,35);
        shade.addColorStop(0,'rgba(178,68,60,.18)');shade.addColorStop(1,'rgba(183,74,79,0)');
        pen.globalAlpha=k;pen.fillStyle=shade;pen.fillRect(-43,-33,83,55);
        pen.restore();
      }
      if (b<.97) {
        pen.save();pen.clip(path);
        pen.globalAlpha=1;
        pen.fillStyle=gradient(0,up[7],1,12,'#9e687d','#d6acbb','#edd1d8');
        pen.fillRect(-45,-20,88,42);
        const x=e.cx+dx*e.side, y=e.cy+dy;
        pen.save();
        pen.beginPath();pen.ellipse(x,y,e.rx,e.ry,0,0,2*PI);pen.clip();
        // Preserve the hand-painted refractions and the sunset highlights.
        pen.translate(dx*e.side,dy);
        pen.scale(e.side,1);pen.rotate(-tilt);
        pen.drawImage(image,e.x-42,e.y-33,84,66,-42,-33,84,66);
        pen.restore();
        pen.globalAlpha=1;
        const drop=gradient(0,up[7]-.8,0,up[7]+6.2,'rgba(61,15,34,.45)','rgba(56,26,50,0)');
        pen.fillStyle=drop;pen.fillRect(-45,-19,86,36);
        pen.globalAlpha=.25+light*.6;
        pen.fillStyle='#fff6de';
        pen.beginPath();pen.ellipse(x-4.5*e.side,y-7,1.55+.64*light,1.08+.5*light,0,0,2*PI);pen.fill();
        pen.restore();
      }
      if (k>0) {
        pen.save();pen.globalAlpha=k;
        const [a,c,x1,y1,x2,y2,m,n,x3,y3,x4,y4,u,v]=up;
        // Upper lid darkens, sweeps over the globe and meets the rising lower lid.
        const crease=mix(-25,-3,b);
        pen.strokeStyle='rgba(147,63,53,'+(.75-b*.44)+')';pen.lineWidth=1.1;
        pen.beginPath();
        pen.moveTo(-34,mix(-12,2,b));pen.bezierCurveTo(-22,crease-1,3,crease-5,u-4,crease+6);pen.stroke();
        if (b<.96) {
          pen.strokeStyle='#a95755';pen.lineWidth=.85;
          pen.beginPath();pen.moveTo(low[0],low[1]);
          pen.bezierCurveTo(...low.slice(2,8));pen.bezierCurveTo(...low.slice(8,14));pen.stroke();
        }
        const dark=gradient(-30,0,27,0,"#2c1019","#21131f","#431f2a");
        const outer=mix(right?-41.2:-39.7,-39,b), tip=mix(right?6.8:1.3,4.1,b);
        const w=mix(6.6,4.3,b);
        pen.beginPath();pen.moveTo(outer,tip);
        pen.bezierCurveTo(x1-mix(11,5,b),y1-w*.65,x2-8,y2-w-1,m,n-w);
        pen.bezierCurveTo(x3,y3-w,x4+2,y4-w*.6,u+.55,v+.2);
        pen.bezierCurveTo(x4,y4,x3,y3,m,n+.18);
        pen.bezierCurveTo(x2,y2+.45,x1,y1+.7,a,c+.85);
        pen.quadraticCurveTo(a+1,c+3.5*(1-b),a+2,c+5-b*4.8);
        pen.quadraticCurveTo(a-3,c+1.4,outer,tip);
        pen.fillStyle=dark;pen.fill();
        pen.save();pen.globalAlpha=k*.6;
        pen.lineWidth=1.05;pen.strokeStyle="#79514c";
        pen.beginPath();pen.moveTo(outer+6,tip-.45);
        pen.bezierCurveTo(x1-5,y1-w*.48,x2-6,y2-w*.7,m-2,n-w*.45);pen.stroke();pen.restore();
        for (const [p,q,len] of [[.34,6,6.7],[.56,5.5,5],[.82,3,4.1]]) {
          const ix=1-p;
          const cubic=(s,t,h,j)=>s*ix*ix*ix+3*t*p*ix*ix+3*h*p*p*ix+j*p*p*p;
          const ax=cubic(outer,x1-mix(11,5,b),x2-8,m),ay=cubic(tip,y1-w*.65,y2-w-1,n-w);
          pen.beginPath();pen.moveTo(ax+2,ay+1.1);
          pen.quadraticCurveTo(ax-len*.56,ay+b*5,ax-len,ay+mix(-q*.69,q*1.59,b));
          pen.quadraticCurveTo(ax-len*.23,ay+mix(2,5.8,b),ax+3,ay+2.1);
          pen.fillStyle=dark;pen.fill();
        }
        pen.restore();
      }
      pen.restore();
    }

    const blinkTimes=[1.45,4.84,5.24,9.56,13.08,18.31,21.56,26.62,30.23];
    function eyelids(time) {
      const t=mod(time,33.36);
      for (let i=0;i<blinkTimes.length;i++) {
        const age = (t-blinkTimes[i]) / (i===2?.87 : i===4?1.19:1);
        if (age>=0 && age<.34) {
          return age<.107 ? smooth(age/.107) : 1-smooth((age-.158)/.182);
        }
      }
      return 0;
    }

    // Image-space rig with positive depth toward the viewer. At rest all joints project to the
    // corresponding landmarks in the illustration, including off-plane ones.
    const focalLength=1900, cx=1264, cy=480;
    const liftPoint=(x,y,z)=>[(x-cx)*(1-z/focalLength),(y-cy)*(1-z/focalLength),z];
    const project=([x,y,z])=>[cx+x/(1-z/focalLength),cy+y/(1-z/focalLength)];
    const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
    const add3=(a,b,k=1)=>[a[0]+k*b[0],a[1]+k*b[1],a[2]+k*b[2]];
    const sub3=(a,b)=>add3(a,b,-1);
    const norm=a=>Math.hypot(...a);
    const unit=a=>{const n=norm(a)||1;return a.map(v=>v/n);};
    const waist=liftPoint(1280,950,0);
    const neck=liftPoint(1247,449,20);
    const farShoulder=liftPoint(1372,521,-106);
    const elbow=liftPoint(1501,749,53);
    const wrist=liftPoint(1362,467,134);
    const upperLength=norm(sub3(elbow,farShoulder)), lowerLength=norm(sub3(elbow,wrist));
    function hinge(shoulderPos,wristPos) {
      // Preserve both bone lengths while the raised palm tracks the ear cup.
      const segment=sub3(wristPos,shoulderPos);
      const axis=unit(segment), len=norm(segment);
      const u=(upperLength**2-lowerLength**2+len*len)/(2*len);
      const pole=sub3(elbow,shoulderPos);
      const tangent=unit(add3(pole,axis,-dot(axis,pole)));
      return add3(add3(shoulderPos,axis,u),tangent,sqrt(max(0,upperLength**2-u*u)));
    }
    function breathe(t) {
      // Slightly shorter intake and longer release. Slow changes in depth and
      // timing keep the ribcage, shoulder blades and neck from moving in unison.
      const phase=1.338*t+.143*sin(.67*t)+.18*sin(.303*t)-.36;
      return (.93+.115*cos(.42*t-.8))*sin(phase+.22*sin(phase));
    }
    function lean(t) {
      return .0108*sin(.694*t-.22)+.0037*sin(1.18*t+1.07)+.0019*sin(.262*t);
    }
    function torso(t,k) {
      const air=k*breathe(t), roll=k*lean(t);
      const yaw=k*(.014*sin(.753*t-.56)-.005*breathe(t-.21));
      const pitch=-.011*air;
      const a=cos(roll),b=sin(roll),c=cos(yaw),d=sin(yaw),e=cos(pitch),f=sin(pitch);
      // Column-major Rz * Ry * Rx, pivot at the waist.
      const rot=[a*c,b*c,-d, a*d*f-b*e,b*d*f+a*e,c*f, a*d*e+b*f,b*d*e-a*f,c*e];
      const lift=-3.82*air;
      function move(point){
        const [x,y,z]=sub3(point,waist);
        return add3(waist,[rot[0]*x+rot[3]*y+rot[6]*z,
          rot[1]*x+rot[4]*y+rot[7]*z+lift,rot[2]*x+rot[5]*y+rot[8]*z]);
      }
      return {rot,lift,move};
    }
    function posture(t){
      const k=range(0,.64,t);
      const spine=torso(t,k);
      // Small listening gestures have a hold and a recovery. They are independent
      // from the breathing cycle and from the free oscillation of the ponytails.
      const u=mod(t,16.85);
      const tiltIn=(a,b,c,d)=>range(a,b,u)*(1-range(c,d,u));
      const listen=tiltIn(.48,2.26,2.81,4.59)-.72*tiltIn(5.18,6.78,7.45,9.17)
        +.64*tiltIn(10.22,11.78,12.34,14.06)-.36*tiltIn(14,14.97,15.11,16.61);
      const nod=tiltIn(1.13,1.69,1.72,2.66)+.72*tiltIn(4.43,5.17,5.35,6.37)
        -.64*tiltIn(7.77,8.63,8.8,9.72)+.8*tiltIn(12.69,13.38,13.43,14.39);
      const delayed=torso(t-.105,k).move(neck);
      const balance=k*(.027*listen-.004*sin(t*1.33)-.30*lean(t)+.006*pointer.x);
      const nx=delayed[0]+k*(1.4*listen+1.1*pointer.x);
      const ny=delayed[1]+k*(1.1*breathe(t-.12)+2.85*nod+.6*pointer.y);
      const nz=delayed[2]+k*(2.4*nod+1.6*listen);
      const [x,y]=project([nx,ny,nz]);
      const scale=(focalLength-neck[2])/(focalLength-nz);
      const a=scale*cos(balance), b=scale*sin(balance);
      const head=[a,b,-b,a,x-a*1247+b*449,y-b*1247-a*449];
      const hand=liftPoint(x+a*115-b*18,y+b*115+a*18,wrist[2]+nz-neck[2]);
      const jointPos=hinge(spine.move(farShoulder),hand);
      const [ex,ey]=project(jointPos), [wx,wy]=project(hand);
      // Local orthonormal frame of the forearm in projection, from two solved joints.
      const dx=ex-wx,dy=ey-wy;
      const restLength2=139**2+282**2;
      const arm=[(139*dx+282*dy)/restLength2,(139*dy-282*dx)/restLength2,wx,wy];
      const shrug=k*(2.13*breathe(t-.17)+.78*listen+.32*sin(1.73*t));
      const lapel=k*(.9*sin(t*1.62-.74)+.43*sin(t*2.39+.2));
      const tie=k*(2.7*sin(t*1.63-.9)+1.42*sin(2.46*t+.1)+176*(lean(t-.26)-lean(t)));
      return {head,arm,rot:spine.rot,cloth:[spine.lift,shrug,lapel,tie]};
    }
    // Nine short chains of damped joints. Low frequency wind bends the whole
    // lock, with an extra traveling curl and a depth component at the tips.
    const guides=[
      [12,-22,38,.12,8.4], [-3,14,21,1.26,10.5], [7,20,33,2.6,9.2],
      [-13,6,24,.8,10.1], [7,-4,13,1.6,11.2], [5,-5,9,.52,12.3],
      [5,3,8,2.24,11.6], [-7,3,10,2.2,12], [-5,7,22,1.05,10.6]
    ];
    const count=9, bones=new Float32Array(guides.length*count*3);
    const rates=new Float32Array(bones.length);
    function integrate(time,dt,inertia) {
      const n=max(1,Math.ceil(dt*100)),step=dt/n;
      for (let pass=0;pass<n;pass++) {
        const t=time-dt+(pass+1)*step;
        const age=t-gustTime;
        const pulse=age<0 || age>4 ? 0 : 2.7*age*exp(-2*age);
        for (let k=0;k<guides.length;k++){
          const [ax,ay,az,p,freq]=guides[k];
          let dx=0,dy=0,dz=0;
          for (let j=1;j<count;j++){
            const u=j/(count-1),i=(k*count+j)*3;
            const wind=t*1.75-u*1.77;
            const push=.74*sin(wind+.44*p)+.31*sin(wind*1.8+p)+.13*cos(4.36*t-3.6*u+p)+((k>=4&&k<=7)?.33:1)*pulse;
            const curl=.37*cos(2.24*t-3.1*u+p);
            const omega=freq*(1.23-.36*u);
            const length=(1.65*u+.175)/(count-1);
            const drag=(k<4||k===8)?1:.31;
            dx+=(ax*(push+.52*curl+pointer.x*.17)-inertia[0]*drag)*length;
            dy+=(ay*(.83*push-curl+pointer.y*.21)-inertia[1]*drag)*length;
            dz+=az*(.82*cos(wind+.76*p)+curl*.51)*length;
            for(let a=0;a<3;a++){
              const goal=a===0?dx:a===1?dy:dz;
              const lag=(bones[i-3+a]-goal*(j-1)*(j-1)/(j*j))*.33;
              const acc=omega*omega*(goal+lag-bones[i+a])-1.62*omega*rates[i+a];
              rates[i+a]+=acc*step;
              bones[i+a]+=rates[i+a]*step;
            }
          }
        }
      }
    }
    function joint(id,u) {
      const n=clamp(u)*7.999,i=(id*count+(n|0))*3,q=n%1;
      return [mix(bones[i],bones[i+3],q),mix(bones[i+1],bones[i+4],q),mix(bones[i+2],bones[i+5],q)];
    }
    function section(y,outline) {
      for (let i=2;i<outline.length;i+=2) if (y<=outline[i]) {
        return mix(outline[i-1],outline[i+1],clamp((y-outline[i-2])/(outline[i]-outline[i-2])));
      }
      return outline[outline.length-1];
    }
    // Contour of the raised hand, headphone and sleeve in the source art.
    const silhouette=[0,1295,90,1320,173,1363,231,1391,279,1425,305,1451,
      350,1445,393,1427,428,1429,489,1454,521,1499,564,1528,600,1545,
      650,1551,712,1528,789,1495,941,1430];
    const tree=[0,1370,55,1395,110,1475,171,1538,233,1581,310,1615,342,1667,374,1723,941,1740];
    const forelock=[122,1091,199,1123,235,1145,267,1171,291,1208,302,1230,339,1243];
    const shoulder=[868,573,974,549,1005,529,1030,473,1061,438,1104,414,1170,417];
    function influences(x,y) {
      const list=[];
      let pinch=1;
      for (const e of eyes) {
        const u=x-e.x, v=y-e.y;
        const a=u*.9135-v*.4067,b=u*.4067+v*.9135;
        pinch*=range(.96,1.36,Math.hypot(a/42,b/25));
      }
      const add=(id,t,weight)=>{ if(weight>.0001) list.push([id*count+clamp(t)*7.999,clamp(weight*pinch)]); };
      if (x>1290) {
        const border=max(section(y,silhouette),y>509 ? section(y,farSleeve)-2 : 0);
        const edge=section(y,tree);
        // The outer hair crosses the rail in the lower right. Settle the
        // wind there before it gets to the sleeve or the railing uprights.
        const lowerTail=range(807,535,y);
        const tail=range(border,border+68,x)*range(edge+39,edge-16,x)
          *range(30,131,y)*lowerTail;
        const along=.00114*(x-1342)+.00122*(y-94);
        const upper=(y-(.647*(x-1445)+260))/82;
        const lower=(y-(.41*(x-1460)+478))/78;
        add(0,along,tail);
        if (abs(upper)<1) add(1,(x-1380)/292,tail*pow(1-upper*upper,2));
        if (abs(lower)<1) add(2,(x-1445)/227,tail*pow(1-lower*lower,2));
        if (abs(upper)>=1 && abs(lower)>=1) add(8,(y-170)/390,tail*range(450,541,y)*range(715,544,y));
      }
      if (x<1136 && y>145) {
        const edge=section(x,shoulder);
        const side=range(869,932,x)*range(1085,981,x)*range(154,255,y)*range(edge,edge-54,y);
        add(3,(y-133)/339,side);
      }
      if (x>1043 && x<1310 && y<328) {
        const center=section(y,forelock);
        const d=abs(x-center);
        const cap=range(258,295,y);
        const w=range(91-cap*47,22-cap*11,d)*range(106,211,y)*range(326,295,y);
        add(4,(y-108)/187,w*range(298,274,y-.68*(x-1153))*range(257,291,y+.7*(1254-x)));
      }
      if (x>=1011 && x<1192 && y>219 && y<410) {
        const edge=1118+(y-330)*.85;
        const w=range(221,331,y)*range(410,372,y)*range(1018,1085,x)*
          range(edge+24,edge,x)*range(347,318,330-(y-333)-.44*(x-1108));
        add(5,(y-228)/146,w);
      }
      if (x>1250 && x<1361 && y>233 && y<420) {
        const tip=range(271,313,y)*range(420,367,y)*range(1253,1291,x)*range(1356,1315,x);
        add(6,(y-248)/125,tip);
      }
      if (x>1060 && x<1210 && y<116) {
        add(7,(118-y)/76,range(116,61,y)*range(9,46,y)*range(1062,1106,x)*range(1213,1142,x));
      }
      list.sort((a,b)=>b[1]-a[1]);
      return [...(list[0]||[0,0]),...(list[1]||[0,0])];
    }

    // Feather motion only within the foreground. Keep the headband clear
    // of the branch above, and leave the cat and the rail completely still.
    const seaward=[0,1114,48,1104,73,1092,95,1060,112,1021,155,991,175,965,
      233,934,302,920,377,925,413,937,473,948,505,955,528,975,550,996,
      600,991,667,950,685,957,702,973,727,910,757,888,793,889,813,904,845,894,941,934];
    const crown=[864,157,942,145,999,114,1029,108,1060,76,1100,44,1119,37,
      1184,66,1246,74,1268,45,1294,28,1333,50,1368,43,1427,58,1471,91,
      1500,141,1542,208,1581,270,1620,331,1672,362];
    const farSleeve=[385,1398,443,1430,497,1442,525,1495,553,1531,600,1534,
      648,1528,682,1570,726,1604,777,1568,842,1514,901,1501,941,1516];
    const inside=[388,1351,441,1327,471,1324,508,1333,541,1340,587,1325,654,1352,
      730,1376,802,1414,841,1464,903,1476,941,1492];
    function bodyBind(x,y) {
      const sea=section(y,seaward), canopy=section(x,crown);
      const margin=mix(54,28,range(510,563,y));
      const shore=range(max(892,sea-margin),max(918,sea+6),x);
      const wisps=range(995,1070,x)*range(1213,1130,x);
      const top=range(max(1,canopy-34),canopy+11+17*wisps,y);
      const contact=1-range(757,842,y)*range(1106,988,x);
      const rail=1-range(1418,1510,x)*range(772,823,y);
      const skin=shore*top*contact*rail;
      const right=section(y,farSleeve);
      const arm=range(section(y,inside)-17,section(y,inside)+16,x)
        *range(right+18,right-20,x)*range(397,458,y)*range(891,802,y);
      const hairR=range(1414,1524,x)*range(275,427,y);
      const hairL=range(1078,996,x)*range(360,437,y)*range(554,472,y);
      const chin=range(1153,1222,x)*range(1345,1292,x);
      const hand=range(1298,1330,x)*range(1458,1420,x);
      const cut=mix(373+54*chin,441,hand);
      const head=max(1-range(cut,cut+mix(84,45,hand),y),
        hairL*.75,hairR*.74*range(769,392,y)*(1-arm));
      const sleeve=range(1284,1130,x)*range(347,438,y)*range(903,513,y);
      const tie=range(538,901,y)*range(77,20,abs(x-section(y,[538,1303,623,1325,806,1359,941,1391])));
      const support=range(1407,1215,x)*range(552,884,y);
      const height=range(963,514,y);
      const back=range(1393,1517,x)*range(570,780,y);
      const depth=20+122*sleeve+90*support-52*back+27*tie;
      return [skin,head,arm,sleeve,depth,tie,support,height];
    }

    // Cat landmarks use the same camera and clock as the portrait. The cat
    // watches the harbour; the ear on the sound side leads the head by a beat.
    const catX=624, catY=568, catW=272, catH=328;
    const tailJoints=new Float32Array(11*3);
    let tapAt=-4, tapSide=1;
    // Keep the existing click and swipe handlers intact. Use the illustration's
    // fitted rectangle in both the cover and the full-image viewer.
    function greetCat(e) {
      if(!active || canvas.dataset.scene!=="sakura-breeze" || !art.w ||
        e.button!==0 || e.target.closest("a,button") || elapsed/1000-tapAt<1.18) return;
      const rect=canvas.getBoundingClientRect();
      const x=(e.clientX-rect.left-art.left)*1672/art.w;
      const y=(e.clientY-rect.top-art.top)*941/art.h;
      const head=((x-750)/56)**2+((y-639)/54)**2;
      const belly=((x-784)/104)**2+((y-770)/108)**2;
      const tip=((x-714)/56)**2+((y-846)/31)**2;
      if(min(head,belly,tip)>1)return;
      tapSide=x<(y<675?750:780)?-1:1;
      tapAt=elapsed/1000;
    }
    $(".hero").addEventListener("click",greetCat);
    gallery.addEventListener("click",greetCat);
    function catMotion(t) {
      // Uneven intake, rest and exhale. The haunches stay planted.
      const cycle=2.038*t+.19*sin(.66*t)+.18*sin(.23*t);
      const air=sin(cycle+.17*sin(cycle))*(.9+.10*cos(.48*t));
      function attention(at,period,inTime,hold,release) {
        const v=mod(t-at,period);
        return range(0,inTime,v)*(1-range(inTime+hold,inTime+hold+release,v));
      }
      const towardPier=attention(.72,15.36,.76,.92,1.45);
      const towardLight=attention(5.28,15.36,.93,1.26,1.78);
      const listen=attention(11.22,15.36,.59,.39,1.04);
      const age=t-tapAt;
      const perk=range(.08,.47,age)*(1-range(.55,1.14,age));
      const turn=tapSide*perk;
      const yaw=.023*turn-.073*towardPier+.093*towardLight-.045*listen+.007*sin(1.51*t);
      const tilt=.018*turn-.053*towardPier+.042*towardLight+.034*listen;
      const pitch=.021*sin(cycle-.28)+.029*towardLight-.015*towardPier;
      // A quick flick out, slight elastic return, then stillness.
      function flick(at,period,amount) {
        const v=mod(t-at,period);
        return amount*(range(0,.114,v)*(1-range(.135,.34,v))
          -.172*range(.245,.356,v)*(1-range(.356,.55,v)));
      }
      const left=flick(.59,15.36,.228)+flick(1.24,15.36,.088)+flick(7.92,15.36,.134)
        +flick(11.11,15.36,.207)+.04*towardPier;
      const right=flick(2.8,15.36,.119)+flick(5.16,15.36,.238)+flick(5.63,15.36,.082)
        +flick(9.6,15.36,.15)+flick(13.57,15.36,.194)+.046*towardLight;

      const tick=.205*(range(.018,.122,age)*(1-range(.148,.41,age))
        -.13*range(.32,.465,age)*(1-range(.465,.59,age)));
      // Forward kinematics of the wrapped tail. The tail sweeps over the
      // ledge in depth, with a smaller lift. The distal links follow later.
      let dx=0,dy=0,dz=0;
      for(let j=1;j<=10;j++){
        const q=(j-.5)/10;
        const lag=q*.27;
        const wave=attention(1.26+lag,10.88,.67,.13,1.19)
          +.33*attention(2.61+lag,10.88,.42,.05,.88)
          +.72*attention(6.71+lag,10.88,.82,.28,1.32);
        const tip=attention(3.95+lag,10.88,.45,.01,.86)
          +.78*attention(7.91+lag,10.88,.54,.08,.95);
        const bend=q*q*(.20*wave+.078*tip);
        const sweep=q*q*(.64*wave-.36*tip);
        dx+=16*(1-cos(bend)*cos(sweep));
        dy-=16*sin(bend);
        dz+=16*cos(bend)*sin(sweep);
        tailJoints.set([dx,dy,dz],j*3);
      }
      return {breath:[air,yaw,tilt,pitch],ears:[min(.269,left+(tapSide<0?tick:0)),min(.269,right+(tapSide>0?tick:0))]};
    }

    // Trace the illuminated outline once. R contains fur coverage. GB point
    // into the exposed scenery to fill only the narrow strip uncovered when
    // an ear or the tail moves. Sample water along the horizon, not across it.
    function catCoverage(){
      const mask=document.createElement('canvas');
      mask.width=catW*2;mask.height=catH*2;
      const c=mask.getContext("2d",{willReadFrequently:true});
      c.setTransform(2,0,0,2,-catX*2,-catY*2);
      c.fillStyle=c.strokeStyle="#fff";
      c.filter="blur(1.6px)";
      const outline=new Path2D(`
        M 702 636 C 699 626 698 603 702 596
        C 705 586 716 597 732 607
        Q 746 603 763 606
        C 774 598 787 581 793 590
        C 799 597 800 616 799 631
        C 804 641 808 651 807 667
        Q 841 681 862 710 Q 877 732 881 756
        Q 898 777 885 818 L 881 846 Q 881 856 873 859
        C 861 865 842 866 824 866
        Q 765 876 723 876.5 Q 691 879 676 872.5
        C 669 871 654 855 662 835 Q 667 817 689 815
        C 679 794 682 773 695 749
        C 686 720 691 697 702 684
        Q 689 660 702 636 Z`);
      c.fill(outline);
      c.lineWidth=3.2;c.stroke(outline);
      c.lineWidth=2.6; c.lineCap="round";
      c.stroke(new Path2D(`M704 659 Q685 660 670 677 M703 662 Q696 665 685 682
        M801 646 Q814 644 824 642 M803 649 Q821 654 833 653`));
      const src=c.getImageData(0,0,mask.width,mask.height).data;
      const pixels=new Uint8Array(catW*catH*4);
      for(let y=0;y<catH;y++)for(let x=0;x<catW;x++){
        const i=4*(x+y*catW), j=8*(x+y*catW*2)+3;
        pixels[i]=Math.round((src[j]+src[j+4]+src[j+catW*8]+src[j+catW*8+4])*.25);
        const px=x+catX+.5,py=y+catY+.5;
        if(py<592) {
          // Keep the thin horizontal highlight behind the right ear.
          const peak=588.65+min(8,(px-788.9)**2*.061);
          pixels[i]=Math.round(pixels[i]*range(peak-.59,peak+.26,py));
        }
        if(px<777 && py>856) {
          const d=py-856;
          const lower=clamp(.5+(px-(661.1+.30*d+.030*d*d))*.56);
          const base=876.6-.0039*max(0,709-px)**2;
          pixels[i]=Math.round(pixels[i]*lower*range(base+.85,base-.36,py));
        }
        pixels[i+1]=pixels[i+2]=128;pixels[i+3]=255;
      }
      const axes=[[-1,0],[1,0],[0,-1],[0,1],[-1,-1],[1,-1],[1,1],[-1,1]];
      for(let y=1;y<catH-1;y++)for(let x=1;x<catW-1;x++){
        const i=4*(x+y*catW);
        if(pixels[i]===0)continue;
        const onLedge=y+catY>861;
        const onSea=y+catY<=636;
        let best=26;
        for(const [u,v] of axes) {
          const penalty=(onSea && v ? 1.82 : 1)*(onLedge && v!==1 ? 2.4 : 1)*(u&&v?1.414:1);
          const step=4*(u+v*catW);
          for(let s=1;s<=17 && s*penalty<best;s++){
            if(x+u*s<0||x+u*s>=catW||y+v*s<0||y+v*s>=catH)break;
            if(pixels[i+s*step]>2)continue;
            best=s*penalty;
            const offset=min(18,s+1.5+.39*s);
            pixels[i+1]=128+Math.round(4*u*offset);
            pixels[i+2]=128+Math.round(4*v*offset);
            break;
          }
        }
      }
      return pixels;
    }

    // Share the portrait's WebGL context and original cover texture. The
    // animal uses its own small viewport and an approximately 2px grid.
    function makeCat(gl,shader) {
      const program=gl.createProgram();
      gl.attachShader(program,shader(gl.VERTEX_SHADER,`#version 300 es
      precision highp float;
      layout(location=0) in vec2 rest;
      uniform vec4 motion;
      uniform vec2 ear;
      uniform vec3 chain[11];
      uniform highp int pass;
      out vec2 local;
      out float lift;
      mat2 rot(float a){
        float c=cos(a),s=sin(a);
        return mat2(c,s,-s,c);
      }
      void main(){
        vec2 xy=rest+vec2(624.,568.);
        local=rest/vec2(272.,328.);
        vec2 p=rest;
        lift=0.;
        if(pass==1) {
          // Planted pelvis and rounded ribcage. The throat rises a little
          // less than the shoulder blades as the lungs expand.
          float x=xy.x,y=xy.y;
          float rib=smoothstep(606.,697.,y)*(1.-smoothstep(714.,815.,y));
          float neck=1.-smoothstep(658.,715.,y);
          float depth=sqrt(max(0.,1.-pow(abs((x-778.)/99.),2.)));
          vec3 ribMotion=vec3((x-779.)*.022*rib,-1.4*rib-.88*neck,1.9*depth*rib)*motion.x;
          // Rotate the ear cups about their bases before rotating the skull.
          bool left=x<746.;
          vec2 pivot=left?vec2(717.,621.):vec2(782.,618.);
          float nearBase=(1.-smoothstep(600.,633.,y))*
            (left?1.-smoothstep(723.,749.,x):smoothstep(748.,776.,x));
          float flick=nearBase*(left?-ear.x:ear.y);
          vec3 q=vec3(xy-pivot,0.);
          q.xy=rot(flick)*q.xy;
          q.yz=rot(.87*flick)*q.yz;
          q.xz=rot(.60*flick)*q.xz;
          q.xy+=pivot-vec2(750.,672.);
          vec2 radius=(xy-vec2(751.,644.))/vec2(56.,47.);
          q.z+=12.+32.*sqrt(max(0.,1.-dot(radius,radius)));
          float z0=q.z;
          q.yz=rot(motion.w)*q.yz;
          q.xz=rot(-motion.y)*q.xz;
          q.xy=rot(motion.z)*q.xy;
          vec2 head=q.xy/(1.-(q.z-z0)/1360.)+vec2(750.,672.);
          vec2 breathe=ribMotion.xy+ribMotion.z*(xy-vec2(778.,701.))/1360.;
          vec2 body=breathe+neck*(head-xy);
          // Along the fur, interpolate between neighbouring tail vertebrae.
          float s=clamp((823.-x)/16.,0.,9.999);
          int idx=int(s);
          vec3 tail=mix(chain[idx],chain[idx+1],fract(s));
          float edge=808.+16.*smoothstep(689.,757.,x);
          float freeEnd=1.-smoothstep(683.,718.,x);
          float weight=smoothstep(edge-27.,edge+14.,y);
          weight=mix(weight,smoothstep(785.,836.,y),freeEnd);
          float roll=clamp((y-848.)/31.,-1.,1.);
          vec2 drift=tail.xy+vec2(-.09*roll*tail.z,.066*tail.z);
          lift=weight*max(0.,-drift.y);
          p+=body+weight*drift;
        }
        gl_Position=vec4(p/vec2(136.,-164.)+vec2(-1.,1.),0.,1.);
      }`));
      gl.attachShader(program,shader(gl.FRAGMENT_SHADER,`#version 300 es
      precision highp float;
      in vec2 local;
      in float lift;
      uniform sampler2D cover,matte;
      uniform highp vec3 chain[11];
      uniform highp int pass;
      out vec4 color;
      void main(){
        vec2 px=local*vec2(272.,328.)+vec2(624.,568.);
        vec3 m=texture(matte,local).rgb;
        vec2 size=vec2(1672.,941.);
        vec3 rgb=texture(cover,px/size).rgb;
        if(pass==0) {
          vec2 delta=(m.gb*255.-128.)*.25;
          vec3 hidden=texture(cover,(px+delta)/size).rgb;
          float coverage=smoothstep(.008,.21,m.r);
          if(px.y<640. && px.x>687. && px.x<813.) {
            // The sea is horizontal at the cat's ears. Continue the actual
            // wave bands through each short section of revealed background.
            vec3 sea=mix(texture(cover,vec2(688.,px.y)/size).rgb,
              texture(cover,vec2(812.,px.y)/size).rgb, (px.x-688.)/124.);
            hidden=mix(hidden,sea,1.-smoothstep(630.,640.,px.y));
            float crown=smoothstep(773.,779.,px.x)*(1.-smoothstep(793.,799.,px.x))
              *smoothstep(587.8,589.6,px.y)*(1.-smoothstep(594.,598.,px.y));
            coverage=max(coverage,crown);
          }
          if(px.y>815. && px.x<782.) {
            float lip=866.1-(px.x-656.)*.098;
            vec2 garden=vec2(654.-abs(px.x-656.)*.93,min(px.y,864.)+.52*sin(px.x*.88));
            vec3 petals=texture(cover,garden/size).rgb;
            vec3 lit=texture(cover,vec2(645.,869.+mod(px.y,7.))/size).rgb;
            vec3 shade=texture(cover,vec2(max(682.,px.x),881.+1.2*cos(.12*px.x))/size).rgb;
            // The penumbra gets softer as the tip lifts from its resting place.
            float n=clamp((823.-px.x)/16.,0.,9.999);
            int j=int(n);
            vec3 bend=mix(chain[j],chain[j+1],fract(n));
            float gap=max(0.,-bend.y-.066*bend.z);
            float align=px.x+(px.y-870.)*.64-.56*bend.x;
            vec3 rail=mix(lit,shade,smoothstep(665.-gap*.35,671.+gap*.54,align));
            float line=876.6-.0039*pow(max(709.-px.x,0.),2.)-.72*gap;
            float shadow=1.-smoothstep(0.,2.4+gap*1.1,abs(px.y-line));
            rail*=1.-shadow*(.39-.021*gap)*smoothstep(667.,681.,align);
            vec3 edge=mix(petals,rail,smoothstep(lip-1.,lip+1.,px.y));
            hidden=mix(hidden,edge,smoothstep(815.,832.,px.y));
            coverage=max(coverage,(1.-smoothstep(709.,744.,px.x))*smoothstep(656.,663.,px.x)
              *smoothstep(852.,863.,px.y)*(1.-smoothstep(876.,881.,px.y)));
          }
          color=vec4(mix(rgb,hidden,coverage),1.);
        } else {
          float warm=.0027*lift*(1.-smoothstep(819.,861.,px.y));
          color=vec4(rgb+vec3(warm,warm*.7,warm*.35),m.r);
        }
      }`));
      gl.linkProgram(program);
      if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
      gl.useProgram(program);
      const loc=name=>gl.getUniformLocation(program,name);
      const pass=loc("pass"),motion=loc("motion"),ear=loc("ear"),tail=loc("chain[0]");
      gl.uniform1i(loc("cover"),0);
      gl.uniform1i(loc("matte"),1);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
      for(const p of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])
        gl.texParameteri(gl.TEXTURE_2D,p,gl.LINEAR);
      for(const p of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])
        gl.texParameteri(gl.TEXTURE_2D,p,gl.CLAMP_TO_EDGE);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,catW,catH,0,gl.RGBA,gl.UNSIGNED_BYTE,catCoverage());
      gl.activeTexture(gl.TEXTURE0);
      const vao=gl.createVertexArray();
      gl.bindVertexArray(vao);
      const nx=catW/2,ny=catH/2;
      const coords=[0,0, catW,0, 0,catH, catW,catH],ids=[];
      for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
        coords.push(i*2,j*2);
        if(i<nx&&j<ny){
          const a=4+j*(nx+1)+i,b=a+nx+1;
          ids.push(a,a+1,b,b,a+1,b+1);
        }
      }
      gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(coords),gl.STATIC_DRAW);
      gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);gl.enableVertexAttribArray(0);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(ids),gl.STATIC_DRAW);
      gl.bindVertexArray(null);
      return t=>{
        const state=catMotion(t);
        gl.viewport(0,0,catW,catH);
        gl.bindVertexArray(vao);
        gl.useProgram(program);
        gl.uniform4fv(motion,state.breath);
        gl.uniform2fv(ear,state.ears);
        gl.uniform3fv(tail,tailJoints);
        gl.uniform1i(pass,0);
        gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
        gl.uniform1i(pass,1);
        gl.drawElements(gl.TRIANGLES,ids.length,gl.UNSIGNED_SHORT,0);
        gl.disable(gl.BLEND);
        gl.bindVertexArray(null);
      };
    }

    // Vertex attributes are constant across frames. Upload only the current
    // joint transforms, cloth motion and hair simulation.
    function makeRig() {
      const pane=document.createElement('canvas');
      pane.width=808+catW; pane.height=941;
      const gl=pane.getContext("webgl2",{alpha:false,antialias:false,depth:false,powerPreference:"low-power"});
      if (!gl) return null;
      function shader(type,src){
        const obj=gl.createShader(type);
        gl.shaderSource(obj,src);gl.compileShader(obj);
        if (!gl.getShaderParameter(obj,gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(obj));
        return obj;
      }
      const program=gl.createProgram();
      gl.attachShader(program,shader(gl.VERTEX_SHADER,`#version 300 es
        precision highp float;
        layout(location=0) in vec2 xy;
        layout(location=1) in vec4 bind;
        layout(location=2) in vec4 body;
        layout(location=3) in vec4 fabric;
        uniform mat3 head, thorax;
        uniform vec4 arm, cloth;
        uniform vec3 pose[81];
        out vec2 uv;
        out float sheen;
        vec3 bone(float k) {
          int i = int(k);
          return mix(pose[i],pose[i+1],fract(k));
        }
        void main(){
          // Reconstruct a point at its rest depth and rotate around the spine.
          const vec2 centre=vec2(1264.,480.);
          const vec3 base=vec3(16.,470.,0.);
          const float f=1900.;
          vec3 rest=vec3((xy-centre)*(1.-fabric.x/f),fabric.x);
          vec3 chest=base+thorax*(rest-base);
          chest.y+=fabric.w*cloth.x;
          chest.z+=body.w*cloth.y*1.1;
          chest.xy+=body.w*vec2(-.53*cloth.y+.74*cloth.z,-cloth.y);
          vec2 torso=centre+chest.xy/(1.-chest.z/f);
          // The near sleeve settles on the rail. The knot follows the collar,
          // while the long end of the tie can swing over the jacket.
          torso=mix(torso,xy,fabric.z*.96);
          torso.x+=fabric.y*cloth.w;
          vec2 lowerArm=arm.zw+mat2(arm.x,arm.y,-arm.y,arm.x)*(xy-vec2(1362.,467.));
          vec2 face=(head*vec3(xy,1.)).xy;
          vec2 skin=mix(mix(torso,lowerArm,body.z),face,body.y);
          // Hair bends in its local frame. Transfer the root motion first.
          vec3 d=bone(bind.x)*bind.y+bone(bind.z)*bind.w;
          vec2 pivot=xy.x>1280. ? vec2(1350,90) : vec2(1060,175);
          float focal=(1850.-d.z)/1850.;
          vec2 curl=(xy-pivot+d.xy)/focal-(xy-pivot);
          vec2 p=xy+(skin-xy)*body.x+mat2(head)*curl;
          p.x=mix(p.x,xy.x,smoothstep(1612.,1672.,xy.x));
          p.y=mix(p.y,xy.y,smoothstep(872.,941.,xy.y));
          uv=xy/vec2(1672.,941.);
          sheen=d.z*.00094;
          gl_Position=vec4((p-vec2(864.,0.))/vec2(404.,-470.5)+vec2(-1.,1.),0.,focal)*vec4(focal,focal,1.,1.);
        }`));
      gl.attachShader(program,shader(gl.FRAGMENT_SHADER,`#version 300 es
        precision highp float;
        in vec2 uv;
        in float sheen;
        uniform sampler2D illustration;
        out vec4 pixel;
        void main(){
          vec3 rgb = texture(illustration,uv).rgb;
          float blue = smoothstep(.03,.25,rgb.b-rgb.r);
          pixel=vec4(rgb+vec3(.48,.97,1.)*sheen*blue,1.);
        }`));
      gl.linkProgram(program);
      if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
      gl.useProgram(program);
      const verts=[],ids=[], nx=136,ny=157;
      for(let j=0;j<=ny;j++){
        const y=941*j/ny;
        for(let i=0;i<=nx;i++){
          const x=864+808*i/nx;
          verts.push(x,y,...influences(x,y),...bodyBind(x,y));
          if(i<nx && j<ny) {
            const a=j*(nx+1)+i, c=a+nx+1;
            ids.push(a,a+1,c,c,a+1,c+1);
          }
        }
      }
      gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(verts),gl.STATIC_DRAW);
      const stride=14*Float32Array.BYTES_PER_ELEMENT;
      for (const [slot,components,start] of [[0,2,0],[1,4,2],[2,4,6],[3,4,10]]) {
        gl.vertexAttribPointer(slot,components,gl.FLOAT,false,stride,start*4);
        gl.enableVertexAttribArray(slot);
      }
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(ids),gl.STATIC_DRAW);
      const tex=gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D,tex);
      for(const param of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])
        gl.texParameteri(gl.TEXTURE_2D,param,gl.LINEAR);
      for(const param of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])
        gl.texParameteri(gl.TEXTURE_2D,param,gl.CLAMP_TO_EDGE);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);
      if(gl.getError()!==gl.NO_ERROR) return null;
      const pose=gl.getUniformLocation(program,"pose[0]");
      const uniform=name=>gl.getUniformLocation(program,name);
      const head=uniform("head"),thorax=uniform("thorax"),forearm=uniform("arm"),fabric=uniform("cloth");
      pane.addEventListener("webglcontextlost",e=>e.preventDefault());
      pane.addEventListener("webglcontextrestored",createRig);
      let cat;
      try { cat=makeCat(gl,shader); } catch(err) { console.warn("Cat animation unavailable",err); }
      const matrix=new Float32Array(9);
      return ({head:[a,b,c,d,x,y],rot,arm,cloth},time)=>{
        if(gl.isContextLost())return false;
        if(cat)cat(time);
        gl.viewport(catW,0,808,941);
        gl.useProgram(program);
        matrix.set([a,b,0,c,d,0,x,y,1]);
        gl.uniformMatrix3fv(head,false,matrix);
        gl.uniformMatrix3fv(thorax,false,rot);
        gl.uniform4fv(forearm,arm);
        gl.uniform4fv(fabric,cloth);
        gl.uniform3fv(pose,bones);
        gl.drawElements(gl.TRIANGLES,ids.length,gl.UNSIGNED_SHORT,0);
        pen.drawImage(pane,catW,0,808,941,864,0,808,941);
        if(cat)pen.drawImage(pane,0,941-catH,catW,catH,catX,catY,catW,catH);
        return true;
      };
    }

    // Fine foreground locks. Each one has its own swept cross section, including
    // a taper and highlights as the ribbon turns toward or away from the light.
    const threads=[
      // Guide, cubic in the original image, width, bend, phase, ramp.
      [3,[1008,169,942,165,924,269,914,335],2.1,1.26,.3,0],
      [3,[974,212,881,350,935,407,1033,421],2.7,1.2,.9,0],
      [3,[987,236,909,402,1023,408,1062,414],1.7,.75,2.6,0],
      [3,[976,344,947,415,905,509,989,514],1.5,1.4,3.1,0],
      [7,[1103,119,1087,82,1125,60,1179,71],1.16,.83,1.4,0],
      [4,[1110,170,1123,225,1174,295,1225,289],1.65,.68,.5,1],
      [4,[1124,204,1141,246,1166,287,1191,303],1.46,.95,1.2,1],
      [4,[1202,161,1244,203,1297,222,1329,212],1.52,.86,2.0,1],
      [5,[1067,280,1061,334,1116,384,1164,374],2.23,.86,2.7,1],
      [5,[1071,308,1093,344,1137,372,1156,360],1.64,1.22,1.96,1],
      [6,[1320,267,1324,315,1310,360,1270,384],1.7,.68,1.64,1],
      [0,[1369,75,1503,121,1495,292,1644,328],2.8,.9,.3,2],
      [1,[1489,243,1535,326,1655,333,1695,421],3.2,1.05,1.6,2],
      [1,[1501,289,1530,376,1643,351,1706,453],1.9,1.26,3.8,1],
      [2,[1477,365,1536,491,1643,502,1697,468],3.8,1.1,1.95,2],
      [8,[1444,359,1485,546,1596,493,1699,578],2.5,1.04,2.9,0],
      [2,[1540,553,1603,584,1628,694,1699,668],2.72,1.4,3.4,2]
    ];
    function locks(t,head) {
      pen.save();
      pen.lineJoin="round";
      for(const [id,v,r,amp,p,color] of threads) {
        const a=[],b=[];
        const turn=.75+.22*cos(t*1.83+p);
        for(let j=0;j<=28;j++){
          const q=j/28, w=1-q;
          const [x,y,z]=joint(id,q);
          const zScale=1+z*.00079;
          const flutter=(sin(2.7*t-2.1*q+p)+.52*cos(t*3.6-q*4+p))*q*q*amp*r;
          let px=v[0]*w*w*w+3*v[2]*w*w*q+3*v[4]*w*q*q+v[6]*q*q*q+x*amp+flutter;
          let py=v[1]*w*w*w+3*v[3]*w*w*q+3*v[5]*w*q*q+v[7]*q*q*q+y*amp+flutter*(id===3?.95:1.67);
          if (head) {
            const [ca,sa,, ,ox,oy]=head;
            const lag=id>3&&id<8 ? 1 : 1-.62*q*q*range(268,694,py);
            const nx=ca*px-sa*py+ox,ny=sa*px+ca*py+oy;
            px=mix(px,nx,lag);py=mix(py,ny,lag);
          }
          const tx=(v[2]-v[0])*w*w+2*(v[4]-v[2])*w*q+(v[6]-v[4])*q*q;
          const ty=(v[3]-v[1])*w*w+2*(v[5]-v[3])*w*q+(v[7]-v[5])*q*q;
          const ratio=.48*r*pow(max(0,sin(PI*q)),.72)*zScale*(turn+.12*cos(4*q+p+t))/max(1,Math.hypot(tx,ty));
          a.push([px+ratio*ty,py-ratio*tx]);
          b.push([px-ratio*ty,py+ratio*tx]);
        }
        const ink=pen.createLinearGradient(...a[0],...a[a.length-1]);
        const palette=[
          ["#fffbd594","#fff5bf","#ffbb93","#c57d6894"],
          ["#68c5df00","#489ab9","#2f6a8b","#24334e9c"],
          ["#74d6f700","#167799","#5abae0","#26658e"]][color];
        ink.addColorStop(0,palette[0]);ink.addColorStop(.31,palette[1]);
        ink.addColorStop(.7,palette[2]);ink.addColorStop(1,palette[3]);
        pen.beginPath();
        for(const [x,y] of a) pen.lineTo(x,y);
        for(const [x,y] of b.reverse()) pen.lineTo(x,y);
        pen.closePath();
        pen.fillStyle=ink;pen.globalAlpha=color===1?.83:.94;pen.fill();
        if(r>2){
          pen.beginPath();
          for(const [x,y] of a)pen.lineTo(x,y);
          pen.lineWidth=.46;pen.globalAlpha=.64;
          pen.strokeStyle=color?'#164365':'#ffecac';pen.stroke();
        }
      }
      // Repaint only the fine crossing tips that occlude the moving eyelids.
      const blink=eyelids(t);
      if(blink>0){
        if(head)pen.transform(...head);
        pen.globalAlpha=range(0,.1,blink);
        fill("M1228 232 Q1239 244 1251 253 Q1240 247 1226 234Z","#304764");
        fill("M1108.4 297 Q1111 301 1114 307 L1110.7 304 L1107 297Z","#406780");
      }
      pen.restore();
    }

    let rig;
    function createRig() {
      try { rig=makeRig(); } catch(err) { rig=null;console.warn("Portrait rig unavailable",err); }
    }
    createRig();
    // Composite a single cover, including in the mobile fade. Redraw just the portrait and the small cat viewport on each frame.
    pen.drawImage(image,0,0);
    let lastRoot;
    const inertia=[0,0];
    let lastTime=0, gazeX=0, gazeY=0;
    const lookKeys = [[0,0,0],[.58,-1.65,.25],[1.54,.45,-.2],[2.98,1.45,-.74],[3.58,.18,-.23],[4.88,-1.23,.74],[6.25,.02,.08],[7.19,1.28,.31],[8.33,-.36,-.52]];
    function render(t) {
      const dt = min(.075,max(0,t-lastTime));
      lastTime=t;
      const gazeT=mod(t,9.65);
      let goal=lookKeys[0];
      for (const spot of lookKeys) if (spot[0]<=gazeT) goal=spot;
      const gx=goal[1]+pointer.x*3.7+.13*sin(t*1.84);
      const gy=goal[2]+pointer.y*2.2+.07*cos(t*2);
      const factor=1-exp(-dt*16);
      gazeX+=factor*(gx-gazeX);
      gazeY+=factor*(gy-gazeY);
      const body=posture(t);
      const [a,b,,,x,y]=body.head;
      const root=[a*1208-b*133+x,b*1208+a*133+y];
      if (lastRoot && dt>0) {
        for(let i=0;i<2;i++) {
          const drift=(root[i]-lastRoot[i])*.14/dt;
          inertia[i]+=(min(3,max(-3,drift))-inertia[i])*(1-exp(-dt*8));
        }
      }
      lastRoot=root;
      integrate(t,dt,inertia);
      const posed=rig && rig(body,t);
      if (!posed) pen.drawImage(image,0,0);
      pen.save();
      if (posed) pen.transform(...body.head);
      const dx=gazeX*cos(tilt)+gazeY*sin(tilt), dy=gazeY*cos(tilt)-gazeX*sin(tilt);
      const light=.5+.45*sin(t*2.93);
      for (const e of eyes) drawEye(e,eyelids(t-(e.side===1?.004:0)),dx,dy,light);
      pen.restore();
      locks(t,posed ? body.head : null);
    }
    function syncPosition() {
      const ref=gallery.open?$("#gallery-view img"):image;
      const showing=canvas.dataset.scene==="sakura-breeze" && (active || (lastTime>0 && override));
      surface.hidden=!showing;
      if (!showing) return;
      if (surface.parentElement!==ref.parentElement) ref.after(surface);
      const style = getComputedStyle(ref);
      Object.assign(surface.style,{height:style.height,width:style.width,objectFit:style.objectFit,objectPosition:style.objectPosition,maskImage:style.maskImage});
    }
    return {surface,render,syncPosition};
  }
  let portrait, coverReady=false;
  const original=gallery && $('.wallpaper[data-key="sakura-breeze"]');
  function syncPortrait() {
    if (!coverReady || canvas.dataset.scene!=="sakura-breeze" || (!active && !portrait)) {
      if (portrait) portrait.surface.hidden=true;
      return;
    }
    if (!portrait) portrait=createPortrait(original);
    portrait?.syncPosition();
  }

  // A WebP header exposes the dimensions before the pixels are drawable.
  // Keep the actual image visible until the complete cover has decoded.
  async function prepareCover() {
    if (!original.complete || !original.naturalWidth || !original.naturalHeight) return;
    try {
      if (original.decode) await original.decode();
      coverReady=true;
      syncPortrait();
    } catch {
      coverReady=false;
      if (portrait) portrait.surface.hidden=true;
    }
  }
  if (original) {
    original.addEventListener("load",prepareCover);
    if (original.complete) prepareCover();
  }



  function frame(ts) {
    raf = requestAnimationFrame(frame);
    if (ts - last < 32) return;
    elapsed += Math.min(65,ts-last);
    last = ts;
    const t = elapsed / 1000;
    ctx.clearRect(0,0,width,height);
    if (portrait && !portrait.surface.hidden) portrait.render(t);
    if (!beacon) {
      ctx.save();
      if (gallery.open) {
        ctx.beginPath();
        ctx.rect(art.left,art.top,art.w,art.h);
        ctx.clip();
      }
      if (canvas.dataset.scene === "miku-bay" || canvas.dataset.scene === "sakura-breeze") {
        harbour(t,canvas.dataset.scene === "miku-bay");
      } else weather(t);
      ctx.restore();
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
    if (gallery) syncPortrait();
    root.dataset.motion = active ? "on" : "off";
    for (const b of [motion, $("#art-motion")]) {
      if (b) b.setAttribute("aria-label", b.title = active ? "暂停动效" : "开启动效");
    }
    if (active && (visible || gallery?.open) && !document.hidden) {
      last = performance.now();
      raf = requestAnimationFrame(frame);
    }
  }
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; sync(); },{rootMargin:"-1px 0px"}).observe(paint);
  let override = false;
  try { override = !!localStorage.getItem("314-motion"); } catch {}
  reduced.addEventListener("change", () => { if (!override) { active = !reduced.matches; sync(); } });
  document.addEventListener("visibilitychange",sync);
  gallery?.addEventListener("toggle",sync);
  motion.onclick = () => {
    override = true;
    active = !active;
    remember("motion",active ? "on" : "off");
    sync();
  };
  if (gallery) $("#art-motion").onclick = motion.onclick;
  size();
  sync();
})();
