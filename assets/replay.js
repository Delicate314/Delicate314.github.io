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
  if (!menu || !pages.length || !charts.length ||
      links.some(link => !targets.has(link.hash)) ||
      pages.some(page => !targets.has("#" + page.dataset.focus))) return;

  // All figures are ordinary, linkable HTML. Enhance only after the whole book
  // has loaded. Print styles show every year regardless of the current choice.
  function select(target, shareTarget) {
    const page = target.closest(".replay-page");
    const chart = page === target ? targets.get("#" + page.dataset.focus) : target;
    for (const item of all) item.classList.toggle("is-open", item === page || item === chart);
    for (const link of links) {
      const item = targets.get(link.hash);
      if (item === page || item === chart) link.setAttribute("aria-current", "true");
      else link.removeAttribute("aria-current");
    }
    if (share) {
      share.dataset.shareNote = shareTarget ? target.id : "";
      share.dispatchEvent(new Event("replaychange"));
    }
  }
  function restore() {
    const target = targets.get(location.hash);
    if (target || !location.hash || location.hash === "#steam") select(target || pages[0], !!target);
  }
  function open(link) {
    const target = targets.get(link.hash);
    if (location.hash !== link.hash) {
      try {
        history.pushState(null, "", link.hash);
      } catch {
        location.hash = link.hash;
      }
    }
    select(target, true);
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
  for (const link of links) {
    link.addEventListener("click", e => {
      if (e.defaultPrevented || e.button || e.altKey || e.ctrlKey || e.shiftKey || e.metaKey) return;
      e.preventDefault();
      open(link);
    });
    link.addEventListener("keydown", e => {
      if (e.altKey || e.ctrlKey || e.shiftKey || e.metaKey) return;
      const group = list(link.parentElement, "a");
      const index = group.indexOf(link);
      const keys = {ArrowLeft: index - 1, ArrowRight: index + 1, Home: 0, End: group.length - 1};
      if (link.parentElement !== menu) {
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
  select(target || pages[0], !!target);
  root.classList.add("replay-ready");
  // Give the browser a scroll margin for game fragments before its first
  // anchor scroll. The table above the graph is taller on narrow screens.
  function position() {
    const active = root.querySelector(".replay-plot.is-open");
    const top = active.getBoundingClientRect().top - active.closest(".replay-data").getBoundingClientRect().top;
    const room = innerHeight - active.offsetHeight - 135;
    root.style.setProperty("--rp-list", Math.max(0, Math.min(room, top)) + "px");
  }
  position();
  if ("ResizeObserver" in window) {
    const observer = new ResizeObserver(position);
    for (const el of list(root, ".replay-data")) observer.observe(el);
  } else window.addEventListener("resize", position);
  window.addEventListener("hashchange", restore);
  window.addEventListener("popstate", restore);
  window.addEventListener("pageshow", restore);
})();
