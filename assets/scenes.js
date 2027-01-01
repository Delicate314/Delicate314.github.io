(() => {
  "use strict";
  const $ = (s, scope = document) => scope.querySelector(s);
  const $$ = (s, scope = document) => Array.from(scope.querySelectorAll(s));
  const root = document.documentElement;

  function remember(name, value) {
    root.dataset[name] = value;
    try { localStorage.setItem("314-" + name, value); } catch {}
  }

  function select(group, button) {
    for (const btn of $$("button",group)) btn.setAttribute("aria-pressed", String(btn === button));
  }
  const nav = $("#nav");
  const canvas = $("#sky");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");

  // Keep controls independent of the much larger optional animation code.
  const motionSrc = document.currentScript.dataset.motionSrc;
  let player = null, pendingMotion = false, failedMotion = false;
  let override = !!root.dataset.motion, userRetries = 0;
  const chapter = $(".chapter");
  const stage = chapter || $(".hero");
  const plate = chapter && $(".wallpaper", chapter);

  // A tap presents the already loaded thumbnail. Only the last requested full
  // image may replace it. A slow or unsupported decode must not gate the UI.
  const gallery = $("#gallery-view");
  const artFrame = $(".art-surface") || gallery;
  let previewing = false, enlarged = false, layoutView = () => {};
  const imageReady = image => image.complete && image.naturalWidth > 0 && image.naturalHeight > 0;
  // Only a failed selection can wait for a connection. A reader who moved
  // on should not come back to three background downloads or a new choice.
  let reconnect;
  function cancelReturn() {
    reconnect?.abort();
    reconnect = null;
  }
  function afterOffline(image, retry) {
    const missed = image.hasAttribute("data-interrupted");
    delete image.dataset.interrupted;
    if (navigator.onLine !== false && !missed) return;
    cancelReturn();
    reconnect = new AbortController();
    const options = { signal: reconnect.signal, passive: true };
    const resume = () => {
      if (navigator.onLine === false || document.hidden) return;
      const box = stage.getBoundingClientRect();
      if (!gallery?.open && (box.bottom <= 0 || box.top >= innerHeight)) return;
      cancelReturn();
      retry();
    };
    for (const name of ["online","pageshow","resize","scroll"]) addEventListener(name,resume,options);
    document.addEventListener("visibilitychange",resume,options);
    if (navigator.onLine) queueMicrotask(resume);
  }
  let attempts = 0;
  function retryCover(image, returning) {
    const number = String(++attempts);
    const fresh = src => {
      const url = new URL(src,location.href);
      url.searchParams.set("retry",number);
      return url.href;
    };
    // A tap can escape a stalled source. After an offline failure, restart
    // with the usual mobile encodings, not a full desktop-size transfer.
    if (image.parentElement?.matches("picture.pocket")) {
      for (const candidate of image.parentElement.querySelectorAll("source")) {
        if (!candidate.dataset.srcset && candidate.srcset) candidate.dataset.srcset = candidate.srcset;
        if (returning && candidate.dataset.srcset) candidate.srcset = fresh(candidate.dataset.srcset);
        else candidate.removeAttribute("srcset");
      }
    }
    image.src = fresh(image.dataset.full || image.src);
  }
  if (gallery) {
    const hero = $(".hero"), pictures = $$(".wallpaper", hero), tools = $(".cover-tools");
    const title = $("#scene-name"), thumbs = $(".thumbnails", tools);
    const buttons = $$(".mini", thumbs);
    const full = new Image();
    full.draggable = false;
    const preview = new Image();
    const status = document.createElement("span");
    status.className = "cover-feedback";
    status.setAttribute("role","status");
    status.setAttribute("aria-live","polite");
    status.hidden = true;
    tools.append(status);
    preview.className = "wallpaper scene-preview";
    preview.width = 240;
    preview.height = 135;
    const retry = document.createElement("button");
    retry.id = "retry-art";
    retry.type = "button";
    retry.textContent = "重试加载高清图";
    retry.hidden = true;
    $(".switcher",gallery).append(retry);
    preview.hidden = true;
    canvas.before(preview);
    artFrame.prepend(full);
    // Opening a new photo and actually displaying it can be seconds apart.
    let visibleImage = pictures[0], shown = 0, pending = 0;
    let cancelPending = () => {};
    const pane = $(".art-window",gallery), zoom = $("#art-size");
    function caption() {
      if (!zoom) return;
      $("#art-name").textContent = pictures[shown].dataset.name;
      const number = n => String(n).padStart(2,"0");
      $("#art-count").textContent = number(shown+1)+" / "+number(pictures.length);
    }
    if (pane && zoom) {
      // The plate, weather and portrait occupy the same scrollable surface.
      // This keeps coordinates aligned during a drag, including after rotation.
      let pan, moved = false, viewport;
      function trackCenter() {
        if (!enlarged || !viewport || viewport.w !== pane.clientWidth || viewport.h !== pane.clientHeight) return;
        const {w,h,padX,padY,iw,ih} = viewport;
        viewport.cx = (pane.scrollLeft+w/2-padX)/iw;
        viewport.cy = (pane.scrollTop+h/2-padY)/ih;
      }
      pane.addEventListener("scroll",trackCenter,{passive:true});
      layoutView = (reset = false) => {
        const w = pane.clientWidth, h = pane.clientHeight;
        if (!w || !h) return;
        const ratio = 1672/941;
        const fit = Math.min(w,h*ratio);
        const detail = Math.min(fit*3.1,Math.max(fit*1.82,h*ratio*.74));
        const x = enlarged ? Math.max(w,Math.round(detail)) : w;
        const y = enlarged ? Math.max(h,Math.round(detail/ratio)) : h;
        if (!reset && viewport?.w === w && viewport.h === h) return;
        const {cx=.655,cy=.5} = !reset && viewport || {};
        const iw = Math.min(x,y*ratio), ih = iw/ratio;
        const padX = (x-iw)/2, padY = (y-ih)/2;
        viewport = {w,h,iw,ih,padX,padY};
        artFrame.style.width = enlarged ? x+"px" : "";
        artFrame.style.height = enlarged ? y+"px" : "";
        pane.scrollLeft = enlarged ? padX+iw*cx-w/2 : 0;
        pane.scrollTop = enlarged ? padY+ih*cy-h/2 : 0;
        trackCenter();
      };
      function setEnlarged(value) {
        enlarged = value;
        pan = null;
        gallery.classList.toggle("enlarged",value);
        $("span",zoom).textContent = value ? "全图" : "放大";
        zoom.title = value ? "查看完整插画" : "放大插画";
        zoom.setAttribute("aria-label",zoom.title);
        $("#art-tip").textContent = value ? "拖动查看细节" : "左右滑动切换封面";
        if (!gallery.open) return;
        layoutView(true);
        if (ctx) size();
      }
      zoom.onclick = () => setEnlarged(!enlarged);
      pane.addEventListener("pointerdown", e => {
        moved = false;
        if (!enlarged || !e.isPrimary || e.pointerType === "touch" || e.button !== 0) return;
        pan = {id:e.pointerId,x:e.clientX,y:e.clientY,left:pane.scrollLeft,top:pane.scrollTop};
        pane.setPointerCapture(e.pointerId);
      });
      pane.addEventListener("pointermove", e => {
        if (!pan || pan.id !== e.pointerId) return;
        const dx = pan.x-e.clientX, dy = pan.y-e.clientY;
        if (!moved && Math.abs(dx)+Math.abs(dy) < 4) return;
        moved = true;
        pane.scrollLeft = pan.left+dx;
        pane.scrollTop = pan.top+dy;
      });
      pane.addEventListener("lostpointercapture", () => {pan=null;});
      pane.addEventListener("click", e => {if (moved) e.stopPropagation();});
      gallery.addEventListener("keydown", e => {
        if (!enlarged || e.altKey || e.ctrlKey || e.metaKey || e.isComposing) return;
        const shifts = {ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]};
        const delta = shifts[e.key];
        if (!Array.isArray(delta)) return;
        e.preventDefault();
        pane.scrollBy(delta[0]*pane.clientWidth*.28,delta[1]*pane.clientHeight*.28);
      });
      gallery.addEventListener("close", () => setEnlarged(false));
      if (!ctx) new ResizeObserver(() => layoutView()).observe(pane);
    }
    retry.onclick = () => {
      $("#close-art").focus({preventScroll:true});
      choose(pending);
    };
    function feedback() {
      const failed = buttons[pending].dataset.fetch === "failed";
      retry.textContent = shown === pending ? "重试加载高清图" : "重试「"+pictures[pending].dataset.name+"」";
      retry.hidden = !gallery.open || !failed;
      status.hidden = !status.textContent || !retry.hidden;
    }
    function view() {
      full.hidden = !visibleImage.hasAttribute("src");
      const selected = visibleImage.currentSrc || visibleImage.src;
      if (!full.hidden && full.src !== selected) full.src = selected;
      full.alt = visibleImage.alt;
      caption();
    }
    function display(image, isSmall) {
      if (!isSmall && visibleImage === image && !previewing) return;
      visibleImage.hidden = true;
      visibleImage = image;
      previewing = isSmall;
      image.hidden = false;
      canvas.dataset.scene = image.dataset.key;
      if (gallery.open) view();
      if (!ctx) return;
      fitArt();
      player?.change();
      sync();
    }
    // Keep the chosen art with this history entry, even after a cold Back.
    // A newly opened link still uses ?cover= or the original first picture.
    let choice = pictures.findIndex(img => img.dataset.key === history.state?.coverChoice);
    function keepChoice() {
      if (choice < 0) return;
      const key = pictures[choice].dataset.key;
      try {
        if (history.state?.coverChoice !== key)
          history.replaceState({...history.state, coverChoice:key}, "");
      } catch { /* The gallery still works if history writes are blocked. */ }
    }
    // Native links such as “浏览文章” create a fresh entry without state.
    addEventListener("hashchange", keepChoice);
    function choose(index, manual = true, returning = false) {
      const button = buttons[index], next = pictures[index], small = $("img",button);
      if (index === pending && button.dataset.fetch === "loading") return;
      const again = (manual || returning) && index === pending && ["failed","slow"].includes(button.dataset.fetch);
      cancelPending();
      pending = index;
      // A missing thumbnail shouldn't clear a working cover or name the
      // wrong picture in the lightbox. Only commit a choice we can show.
      const present = (image, isSmall) => {
        const changed = shown !== index;
        shown = index;
        if (manual && image.hasAttribute("src")) {
          choice = index;
          keepChoice();
        }
        select(thumbs,button);
        title.textContent = next.dataset.name;
        if (changed && gallery.open && enlarged) layoutView(true);
        display(image,isSmall);
      };
      let timer;
      const report = state => {
        if (state) button.dataset.fetch = state;
        else delete button.dataset.fetch;
        button.setAttribute("aria-busy", String(state === "loading" || state === "slow"));
        button.setAttribute("aria-label",next.dataset.name + (state === "failed" ? "，重试加载" : ""));
        let message = "";
        if (state && shown !== pending) {
          const name = next.dataset.name;
          message = state === "failed" ? name+"加载失败 · 点缩略图重试" :
                    state === "slow" ? "还在等「"+name+"」" : "正在加载「"+name+"」";
        } else if (state) {
          message = state === "failed" ? "高清图加载失败 · 再点缩略图重试" :
                    state === "slow" ? "高清图加载较慢 · 仍在等待" :
                    manual || index ? "正在加载高清图…" : "";
        }
        if (state === "failed" && !returning && navigator.onLine === false) {
          message = "暂时离线，连上后会自动重试";
        }
        status.textContent = message;
        feedback();
      };
      const presentSmall = () => {
        if (!imageReady(small)) return;
        if (visibleImage !== preview || preview.dataset.key !== next.dataset.key || !preview.hasAttribute("src")) {
          preview.dataset.key = next.dataset.key;
          preview.src = small.currentSrc || small.src;
          preview.alt = next.alt;
          present(preview,true);
        }
        // A preview can still arrive after the high-resolution request failed.
        report(button.dataset.fetch || "loading");
      };
      function done() {
        if (!imageReady(next)) return failed();
        if (small.complete && !small.naturalWidth) small.src = next.currentSrc || next.src;
        delete next.dataset.interrupted;
        cancelPending();
        present(next,false);
      }
      function failed() {
        clearTimeout(timer);
        next.removeEventListener("load",done);
        next.removeEventListener("error",failed);
        report("failed");
        if (!returning) afterOffline(next,() => choose(index,false,true));
      }
      cancelPending = () => {
        cancelReturn();
        clearTimeout(timer);
        small.removeEventListener("load",presentSmall);
        next.removeEventListener("load",done);
        next.removeEventListener("error",failed);
        report("");
        cancelPending = () => {};
      };
      if (imageReady(next)) return done();
      if (imageReady(small)) presentSmall();
      else {
        // The server-rendered wallpaper has a tiny inline preview. Leave it
        // visible until a thumbnail or the full image has actually arrived.
        if (!imageReady(visibleImage) && (visibleImage !== next || next.complete)) {
          preview.dataset.key = next.dataset.key;
          preview.removeAttribute("src");
          preview.alt = next.alt;
          present(preview,true);
        }
        report("loading");
        small.addEventListener("load",presentSmall,{once:true});
      }
      next.addEventListener("load",done);
      next.addEventListener("error",failed);
      timer = setTimeout(() => report("slow"),8000);
      next.fetchPriority = "high";
      next.loading = "eager";
      // A preloaded resource can become complete synchronously when the
      // browser promotes it from lazy to eager. Its load event is still
      // queued. Do not detach that listener as a failure or issue a retry.
      if (imageReady(next)) return done();
      // Explicitly assign the URL on demand. Some mobile engines defer a
      // hidden lazy image even after a change to the loading attribute.
      if (again || (next.complete && next.hasAttribute("src") && manual)) retryCover(next,returning);
      else if (!next.hasAttribute("src")) {
        for (const source of next.parentElement.querySelectorAll("source[data-srcset]")) {
          source.srcset = source.dataset.srcset;
        }
        next.src = next.dataset.full;
      }
      else if (next.complete) failed();
    }
    const change = step => choose((pending + step + pictures.length) % pictures.length);
    buttons.forEach((button,index) => {
      button.onclick = () => choose(index);
      const tile = $("img",button);
      const mark = () => {
        if (imageReady(tile)) delete button.dataset.missing;
        else button.dataset.missing = String(index+1).padStart(2,"0");
      };
      tile.addEventListener("load",mark);
      tile.addEventListener("error",mark);
      if (tile.complete) mark();
    });
    for (const btn of $$("[data-step]",hero)) btn.onclick = () => change(+btn.dataset.step);
    document.addEventListener("keydown", e => {
      if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
      if (e.altKey || e.metaKey || e.ctrlKey || e.isComposing || e.repeat || e.defaultPrevented ||
          $("dialog[open]:not(#gallery-view)") || nav.classList.contains("open") ||
          e.target.closest?.("input,textarea,select,[contenteditable]") ||
          (!gallery.open && hero.getBoundingClientRect().bottom < innerHeight*.45)) return;
      e.preventDefault();
      change(e.key === "ArrowRight" ? 1 : -1);
      if (thumbs.contains(document.activeElement)) thumbs.children[pending].focus({preventScroll:true});
    });
    let origin;
    hero.addEventListener("touchstart", e => {
      origin = !enlarged && e.touches.length === 1 && !e.target.closest("a, button") ? e.touches[0] : null;
    },{passive:true});
    hero.addEventListener("touchcancel", () => { origin=null; },{passive:true});
    hero.addEventListener("touchend", e => {
      if (!origin || enlarged) return;
      const dx = e.changedTouches[0].clientX-origin.clientX;
      const dy = e.changedTouches[0].clientY-origin.clientY;
      origin = null;
      if (Math.abs(dx) > Math.max(50,Math.abs(dy)*2)) change(dx < 0 ? 1 : -1);
    },{passive:true});
    $("#view-art").onclick = () => {
      view();
      $(".switcher",gallery).append(status);
      gallery.showModal();
      layoutView(true);
      $("#close-art").focus({preventScroll:true});
      feedback();
      if (!ctx) return;
      full.after(canvas);
      size();
      sync();
    };
    $("#close-art").onclick = () => gallery.close();
    gallery.addEventListener("close", () => {
      tools.append(status);
      feedback();
      if (!ctx) return;
      paint.append(canvas);
      size();
      sync();
    });
    tools.hidden = false;
    const deepLink = new URLSearchParams(location.search).get("cover");
    const index = choice >= 0 ? choice :
      pictures.findIndex(img => img.dataset.key === (deepLink === "bay" ? "miku-bay" : deepLink));
    if (index > 0 || !imageReady(pictures[0])) Promise.resolve().then(() => choose(Math.max(0,index), false));
  }

  // The weather canvas and the portrait share the same frame clock.
  const motion = $("#motion"), reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const paint = canvas.parentElement;
  let width, height, visible = false;
  let active = root.dataset.motion ? root.dataset.motion === "on" : !reduced.matches;
  if (chapter) {
    const controls = $(".chapter-tools");
    const retry = document.createElement("button");
    retry.type = "button";
    retry.className = "chapter-retry";
    retry.textContent = "重试封面";
    retry.hidden = true;
    controls.append(retry);
    let small, delay, slow;
    const mist = plate.closest(".chapter-art")?.style.getPropertyValue("--mist")
      .match(/data:image\/webp;base64,[a-zA-Z0-9+/=]+/);
    const thumbnail = () => {
      if (imageReady(plate)) return;
      if (small) { if (imageReady(small)) small.hidden=false; return; }
      small = new Image(240,135);
      small.className = "wallpaper scene-preview";
      small.dataset.key = plate.dataset.key;
      small.alt = plate.alt;
      small.hidden = true;
      small.onload = () => { if (!imageReady(plate)) small.hidden = false; };
      small.src = mist?.[0] || "/assets/"+plate.dataset.key+"-mini.webp";
      plate.after(small);
    };
    let restoring = false;
    function chapterLoaded() {
      cancelReturn();
      restoring = false;
      clearTimeout(delay);
      clearTimeout(slow);
      delete plate.dataset.interrupted;
      plate.hidden = false;
      if (small) small.hidden = true;
      retry.hidden = true;
      motion.hidden = !ctx;
      if (ctx) queueMicrotask(sync);
    }
    function unavailable() {
      clearTimeout(delay);
      clearTimeout(slow);
      plate.hidden = true;
      thumbnail();
      retry.hidden = false;
      retry.disabled = false;
      retry.textContent = !restoring && navigator.onLine === false ? "离线 · 重试封面" : "重试封面";
      motion.hidden = true;
      if (!restoring) afterOffline(plate,() => reload(true));
      restoring = false;
    }
    const offerRetry = () => {
      if (imageReady(plate)) return;
      retry.textContent = "重试封面";
      retry.hidden = retry.disabled = false;
    };
    function reload(returning) {
      cancelReturn();
      restoring = returning;
      clearTimeout(slow);
      retry.disabled = true;
      retry.textContent = "正在加载…";
      retryCover(plate,returning);
      slow = setTimeout(offerRetry,8000);
    }
    retry.onclick = () => reload(false);
    plate.addEventListener("load",chapterLoaded);
    plate.addEventListener("error",unavailable);
    if (!plate.complete) {
      if (!mist) delay = setTimeout(thumbnail,1300);
      slow = setTimeout(offerRetry,8000);
    }
    else if (!imageReady(plate)) unavailable();
  }
  if (!ctx) {
    motion.hidden = true;
    if (gallery) $("#art-motion").hidden = true;
    return;
  }
  // Map the sea and skylight to the actual crop used by object-fit: cover.
  const art = {};
  function fitArt() {
    const image = $(".wallpaper:not([hidden])");
    if (!image) return;
    const w = image.naturalWidth || Number(image.getAttribute("width"));
    const h = image.naturalHeight || Number(image.getAttribute("height"));
    if (gallery?.open) {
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
    if (!gallery) return;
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
    if (gallery?.open) layoutView();
    const surface = gallery?.open ? artFrame : paint;
    width = surface.clientWidth;
    height = surface.clientHeight;
    if (gallery || chapter) fitArt();
    player?.resize(width,height);
  }
  const observer = new ResizeObserver(size);
  observer.observe(paint);
  if (gallery) observer.observe(gallery);

  const current = () => $(".wallpaper:not([hidden])",stage);
  const state = () => ({active,visible,override,previewing, image:current(),width,height});
  function label() {
    const enabled = active && !failedMotion;
    root.dataset.motion = enabled ? "on" : "off";
    const text = failedMotion && active ? "重试加载动效" : enabled ? "暂停动效" : "开启动效";
    for (const b of [motion, $("#art-motion")]) {
      if (b) b.setAttribute("aria-label", b.title = text);
    }
  }
  // These two texture patches were cut from the home cover. Reuse an
  // already decoded original if available. Otherwise share one small image
  // across all chapter switches, even when the first request is still in flight.
  let patches;
  function samples() {
    const first = gallery && $('.wallpaper[data-key="sakura-breeze"]',stage);
    if (first && first.naturalWidth === 1672 && imageReady(first)) return Promise.resolve(first);
    if (!patches) patches = new Promise(resolve => {
      const sample = new Image();
      sample.decoding = "async";
      sample.fetchPriority = "low";
      const src = "/assets/chapter-2383676b37.webp";
      sample.onload = () => resolve(sample.naturalWidth === 40 && sample.naturalHeight === 103 ? sample : null);
      sample.onerror = () => {
        // Never download the entire homepage art just to rescue two details.
        sample.onerror = () => resolve(null);
        sample.src = src+"?retry=1";
      };
      sample.src = src;
    });
    return patches;
  }
  async function start() {
    pendingMotion = true;
    try {
      // Retry the module once. Any later request comes from the motion button.
      if (canvas.dataset.scene !== "sakura-breeze") samples();
      const src = new URL(motionSrc,location.href);
      if (userRetries) src.searchParams.set("retry",String(2*userRetries));
      let module;
      try { module = await import(src.href); }
      catch {
        src.searchParams.set("retry",String(2*userRetries+1));
        module = await import(src.href);
      }
      if (!canPlay()) return;
      // The selected scene may have changed during the fetch.
      size();
      player = module.default({canvas,ctx,stage,chapter,gallery,artFrame,art,fitArt,state,samples});
    } catch {
      failedMotion = true;
      label();
    } finally { pendingMotion = false; }
  }
  function canPlay() {
    const image = current();
    return active && !previewing && !document.hidden && (visible || gallery?.open)
      && image && imageReady(image) && !$("dialog[open]:not(#gallery-view)");
  }
  function sync() {
    label();
    if (player) player.sync();
    else if (!pendingMotion && !failedMotion && canPlay()) start();
  }
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; sync(); },{rootMargin:"-1px 0px"}).observe(paint);
  reduced.addEventListener("change", () => { if (!override) { active = !reduced.matches; sync(); } });
  document.addEventListener("visibilitychange",sync);
  const modalActivity = new MutationObserver(sync);
  for (const modal of $$("dialog")) modalActivity.observe(modal,{attributes:true,attributeFilter:["open"]});
  motion.hidden = !!chapter && plate.hidden;
  motion.onclick = () => {
    if (!active || !failedMotion) {
      override = true;
      active = !active;
      remember("motion",active ? "on" : "off");
    }
    if (failedMotion) {
      failedMotion = false;
      userRetries++;
    }
    sync();
  };
  if (gallery) $("#art-motion").onclick = motion.onclick;
  size();
  sync();
})();
