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
    const images = all("img[src]", page).filter(img=>!img.closest("dialog"));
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

  // The report poster is its own same-origin image. Do not request it until opened.
  function poster() {
    const open=byId("poster"), modal=byId("year-sheet");
    if (!open || !modal?.showModal) return;
    const pic=byId("sheet-image"), port=byId("sheet-port"), status=byId("sheet-state");
    const close=byId("sheet-close"), retry=byId("sheet-retry"), fit=byId("sheet-fit");
    const box=one(".sheet-status",modal);
    open.setAttribute("aria-controls",modal.id);
    open.setAttribute("aria-haspopup","dialog");
    // A JPEG can be saved after the preview arrives, even if the connection drops.
    // The PNG link always targets the untouched original, including when encoding fails.
    const fast=byId("sheet-fast"), tip=byId("sheet-tip"), originalTip=tip.textContent;
    let waiting=false, encoding=false, jpeg=null;
    function offerJPEG(){
      if (!fast || !modal.open || pic.hidden || encoding || !fast.hidden) return;
      try {
        if (jpeg) {
          fast.href=URL.createObjectURL(jpeg);
          fast.hidden=false;
          tip.textContent="JPG 取自预览，可离线保存 · 1200 × 2860";
          return;
        }
        if (!HTMLCanvasElement.prototype.toBlob || !URL.createObjectURL) return;
        const canvas=document.createElement("canvas");
        canvas.width=pic.naturalWidth;
        canvas.height=pic.naturalHeight;
        const context=canvas.getContext("2d",{alpha:false});
        if (!context) return;
        context.drawImage(pic,0,0);
        encoding=true;
        canvas.toBlob(blob=>{
          canvas.width=canvas.height=0;
          encoding=false;
          if (!blob || blob.type!=="image/jpeg" || !blob.size) return;
          jpeg=blob;
          offerJPEG();
        },"image/jpeg",0.95);
      } catch { encoding=false; }
    }
    function releaseJPEG(){
      if (!fast || fast.hidden) return;
      const old=fast.href;
      fast.hidden=true;
      fast.removeAttribute("href");
      tip.textContent=originalTip;
      // A mobile browser may start its save just after the dialog is closed.
      setTimeout(()=>URL.revokeObjectURL(old),2000);
    }
    function expand(wide){
      port.classList.toggle("to-width",wide);
      port.scrollTop=0;
      port.tabIndex=wide?0:-1;
      fit.textContent=wide?"看全图":"放大";
      fit.setAttribute("aria-label",wide?"看完整长图":"放大长图到窗口宽度");
    }
    function measure(){
      if(!modal.open)return;
      const fits=port.clientWidth*2860<=port.clientHeight*1200;
      if(fits){
        if(document.activeElement===fit || document.activeElement===port)close.focus({preventScroll:true});
        expand(false);
      }
      fit.hidden=fits||pic.hidden;
    }
    function settled(){
      const error=pic.naturalWidth!==1200 || pic.naturalHeight!==2860;
      if(error && pic.src!==open.href){
        // Keep the original as the fallback for older browsers or a missing preview.
        status.textContent="预览暂时不可用，正在打开原图…";
        pic.src=open.href;
        return;
      }
      waiting=false;
      port.removeAttribute("aria-busy");
      status.textContent=error?"长图暂时没能打开。":"";
      retry.hidden=box.hidden=!error;
      pic.hidden=error;
      measure();
      if (!error) requestAnimationFrame(offerJPEG);
    }
    function request(){
      if(waiting || !pic.hidden)return;
      waiting=true;
      retry.hidden=true;
      port.setAttribute("aria-busy","true");
      status.textContent="正在打开长图…";
      pic.src=pic.dataset.src || open.href;
    }
    function focusIfOutside(){
      if(modal.open && !modal.contains(document.activeElement))close.focus({preventScroll:true});
    }
    // On a direct visit, native fragment navigation may focus the link behind the dialog.
    window.addEventListener("pageshow",()=>requestAnimationFrame(focusIfOutside));
    function showSheet(){
      if(modal.open)return;
      modal.showModal();
      requestAnimationFrame(focusIfOutside);
      // Show enough detail on landscape phones. Keep Save and Close in view.
      expand(port.clientHeight*1200/2860<Math.min(200,port.clientWidth*.75));
      measure();
      if (pic.hidden) request();
      else offerJPEG();
    }
    pic.addEventListener("load",settled);
    pic.addEventListener("error",settled);
    retry.addEventListener("click",()=>{close.focus({preventScroll:true});request();});
    fit.addEventListener("click",()=>{
      const next=!port.classList.contains("to-width");
      expand(next);
      if(next)port.focus({preventScroll:true});
    });
    open.addEventListener("click",e=>{
      if (e.defaultPrevented || e.button!==0 || e.altKey || e.metaKey || e.ctrlKey || e.shiftKey) return;
      e.preventDefault();
      showSheet();
    });
    close.addEventListener("click",()=>modal.close());
    modal.addEventListener("close",()=>{
      if (modal.open) return;
      releaseJPEG();
      expand(false);
      if(location.hash==="#poster"){
        try { history.replaceState(history.state,"",location.pathname+location.search); } catch {}
        open.focus({preventScroll:true});
      }
    });
    function locateSheet(){
      if(location.hash==="#poster")showSheet();
      else if(modal.open)modal.close();
    }
    window.addEventListener("hashchange",locateSheet);
    window.addEventListener("popstate",locateSheet);
    if("ResizeObserver" in window)new ResizeObserver(measure).observe(port);
    else window.addEventListener("resize",measure);
    locateSheet();
  }
  poster();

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

  // The postcard is a local, printable composition. Use only the report artwork,
  // the public listening calendar and one pre-checked first-party QR code.
  function drawCard(info, art, codes) {
    const page = byId("card-proof");
    page.width=1200;
    page.height=1600;
    const g=page.getContext("2d",{alpha:false});
    if (!g) throw Error("canvas");
    const paper="#fbf6e9", ink="#102d4c", ocean="#215689", pale="#506678", gold="#ffd18b";
    const serif='Georgia,"Songti SC","Noto Serif CJK SC","Source Han Serif SC",serif';
    const sans='-apple-system,"PingFang SC","Noto Sans CJK SC","Microsoft YaHei",sans-serif';
    const mono='"SFMono-Regular",Consolas,"Liberation Mono",monospace';
    const {m,d,no,active,cell,month}=info;
    const num=Number(cell.dataset.id);
    const row=days.filter(day=>day.m===m);
    const lit=row.filter(day=>day.active).length;
    const short=two(m)+"."+two(d);
    const weekday="日一二三四五六"[new Date(Date.UTC(2026,m-1,d)).getUTCDay()];
    const dayLabel=active?"第 "+no+" 个听歌日":"这一天没有点亮";
    function label(text,x,y,size,color=ink,font=sans,style="400",align="left",width=1048) {
      g.textAlign=align;
      g.fillStyle=color;
      g.font=style+" "+size+"px "+font;
      const used=g.measureText(text).width;
      if (used>width) g.font=style+" "+Math.floor(size*width/used)+"px "+font;
      g.fillText(text,x,y);
    }
    function rule(x,y,end,bottom,color,weight=2) {
      g.beginPath();g.moveTo(x,y);g.lineTo(end,bottom);
      g.strokeStyle=color;g.lineWidth=weight;g.stroke();
    }
    function ring(x,y,r,color,width) {
      g.beginPath();g.arc(x,y,r,0,Math.PI*2);
      if (width) { g.strokeStyle=color;g.lineWidth=width;g.stroke(); }
      else { g.fillStyle=color;g.fill(); }
    }
    g.fillStyle=paper;
    g.fillRect(0,0,1200,1600);

    // Sea and sky. Fit the original artwork without distorting the shoreline.
    const height=664, width=1200*art.naturalHeight/height;
    g.drawImage(art,art.naturalWidth-width,0,width,art.naturalHeight,0,0,1200,height);
    const veil=g.createLinearGradient(0,0,762,0);
    veil.addColorStop(0,"#041b41c2");veil.addColorStop(.7,"#071e403b");veil.addColorStop(1,"#071e4000");
    g.fillStyle=veil;g.fillRect(0,0,1200,height);
    g.shadowColor="#07172a88";g.shadowBlur=12;g.shadowOffsetY=2;
    label("2026   /   年度听歌报告",74,104,36,"#eff8ff",sans,"500");
    label("刚好，",68,260,82,"#fff7df",serif,"500");
    label("314",55,458,214,gold,serif,"italic");
    const pad=g.measureText("314").width;
    label("天",75+pad,451,86,"#fff7df",serif);
    label("777 小时 49 分钟",77,583,39,"#fff9ea",sans,"500");
    g.shadowBlur=0;g.shadowOffsetY=0;

    // Postmark. A miniature cassette is drawn from simple outlines.
    g.save();
    g.translate(995,714);
    g.rotate(-.21);
    const stamp="#154d7e";
    ring(0,0,128,paper);ring(0,0,116,stamp,4);ring(0,0,104,stamp,1.6);
    const legend=(text,step,top)=>{
      [...text].forEach((char,i)=>{
        g.save();g.rotate((top?1:-1)*(i-(text.length-1)/2)*step);
        label(char,0,top?-74:91,23,stamp,mono,"600","center");
        g.restore();
      });
    };
    legend("DELICATE 314",.177,true);
    legend("MUSIC LOG",.194,false);
    for (const x of [-86,86]) ring(x,0,4.5,stamp);
    g.lineWidth=4;g.strokeStyle=stamp;
    g.strokeRect(-60,-38,120,76);g.strokeRect(-43,-23,86,30);
    for (const x of [-25,25]) ring(x,-8,8,stamp,3);
    rule(-32,36,-28,21,stamp,3);rule(-28,21,28,21,stamp,3);rule(28,21,32,36,stamp,3);
    g.restore();

    // The month strip is drawn from the same calendar, including unlit days.
    label(short,65,831,132,ink,serif,"italic","left",354);
    rule(457,741,457,833,"#adc0c6",2);
    label("2026 年  ·  星期"+weekday,497,768,31,pale,sans,"400","left",339);
    label(dayLabel,495,833,46,ocean,sans,"600","left",350);
    const lines={
      1:"年初第一格空着，第二天就有了光。",
      2:"这一晚，第一次听到《あいつら全員同窓会》。",
      73:"网址里的 314，在听歌日历里又遇见了一次。",
      138:"从这一天起，日历一连亮了 41 格。",
      178:"从 5 月 18 日到今天，连续听了 41 天。",
      354:"听歌日历翻到最后一格，刚好 314 天。"
    };
    const note=()=>{
      if (lines[num]) return lines[num];
      if (cell.classList.contains("chain")) return "从 5 月 18 日数过来，今天是连续听歌的第 "+(num-137)+" 天。";
      if (!active) {
        const next=days.slice(num).find(day=>day.active);
        return next ? "再往后翻到 "+next.m+" 月 "+next.d+" 日，日历又亮了起来。" : "这一天，听歌日历上留了一个空心的圆。";
      }
      const which=row.slice(0,d).filter(x=>x.active).length;
      if (which===1) return "这个月，第一个亮起的圆点落在了 "+m+" 月 "+d+" 日。";
      if (which===lit && m!==12) return "这个月的最后一格灯，亮在 "+m+" 月 "+d+" 日。";
      return "这个月点亮的 "+lit+" 格里，这是第 "+which+" 格。";
    };
    const story=note();
    label(story,74,942,46,ink,serif,"500","left",1052);
    rule(76,993,1124,993,"#b3c3c8");
    label(m+" 月  ·  点亮 "+lit+" 天",76,1062,36,ocean,sans,"600","left",332);
    label("本月听得最久     "+month.dataset.artist,1124,1062,34,pale,sans,"500","right",691);
    const spacing=1024/(row.length-1);
    row.forEach((day,i)=>{
      const x=88+i*spacing, y=1116;
      const selected=day===info;
      const color=day.cell.classList.contains("chain") ? "#d5842b" : ocean;
      ring(x,y,selected?10:8.3,day.active?color:"#8a9ca5",day.active?0:2.8);
      if (selected) ring(x,y,16,"#b44624",3.5);
      if (selected || (Math.abs(day.d-d)>2 && (i===0 || day.d%5===0))) {
        label(two(day.d),x,1170,selected?34:28,selected?"#a63b1a":pale,mono,selected?"600":"400","center");
      }
    });
    g.setLineDash([8,9]);rule(76,1224,735,1224,"#92a9b9");g.setLineDash([]);

    label("Rudy Chaplin",72,1342,70,ink,serif,"italic");
    label("网易云音乐  ·  统计至 2026 年 12 月 20 日",76,1427,34,pale,sans,"400","left",662);
    label("delicate314.github.io",76,1514,31,ocean,mono);
    label("扫码回到这一天",733,1513,29,pale,sans,"400","right",225);
    // Leave a four-module white margin around the code.
    const module=9, span=33*module, qrX=1124-span, qrY=1386-Math.floor(span/2);
    g.save();
    g.imageSmoothingEnabled=false;
    g.globalCompositeOperation="multiply";
    g.drawImage(codes,(num-1)%18*33,Math.floor((num-1)/18)*33,33,33,qrX,qrY,span,span);
    g.restore();
    for (let x=-70;x<1200;x+=112) {
      for (const [dx,color] of [[0,ocean],[56,"#b96342"]]) {
        g.fillStyle=color;g.beginPath();g.moveTo(x+dx,1600);g.lineTo(x+dx+12,1582);
        g.lineTo(x+dx+46,1582);g.lineTo(x+dx+34,1600);g.fill();
      }
    }
    const alt="听歌明信片，2026 年 "+m+" 月 "+d+" 日，"+dayLabel+"。"+story+
      "本月点亮 "+lit+" 天，听得最久的歌手是 "+month.dataset.artist+"。";
    return {page,alt};
  }

  function cards() {
    const maker=byId("make-card"), modal=byId("day-card");
    if (!modal.showModal || !HTMLCanvasElement.prototype.toBlob || !URL.createObjectURL) return;
    const proof=byId("card-proof"), picture=byId("card-print"), status=byId("card-loading"), view=byId("card-view");
    const save=byId("card-save"), tip=byId("card-tip"), retry=byId("card-retry");
    const date=byId("card-date"), back=byId("card-back"), next=byId("card-next");
    const address=byId("card-address"), original=one(".night-window img",hero);
    const hint=tip.textContent;
    const href=day=>"https://delicate314.github.io/life/2026/?day="+code(day)+"#calendar";
    let ready=null, attempt=0, imageURL="", frame=0;
    const loadImage=src=>new Promise((resolve,reject)=>{
      const img=new Image();
      img.onload=()=>resolve(img);
      img.onerror=()=>reject(Error("image"));
      img.src=src;
    });
    function sources() {
      if (!ready) {
        // 354 date symbols, loaded once on request. No third-party QR service.
        const atlas="/assets/cal-code-2026.webp?v="+document.body.dataset.revision;
        ready=Promise.all([
          original.naturalWidth ? original : loadImage(original.src),
          loadImage(atlas)
        ]);
      }
      return ready;
    }
    function release() {
      cancelAnimationFrame(frame);
      save.hidden=proof.hidden=picture.hidden=address.hidden=retry.hidden=true;
      picture.removeAttribute("src");
      save.removeAttribute("href");
      if (imageURL) {
        const old=imageURL;
        setTimeout(()=>URL.revokeObjectURL(old),1500);
        imageURL="";
      }
    }
    function compose() {
      const day=previous, token=++attempt;
      const focused=document.activeElement;
      release();
      const n=Number(day.cell.dataset.id);
      date.dateTime="2026-"+two(day.m)+"-"+two(day.d);
      date.textContent=date.dateTime.replaceAll("-",".");
      back.disabled=n<=1;
      next.disabled=n===days.length;
      // Redrawing hides Retry and Save. Keep keyboard control within the dialog.
      if (!modal.contains(document.activeElement) || focused.hidden || focused.disabled) {
        const target=focused===back?next:focused===next?back:byId("card-close");
        target.focus({preventScroll:true});
      }
      address.value=href(day);
      tip.textContent=hint;
      status.hidden=false;
      status.textContent="正在绘制明信片…";
      view.setAttribute("aria-busy","true");
      const pending=()=>modal.open && token===attempt;
      frame=requestAnimationFrame(async()=>{
        try {
          const [art,grid]=await sources();
          if (!pending()) return;
          if (grid.naturalWidth!==594 || grid.naturalHeight!==660) throw Error("dates");
          const {page,alt}=drawCard(day,art,grid);
          const blob=await new Promise(resolve=>page.toBlob(resolve,"image/png"));
          if (!pending()) return;
          if (!blob) throw Error("encoding");
          imageURL=URL.createObjectURL(blob);
          // Preview disallows blob images. Keep its policy intact and show
          // the canvas directly there, and whenever image decoding is unavailable.
          let image=false;
          if (!one('meta[name="robots"][content*="noindex"]') && picture.decode) {
            picture.alt=alt;
            picture.src=imageURL;
            try { await picture.decode(); image=true; } catch {}
          }
          if (!pending()) return;
          if (image) picture.hidden=false;
          else {
            proof.setAttribute("aria-label",alt);
            proof.hidden=false;
            tip.textContent="保存图片后，扫码回到这一天。";
          }
          save.download="Rudy-Chaplin-2026-"+code(day)+".png";
          save.href=imageURL;
          status.hidden=true;
          save.hidden=false;
        } catch {
          if (!pending()) return;
          ready=null;
          release();
          status.textContent="图片暂时无法生成，请重试。";
          tip.textContent="也可以复制日期链接，稍后回来。";
          retry.hidden=false;
        } finally {
          if (pending()) view.removeAttribute("aria-busy");
        }
      });
    }
    function step(by) {
      const i=Number(previous.cell.dataset.id)+by;
      if (i<1 || i>days.length) return;
      setDay(i);
      compose();
    }
    maker.addEventListener("click",()=>{
      modal.showModal();
      compose();
    });
    byId("card-close").addEventListener("click",()=>modal.close());
    retry.addEventListener("click",compose);
    modal.addEventListener("close",()=>{
      if (modal.open) return;
      ++attempt;
      release();
    });
    document.addEventListener("keydown",e=>{
      if (!modal.open || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || e.target===address) return;
      if (e.key==="ArrowLeft" || e.key==="ArrowRight") {
        e.preventDefault();
        step(e.key==="ArrowLeft"?-1:1);
      }
    });
    back.addEventListener("click",()=>step(-1));
    next.addEventListener("click",()=>step(1));
    byId("card-url").addEventListener("click",async()=>{
      const token=attempt;
      try {
        await navigator.clipboard.writeText(address.value);
        if (token!==attempt || !modal.open) return;
        address.hidden=true;
        tip.textContent="已复制 "+date.textContent+" 的日期链接";
      } catch {
        if (token!==attempt || !modal.open) return;
        address.hidden=false;
        address.focus();address.select();
        tip.textContent="链接已选中，请手动复制。";
      }
    });
    window.addEventListener("popstate",()=>{ if (modal.open) modal.close(); });
    maker.hidden=false;
  }
  cards();

  // Each link also works as a fragment without script. Keep each note adjacent to its track on mobile.
  const tabs = all(".chart-tabs a");
  const groups = tabs.map(a => byId(a.hash.slice(1)));
  const tracks = all(".pick-track");
  const mobile = matchMedia("(max-width: 760px)");
  const eras = all(".era-key");
  const sides = all(".b-side");
  const tray = byId("tape-notes");
  const eraPanel = one(".era-panel");
  const copyYear=byId("tape-copy");
  const tapeUrl=byId("tape-url");
  const notice=one(".tape-message");
  let announce, copyId=0;
  function clearNotice(){
    clearTimeout(announce);
    ++copyId;
    notice.textContent="";
    tapeUrl.hidden=true;
  }
  copyYear.addEventListener("click",async()=>{
    clearNotice();
    const id=copyId;
    const year=byId("tape-count").textContent;
    const uri=location.origin+location.pathname+"#year-"+year;
    try {
      await navigator.clipboard.writeText(uri);
      if(id!==copyId)return;
      notice.textContent=year+" 年的链接已复制";
      announce=setTimeout(clearNotice,2500);
    } catch {
      if(id!==copyId)return;
      notice.textContent="请手动复制 "+year+" 年的链接";
      tapeUrl.value=uri;
      tapeUrl.hidden=false;
      tapeUrl.focus();tapeUrl.select();
    }
  });
  tapeUrl.addEventListener("keydown",e=>{
    if(e.key==="Escape"){ clearNotice();copyYear.focus(); }
  });
  let reel = -1;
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
    const index = eras.indexOf(era);
    sides.forEach(side=>{ side.hidden=side.dataset.tape!==year; });
    byId("tape-count").textContent = year;
    if(reel!==index) {
      clearNotice();
      if(reel!==-1&&!matchMedia("(prefers-reduced-motion:reduce)").matches&&
         document.documentElement.dataset.motion!=="off") {
        const angle=index>reel ? 180 : -180;
        for(const wheel of all(".b-deck i",sides[index])) {
          wheel.animate?.([{transform:"rotate(0)"},{transform:"rotate("+angle+"deg)"}],
            {duration:670,easing:"cubic-bezier(.25,.68,.28,1)"});
        }
      }
      reel=index;
    }
    const word = one(".era-word",era).textContent;
    const share = one(".era-pop",era).textContent;
    const hours = one(".era-meter b",era).textContent;
    eras.forEach(node => current(node,node===era));
    all("[data-wall]").forEach(cell => cell.classList.toggle("same-year",cell.dataset.wall===year));
    const albums = all(".wall-lane:not(.year-line)").filter(row => one(".same-year img",row)).map(row=>one(".wall-name",row).textContent);
    byId("chosen-era").textContent = year+" 年 · "+hours+" 小时";
    byId("era-text").textContent = (word==="—"?"年报未列关键词":"关键词「"+word+"」")+"，欧美流行占曲风图的 "+share+"。下面四张唱片里，这年上墙的有 "+albums.join("、")+"。";
  }
  // Let the selected bar and its note share the viewport on a short phone.
  // A tap on a neighbouring year should not move the tray out from under the finger.
  function frameYear(link,direct=false) {
    const box=tray.getBoundingClientRect(), top=eraPanel.getBoundingClientRect().top;
    const room=innerHeight-32;
    if(direct&&box.bottom<=innerHeight-8&&link.getBoundingClientRect().top>=0)return;
    if(box.bottom-top<=room-18) {
      show(eraPanel);
    } else if(box.bottom-link.getBoundingClientRect().top<=room) {
      scrollBy({top:box.bottom-innerHeight+12,behavior:"instant"});
    } else if(box.bottom-one(".era-readout").getBoundingClientRect().top<=room) {
      scrollBy({top:one(".era-readout").getBoundingClientRect().top-20,behavior:"instant"});
    } else {
      show(tray);
    }
  }
  // The controls change instantly. Coalesce the address bar while a key is
  // held so a long rewind neither fills history nor exhausts its write quota.
  let queuedYear, lastYear=-1000;
  function setYearAddress(link,replace) {
    clearTimeout(queuedYear);
    const initial=location.href;
    const commit=()=>{
      if(initial!==location.href||!link.hasAttribute("aria-current"))return;
      move(link.hash,replace);
      lastYear=performance.now();
    };
    const wait=420-(performance.now()-lastYear);
    if(wait<=0)commit();
    else queuedYear=setTimeout(commit,wait);
  }
  function step(delta) {
    const next=eras[(reel+eras.length+delta)%eras.length];
    const before=tray.getBoundingClientRect().top;
    chooseEra(next);
    setYearAddress(next,location.hash.startsWith("#year-"));
    const top=tray.getBoundingClientRect().top;
    if(top<0)show(tray);
    else if(Math.abs(top-before)>1)scrollBy({top:top-before,behavior:"instant"});
  }
  one(".tape-prev").addEventListener("click",()=>step(-1));
  one(".tape-next").addEventListener("click",()=>step(1));
  one(".tape-nav").addEventListener("keydown",event=>{
    if(event.altKey||event.metaKey||event.ctrlKey||event.shiftKey)return;
    if(!["ArrowLeft","ArrowRight"].includes(event.key))return;
    event.preventDefault();
    step(event.key==="ArrowLeft"?-1:1);
  });
  function go(link, arrows=false, from=link) {
    const era = link.classList.contains("era-key");
    const direct = from===link;
    if (era) {
      chooseEra(link);
      setYearAddress(link,arrows);
      if(!arrows)frameYear(link,direct);
    } else {
      clearTimeout(queuedYear);
      move(link.hash,arrows);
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
  one(".tape-nav").hidden = false;
  one(".tape-tools").hidden = false;
  tray.classList.add("tape-ready");
  byId("charts").classList.add("chart-ready");

  function locate() {
    clearTimeout(queuedYear);
    const link = available.get(location.hash);
    if (!link) return;
    if (link.classList.contains("era-key")) {
      chooseEra(link);
      frameYear(link);
    } else {
      const chosen = chooseTrack(link);
      // The mobile tab strip can already be pinned while the first row is offscreen.
      show(mobile.matches ? chosen : byId("chart-nav"));
    }
  }
  window.addEventListener("hashchange",locate);
  // Native fragment scrolling may run after the initial layout, when the
  // ten notes have already collapsed to one. Never override a reader's move.
  if(eras.some(link=>link.hash===location.hash)) {
    const start=location.hash;
    let userMoved=false;
    const cancel=()=>{userMoved=true;};
    const events=["pointerdown","keydown","touchstart","wheel"];
    events.forEach(type=>addEventListener(type,cancel,{passive:true}));
    addEventListener("pageshow",event=>requestAnimationFrame(()=>{
      events.forEach(type=>removeEventListener(type,cancel));
      if(!event.persisted&&!userMoved&&location.hash===start)locate();
    }),{once:true});
  }
  window.addEventListener("popstate",() => {
    restoreDay();
    // The browser may restore a scroll offset after the hash event.
    requestAnimationFrame(locate);
  });
  locate();
})();
