(() => {
  "use strict";
  const book = document.querySelector("#album");
  if (!book) return;
  const q = name => book.querySelector(name);
  const desk = q(".album-desk"), index=q(".contact-sheet");
  const marks = Array.from(index.querySelectorAll("a"));
  const leaves = marks.map(a=>document.getElementById(a.hash.slice(1)));
  if(!marks.length || leaves.some(node=>!node))return;
  const n=marks.length;
  const counter=q("#album-position"), share=q("#album-share");
  const feedback=q("#album-status"), fallback=q(".album-feedback input");
  const viewer=document.querySelector("#photo-view");
  const padded=i=>String(i).padStart(2,"0");
  const linked=()=>marks.findIndex(item=>item.hash===location.hash);
  // The contact sheet is small enough to load at once. During a quick turn,
  // use its matching preview until this leaf's own, larger print is ready.
  leaves.forEach((leaf,i)=>{
    const print=leaf.querySelector(".mount img");
    const mount=print.closest(".mount a");
    const preview=marks[i].querySelector("img");
    const update=()=>{
      if (print.naturalWidth) {
        mount.style.removeProperty("background-image");
        print.removeAttribute("data-preview");
      } else if (preview.naturalWidth && preview.currentSrc!==print.src) {
        mount.style.backgroundImage='url("'+preview.currentSrc+'")';
        print.dataset.preview=print.complete?"unavailable":"pending";
      }
    };
    preview.addEventListener("load",update);
    print.addEventListener("load",update);
    print.addEventListener("error",update);
    update();
  });
  let current=-1, ticket=0, timeout;
  let lastAddress=-Infinity,pendingAddress=0;
  const clearMessage=()=>{
    ticket++;
    clearTimeout(timeout);
    feedback.textContent="";
    fallback.hidden=true;
  };
  function reveal(i) {
    if(index.scrollWidth<=index.clientWidth+1)return;
    const a=marks[i].getBoundingClientRect(),box=index.getBoundingClientRect();
    const correction=(a.left+a.right-box.left-box.right)/2;
    index.scrollBy({left:correction,behavior:"instant"});
  }
  // Repeated arrow keys can produce several dozen changes per second. Keep the
  // first move immediate, coalesce the rest and flush before following a story.
  const setAddress=()=>{
    clearTimeout(pendingAddress);
    pendingAddress=0;
    const target=marks[current].hash;
    if(target===location.hash)return;
    try {
      history.replaceState(history.state,"",target);
      lastAddress=performance.now();
    } catch {} // Sharing still reads the displayed frame directly.
  };
  const address=()=>{
    clearTimeout(pendingAddress);
    const remaining=370-(performance.now()-lastAddress);
    if(remaining<=0)setAddress();
    else pendingAddress=setTimeout(setAddress,remaining);
  };
  function display(position, updateURL=true) {
    const next=(position+n)%n;
    if(next===current){
      if(updateURL)address();
      reveal(next);
      return;
    }
    clearMessage();
    current=next;
    leaves.forEach((leaf,i)=>{
      leaf.hidden=i!==current;
      marks[i].tabIndex=i===current?0:-1;
      if(i===current)marks[i].setAttribute("aria-current","true");
      else marks[i].removeAttribute("aria-current");
    });
    const mark=marks[current];
    const image=leaves[current].querySelector(".mount img");
    if(image.loading!=="eager")image.loading="eager";
    counter.textContent=padded(current+1)+" / "+padded(n);
    counter.setAttribute("aria-label",mark.getAttribute("aria-label"));
    if(updateURL)address();
    reveal(current);
  }
  function top(ensure=false) {
    const box=desk.getBoundingClientRect();
    if(ensure || box.top<0 || box.top>innerHeight*.37) {
      desk.scrollIntoView({block:"start",behavior:"instant"});
    }
  }
  function follow() {
    clearTimeout(pendingAddress);pendingAddress=0;
    const i=linked();
    if(i<0){
      if(!location.hash||location.hash==="#album")display(0,false);
      return;
    }
    display(i,false);
    top();
  }
  function turn(i, keepIndex=false) {
    const focusPicture=leaves[current]?.contains(document.activeElement);
    display(i);
    if(keepIndex)marks[current].focus({preventScroll:true});
    else if(focusPicture)leaves[current].querySelector("a").focus({preventScroll:true});
    top();
  }
  marks.forEach((item,i)=>{
    item.addEventListener("click",event=>{
      if(event.button!==0 || event.altKey||event.metaKey||event.ctrlKey||event.shiftKey)return;
      event.preventDefault();
      turn(i,true);
    });
  });
  for (const step of book.querySelectorAll("[data-flip]")) {
    step.onclick=()=>turn(current+Number(step.dataset.flip));
  }
  document.addEventListener("keydown",event=>{
    if(event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey ||
       event.isComposing || document.querySelector("dialog[open]") ||
       event.target.closest("textarea,input,[contenteditable]"))return;
    const fromIndex=index.contains(event.target);
    if(!desk.contains(event.target)&&event.target!==document.body)return;
    const row=marks.filter(a=>a.offsetTop===marks[0].offsetTop).length;
    let next={ArrowLeft:current-1,ArrowRight:current+1}[event.key];
    if(fromIndex||event.target.closest(".album-turns")){
      if(event.key==="Home")next=0;
      if(event.key==="End")next=n-1;
      if(fromIndex&&row<n&&event.key==="ArrowUp")next=current-row;
      if(fromIndex&&row<n&&event.key==="ArrowDown")next=current+row;
    }
    if(typeof next!=="number")return;
    event.preventDefault();
    turn(next,fromIndex);
  });
  // Native vertical scrolling and pinch magnification win over a horizontal swipe.
  let down=null,swipeEnd=-Infinity;
  desk.addEventListener("pointerdown",e=>{
    swipeEnd=-Infinity;
    down=e.pointerType==="touch" && e.isPrimary && e.target.closest(".mount a") &&
      (window.visualViewport?.scale ?? 1)<=1.01 ? [e.pointerId,e.clientX,e.clientY] : null;
  });
  desk.addEventListener("pointercancel",()=>{down=null;});
  desk.addEventListener("pointerup",e=>{
    const first=down;down=null;
    if(!first||first[0]!==e.pointerId || (window.visualViewport?.scale ?? 1)>1.01)return;
    const x=e.clientX-first[1],y=e.clientY-first[2];
    if(Math.abs(x)>=54 && Math.abs(x)>1.6*Math.abs(y)) {
      swipeEnd=performance.now();
      turn(current+(x<0?1:-1));
    }
  });
  desk.addEventListener("click",e=>{
    if(e.detail && performance.now()-swipeEnd<420){
      e.preventDefault();e.stopPropagation();
    }
  },true);
  viewer?.addEventListener("album-photo",e=>{
    const i=leaves.indexOf(e.detail.closest("figure"));
    if(i!==-1)display(i);
  });
  function revisit(){
    const i=linked();
    if(i!==-1)display(i,false);
    reveal(current);
  }
  share.onclick=async()=>{
    clearMessage();
    const request=ticket;
    const link=new URL(location.pathname,location.origin);
    link.hash=marks[current].hash;
    try {
      await navigator.clipboard.writeText(link.href);
      if(request!==ticket)return;
      feedback.textContent="这一页的链接已复制";
      timeout=setTimeout(clearMessage,2700);
    } catch {
      if(request!==ticket)return;
      feedback.textContent="请复制下方链接";
      fallback.hidden=false;
      fallback.value=link.href;
      fallback.focus();fallback.select();
    }
  };
  fallback.onkeydown=e=>{
    if(e.key==="Escape"){e.preventDefault();clearMessage();share.focus();}
  };
  const pictures = leaves.map(leaf=>leaf.querySelector(".mount img"));
  const print=q("#album-paper");
  const preparePrint=()=>pictures.forEach(image=>{image.loading="eager";});
  addEventListener("beforeprint",preparePrint);
  print.onclick=async()=>{
    clearMessage();
    const request=ticket;
    print.disabled=true;
    feedback.textContent="正在准备相册…";
    preparePrint();
    const complete=image=>image.complete&&image.naturalWidth>0;
    const waitForImage=image=>new Promise(resolve=>{
      if(image.complete){resolve();return;}
      const finish=()=>{image.removeEventListener("load",finish);image.removeEventListener("error",finish);resolve();};
      image.addEventListener("load",finish);
      image.addEventListener("error",finish);
    });
    let timer;
    try {
      await Promise.race([Promise.all(pictures.map(waitForImage)),new Promise(resolve=>timer=setTimeout(resolve,10000))]);
      if(request!==ticket)return;
      if(pictures.some(image=>!complete(image))){
        feedback.textContent="还有图片未能加载。请刷新页面再打印。";
        return;
      }
      feedback.textContent="";
      window.print();
    } finally {
      clearTimeout(timer);
      print.disabled=false;
    }
  };
  book.classList.add("ready");
  q(".album-turns").hidden=false;
  q(".album-actions").hidden=false;
  display(Math.max(0,linked()),false);
  follow();
  addEventListener("hashchange",follow);
  addEventListener("pagehide",()=>{if(pendingAddress)setAddress();});
  book.addEventListener("click",e=>{
    if(e.target.closest(".story-link") && pendingAddress)setAddress();
  },true);
  addEventListener("pageshow",event=>event.persisted?revisit():follow());
  addEventListener("resize",()=>reveal(current));
  document.addEventListener("click",e=>{
    const a=e.target.closest("a");
    if(!a||!a.hash||a.href!==location.href||linked()<0||e.defaultPrevented||
       e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||e.button!==0)return;
    e.preventDefault();follow();
  });
})();
