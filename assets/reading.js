(() => {
  "use strict";
  const $ = (s, scope = document) => scope.querySelector(s);
  const $$ = (s, scope = document) => Array.from(scope.querySelectorAll(s));
  document.documentElement.dataset.reader = "ready";

  function select(group, button) {
    for (const btn of $$("button",group)) btn.setAttribute("aria-pressed", String(btn === button));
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


  // The first token is already present when subsequent generation starts.
  const pace = $("#pace");
  if (pace) {
    const sliders = $$("input",pace);
    const updateClock = () => {
      const [first,after,n] = sliders.map(input => +input.value);
      const total = first + after, mean = after/(n-1);
      const average = Number(mean.toFixed(2));
      const ratio = total ? first/total : 0;
      $(".pace-strip i",pace).style.width = ratio*100+"%";
      $(".pace-strip span",pace).style.width = (total ? 1-ratio : 0)*100+"%";
      $("#first-ms").textContent = first+" ms";
      $("#gap-ms").textContent = average+" ms";
      $("#all-ms").textContent = total+" ms";
      sliders.forEach((input,i) => {
        const text = input.value + (i<2 ? " ms" : "");
        input.nextElementSibling.textContent = text;
        input.style.setProperty("--filled",(input.value-input.min)/(input.max-input.min)*100+"%");
        input.setAttribute("aria-valuetext", input.value + (i<2 ? " 毫秒" : " 个 Token"));
      });
      $("#pace-calc").textContent = after+" ms ÷ "+(n-1)+" 个间隔 "+(mean === average ? "=" : "≈")+" "+average+" ms";
    };
    $("#pace-reset").onclick = () => {
      for (const input of sliders) input.value = input.defaultValue;
      updateClock();
    };
    pace.addEventListener("input",updateClock);
    updateClock();
    pace.hidden = false;
  }

  function copyButton(button, caption, text, copied, label) {
    const original = caption.textContent;
    let timer;
    button.onclick = async () => {
      clearTimeout(timer);
      try {
        await navigator.clipboard.writeText(text());
        caption.textContent = copied;
      } catch {
        window.prompt(label,text());
      }
      timer = setTimeout(() => { caption.textContent = original; },1800);
    };
  }
  copyButton($("#copy"), $("#copy span"), () => location.origin + location.pathname, "链接已复制", "复制文章链接");
  for (const code of $$(".prose pre > code")) {
    const wrapper = document.createElement("div"), pre = code.parentNode;
    const button = document.createElement("button");
    wrapper.className = "code-wrap";
    button.className = "subtle";
    button.type = "button";
    button.textContent = "复制代码";
    button.setAttribute("aria-live","polite");
    pre.before(wrapper);
    wrapper.append(button,pre);
    copyButton(button,button,() => code.textContent,"已复制","复制代码");
  }
  for (const table of $$(".prose table")) {
    const wrapper = document.createElement("div");
    wrapper.className = "table-wrap";
    table.before(wrapper);
    wrapper.append(table);
  }

  const bar = $("#progress"), prose = $("#article-content"), outline = $(".contents details");
  const links = $$(".toc-body a").map(a => [a,document.getElementById(decodeURIComponent(a.hash.slice(1)))]).filter(pair => pair[1]);
  const compact = matchMedia("(max-width: 1319px)");
  if (outline) {
    const fold = () => { outline.open = !compact.matches; };
    fold();
    compact.addEventListener("change",fold);
    outline.addEventListener("click", e => {
      if (compact.matches && e.target.closest("a") && !e.ctrlKey && !e.metaKey) {
        outline.open = false;
      }
    });
    document.addEventListener("click",e => {
      if (compact.matches && !outline.contains(e.target)) outline.open = false;
    });
    outline.addEventListener("keydown",e => {
      if (e.key === "Escape" && outline.open) {
        outline.open = false;
        $("summary",outline).focus();
      }
    });
  }
  // Measure the end of the prose. A growing comment thread cannot move the finish line.
  let frame = 0, current;
  function updateProgress() {
    frame = 0;
    const end = scrollY + prose.getBoundingClientRect().bottom;
    const fraction = scrollY / Math.max(1,end - innerHeight);
    bar.style.transform = "scaleX(" + Math.min(1,Math.max(0,fraction)) + ")";
    if (!links.length) return;
    let active;
    for (const [a,section] of links) {
      if (section.getBoundingClientRect().top > Math.max(100,innerHeight*.26)) break;
      active = a;
    }
    if (current === active) return;
    if (current) current.removeAttribute("aria-current");
    if (active) active.setAttribute("aria-current","location");
    $("summary span",outline).textContent = active?.textContent || "";
    current = active;
    if (active && !compact.matches && outline.open) {
      const container = active.parentNode;
      if (container.scrollHeight > container.clientHeight) {
        container.scrollTop += active.getBoundingClientRect().top - container.getBoundingClientRect().top - container.clientHeight*.35;
      }
    }
  }
  function requestUpdate() {
    if (!frame) frame = requestAnimationFrame(updateProgress);
  }
  addEventListener("scroll", requestUpdate,{passive:true});
  addEventListener("resize",requestUpdate);
  addEventListener("load",requestUpdate);
  if ("ResizeObserver" in window) new ResizeObserver(requestUpdate).observe($(".reading"));
  requestUpdate();
})();
