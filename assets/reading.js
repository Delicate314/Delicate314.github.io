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


  // The illustration is complete by itself. Only run its light when seen.
  function cinema(figure) {
    const toggle = $(".light-toggle",figure);
    const reduce = matchMedia("(prefers-reduced-motion: reduce)");
    let inView = !("IntersectionObserver" in window), paused = false;
    function refresh() {
      const motion = document.documentElement.dataset.motion;
      const enabled = motion === "on" || (!motion && !reduce.matches);
      toggle.hidden = !enabled;
      figure.classList.toggle("can-play",enabled);
      toggle.title = paused ? "继续光影" : "暂停光影";
      toggle.setAttribute("aria-label",toggle.title);
      figure.classList.toggle("still",paused);
      figure.classList.toggle("lit",Boolean(enabled && !paused && !document.hidden && inView));
    }
    toggle.addEventListener("click", () => { paused = !paused; refresh(); });
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(entries=>{
        inView = entries[entries.length - 1].isIntersecting;
        refresh();
      }).observe(figure);
    }
    new MutationObserver(refresh).observe(document.documentElement,{attributes:true,attributeFilter:["data-motion"]});
    reduce.addEventListener?.("change",refresh);
    document.addEventListener("visibilitychange",refresh);
    refresh();
  }
  const screen = $(".cinema-still");
  if (screen) cinema(screen);

  // Product gradients in one scatter bucket, with a second bucket left untouched.
  const product = $("#product-demo");
  if (product) {
    const cells = $$(".tube-cell",product);
    const sliders = cells.map(cell=>$("input",cell));
    const include = $("#use-self",product), upstream = $("#product-upstream",product);
    const presets = $$("[data-factors]",product);
    const num = value => String(value).replace("-","−");
    const array = values => "["+values.map(num).join(", ")+"]";
    function update() {
      const x = sliders.map(s=>Number(s.value)), g = Number(upstream.value);
      const left = [], right = [], dx = [];
      let forward = include.checked ? 5 : 1;
      for (const v of x) {
        left.push(forward);
        forward *= v;
      }
      let suffix = 1;
      for (let i=x.length-1;i>=0;i--) {
        right[i] = suffix;
        dx[i] = g * left[i] * suffix;
        suffix *= x[i];
      }
      const original = include.checked ? suffix*g : 0;
      presets.forEach(btn=>btn.setAttribute("aria-pressed",String(btn.dataset.factors === x.join(","))));
      cells.forEach((cell,i)=>{
        const meter = sliders[i], pair = $$(".exclude b",cell);
        meter.style.setProperty("--filled",((x[i]+3)*100/6)+"%");
        $(".bulb b",cell).textContent = num(x[i]);
        pair[0].textContent = num(left[i]);
        pair[1].textContent = num(right[i]);
        $(".grad-value b",cell).textContent = num(dx[i]);
        cell.dataset.lit = dx[i] ? "1" : "0";
      });
      $("#product-settings").textContent = "原值 5 "+(include.checked ? "参与" : "不参与")+"，上游梯度为 "+num(g)+"。";
      $("#product-out").textContent = array([forward,7]);
      $("#product-gs").textContent = array(dx);
      $("#product-gp").textContent = array([original,g]);
      let note;
      const zeros = x.filter(v=>v===0).length;
      if (!g) note = "上游传回 0，所有梯度都乘上了 0。前向输出不受影响。";
      else if (zeros>1) note = "去掉任何一项，剩下的因子里都还有 0。三个输入的梯度同时归零。";
      else {
        const k = zeros ? x.indexOf(0) : 1, which = "abc"[k];
        note = (zeros ? "三个输入里，只有 "+which+" 的梯度非零" : "拿中间的 b 来看")+
          "。左积 "+num(left[k])+" × 右积 "+num(right[k])+" × 上游梯度 "+num(g)+" = "+num(dx[k])+"。";
      }
      $("#product-reading").textContent = note;
    }
    function setFactors(values) {
      sliders.forEach((s,i)=>{s.value=values[i];});
      update();
    }
    presets.forEach(btn=>{btn.onclick=()=>setFactors(btn.dataset.factors.split(","));});
    $("#product-reset",product).onclick = ()=>{
      include.checked=false;
      upstream.value="1";
      setFactors([2,0,3]);
    };
    product.addEventListener("input",update);
    update();
    $$("[hidden]",product).forEach(el=>{el.hidden=false;});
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
