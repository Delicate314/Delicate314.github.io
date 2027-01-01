// The HTML is a continuous album. Add a filmstrip and an optical loupe only
// when both the images and the buttons can be operated.
(() => {
  "use strict";
  const $=(selector,root=document)=>root.querySelector(selector);
  const book=$("#blue-cat");
  if(!book || book.classList.contains("active"))return;
  const pages=[...book.querySelectorAll(".cat-print")], count=pages.length;
  const strip=$(".cat-strip",book), slides=[...strip.querySelectorAll("a")];
  if(!count||count!==slides.length)return;
  const gallery=$("#cat-gallery"), bar=$(".cat-toolbar",book), status=$("#cat-status");
  const focus=$("#cat-focus"), prev=$("#cat-prev"), next=$("#cat-next");
  const tally=$(".cat-counter b",bar), share=$("#link-entry");
  const buttons=[prev,next,focus], label=$("span",focus);
  const pad=n=>String(n).padStart(2,"0");
  const fromURL=()=>pages.findIndex(el=>"#"+el.id===location.hash);
  const source=i=>$(".cat-photo>img,.cat-photo>picture>img",pages[i]);
  const plate=i=>$(".cat-photo",pages[i]);
  let current=-1, zoomed=false, x=.5, y=.5, gesture=null, dragged=false;
  const glass=document.createElement("span");
  glass.className="cat-glass";
  glass.setAttribute("aria-hidden","true");
  const detail=new Image();
  detail.alt="";
  detail.draggable=false;
  glass.append(detail);

  function describe(note="") {
    status.textContent="第 "+(current+1)+" 张，共 "+count+" 张。"+$("h2",pages[current]).textContent+"。"+note;
  }
  function position() {
    if(!zoomed)return;
    const box=plate(current).getBoundingClientRect();
    if(!box.width||!box.height)return;
    const width=box.width, height=box.height;
    const r=Math.floor(Math.min(108,width*.216,height*.41));
    const power=pages[current].id==="cat-first-page"?3.25:2.16;
    const fit=(value,limit,pad)=>Math.min(limit-pad,Math.max(pad,value));
    // Clamp the circle and its source independently. Corners of the uncropped
    // picture remain visible even when the pointer is at the very edge.
    const u=fit(x*width,width,r+5), v=fit(y*height,height,r+5);
    glass.style.width=glass.style.height=2*r+"px";
    glass.style.transform="translate("+(u-r)+"px,"+(v-r)+"px)";
    detail.style.width=width*power+"px";
    detail.style.height=height*power+"px";
    const ax=r-fit(x*width*power,width*power,r);
    const ay=r-fit(y*height*power,height*power,r);
    detail.style.transform="translate("+ax+"px,"+ay+"px)";
  }
  function point(e) {
    const box=plate(current).getBoundingClientRect();
    if(!box.width||!box.height)return;
    x=Math.min(1,Math.max(0,(e.clientX-box.left)/box.width));
    y=Math.min(1,Math.max(0,(e.clientY-box.top)/box.height));
    position();
  }
  function magnify(enable,e) {
    const page=pages[current], box=plate(current), img=source(current);
    if(enable && (!img.complete||!img.naturalWidth))return;
    zoomed=enable;
    focus.setAttribute("aria-pressed",String(enable));
    label.textContent=enable?"收起镜片":"找找猫";
    box.setAttribute("aria-pressed",String(enable));
    box.classList.toggle("has-glass",enable);
    if(!enable) {
      glass.remove();
      describe();
      return;
    }
    // Show the cached preview straight away. A failed full-size request must
    // not remove a working picture or substitute the last frame's detail.
    const preview=img.currentSrc||img.src;
    detail.src=preview;
    if(preview!==img.src) {
      const original=new Image();
      original.onload=()=>{
        if(zoomed && pages[current]===page)detail.src=original.src;
      };
      original.src=img.src;
    }
    x=Number(page.dataset.x)/100;
    y=Number(page.dataset.y)/100;
    box.append(glass);
    if(e)point(e);
    else position();
    describe("已放大。拖动镜片或用方向键移动，按 Esc 收起。");
  }
  function centerStrip() {
    const slide=slides[current];
    const a=slide.getBoundingClientRect(), b=strip.getBoundingClientRect();
    strip.scrollLeft+=a.left-b.left+(a.width-b.width)/2;
  }
  function loaded(i) {
    if(i!==current)return;
    const img=source(i), ready=img.complete&&img.naturalWidth>0;
    focus.disabled=!ready;
    plate(i).setAttribute("aria-disabled",String(!ready));
    if(ready)position();
    else if(img.complete)describe("图片暂时没加载出来，可以直接读原文。");
  }
  function choose(n,write=true) {
    const i=(n+count)%count;
    if(i===current)return;
    if(zoomed)magnify(false);
    current=i;
    for(let j=0;j<count;j++) {
      pages[j].hidden=j!==i;
      if(i===j)slides[j].setAttribute("aria-current","true");
      else slides[j].removeAttribute("aria-current");
      slides[j].tabIndex=i===j?0:-1;
    }
    tally.textContent=pad(i+1);
    if(write) {
      const url=new URL(location.href);
      url.hash=pages[i].id;
      try { history.replaceState(history.state,"",url); }
      catch { location.hash=url.hash; }
    }
    share?.dispatchEvent(new Event("catchange"));
    describe();
    loaded(i);
    centerStrip();
  }
  function read(align) {
    const i=fromURL();
    choose(Math.max(0,i),false);
    if(align && i>=0)gallery.scrollIntoView({block:"start",behavior:"instant"});
  }

  focus.addEventListener("click",()=>magnify(!zoomed));
  prev.addEventListener("click",()=>choose(current-1));
  next.addEventListener("click",()=>choose(current+1));
  for(let i=0;i<count;i++) {
    const box=plate(i), img=source(i);
    slides[i].addEventListener("click",e=>{
      if(e.button!==0||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
      e.preventDefault();
      choose(i);
      // Bring the changed picture back if the reader was down by the captions.
      const top=bar.getBoundingClientRect().top;
      if(top < -12)gallery.scrollIntoView({block:"start",behavior:"instant"});
    });
    box.setAttribute("role","button");
    box.setAttribute("aria-label",img.alt+" 点按放大，方向键移动镜片。");
    box.setAttribute("aria-pressed","false");
    box.tabIndex=0;
    img.draggable=false;
    img.addEventListener("load",()=>loaded(i));
    img.addEventListener("error",()=>loaded(i));
    box.addEventListener("pointerdown",e=>{
      dragged=false;
      if(!e.isPrimary||e.button!==0||e.target.closest("a")) {gesture=null;return;}
      gesture={id:e.pointerId,startX:e.clientX,startY:e.clientY,lens:glass.contains(e.target),x,y};
      box.setPointerCapture?.(e.pointerId);
      if(zoomed && !gesture.lens)point(e);
    });
    box.addEventListener("pointermove",e=>{
      if(!gesture||gesture.id!==e.pointerId)return;
      if(Math.abs(gesture.startX-e.clientX)>7||Math.abs(gesture.startY-e.clientY)>7)dragged=true;
      if(zoomed && gesture.lens) {
        x=Math.min(1,Math.max(0,gesture.x+(e.clientX-gesture.startX)/box.offsetWidth));
        y=Math.min(1,Math.max(0,gesture.y+(e.clientY-gesture.startY)/box.offsetHeight));
        position();
      } else if(zoomed)point(e);
    });
    box.addEventListener("pointercancel",()=>{gesture=null;dragged=false;});
    box.addEventListener("pointerup",e=>{
      if(!gesture||gesture.id!==e.pointerId)return;
      const dx=e.clientX-gesture.startX, dy=e.clientY-gesture.startY;
      gesture=null;
      if(!zoomed && count>1 && Math.abs(dx)>42 && Math.abs(dx)>Math.abs(dy)*1.3) {
        dragged=true;
        choose(current+(dx<0?1:-1));
        if(document.activeElement===box)plate(current).focus({preventScroll:true});
      }
    });
    box.addEventListener("click",e=>{
      if(i!==current||dragged||focus.disabled)return;
      if(!e.detail)magnify(!zoomed);
      else if(zoomed)point(e);
      else magnify(true,e);
    });
  }
  book.addEventListener("keydown",e=>{
    if(e.altKey||e.ctrlKey||e.metaKey||e.shiftKey||e.isComposing||e.defaultPrevented)return;
    const k=e.key;
    const inStrip=strip.contains(e.target), photo=e.target===plate(current);
    if((k===" "||k==="Enter") && photo) {
      e.preventDefault();
      magnify(!zoomed);
      return;
    }
    if(zoomed && (photo||e.target===focus) && /^Arrow(Left|Right|Down|Up)$/.test(k)) {
      e.preventDefault();
      x=Math.min(1,Math.max(0,x+({ArrowLeft:-.03,ArrowRight:.03}[k]||0)));
      y=Math.min(1,Math.max(0,y+({ArrowUp:-.06,ArrowDown:.06}[k]||0)));
      position();
      return;
    }
    if(!inStrip && !photo && !buttons.includes(e.target))return;
    const to={ArrowLeft:current-1,ArrowRight:current+1,Home:0,End:count-1}[k];
    if(typeof to!=="number")return;
    e.preventDefault();
    choose(to);
    if(inStrip)slides[current].focus({preventScroll:true});
    else if(photo)plate(current).focus({preventScroll:true});
  });
  addEventListener("keydown",e=>{
    if(e.key==="Escape" && zoomed && !e.defaultPrevented && !$("dialog[open]"))magnify(false);
  });
  addEventListener("resize",()=>{position();centerStrip();});
  addEventListener("hashchange",()=>read(true));
  addEventListener("pageshow",e=>{if(e.persisted)read(false);});
  addEventListener("beforeprint",()=>pages.forEach((_,i)=>{source(i).loading="eager";}));
  strip.hidden=count===1;
  $(".cat-turn").hidden=count===1;
  bar.hidden=false;
  book.classList.add("active");
  read(true);
})();
