// Three snapshots of one img. Keep the order in the event handlers, not the
// order in which promises resolve. No network, persistent state or reporting.
(() => {
  "use strict";
  const lab=document.getElementById("handoff-demo");
  if(!lab || !("loading" in HTMLImageElement.prototype) ||
     !HTMLImageElement.prototype.decode || !window.URL?.createObjectURL)return;
  const find=sel=>lab.querySelector(sel);
  const frames=Array.from(lab.querySelectorAll(".take"));
  const source=find(".take-source"), run=find("#handoff-run"), reset=find("#handoff-reset");
  const short=find("#handoff-short"), pair=find(".take-pair");
  const latest=[null,null];
  const title=find(".take-result strong"), detail=find(".take-result span");
  if(frames.length!==3 || !run?.dataset.cat || !short || !reset)return;
  let blob;
  try {
    const bytes=Uint8Array.from(atob(run.dataset.cat),c=>c.charCodeAt(0));
    blob=new Blob([bytes],{type:"image/png"});
  } catch {return}
  const labels=frames.map(x=>x.querySelector(".take-title").lastChild.textContent);
  const recorded=frames.map((frame,i)=>({
    label:labels[i], ready:frame.dataset.ready==="true",
    width:Number(frame.querySelector(".take-width span").textContent)
  }));
  const description=[source.textContent,title.textContent,detail.textContent];

  function display(shots,[origin,headline,story]){
    for(const [i,frame] of frames.entries()){
      const s=shots[i];
      frame.querySelector(".take-title").lastChild.textContent=s?.label||labels[i];
      frame.dataset.ready=s?String(s.ready):"";
      frame.querySelector("b").textContent=s?String(s.ready):"—";
      frame.querySelector(".take-width span").textContent=s?String(s.width):"—";
    }
    source.textContent=origin;
    title.textContent=headline;
    detail.textContent=story;
  }
  function describe(rows){
    const [before,after,load]=rows;
    if(!load || load.label!==labels[2])return ["顺序和我这里不同","看上面三格的先后。小猫在改加载方式前就触发了 load。"];
    if(before.ready && before.width)return ["第一格就好了","图在改动前就已经就绪，开头的检查就能显示它。"];
    if(!after.ready)return ["第二格还在等","改完仍然是 false。收到 load 才换图，这一次旧分支也能走通。"];
    if(after.width)return ["第二格就变了","小猫在这两次读取之间就准备好了。只看第二格的 true 就报错，会把它误判成失败。"];
    return ["还得等宽度","读到 true 的时候还没有宽度。保留预览，继续留意 load 或 error 事件。"];
  }
  function compare(truncated,shots) {
    const end=shots.find(s=>s.label===labels[2]||s.label==="收到 error");
    if (!end) return;
    latest[Number(truncated)]=end;
    if (!latest.every(Boolean)) return;
    for (const [i,row] of pair.querySelectorAll("tbody tr").entries()) {
      const last=latest[i];
      row.cells[1].textContent=last.label===labels[2]?"load":"error";
      row.cells[2].textContent=String(last.ready);
      row.cells[3].textContent=last.width+" px";
    }
    pair.hidden=false;
  }

  let cancel=null, trials=0;
  function restore(){
    cancel?.();
    latest.fill(null);
    pair.hidden=true;
    display(recorded,description);
    if(document.activeElement===reset)run.focus({preventScroll:true});
    reset.disabled=true;
  }
  function start(truncated){
    if(cancel)return;
    const shots=[];
    const sample=new Image(), warm=new Image();
    // A new URL per run gives each click a fresh, local image identity.
    const url=URL.createObjectURL(truncated?blob.slice(0,8,"image/png"):blob);
    let active=true, limit;
    const read=label=>shots.push({label,ready:sample.complete,width:sample.naturalWidth});
    const finish=()=>{
      active=false;
      clearTimeout(limit);
      sample.onload=sample.onerror=null;
      sample.remove();
      URL.revokeObjectURL(url);
      for(const b of [run,short])b.removeAttribute("aria-disabled");
      lab.removeAttribute("aria-busy");
      cancel=null;
    };
    cancel=finish;
    lab.setAttribute("aria-busy","true");
    for(const b of [run,short])b.setAttribute("aria-disabled","true");
    reset.disabled=false;
    const who=(truncated?"8 字节":"小猫")+" · 本机第 "+(++trials)+" 次";
    const fault=()=>{
      if(!active)return;
      finish();
      display(shots,[who,"这次没有读完","缺的格子留空。可以再试，或回去看大图的复现记录。"]);
    };
    limit=setTimeout(fault,6000);
    sample.hidden=true;
    sample.alt="";
    sample.loading="lazy";
    const complete=()=>{
      if(!active||shots.length!==3)return;
      finish();
      compare(truncated,shots);
      const problem=shots.find(x=>x.label==="收到 error");
      if(problem){
        const story=truncated && problem.ready && !problem.width ?
          "收到 error 时，complete 也是 true。这里只给了 PNG 的文件头，宽度是 0。" :
          "这次触发了 error。看这一格里的 complete 和宽度，两个值要一起读。";
        display(shots,[who,"这一次确实没读出图",story]);
      } else {
        display(shots,[who,...describe(shots)]);
      }
    };
    sample.onload=()=>{read(labels[2]);complete()};
    sample.onerror=()=>{read("收到 error");complete()};
    sample.src=url;
    lab.append(sample);
    const promote=()=>{
      if(!active)return;
      read(labels[0]);
      sample.loading="eager";
      read(labels[1]);
      complete();
    };
    if(truncated){
      // Take the two snapshots before the broken PNG reports its real error.
      promote();
    } else {
      warm.src=url;
      warm.decode().then(promote).catch(fault);
    }
  }

  run.addEventListener("click",()=>start(false));
  short.addEventListener("click",()=>start(true));
  reset.addEventListener("click",restore);
  addEventListener("pagehide",()=>{if(cancel)restore()});
  find(".take-controls").hidden=false;
  find(".take-privacy").textContent="小猫已随页面载入。实验结果只在这里显示。";
})();
