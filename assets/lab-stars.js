"use strict";
(window.articleLabs = window.articleLabs || []).push(["stars", function starsLab(root, {one, many, mark, bar, show}) {
  const q=s=>one(root,s), modes=many(root,"[data-drift]");
  const slider=q("#star-phase"), play=q("#star-play"), voice=q(".lab-voice");
  const reduce=matchMedia("(prefers-reduced-motion: reduce)");
  const speed=10, height=600, pitch=1080;
  let mode=1, position=1000, playFrom=0, started=0, handle=0;
  const limit=()=>mode===2 ? pitch : 1000;
  const fmt=n=>n.toLocaleString("en-US");
  const time=d=>d/speed+" s";
  function draw(){
    const edge=position===limit(), box=mode===0;
    const clear=box ? Math.min(height,position) : 0;
    const tail=pitch-position;
    const y=188-position+(position>188?pitch:0);
    const canMark=!box && edge && tail>0;
    q("#star-bounds").setAttribute("height",height-clear);
    // Wrap the tile origin itself at a full period to avoid renderer jitter.
    const offset=box?position:position%pitch;
    q("#star-translation").setAttribute("transform","translate(0 "+(-offset)+")");
    q("#missing-night").setAttribute("y",height-clear);
    q("#missing-night").setAttribute("height",clear);
    q("#star-offset").setAttribute("visibility",canMark?"visible":"hidden");
    q("#star-print-mode").textContent=modes[mode].textContent+" · ";
    q("#sky-at").textContent=edge?"本轮终点":position?"本轮途中":"本轮起点";
    q("#sky-clock").textContent=time(position);
    slider.max=limit();
    slider.value=position;
    slider.setAttribute("aria-valuetext","第 "+position/speed+" 秒，共 "+limit()/speed+" 秒");
    bar(slider);
    q("#star-count").textContent=position/speed+" / "+time(limit());
    root.dataset.mode=((box&&clear)||(edge&&tail))?"fallback":"certain";
    if(handle)return;
    one(play,"span").textContent=position&&!edge?"继续快放":"快放一轮";
    let lead, explanation;
    if(!position){
      lead="两边从同一颗星星开始。";
      explanation="图案高 1,080 px，窗口高 600 px。每秒向上走 10 px。";
    }else if(box){
      lead=clear===height?"整层都移出了窗口。":"下方空出了 "+clear+" px。";
      explanation="图层向上走了 "+fmt(position)+" px，窗口里还剩 "+(height-clear)+" px 有这层星空。斜线表示没有覆盖的区域。";
    }else if(edge&&tail){
      lead="金色星星还在虚线下方 "+tail+" px。";
      explanation="背景走了 "+fmt(position)+" px，窗口一直铺满。接回开头时，这颗星会突然向上跳 "+tail+" px。";
    }else if(edge){
      lead="两颗金色星星都在虚线上。";
      explanation="整个窗口都有星空。背景走满 1,080 px，跟下一轮的起点重合，只多用了 8 秒。";
    }else{
      lead="窗口一直铺满。背景向上走了 "+fmt(position)+" px。";
      explanation=y>=height?"金色星星暂时在窗口外。再走 "+fmt(tail)+" px，图案就能和起点重合。":
        "金色星星在虚线"+(y<188?"上":"下")+"方 "+Math.abs(y-188)+" px。当前这轮会在第 "+limit()/speed+" 秒结束。";
    }
    q("#stars-choice").textContent=lead;
    q("#stars-info").textContent=explanation;
  }
  function stop(){
    cancelAnimationFrame(handle);
    handle=0;
    root.dataset.playing="false";
    voice.setAttribute("aria-live","polite");
    one(play,"span").textContent="快放一轮";
  }
  function change(i,d){
    stop();
    mode=i;
    position=Math.min(d,limit());
    mark(modes,"drift",mode);
    draw();
  }
  function tick(now){
    position=Math.min(limit(),playFrom+Math.max(0,Math.floor((now-started)*.12)));
    if(position>=limit()){stop();draw();return;}
    draw();
    handle=requestAnimationFrame(tick);
  }
  play.onclick=()=>{
    if(handle){stop();draw();return;}
    playFrom=position===limit()?0:position;
    started=performance.now();
    root.dataset.playing="true";
    one(play,"span").textContent="暂停";
    voice.setAttribute("aria-live","off");
    q("#stars-choice").textContent="正在快放，左边的星空向上移动。";
    q("#stars-info").textContent="以 12 倍速度演示，停在本轮终点。拖动滑块可以随时停下来。";
    handle=requestAnimationFrame(tick);
    position=playFrom;
    draw();
  };
  const keepStill=()=>{
    const pref=document.documentElement.dataset.motion;
    play.hidden=pref ? pref==="off" : reduce.matches;
    if(play.hidden&&handle){ stop(); draw(); }
  };
  const pause=()=>{ if(handle){stop();draw();} };
  root.addEventListener("click",e=>{if(e.target.closest(".trial-copy,.trial-attach,.trial-pin"))pause();},true);
  addEventListener("beforeprint",pause);
  document.addEventListener("visibilitychange",()=>{ if(document.hidden)pause(); });
  addEventListener("pagehide",pause);
  if("IntersectionObserver" in window)new IntersectionObserver(([entry])=>{
    if(!entry.isIntersecting)pause();
  }).observe(root);
  new MutationObserver(keepStill).observe(document.documentElement,{attributes:true,attributeFilter:["data-motion"]});
  reduce.addEventListener("change",keepStill);
  modes.forEach(b=>{b.onclick=()=>{
    const next=+b.dataset.drift;
    change(next,position===limit()?(next===2?pitch:1000):position);
  };});
  many(root,"[data-instant]").forEach(b=>{b.onclick=()=>{
    change(mode,b.dataset.instant==="end"?limit():+b.dataset.instant*speed);
  };});
  slider.oninput=()=>change(mode,+slider.value);
  q(".lab-reset").onclick=()=>change(1,1000);
  show(root);
  keepStill();
  draw();
  if(typeof addExperimentLink==="function") addExperimentLink(root,2,
    ([m,d])=>m>=0 && m<=2 && d>=0 && d<=(m===2?pitch:1000),
    ([m,d])=>change(m,d),()=>[mode,position]);
}]);
