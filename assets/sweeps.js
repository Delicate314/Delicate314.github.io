
// Two measurement windows per article. Leave the original demos independent.
// One copy of each measured value lives in the article's Markdown table.
(() => {
  "use strict";
  for(const entry of document.querySelectorAll(".revised-sweep")) {
    const frame=entry.querySelector(".table-wrap")||entry;
    frame.tabIndex=0;
    frame.setAttribute("role","region");
    frame.setAttribute("aria-label",entry.dataset.label+"数据表，可横向滚动");
  }
  const repro=document.getElementById("pool-test");
  if (repro) {
    const reveal=()=>{ if (location.hash==="#pool-test") repro.open=true };
    reveal();
    window.addEventListener("hashchange",reveal);
  }
  // Include the code and all observations on paper, restoring the reader's choices.
  const panels=[...document.querySelectorAll(".sweep-source,#pool-test")];
  if (panels.length) {
    const temporarilyOpen=new Set();
    window.addEventListener("beforeprint",()=>{
      for (const panel of panels) if (!panel.open) {
        temporarilyOpen.add(panel);
        panel.open=true;
      }
    });
    window.addEventListener("afterprint",()=>{
      for (const panel of temporarilyOpen) panel.open=false;
      temporarilyOpen.clear();
    });
  }
  for (const root of document.querySelectorAll(".point-sweep")) {
    const controls=root.querySelector(".sweep-pick");
    if(!controls?.hidden)continue;  // Already wired on a repeated script load.
    const choices=[...controls.querySelectorAll("button[data-pick]")];
    const dots=[...root.querySelectorAll(".sweep-point")];
    const panels=root.querySelectorAll(".sweep-reading > [data-at]");
    const calculations=root.querySelectorAll(".sweep-work [data-work]");
    const show=value=>{
      if(!choices.some(b=>b.dataset.pick===value))return;
      for(const b of choices)b.setAttribute("aria-pressed",String(b.dataset.pick===value));
      for(const n of dots)n.classList.toggle("chosen",n.dataset.at===value);
      for(const row of panels)row.hidden=row.dataset.at!==value;
      for(const steps of calculations)steps.hidden=steps.dataset.work!==value;
    };
    choices.forEach((b,i)=>{
      b.addEventListener("click",()=>show(b.dataset.pick));
      b.addEventListener("keydown",e=>{
        if(e.altKey||e.ctrlKey||e.metaKey||e.shiftKey)return;
        const pos={ArrowLeft:i-1,ArrowRight:i+1,Home:0,End:choices.length-1}[e.key];
        if(!choices[pos])return;
        e.preventDefault();
        choices[pos].focus({preventScroll:true});
        show(choices[pos].dataset.pick);
      });
    });
    // The broad buttons also work where several plotted points almost coincide.
    root.querySelector(".sweep-grid").addEventListener("click",e=>{
      let best=18, picked;
      for(const dot of dots){
        const box=dot.getBoundingClientRect();
        const d=Math.hypot(e.clientX-box.left-box.width/2,e.clientY-box.top-box.height/2);
        if(d<best){best=d;picked=dot.dataset.at;}
      }
      if(picked)show(picked);
    });
    controls.hidden=false;
    if(typeof addExperimentLink==="function"){
      addExperimentLink(root,1,
        ([n])=>choices.some(b=>b.dataset.pick===String(n)),
        ([n])=>show(String(n)),
        ()=>[Number(choices.find(b=>b.getAttribute("aria-pressed")==="true")?.dataset.pick)]);
    }
    const pro=root.id.startsWith("pro-");
    const decode=root.id==="decode-window"||root.id==="pro-decode";
    const raw=root.querySelector(".sweep-source");
    const frame=raw.querySelector(".table-wrap");
    if(frame){
      frame.tabIndex=0;
      frame.setAttribute("role","region");
      frame.setAttribute("aria-label",(decode?"解码":"预填充")+"数据表，可横向滚动");
    }
    if(typeof URL.createObjectURL!=="function")continue;
    const save=raw.querySelector("button");
    const columns={
      "decode-window":"profile,requests,active_tps,log_gpu_tps,samples,wall_gpu_tps,output_tokens_each",
      "prefill-window":"profile,input_tokens_each,requests,single_ms,amortized_ms,uncached_input_tps",
      "pro-decode":"profile,concurrency,per_req_decode_tps_avg,agg_output_tps,wall_time_s,ttft_ms_avg,ttft_ms_p95,tpot_ms_avg",
      "pro-prefill":"profile,target_tokens,actual_prompt_tokens,ttft_ms,prefill_tps"
    }[root.id];
    if(!columns)continue;
    save.addEventListener("click",()=>{
      const table=raw.querySelector("table");
      const rows=[...table.tBodies[0].rows].map(r=>[...r.cells].map(c=>c.textContent.trim()).join(","));
      const a=document.createElement("a");
      a.download=(pro?"pro6000-":"b300-")+(decode?"decode":"prefill")+"-dca7b68.csv";
      a.href=URL.createObjectURL(new Blob([[columns,...rows,""].join("\r\n")],{type:"text/csv;charset=utf-8"}));
      a.click();
      setTimeout(()=>URL.revokeObjectURL(a.href),30000);
    });
    save.hidden=false;
  }
})();
