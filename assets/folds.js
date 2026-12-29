// Pairs are regular anchors in HTML. Enhancement only changes how many leaves are in view.
(async () => {
  "use strict";
  if(window.siteRecovery)await window.siteRecovery;
  const root=document.getElementById("same-day");
  if(!root)return;
  const select=s=>root.querySelector(s);
  const all=s=>Array.from(root.querySelectorAll(s));
  const desk=select("#fold-desk"), menu=select("#fold-menu");
  const picker=select("summary"),number=select("summary b");
  const pages=all(".fold-sheet"),dateLinks=all(".fold-picker a");
  const names=pages.map(p=>p.id);
  const turns=all("[data-fold-turn]"),near=select("#fold-near");
  const nextLabel=select(".fold-footer [data-fold-turn] span"),info=select("#fold-info");
  const copy=document.getElementById("link-entry");
  const first=names.indexOf(root.dataset.first);
  if(first<0||pages.length<2||dateLinks.length!==pages.length||
      !dateLinks.every((a,i)=>a.hash.slice(1)===names[i]))return;
  const at=i=>(i+pages.length)%pages.length;
  const title=i=>dateLinks[i].querySelector("span").textContent;
  const date=i=>pages[i].dataset.date;
  const stamp=i=>Number(date(i).slice(0,2))+" 月 "+Number(date(i).slice(2))+" 日";
  let current=-1;
  function nearest(now) {
    // Compare local calendar days. UTC serials avoid changing the result at a DST boundary.
    const year=now.getFullYear();
    const origin=Date.UTC(year,now.getMonth(),now.getDate());
    let best=Infinity,winner=0;
    for(const y of [year-1,year,year+1])pages.forEach((page,i)=>{
      const key=page.dataset.date,m=Number(key.slice(0,2))-1,d=Number(key.slice(2));
      const midnight=Date.UTC(y,m,d);
      if(new Date(midnight).getUTCMonth()!==m)return;
      const distance=Math.abs(midnight-origin);
      if(distance<best){winner=i;best=distance;}
    });
    return winner;
  }
  function nearby() {
    const i=nearest(new Date());
    near.href="#"+names[i];
    near.querySelector("span").textContent="离今天最近 · "+stamp(i);
    if(i===current)near.setAttribute("aria-current","page");else near.removeAttribute("aria-current");
    near.hidden=false;
  }
  function position() {
    desk.scrollIntoView({block:"start",behavior:"instant"});
  }
  function render(i,jump=false,announce=false,focus=false) {
    const previous=current;
    current=i;
    menu.open=false;
    pages.forEach((page,k)=>{
      page.hidden=k!==i;
      if(k===i)dateLinks[k].setAttribute("aria-current","page");
      else dateLinks[k].removeAttribute("aria-current");
    });
    for(const a of turns){
      const step=Number(a.dataset.foldTurn),k=at(i+step);
      a.href="#"+names[k];
      const footer=a.contains(nextLabel);
      const action=footer?"接着读 · "+title(k):step>0?"下一组":"上一组";
      a.setAttribute("aria-label",action+"，"+stamp(k)+(footer?"":"，"+title(k)));
      a.hidden=false;
    }
    const k=at(i+1);
    nextLabel.textContent="接着读 · "+title(k);
    number.textContent="第 "+(i+1)+" 组";
    number.hidden=false;
    picker.setAttribute("aria-label","选日期，第 "+(i+1)+" 组，共 "+pages.length+" 组，当前为 "+stamp(i));
    nearby();
    if(previous!==current&&copy)copy.dispatchEvent(new Event("foldchange"));
    if(announce)info.textContent=stamp(i)+"，"+title(i)+"，第 "+(i+1)+" 组";
    if(focus)picker.focus({preventScroll:true});
    if(jump)position();
  }
  function read(jump=false) {
    const i=names.indexOf(location.hash.slice(1));
    render(i<0?first:i,jump && i>=0);
  }
  function turn(i,focus=false) {
    const hash="#"+names[i];
    if(location.hash!==hash){
      try {history.pushState(null,"",location.pathname+hash);}
      catch {location.hash=hash;}
    }
    render(i,true,true,focus);
  }
  desk.addEventListener("click",e=>{
    const a=e.target.closest("a");
    if(!a||e.button!==0||e.ctrlKey||e.altKey||e.shiftKey||e.metaKey||e.defaultPrevented)return;
    const i=names.indexOf(a.hash.slice(1));
    if(i<0||a.pathname!==location.pathname)return;
    e.preventDefault();
    turn(i,menu.contains(a)||!!a.closest(".fold-footer"));
  });
  desk.addEventListener("keydown",e=>{
    if(e.metaKey||e.altKey||e.ctrlKey||e.shiftKey||e.isComposing||e.defaultPrevented)return;
    if(e.key==="Escape"&&menu.open){
      e.preventDefault();menu.open=false;picker.focus({preventScroll:true});return;
    }
    if(menu.open||!["ArrowLeft","ArrowRight","Home","End"].includes(e.key))return;
    e.preventDefault();
    const target=e.key==="Home"?0:e.key==="End"?pages.length-1:at(current+(e.key==="ArrowRight"?1:-1));
    turn(target,!!e.target.closest(".fold-piece,.fold-footer"));
  });
  menu.addEventListener("toggle",()=>{
    if(!menu.open)return;
    if(desk.getBoundingClientRect().top>innerHeight*.27||desk.getBoundingClientRect().top<0)position();
    const box=select(".fold-picker"),a=dateLinks[current];
    box.scrollTop+=a.getBoundingClientRect().top-box.getBoundingClientRect().top-box.clientHeight/2+a.clientHeight/2;
  });
  document.addEventListener("click",e=>{if(menu.open&&!menu.contains(e.target))menu.open=false;});

  // Leave vertical scrolling, pinch zoom and link activation to the browser.
  const paper=select("#fold-pages");
  let point=null;
  paper.addEventListener("pointerdown",e=>{
    if(e.pointerType!=="touch"||!e.isPrimary||e.target.closest("a,button")) {point=null;return;}
    point={id:e.pointerId,x:e.clientX,y:e.clientY,stamp:e.timeStamp};
  },{passive:true});
  paper.addEventListener("pointercancel",()=>{point=null;},{passive:true});
  paper.addEventListener("pointerup",e=>{
    const start=point;
    point=null;
    if(!start||e.pointerId!==start.id||e.timeStamp-start.stamp>850||getSelection()?.isCollapsed===false)return;
    const dx=e.clientX-start.x,dy=e.clientY-start.y;
    if(Math.abs(dx)>Math.max(60,Math.abs(dy)*2.2))turn(at(current+(dx<0?1:-1)));
  },{passive:true});

  root.classList.add("active");
  select(".fold-footer").hidden=false;
  read(true);
  addEventListener("hashchange",()=>read(true));
  addEventListener("popstate",()=>read(false));
  addEventListener("pageshow",e=>{if(e.persisted)read(false);});
  document.addEventListener("visibilitychange",()=>{if(!document.hidden)nearby();});
})();
