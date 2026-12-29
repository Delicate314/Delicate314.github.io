// All durations are hundredths of a millisecond. At 100x slow motion one
// tick on the display corresponds to one millisecond on the browser clock.
(() => {
  "use strict";
  const box=document.getElementById("pulse-demo");
  if(!box||box.dataset.interactive)return;
  const $=s=>box.querySelector(s), clock=$("#pulse-timer"), head=$("#pulse-head");
  const play=$("#pulse-play"), caption=$("#pulse-play span"), arm=$("#pulse-arm");
  const index=$("#pulse-index"), slider=$("#pulse-length"), reset=$(".lab-reset");
  const late=box.querySelectorAll(".pulse-strip")[1], bars=[...late.querySelectorAll("i")];
  const meters=[...box.querySelectorAll(".pulse-strip")].map(e=>[...e.querySelectorAll("i")]);
  const tags=box.querySelectorAll(".pulse-current"), active=[-1,-1];
  let bounds;
  const speak=$("#pulse-announce");
  const reduced=matchMedia("(prefers-reduced-motion: reduce)");
  const stepMode=()=>reduced.matches||document.documentElement.dataset.motion==="off";
  const ms=value=>(value/100).toFixed(2);
  const valid=([i,d])=>Number.isInteger(i)&&i>=1&&i<=10&&Number.isInteger(d)&&d>=501&&d<=3201&&(d-501)%9===0;
  let state=[6,1401], elapsed=0, start=0, handle=0;
  function paint(t) {
    elapsed=Math.min(5010,Math.max(0,Math.round(t)));
    head.style.left=elapsed/50.1+"%";
    head.hidden=!elapsed;
    arm.setAttribute("transform","rotate("+(-23*Math.cos(Math.PI*elapsed/501)).toFixed(3)+" 45 69)");
    clock.textContent=ms(elapsed);
    // Locate the interval the playhead is crossing. The two lanes share time,
    // not a step counter. Avoid DOM writes on frames within the same interval.
    for(let k=0;k<2;k++){
      const step=elapsed>0&&elapsed<5010 ? (k?bounds.findIndex(end=>elapsed<end):Math.floor(elapsed/501)) : -1;
      if(active[k]===step)continue;
      if(active[k]>=0)meters[k][active[k]].removeAttribute("data-live");
      if(step>=0)meters[k][step].setAttribute("data-live","");
      tags[k].textContent=step<0?"":" · "+(step+1)+"/10";
      active[k]=step;
    }
  }
  function name() {
    play.toggleAttribute("data-playing",Boolean(handle));
    caption.textContent=stepMode() ? (elapsed>=5010?"回到起点":"前进一拍")
        : handle?"暂停":elapsed>=5010?"再看一遍":elapsed?"继续慢放":"慢放 100 倍";
  }
  function freeze() {
    if(handle)cancelAnimationFrame(handle);
    handle=0;
    name();
  }
  function announce() {
    const [i,d]=state;
    const remaining=(5010-d)/9;
    let end=0,done=0;
    for(let j=1;j<=10;j++){
      end+=i===j?d:remaining;
      if(end<=elapsed)done++;
    }
    speak.textContent=elapsed===5010?"两遍都在 50.10 毫秒走完。":
      "已经过 "+ms(elapsed)+" 毫秒。第一遍走完 "+Math.floor(elapsed/501)+" 步，第二遍走完 "+done+" 步。";
  }
  function frame(now) {
    paint(now-start);
    if(elapsed>=5010){freeze();announce();return}
    handle=requestAnimationFrame(frame);
  }
  function run() {
    if(handle){freeze();announce();return}
    if(stepMode()){
      paint(elapsed>=5010?0:501*(Math.floor(elapsed/501)+1));
      announce();name();return;
    }
    if(elapsed>=5010)paint(0);
    start=performance.now()-elapsed;
    handle=requestAnimationFrame(frame);
    name();
  }
  function render() {
    paint(0);freeze();
    const [i,d]=state, other=(5010-d)/9, uniform=d===501;
    index.value=String(i);slider.value=String(d);
    slider.style.setProperty("--amount",100*(d-501)/2700+"%");
    slider.setAttribute("aria-valuetext",ms(d)+" 毫秒");
    $("#pulse-value").textContent=ms(d)+" 毫秒";
    $("#pulse-max").textContent=ms(d)+" ms";
    $("#pulse-lead").textContent=uniform?"每步 5.01 ms":"第 "+i+" 步用了 "+ms(d)+" ms";
    const desc=uniform?"十步一样长，每步 5.01 毫秒。":"第 "+i+" 步用了 "+ms(d)+" 毫秒，另外九步各用 "+ms(other)+" 毫秒。";
    late.setAttribute("aria-label","第二遍，"+desc);
    let end=0;
    bounds=bars.map((bar,j)=>{
      bar.style.setProperty("--span",i===j+1?d:other);
      bar.toggleAttribute("data-long",!uniform&&i===j+1);
      end+=i===j+1?d:other;
      return end;
    });
    box.toggleAttribute("data-narrow",other<351);
    speak.textContent="";
    $("#pulse-note").textContent=uniform?"两遍完全一样。把滑块往右推，给其中一步多留点时间。":
      "另外九步各用 "+ms(other)+" ms，省下的 "+ms(d-501)+" ms 都给了第 "+i+" 步。";
  }
  function adjust(){state=[Number(index.value),Number(slider.value)];render()}
  index.addEventListener("change",adjust);
  slider.addEventListener("input",adjust);
  reset.addEventListener("click",()=>{state=[6,1401];render()});
  play.addEventListener("click",run);
  document.addEventListener("visibilitychange",()=>{if(document.hidden)freeze()});
  window.addEventListener("pagehide",freeze);
  if("IntersectionObserver" in window) {
    new IntersectionObserver(([e])=>{if(!e.isIntersecting)freeze()}).observe(box);
  }
  const changed=()=>{paint(0);freeze();speak.textContent=""};
  reduced.addEventListener?.("change",changed);
  new MutationObserver(changed).observe(document.documentElement,{attributeFilter:["data-motion"]});
  if(typeof addExperimentLink==="function"){
    addExperimentLink(box,2,valid,values=>{state=values},()=>state.slice(),render);
  }
  render();
  play.hidden=reset.hidden=$(".pulse-controls").hidden=false;
  box.dataset.interactive="yes";

  // A plain table remains available even without JavaScript.
  const source=document.querySelector(".pulse-source");
  if(!source)return;
  const table=source.querySelector("table");
  const panel=table.closest(".table-wrap")||source.querySelector(".pulse-pan");
  panel.tabIndex=0;
  panel.setAttribute("role","region");
  panel.setAttribute("aria-label","B300 解码记录，可横向滚动");
  const values=[...table.rows].slice(1).map(row=>[...row.cells].map(c=>c.textContent.trim()));
  const views=source.querySelector(".pulse-columns");
  const choose=key=>{
    source.dataset.cols=key;
    for(const b of views.querySelectorAll("button"))b.setAttribute("aria-pressed",String(b.dataset.cols===key));
    panel.scrollLeft=0;
  };
  for(const b of views.querySelectorAll("button"))b.addEventListener("click",()=>choose(b.dataset.cols));
  choose("duration");
  views.hidden=false;
  const save=source.querySelector(".pulse-csv");
  if(values.length&&values.every(r=>r.length===8&&/^(A9|O8b)$/.test(r[0])&&
       r.slice(1).every(s=>/^\d+(?:\.\d+)?$/.test(s)))&&typeof URL.createObjectURL==="function"){
    const head="profile,requests,srv_samples,decode_avg_sps,decode_step_ms,decode_max_step_ms,measured_accept_len,wall_s";
    const csv=[head,...values.map(row=>row.join(","))].join("\r\n")+"\r\n";
    save.hidden=false;
    save.addEventListener("click",()=>{
      const url=URL.createObjectURL(new Blob([csv],{type:"text/csv;charset=utf-8"}));
      const link=document.createElement("a");
      link.download="b300-decode-steps.csv";link.href=url;source.append(link);
      link.click();link.remove();
      setTimeout(()=>URL.revokeObjectURL(url),30000);
    });
  }
  // A search can land on a column hidden by the compact table. Select the
  // matching pair before scrolling, including a second visit to the same cell.
  function reveal(){
    source.querySelector("[data-hit]")?.removeAttribute("data-hit");
    if(location.hash==="#pulse-data"){source.open=true;return}
    const cell=document.getElementById(location.hash.slice(1));
    if(!cell?.matches("td[data-metric]")||!source.contains(cell))return;
    source.open=true;
    const col=cell.cellIndex;
    choose(col<4?"speed":col<6?"duration":"batch");
    cell.parentElement.setAttribute("data-hit","");
    cell.scrollIntoView({block:"center",inline:"nearest",behavior:"instant"});
  }
  reveal();
  window.addEventListener("hashchange",reveal);
  source.addEventListener("stepfocus",reveal);
  let temporary=false;
  window.addEventListener("beforeprint",()=>{
    freeze();
    if(!source.open){temporary=true;source.open=true}
  });
  window.addEventListener("afterprint",()=>{
    if(temporary)source.open=false;
    temporary=false;
  });
})();
