(() => {
  "use strict";
  const $ = (s, scope = document) => scope.querySelector(s);
  const $$ = (s, scope = document) => Array.from(scope.querySelectorAll(s));

  const lab = $("#lab");
  if (lab) {
    const picks = $$(".bench-picks a", lab);
    const panels = picks.map(a => document.getElementById(a.hash.slice(1)));
    const estimate = $("#estimate"), portion = $("#portion");
    let selected;
    function compare() {
      const share = Number(portion.value), pair = panels[selected].dataset;
      const saved = 1 - Number(pair.after)/Number(pair.before);
      $("#op-name").textContent = pair.op;
      $("output",estimate).textContent = share + "%";
      portion.style.setProperty("--filled",share+"%");
      portion.setAttribute("aria-valuetext",share+"%");
      $("#saving").textContent = (share*saved).toFixed(2)+"%";
      $("#equation").textContent = "用时占比 "+share+"% × 算子耗时降幅 "+(100*saved).toFixed(2)+"%";
    }
    portion.oninput = compare;
    portion.hidden = false;
    $("#try-portion").hidden = false;
    let resetLink;
    const choose = i => {
      if (i < 0) i = 0;
      if (resetLink) resetLink();
      selected = i;
      compare();
      picks.forEach((a,j) => {
        if (i === j) a.setAttribute("aria-current","true");
        else a.removeAttribute("aria-current");
        panels[j].hidden = i !== j;
      });
    };
    function fromLink() {
      const i = picks.findIndex(a => a.hash === location.hash);
      if (i < 0) return;
      choose(i);
      lab.scrollIntoView({block:"start",behavior:"instant"});
    }
    picks.forEach((a,i) => {
      a.addEventListener("click",e => {
        if (e.shiftKey || e.ctrlKey || e.altKey || e.metaKey) return;
        e.preventDefault();
        choose(i);
        if (location.hash !== a.hash) history.replaceState(null,"",a.hash);
      });
      a.addEventListener("keydown",e => {
        if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return;
        const n = picks.length;
        const pos = {Home:0,End:n-1,ArrowRight:(i+1)%n,ArrowLeft:(i+n-1)%n}[e.key];
        if (typeof pos !== "number") return;
        e.preventDefault();
        picks[pos].focus({preventScroll:true});
        picks[pos].click();
      });
    });
    choose(picks.findIndex(a => a.hash === location.hash));
    if (typeof addExperimentLink==="function") resetLink=addExperimentLink(estimate,2,
      ([i,s])=>i>=0 && i<panels.length && s>=0 && s<=100,
      ([i,s])=>{ portion.value=s; choose(i); },
      ()=>[selected,+portion.value]);
    addEventListener("hashchange",fromLink);
    addEventListener("pageshow",e => { if (!e.persisted) fromLink(); });
    return;
  }

  const root = document.documentElement, reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const motion = () => root.dataset.motion ? root.dataset.motion === "on" : !reduce.matches;

  function wind() {
    const gust = $("#gust"), button = $("#breeze"), fan = $("#ginkgo");
    if (!gust || !button || !fan || !Element.prototype.animate) return;
    const clear = () => {
      for (const animation of gust.getAnimations({subtree:true})) animation.cancel();
      gust.replaceChildren();
    };
    function preference() {
      button.hidden = !motion();
      if (button.hidden) clear();
    }
    preference();
    new MutationObserver(preference).observe(root,{attributes:true,attributeFilter:["data-motion"]});
    reduce.addEventListener("change",preference);
    document.addEventListener("visibilitychange",() => { if (document.hidden) clear(); });
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(([e]) => { if (!e.isIntersecting) clear(); }).observe(gust);
    }
    button.onclick = () => {
      clear();
      if (!motion()) return;
      const w = gust.clientWidth, h = gust.clientHeight, rnd = Math.random;
      // A gust peaks early, then decays. Small, distant leaves stay outside the sill.
      for (let i=0,n=Math.min(22,8+Math.round(w/66)); i<n; i++) {
        const front = i >= n*.68, z = front ? 1.1+rnd()*.62 : .42+rnd()*.55;
        const start = .14+rnd()*.25, drift = (front ? .42 : .21) * (.7+rnd()*.67);
        const size = Math.max(8,w*.029)*z, turn = (rnd()>.48 ? 1 : -1)*(210+130*rnd());
        const phase = rnd()*Math.PI*2, rate = 9+rnd()*8;
        const leaf = fan.content.firstElementChild.cloneNode(true);
        leaf.style.width = size+"px";
        leaf.style.color = ["#f9aa21","#ffd04c","#ed9018","#ffdc51"][i%4];
        gust.append(leaf);
        const frames = [];
        for (let k=0;k<=54;k++) {
          const t = k/54, a = phase+t*rate;
          const gustX = drift * (1-Math.exp(-3.5*t)), sway = .047*z*Math.sin(a);
          const x = w*(start+gustX+sway);
          const y = h*((front ? 1.17 : .58)*t*(.52+.48*t) + .028*Math.cos(2*a) - .064);
          const spin = (turn*t + 39*Math.cos(a) + phase*57.3).toFixed(1);
          const opacity = Math.min(1,t*14,(1-t)*(front ? 11 : 5))*(front ? 1 : .86);
          frames.push({
            transform:"translate3d("+x.toFixed(2)+"px,"+y.toFixed(2)+"px,0) rotate("+spin+"deg) rotateX("+
              (71*Math.sin(a*1.38)).toFixed(1)+"deg) rotateY("+(38*Math.cos(a)).toFixed(1)+"deg)",
            opacity
          });
        }
        leaf.animate(frames,{duration:2600+rnd()*1700,delay:50+rnd()*780,fill:"backwards"}).onfinish = () => leaf.remove();
      }
    };
  }

  function contactSheet() {
    const control = $("#pixel-step"), sheet = $("#film-strip");
    if (!control || !sheet) return;
    const widths = [0,400,320,224,160,112,80,64,48,32,16];
    const items = $$(".film-still",sheet).map(still => {
      const image = $("img",still), canvas = $("canvas",still);
      return {image,canvas,c:canvas.getContext("2d",{alpha:false})};
    });
    if (!items.every(item => item.c)) return;
    const output = $(".pixels output"), reset = $("#pixel-clear");
    let painting = 0;
    function repaint() {
      painting = 0;
      const width = widths[+control.value], height = width/16*9;
      for (const {canvas,c,image} of items) {
        canvas.hidden = !+control.value || !image.naturalWidth;
        if (canvas.hidden) continue;
        canvas.width = width;
        canvas.height = height;
        c.imageSmoothingQuality = "high";
        const w=image.naturalWidth, h=image.naturalHeight;
        const sw=Math.min(w,h*16/9), sh=Math.min(h,w*9/16);
        c.drawImage(image,(w-sw)/2,(h-sh)/2,sw,sh,0,0,width,height);
      }
    }
    function update() {
      const step = +control.value, width = widths[step];
      output.textContent = step ? width+" × "+(width/16*9) : "投稿封面";
      control.style.setProperty("--filled",100*step/(widths.length-1)+"%");
      control.setAttribute("aria-valuetext",step ? output.textContent+" 像素" : output.textContent);
      if (!painting) painting = requestAnimationFrame(repaint);
    }
    items.forEach(({image}) => image.addEventListener("load",update));
    reset.onclick = () => { control.value = 0; update(); };
    control.max = widths.length-1;
    control.addEventListener("input",update);
    $(".pixels").hidden = false;
    update();
  }
  // An abstract count, never a song list. Paint the 37 × 26 evening a row at a time.
  function shoreline(cols,rows) {
    const sky = ("0e2159 142f79 174294 2253ae 3569c1 547dd6 768cdf 988ddd " +
      "c797dc e097c8 fb9daa ffa37d ffb767 ffc575 ffe095 " +
      "ffad82 977fbc 6d77bf 4c68b3 3459a4 24488e 193673 142961 101e47 0a173a 09122e").split(" ");
    const cells = Array.from({length:cols*rows},(_,i)=>"#"+sky[Math.floor(i/cols)]);
    const band = (x,y,n,color) => cells.fill("#"+color,y*cols+x,y*cols+x+n);
    const lines = (color,spans) => spans.forEach(([x,y,n=1])=>band(x,y,n,color));

    lines("abd8ff",[[3,4],[6,1],[14,3],[27,2],[34,5],[21,1],[10,6]]);
    lines("ffddbc",[[22,5],[32,1],[1,7],[9,3]]);
    lines("9e9be1",[[0,5,4],[2,6,5],[30,4,4],[28,5,9]]);
    lines("efb6db",[[0,6,3],[3,7,6],[8,8,5],[12,9,3],[30,6,7],[26,7,7],[24,8,4]]);
    lines("ffcdc9",[[0,7,5],[0,8,8],[5,9,6],[21,10,4],[33,7,4],[27,9,4]]);
    lines("ffb49a",[[0,9,4],[2,10,10],[8,11,6],[22,11,8],[25,10,12],[32,9,5]]);
    lines("ffd49a",[[11,12,15],[9,13,19],[10,14,13]]);
    lines("fff8d6",[[15,10,3],[14,11,5],[14,12,5],[14,13,5],[15,14,3]]);
    lines("9972a2",[[0,11,4],[1,12,6],[5,13,4],[8,14,4],[21,14,7],[26,13,8],[30,12,5],[32,11,5],[33,10,4]]);
    lines("4e5695",[[0,11,2],[0,12,5],[0,13,7],[0,14,10],[25,14,12],[30,13,7],[32,12,5],[32,11,5],[33,10,4],[35,9,2]]);
    lines("253d7b",[[0,13,3],[0,14,6],[0,15,7],[28,15,9],[31,14,6],[34,13,3]]);
    lines("6269ad",[[7,15,5],[23,15,5],[0,16,4],[30,16,7]]);
    lines("ffda91",[[2,14],[5,15],[32,15],[35,14],[12,15,3],[19,15,2],[14,16,4],[13,17,7],[16,18,2],[14,19,5],[17,21,2]]);
    lines("fff3b8",[[15,16,2],[14,17,4],[15,18,2],[15,20,2],[14,22]]);
    lines("ffa077",[[10,16,4],[18,16,4],[12,17],[14,18],[18,18,3],[11,19,3],[17,20,3],[13,21,2],[15,23,2]]);
    lines("7c94d4",[[1,17,3],[8,18,4],[2,19,4],[7,20,2],[21,17,3],[21,19,4],[12,22],[1,21,5],[17,23,2]]);
    lines("0c1e49",[[0,19,2],[0,20,3],[0,21,4],[0,22,8],[0,23,11],[33,20,4],[32,21,5],[30,22,7],[19,23,18]]);
    lines("274381",[[0,23,7],[7,24,30]]);
    lines("ffb184",[[20,23,5],[17,24,3],[8,24,3]]);

    // Small back-lit cat, with a curled tail disappearing into the rail.
    const fur = { b:"10204a", d:"091333", s:"253a70", h:"57699a", r:"ffb186" };
    [".s....b.....",".hsbbbd.....",".hsbbbd.....",".ssbbbd.....",
     "..sbbd......","..hbbbd.....",".rhbbbdd....",".hsbbbdd....",
     ".ssbbddd..s.",".sbbdddd..d.",".bdddddd.bd.","..dddddddd.."]
      .forEach((row,y)=>[...row].forEach((t,x)=>{if (fur[t]) band(23+x,12+y,1,fur[t]);}));
    return cells;
  }

  // The sizes are counts, not play frequencies. Add scattered lights for any remainder.
  function highlights(count,cols) {
    const shapes = [
      [".######...######.", "########.########", 17,17,17,15,15,13,11,9,7,5,3,1],
      [".##.##.","###.###",7,7,5,3,1],
      [".##.##.",7,7,5,3,1],
      ["##.##",5,5,3,1],
      ["##.##",5,3,1],
      [".#.#.",5,3,1],
      ["#.#",3,1],
      ["#.#",1]
    ];
    const pixels = new Map();
    const width = n => typeof n === "string" ? n.replaceAll(".","").length : n;
    const mask = shapes.find(rows=>rows.reduce((n,row)=>n+width(row),0)<=count) || [];
    mask.forEach((row,k)=>{
      const line = typeof row === "number" ? "#".repeat(row) : row;
      const y = 9-Math.floor(mask.length/2)+k;
      for (let x=0;x<line.length;x++) if (line[x]==="#") {
        const i = y*cols + 16-Math.floor(line.length/2)+x;
        const glint = k===1 && x===Math.ceil(line.length*.21) && mask.length>5;
        pixels.set(i,glint ? "#fff6db" : ["#ffd6b1","#ffaaa6","#ff8094","#ff668a","#ff5083"][Math.floor(5*k/mask.length)]);
      }
    });
    // A coprime stride keeps extra pinpricks distinct, even when the counts change.
    for (let i=4*cols+22;pixels.size<count;i=(i+151)%(cols*26)) {
      if (!pixels.has(i)) pixels.set(i,"#ffe6ad");
    }
    return pixels;
  }

  // Revisit a selection through search even when the fragment hasn't changed.
  function followNotes(cards,jump) {
    addEventListener("hashchange",jump);
    addEventListener("pageshow",e=>{if (!e.persisted) jump();});
    document.addEventListener("click",e=>{
      if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || e.button !== 0) return;
      const a=e.target.closest("a[href]");
      if (a?.hash && a.href===location.href && cards.some(card=>card.id===a.hash.slice(1))) {
        e.preventDefault();
        jump();
      }
    });
  }

  function journal() {
    const section = $("#essays");
    if (!section) return;
    const controls = $(".essay-controls",section), tabs = $$(".bookmarks a",section);
    const pages = tabs.map(tab => document.getElementById(tab.hash.slice(1)));
    if (!controls || !pages.length || pages.some(page => !page)) return;
    const n = tabs.length, count = $("span",controls);
    const two = i => String(i).padStart(2,"0");
    const match = () => tabs.findIndex(tab => tab.hash === location.hash);
    let current = -1;
    function choose(i,write=false) {
      if (current !== i) {
        current = i;
        tabs.forEach((tab,j) => {
          if (i === j) tab.setAttribute("aria-current","true");
          else tab.removeAttribute("aria-current");
          pages[j].hidden = j !== i;
        });
        count.textContent = two(i+1)+" / "+two(n);
        count.setAttribute("aria-label","第 "+(i+1)+" 篇，"+$("h3",pages[i]).textContent);
        const next = $(".continue-essay",section);
        next.href = tabs[(i+1)%n].hash;
        next.firstChild.textContent = i===n-1 ? "回到第一篇 " : "下一篇 ";
      }
      if (write && location.hash !== tabs[i].hash) history.replaceState(history.state,"",tabs[i].hash);
    }
    function jump() {
      if (location.hash === "#essays") { choose(0); return; }
      const i = match();
      if (i < 0) return;
      choose(i);
      // The active spread uses display:contents. Scroll its parent instead of the fragment.
      section.scrollIntoView({block:"start",behavior:"instant"});
    }
    tabs.forEach((tab,i)=>{
      tab.addEventListener("click",e=>{
        if (e.shiftKey || e.ctrlKey || e.altKey || e.metaKey) return;
        e.preventDefault();
        choose(i,true);
        if (section.getBoundingClientRect().top < -80) section.scrollIntoView({block:"start"});
      });
      tab.addEventListener("keydown",e=>{
        if (e.shiftKey || e.ctrlKey || e.altKey || e.metaKey) return;
        const j = {ArrowLeft:(i+n-1)%n, ArrowRight:(i+1)%n, Home:0, End:n-1}[e.key];
        if (typeof j !== "number") return;
        e.preventDefault();
        tabs[j].focus({preventScroll:true});
        tabs[j].click();
      });
    });
    $$("button",controls).forEach(btn=>{
      btn.onclick = () => choose((current+n+Number(btn.dataset.essayStep))%n,true);
    });
    choose(Math.max(0,match()));
    section.classList.add("bound");
    controls.hidden = false;
    $(".continue-essay",section).hidden = false;
    followNotes(pages,jump);
  }

  function favorites() {
    const section = $("#likes"), canvas = $("#sunset"), ctx = canvas?.getContext("2d",{alpha:false});
    if (!section || !ctx) return;
    const controls = $(".pick-artist",section), buttons = $$("button",controls);
    const panels = buttons.map(btn=>document.getElementById(btn.getAttribute("aria-controls")));
    const cols=37, rows=26, total=cols*rows;
    if (!panels.length || panels.some(p=>!p || !(Number(p.dataset.count)>0 && Number(p.dataset.count)<=total)) ||
        Number(panels[0].dataset.count)!==total) return;
    const base = shoreline(cols,rows);
    const dusk = canvas.getAttribute("aria-label");
    const cache=document.createElement("canvas");
    const background=cache.getContext("2d",{alpha:false});
    if (!background) return;
    let raf=0, active=-1;
    const edge=(index,steps,span)=>Math.round(index*span/steps);
    function tile(c,i,color) {
      const x=i%cols, y=Math.floor(i/cols);
      const left=edge(x,cols,canvas.width), top=edge(y,rows,canvas.height);
      c.fillStyle=color;
      c.fillRect(left,top,edge(x+1,cols,canvas.width)-left,edge(y+1,rows,canvas.height)-top);
    }
    // Snap each divider to one physical pixel so the mosaic stays even on small screens.
    function fit() {
      const width=Math.round(canvas.clientWidth*Math.min(2,devicePixelRatio||1));
      if (!width || width===cache.width && cache.height===Math.round(width*rows/cols)) return;
      cache.width=canvas.width=width;
      cache.height=canvas.height=Math.round(width*rows/cols);
      base.forEach((color,i)=>tile(background,i,color));
      if (active>=0) paint(active,false);
    }
    function paint(i,animate) {
      cancelAnimationFrame(raf);
      const n=Number(panels[i].dataset.count);
      const lit=highlights(i===0 ? 0 : n,cols);
      canvas.setAttribute("aria-label",i===0 ? dusk : buttons[i].getAttribute("aria-label")+"，"+total+" 格中亮起 "+n+" 格。");
      const start=performance.now();
      function show(now) {
        const t=animate&&motion() ? Math.min(1,Math.max(0,(now-start)/460)) : 1;
        ctx.drawImage(cache,0,0);
        ctx.fillStyle="rgba(4,13,55,"+(i ? .55 : .55*(1-t))+")";
        ctx.fillRect(0,0,canvas.width,canvas.height);
        let k=0;
        for (const [at,color] of lit) {
          ctx.globalAlpha=Math.max(0,Math.min(1,(t*1.45-(k++/n)*.95)*2));
          tile(ctx,at,color);
        }
        ctx.globalAlpha=1;
        ctx.fillStyle="rgba(7,21,64,.27)";
        for (let j=1;j<cols;j++) ctx.fillRect(edge(j,cols,canvas.width),0,1,canvas.height);
        for (let j=1;j<rows;j++) ctx.fillRect(0,edge(j,rows,canvas.height),canvas.width,1);
        if (t<1) raf=requestAnimationFrame(show);
      }
      show(start);
    }
    function choose(i,direct=false) {
      if (i===active) return;
      active=i;
      buttons.forEach((button,j)=>{
        button.setAttribute("aria-pressed",String(i===j));
        panels[j].hidden=i!==j;
      });
      paint(i,direct);
    }
    const notes = $(".sidenotes",section);
    function reveal(i,direct) {
      const focus=buttons[i].getBoundingClientRect();
      const box=notes.getBoundingClientRect();
      const visible=innerHeight-18;
      // Bring the liner note up just enough to read, keeping the chosen jacket in view.
      if (direct) {
        const bottom=Math.max(box.bottom,focus.bottom);
        const top=Math.min(box.top,focus.top);
        const move=top<10 ? Math.min(0,Math.max(bottom-visible,top-10)) :
          Math.max(0,Math.min(focus.top-10,bottom-visible));
        if (move) scrollBy({top:move,behavior:motion() ? "smooth" : "instant"});
        return;
      }
      const shelf=$(".likescape",section).getBoundingClientRect();
      const start=section.getBoundingClientRect().top;
      const bottom=Math.max(box.bottom,focus.bottom);
      const top=bottom-start<=visible ? start-12 :
        Math.min(focus.top-12,Math.max(shelf.top-14,bottom-visible));
      scrollBy({top,behavior:"instant"});
    }
    function jump() {
      const target=location.hash.slice(1);
      if (target==="likes") { choose(0); return; }
      const idx=panels.findIndex(p=>p.id===target);
      if (idx<0) return;
      choose(idx);
      reveal(idx,false);
    }
    buttons.forEach((button,i)=>{
      button.onclick = (e)=>{
        choose(i,true);
        if (e.detail) reveal(i,true);
        history.replaceState(history.state,"",i ? "#"+panels[i].id : "#likes");
      };
      button.onkeydown=e=>{
        if (e.altKey || e.ctrlKey || e.metaKey || e.isComposing) return;
        const n=buttons.length;
        const j={ArrowLeft:(i+n-1)%n, ArrowRight:(i+1)%n, Home:0, End:n-1,
          ArrowUp:Math.max(0,i-3), ArrowDown:i===0 ? 1 : Math.min(n-1,i+3)}[e.key];
        if (typeof j!=="number") return;
        e.preventDefault();
        buttons[j].focus({preventScroll:true});
        buttons[j].click();
        buttons[j].scrollIntoView({block:"nearest",behavior:"instant"});
        reveal(j,true);
      };
    });
    controls.hidden=false;
    $("figure",section).hidden=false;
    section.classList.add("enhanced");
    fit();
    choose(Math.max(0,panels.findIndex(p=>p.id===location.hash.slice(1))));
    if ("ResizeObserver" in window) new ResizeObserver(fit).observe(canvas);
    else addEventListener("resize",fit);
    followNotes(panels,jump);
  }

  function album() {
    const button = $("#flip-sleeve"), book = $("#bicycle"), liner = $("#liner");
    const copy = $("#channel-copy"), artist = $("#channel-name"), status = $(".channel-status");
    if (!book) return;
    function flip(back) {
      book.classList.toggle("flipped",back);
      button.setAttribute("aria-expanded",String(back));
      button.setAttribute("aria-label",back ? "翻回《单车》封面" : "翻到《单车》封底，阅读封面故事");
      $("span span",button).textContent = back ? "翻回封面" : "翻到背面";
      liner.setAttribute("aria-hidden",String(!back));
      $(".sleeve-face",book).setAttribute("aria-hidden",String(back));
    }
    button.hidden = false;
    button.onclick = () => flip(!book.classList.contains("flipped"));
    if (location.hash === "#bicycle" || location.hash === "#liner") flip(location.hash === "#liner");
    addEventListener("hashchange",() => {
      if (location.hash === "#bicycle" || location.hash === "#liner") flip(location.hash === "#liner");
    });
    let timer, attempt = 0;
    copy.hidden = false;
    copy.onclick = async () => {
      const seq = ++attempt;
      clearTimeout(timer);
      status.textContent = "";
      try {
        await navigator.clipboard.writeText(artist.textContent);
        if (seq !== attempt) return;
        copy.classList.add("copied");
        $("span",copy).textContent = "已复制";
        status.textContent = "已复制视频号名称";
      } catch {
        if (seq !== attempt) return;
        const selection = getSelection();
        const r = document.createRange();
        r.selectNodeContents(artist);
        selection.removeAllRanges();
        selection.addRange(r);
        copy.classList.remove("copied");
        $("span",copy).textContent = "已选中";
        status.textContent = "请手动复制已选中的名称";
      }
      timer = setTimeout(() => {
        copy.classList.remove("copied");
        $("span",copy).textContent = "复制名称";
        status.textContent = "";
      },2600);
    };
  }

  journal();
  wind();
  contactSheet();
  album();
  favorites();

  const sky = $("#star-study"), ctx = sky?.getContext("2d");
  if (!ctx) return;
  const toggle = $("#sky-play"), range = $("#sky-time"), clock = $(".orbit-scale output");
  let running = motion(), inView = false, separated = true, seconds = 0, last = 0, raf = 0;
  let w = 0, h = 0, ratio = 1, seed, lights, stars, far, near;
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const spread = () => random()+random()+random()-1.5;
  const tau = Math.PI*2;
  function layer() {
    const art = document.createElement("canvas");
    art.width = sky.width;
    art.height = sky.height;
    const c = art.getContext("2d");
    c.scale(ratio,ratio);
    return c;
  }
  function fill(c, x, y, width, height, color) {
    c.fillStyle = color;
    c.fillRect(x,y,width,height);
  }
  function gradient(c, y, bottom, stops) {
    const g = c.createLinearGradient(0,y,0,bottom);
    for (const [at,color] of stops) g.addColorStop(at,color);
    return g;
  }
  function glow(c, x, y, r, color) {
    const g = c.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,color+"ff");
    g.addColorStop(.18,color+"94");
    g.addColorStop(.54,color+"30");
    g.addColorStop(1,color+"00");
    fill(c,x-r,y-r,2*r,2*r,g);
  }
  function shape(c, color, points) {
    c.fillStyle = color;
    c.beginPath();
    for (const [x,y] of points) c.lineTo(x,y);
    c.closePath();
    c.fill();
  }

  // Paint the atmospheric layers once. Only the timed stars and lake highlights move.
  function night(c) {
    fill(c,0,0,w,h,gradient(c,0,h,[
      [0,"#040f32"],[.24,"#102e67"],[.46,"#285fb4"],[.62,"#72b4ee"],[.7,"#ffc5a4"],[1,"#143b82"]
    ]));
    c.globalCompositeOperation = "lighter";
    const shades = ["#3758af","#3557cd","#7c65bb","#418bb6","#505eaf"];
    // Each cluster straddles a winding seam, with dust between the arms.
    for (let i=0;i<690;i++) {
      const x = random(), arm = random()>.42 ? 1 : -1;
      const y = .66-x*.88 + Math.sin(x*6)*.036 + arm*(.08+spread()*.126);
      c.globalAlpha = .018+random()*.05;
      glow(c,x*w,y*h,h*(.025+random()*.177),shades[i%shades.length]);
    }
    for (let i=0;i<Math.max(3200,w*6);i++) {
      const x = random(), y = .66-x*.88 + Math.sin(x*6)*.036 + spread()*.174;
      const r = .35 + random()*.87;
      c.globalAlpha = random()*.74;
      fill(c,x*w,y*h,r,r,i%6 ? "#95c2ff" : "#ffd5e9");
    }
    c.globalAlpha = .68;
    const moonX = .743*w, moonY = h*.277, r = Math.min(23,h*.051);
    glow(c,moonX,moonY,h*.34,"#447dbc");
    glow(c,moonX,moonY,r*1.85,"#adcfff");
    c.globalCompositeOperation = "source-over";
    c.globalAlpha = 1;
    c.fillStyle = "#fff9dd";
    c.beginPath();
    c.arc(moonX,moonY,r,0,tau);
    c.fill();
    // Thin, wind-sheared clouds over the ridge.
    for (let i=0;i<20;i++) {
      const cx = random()*w, cy = (.405+random()*.193)*h;
      c.globalAlpha = .06;
      for (let j=0;j<25;j++) {
        const x = cx + spread()*w*.092;
        fill(c,x,cy+(cx-x)*.06+spread()*5,random()*w*.083,.3+random()*1.65,
          j%5 ? "#c6ddff" : "#f5cfe0");
      }
    }
    c.globalAlpha = 1;
  }

  function landscape(c) {
    const shore = h*.69, sea = h-shore;
    const ripple = (x,p) => Math.sin(x*17+p)*.029 + Math.sin(x*43+p)*.012 +
      Math.sin(x*129+p)*.005 + Math.sin(x*245+p)*.003;
    const ridge = (color, points, phase) => {
      const outline = [[0,h]];
      let i = 1;
      for (let x=0;x<=w+2;x+=1.4) {
        const u = Math.min(1,x/w);
        if (u>points[i][0]) i++;
        const [a,m] = points[i-1], [b,n] = points[i];
        const y = m+(n-m)*(u-a)/(b-a) + ripple(u,phase) + spread()*.006;
        outline.push([x,h*y]);
      }
      shape(c,color,[...outline,[w,h]]);
    };
    ridge("#526db2",[[0,.48],[.15,.525],[.28,.47],[.37,.56],[.44,.52],[.56,.625],[.7,.56],[.78,.66],[.86,.51],[1,.43]],1);
    ridge("#243f84",[[0,.4],[.09,.52],[.16,.47],[.36,.635],[.48,.59],[.64,.665],[.85,.56],[1,.45]],4);
    ridge("#122c61",[[0,.49],[.13,.555],[.2,.594],[.4,.655],[.57,.701],[.83,.647],[1,.545]],3);
    fill(c,0,shore,w,sea,gradient(c,shore,h,[[0,"#547fc3"],[.12,"#3263a5"],[.43,"#214983"],[1,"#0a1c41"]]));
    for(let i=0;i<w*1.25;i++) {
      const d = random()**2;
      c.globalAlpha = .035+random()*.32;
      fill(c,w*random(),shore+d*sea,random()*(10+d*23),.45+d*.9,"#061641");
    }
    c.globalAlpha = 1;
    lights = [];
    for (let i=0;i<w*.46;i++) {
      const u = random(), height = (.4+Math.sin(u*21)*.25+random()*.47)*h*.047;
      fill(c,u*w,shore-height,1+random()*6,height,"#10275a");
      const color = i%3 ? "#ffcb96" : "#bce4ff";
      c.globalAlpha = .28+random()*.71;
      for(let j=0;j<height*.44;j++) {
        fill(c,u*w+random()*4,shore-height+random()*height,random()*1.5+.35,.84,color);
      }
      if (i%6 === 0) {
        glow(c,u*w,shore-height*.5,random()*4+2,"#f79e54");
        lights.push([u*w,random()*10+5,color,random()*tau]);
      }
    }
    c.globalAlpha = 1;
    lights.push([.743*w,sea*.72,"#edf9ff",2]);
    // The headland and a small lighthouse, reflected below the beacon.
    const lx = w*.22, ly = shore+sea*.08, size = Math.min(w/680,1)*h*.18;
    shape(c,"#071934",[[0,ly-size*.48],[lx*.37,ly-size*.36],[lx*.56,ly-size*.15],
      [lx*.9,ly-size*.09],[lx*1.16,ly],[lx*1.27,ly+size*.039],[0,ly+size*.073]]);
    c.save();
    c.translate(lx,ly);
    c.scale(size,size);
    shape(c,"#0c1c3c",[[-.11,0],[-.056,-.7],[.056,-.7],[.11,0]]);
    shape(c,"#b2bce0",[[.012,-.04],[.008,-.7],[.052,-.7],[.106,-.018]]);
    fill(c,-.109,-.74,.218,.044,"#071934");
    fill(c,-.065,-.865,.13,.125,"#ffdc8e");
    shape(c,"#142852",[[-.096,-.865],[0,-.99],[.096,-.865]]);
    fill(c,0,-1.075,.012,.125,"#142852");
    fill(c,-.044,-.384,.019,.053,"#ffd599");
    c.restore();
    const lamp = ly-size*.8;
    const beam = c.createLinearGradient(lx,lamp,lx+w*.254,lamp);
    beam.addColorStop(0,"#fff7cb8b"); beam.addColorStop(1,"#fff7cb00");
    shape(c,beam,[[lx,lamp],[lx+w*.26,lamp-h*.078],[lx+w*.26,lamp+h*.023]]);
    glow(c,lx,lamp,size*.36,"#ffba65");
    glow(c,lx,lamp,size*.155,"#fff7d8");
    lights.push([lx,sea*.7,"#ffd593",1]);
    // Closest shore is deep navy, leaving room for the timeline.
    ridge("#06132d",[[0,.673],[.106,.742],[.31,.86],[.56,1.03],[.8,.89],[1,.675]],.46);
    for (let i=0;i<w*.33;i++) {
      const x = random(), d = Math.abs(x-.5)*2;
      if (d<.58) continue;
      const height = (.012+random()**3*.184)*d*h;
      const y = h*(1.04-d*.305+spread()*.065);
      for(let j=0;j<4;j++) {
        const r = height*(.07+.023*j), top = y-height+height*j*.21;
        shape(c,"#06132d",[[x*w-r,top+height*.47],[x*w,top],[x*w+r,top+height*.47]]);
      }
    }
  }

  function buildScene() {
    const width = sky.clientWidth, height = sky.clientHeight, scale = Math.min(devicePixelRatio || 1,2);
    if (!width || !height || (w === width && h === height && ratio === scale)) return;
    w = width; h = height; ratio = scale;
    sky.width = Math.round(w*ratio); sky.height = Math.round(h*ratio);
    ctx.setTransform(ratio,0,0,ratio,0,0);
    seed = 314;
    far = layer();
    near = layer();
    night(far);
    landscape(near);
    stars = Array.from({length:Math.round(w*1.94)}, (_,i) => {
      const depth = i%7 < 4 ? 3 : i%7 < 6 ? 2 : 1;
      const side = (4-depth)*.62 + random()*.6;
      return [random()*w, random()*1000, depth, side, random()*tau];
    });
    render();
  }

  // A small companion on the near bank. The ear and tail keep separate rhythms.
  function onTheBank(t) {
    const c = ctx, s = Math.min(h/435,w/411);
    const x = Math.max(.813*w, .743*w + s*40), y = h*.846;
    const breathe = Math.sin(1.64*t)*.6;
    const ear = 3*Math.exp(-(((t%6.4-1.71)/.085)**2));
    c.save();
    c.translate(x,y);
    c.scale(s,s);
    const ink = "#071633", edge = "#7197ce";
    c.lineCap = "round";
    c.lineJoin = "round";
    shape(c,ink,[[-69,18],[-58,11],[-31,4],[-27,0],[-7,-3],[28,-2],[61,4],[78,17],[78,74],[-69,74]]);
    shape(c,"#183c69",[[-62,14],[-31,4],[-27,0],[-7,-3],[28,-2],[6,0],[-18,2],[-31,6]]);
    c.save();
    c.translate(0,breathe);
    c.beginPath();
    c.moveTo(-17,0);
    c.bezierCurveTo(-26,-12,-15,-30,-12,-37);
    c.quadraticCurveTo(-20,-42,-16,-55);
    c.lineTo(-16-ear,-65+ear);
    c.quadraticCurveTo(-15,-66,-7,-60);
    c.quadraticCurveTo(-2,-62,5,-60);
    c.lineTo(14,-65);
    c.quadraticCurveTo(16,-66,14,-54);
    c.quadraticCurveTo(18,-45,10,-37);
    c.bezierCurveTo(17,-33,28,-6,16,0);
    c.quadraticCurveTo(0,5,-17,0);
    c.fillStyle = gradient(c,-64,0,[[0,"#203e69"],[.37,"#102848"],[.59,"#172f55"],[1,ink]]);
    c.fill();
    c.strokeStyle = "#071536";
    c.lineWidth = 1.4;
    c.stroke();
    c.beginPath();
    c.moveTo(-19,-10); c.quadraticCurveTo(-18,-25,-11,-37);
    c.moveTo(-15,-42); c.quadraticCurveTo(-19,-47,-15.5,-54);
    c.lineTo(-16-ear,-65+ear); c.lineTo(-7,-59);
    c.quadraticCurveTo(-2,-61.5,5,-60); c.lineTo(14,-65);
    c.strokeStyle = edge; c.lineWidth = 1.15; c.stroke();
    c.restore();
    c.beginPath();c.moveTo(14,-6);
    const curl = Math.sin(t*1.33+.4);
    c.bezierCurveTo(15,7,-11,2,-21,4);
    c.bezierCurveTo(-30,5,-39-curl*3,1,-46-curl*4,4+3*Math.cos(t*1.64));
    c.strokeStyle="#0d2142"; c.lineWidth=8; c.stroke();
    c.translate(0,-2.7);c.strokeStyle="#335283";c.lineWidth=1.1;c.stroke();
    c.restore();
  }

  function render() {
    if (!far) return;
    const t = seconds;
    ctx.drawImage(far.canvas,0,0,w,h);
    for (const [x,offset,depth,side,phase] of stars) {
      const y = (offset - t*10/(separated ? depth : 2) + 3000) % 1000;
      if (y>h*.72 || Math.hypot(x-.743*w,y-.277*h) < h*.053) continue;
      const brightness = .76+.24*Math.sin(t*1.58+phase);
      ctx.globalAlpha = brightness;
      const color = depth === 1 ? "#fff6e4" : depth === 2 ? "#cff9ff" : "#9fcfff";
      fill(ctx,x-side/2,y-side/2,side,side,color);
      if (side>2.23) {
        const r = side*1.9*brightness;
        fill(ctx,x-.46,y-r,.92,r*2,color);
        fill(ctx,x-r,y-.46,r*2,.92,color);
      }
    }
    ctx.globalAlpha = 1;
    ctx.drawImage(near.canvas,0,0,w,h);
    for (const [x,length,color,phase] of lights) {
      const dist = x === .22*w ? h*.72 : h*.69;
      const moon = length > 27;
      const n = moon ? 56 : 6;
      for(let i=0;i<n;i++) {
        const k = (i+.5)/n;
        const s = Math.sin(phase+3.7*i+t*2);
        const side = (moon ? 2+k*7 : 1.7)*(1+.52*s);
        ctx.globalAlpha = (.29+.23*Math.cos(phase+6*i+t*2.2))*(1-k*.88);
        fill(ctx,x-side/2+s*(moon ? 3+k*15 : 2), dist+length*k,side,.85,color);
      }
    }
    ctx.globalAlpha = 1;
    onTheBank(t);
  }
  const stops=$$("[data-instant-sky]");
  let displayTime = -1;
  function stopMarker(){
    for(const button of stops)button.setAttribute("aria-pressed",String(!running && seconds===+button.dataset.instantSky));
  }
  function updateClock() {
    const label = Number(seconds.toFixed(1));
    if (displayTime === label) return;
    displayTime = label;
    range.value = label;
    range.style.setProperty("--filled",label/3+"%");
    clock.textContent = label.toFixed(1) + " s";
    range.setAttribute("aria-valuetext", label+" 秒");
  }
  function tick(now) {
    if (now-last >= 1000/24) {
      seconds = Math.min(300,seconds+(now-last)/1000);
      last = now;
      render();
      updateClock();
      if (seconds >= 300) {
        running = false;
        sync();
        return;
      }
    }
    raf = requestAnimationFrame(tick);
  }
  function sync() {
    cancelAnimationFrame(raf);
    toggle.setAttribute("aria-label", toggle.title = running ? "暂停星空" : "播放星空");
    toggle.dataset.playing = String(running);
    stopMarker();
    if (inView && !document.hidden && !document.querySelector("dialog[open]")) {
      buildScene();
      if (running) {
        last = performance.now();
        raf = requestAnimationFrame(tick);
      }
    }
  }
  function holdAt(t) {
    running = false;
    seconds = t;
    updateClock();
    sync();
    render();
  }
  range.addEventListener("input",()=>holdAt(+range.value));
  for(const button of stops)button.onclick=()=>holdAt(+button.dataset.instantSky);
  toggle.onclick = () => {
    if (!running && seconds === 300) {
      seconds = 0;
      updateClock();
      render();
    }
    running = !running;
    sync();
  };
  const speeds = $$("[data-speed]");
  for (const button of speeds) {
    button.onclick = () => {
      separated = button.dataset.speed === "depth";
      for (const b of speeds) b.setAttribute("aria-pressed",String(b === button));
      $("#star-speed").textContent = separated ? "近 100 s  ·  中 200 s  ·  远 300 s" : "三层均为 200 s";
      render();
    };
  }
  for (const el of $$(".star-window [hidden]")) el.hidden = false;
  const note=$("#starry");
  if(typeof addExperimentLink==="function") addExperimentLink(note,2,
    ([decis,layered])=>decis>=0 && decis<=3000 && (layered===0 || layered===1),
    ([decis,layered])=>{ speeds[layered?0:1].click(); holdAt(decis/10); },
    ()=>[Math.round(seconds*10),Number(separated)]);
  note.addEventListener("click",e=>{
    if(e.target.closest(".trial-copy"))holdAt(Math.round(seconds*10)/10);
  },true);
  updateClock();
  new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting;
    sync();
  }).observe(sky);
  if ("ResizeObserver" in window) new ResizeObserver(() => { if (inView) buildScene(); }).observe(sky);
  else addEventListener("resize",sync);
  let pref = motion();
  const changed = () => {
    if (pref === motion()) return;
    pref = motion();
    running = pref && seconds < 300;
    sync();
  };
  new MutationObserver(changed).observe(root,{attributes:true,attributeFilter:["data-motion"]});
  reduce.addEventListener("change",changed);
  document.addEventListener("visibilitychange",sync);
  for (const dialog of $$("dialog")) dialog.addEventListener("toggle",sync);
})();
