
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
  // A toy likelihood calculation, deliberately separate from the replay log.
  const toy=document.getElementById("ppl-demo");
  if (toy) {
    const el=id=>toy.querySelector("#ppl-"+id);
    const x=el("first"),y=el("last"),presets=toy.querySelectorAll("[data-ppl]");
    const read=()=>[Number(x.value),Number(y.value)];
    const valid=pair=>pair.every(t=>Number.isInteger(t)&&t>=1&&t<=100);
    const decimal=p=>(p/100).toFixed(2);
    const draw=()=>{
      const [a,b]=read(),pa=a+"%",pb=b+"%";
      const pair=decimal(a)+" × "+decimal(a);
      el("original").textContent=el("prev").textContent=pa;
      el("next").textContent=pb;
      x.setAttribute("aria-valuetext",pa);y.setAttribute("aria-valuetext",pb);
      for(const range of [x,y])range.style.setProperty("--played",(Number(range.value)-1)*100/99+"%");
      el("two").textContent="1 ÷ √("+pair+")";
      el("three").textContent="1 ÷ ∛("+pair+" × "+decimal(b)+")";
      el("start").textContent=(100/a).toFixed(6);
      el("end").textContent=(100/Math.cbrt(a*a*b)).toFixed(6);
      const same=a===b,down=b>a;
      toy.dataset.direction=same?"flat":down?"down":"up";
      el("result").textContent=same?"没变":down?"降了":"升了";
      el("reason").textContent=same?"三步都是 "+pa+"。写两个还是三个，PPL 都一样。":
        "第三步给了 "+pb+"，"+(down?"高于":"低于")+"前两步的 "+pa+"。"+(down?"多写一个，PPL 反而更低。":"这一步把 PPL 拉高了。");
      for(const btn of presets){
        const v=btn.dataset.ppl;
        btn.setAttribute("aria-pressed",String(same?v==="same":b===Number(v)));
      }
    };
    const set=([a,b])=>{x.value=a;y.value=b;draw()};
    for(const input of [x,y])input.addEventListener("input",draw);
    for(const btn of presets)btn.addEventListener("click",()=>{
      const [a]=read();set([a,btn.dataset.ppl==="same"?a:Number(btn.dataset.ppl)]);
    });
    draw();toy.querySelector(".ppl-knobs").hidden=false;
    if(typeof addExperimentLink==="function")addExperimentLink(toy,2,valid,set,read);
  }

  const repro=document.getElementById("pool-test");
  if (repro) {
    const reveal=()=>{ if (location.hash==="#pool-test") repro.open=true };
    reveal();
    window.addEventListener("hashchange",reveal);
  }
  // Include the code and all observations on paper, restoring the reader's choices.
  const panels=[...document.querySelectorAll(".sweep-source,#pool-test,.rp-more")];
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

  // Filter the original per-configuration measurements, not the rounded
  // seconds in the compact comparison. Times and rates use integer hundredths.
  function requestLimits(root, panels, dots, pick, current){
    const box=root.querySelector(".pro-filter");
    if(!box)return;
    const rows=root.querySelector(".sweep-source table")?.tBodies[0]?.rows;
    if(!rows?.length)return;
    const byN=new Map(), displays=new Map();
    const hundredths=s=>Math.round(Number(s)*100);
    const fmt=n=>(n/100).toFixed(2);
    const show=n=>n?String(n/100):"";
    const $=s=>box.querySelector(s);
    for(const row of rows){
      const [name,n,rate,total,,avg,first]=[...row.cells].map(c=>c.textContent.trim());
      if(!byN.has(n))byN.set(n,[]);
      byN.get(n).push({name,rate:hundredths(rate),total:hundredths(total),avg,first:hundredths(first)});
    }
    for(const node of panels){
      const data=byN.get(node.dataset.at), table=node.querySelector("table"),
            caption=node.querySelector(":scope > span");
      if(!data||!caption||table?.rows.length!==6||data.map(r=>r.name).join(" ")!==node.dataset.keys)return;
      const columns=data.map((r,i)=>{
        const col=[...table.rows].map(row=>row.cells[i+1]);
        const mark=dots.find(d=>d.dataset.at===node.dataset.at&&d.classList.contains(r.name));
        return {r,col,mark,avg:col[3].textContent,p95:col[4].textContent};
      });
      displays.set(node.dataset.at,{columns,caption,original:caption.textContent});
    }
    const button=$("#pro-filter-open"),form=$("#pro-filter-form");
    const maxFirst=$("#pro-first"),minRate=$("#pro-rate"),error=$("#pro-error");
    const answer=$(".pro-answer"),outcome=$("#pro-outcome"),why=$("#pro-why"),options=$(".pro-options");
    const parse=(input,high)=>{
      const value=input.value.normalize("NFKC").trim();
      if(!value)return 0;
      if(!/^(?:(?:\d+|\d{1,3},\d{3})(?:\.\d{0,2})?|\.\d{1,2})$/.test(value))return NaN;
      const units=hundredths(value.replace(",",""));
      return units>0&&units<=high?units:NaN;
    };
    const pair=()=>[parse(maxFirst,2000000),parse(minRate,30000)];
    const expand=open=>{
      button.setAttribute("aria-expanded",String(open));
      form.hidden=!open;
    };
    const valid=([n,f,r])=>byN.has(String(n))&&(f===undefined&&r===undefined||
      f>=0&&f<=2000000&&r>=0&&r<=30000&&(f>0||r>0));
    const capture=()=>{
      const [f,r]=pair(),n=Number(current());
      return f===0&&r===0?[n]:[n,f,r];
    };
    const set=([n,f=0,r=0])=>{
      maxFirst.value=show(f);minRate.value=show(r);
      expand(Boolean(f||r));pick(String(n));
    };
    let previous=null;
    function clearReading(){
      if(!previous)return;
      for(const {col,avg,p95,mark} of previous.columns){
        for(const cell of col)cell.removeAttribute("data-eval");
        mark?.removeAttribute("data-eval");
        col[3].textContent=avg;col[4].textContent=p95;
      }
      previous.caption.textContent=previous.original;
      previous=null;
    }
    function draw(){
      const n=current(), [f,r]=pair();
      const invalid=Number.isNaN(f)||Number.isNaN(r);
      const active=!invalid&&Boolean(f||r);
      root.querySelector(".sweep-reading").setAttribute("aria-live",active?"off":"polite");
      $("#pro-clear").hidden=!invalid&&!active;
      clearReading();
      for(const b of box.querySelectorAll("[data-limits]"))
        b.setAttribute("aria-pressed",String(b.dataset.limits===[n,f,r].join(".")));
      maxFirst.setAttribute("aria-invalid",String(Number.isNaN(f)));
      minRate.setAttribute("aria-invalid",String(Number.isNaN(r)));
      error.hidden=!invalid;
      error.textContent=invalid?"请填正数，最多两位小数。首段上限不超过 20,000 ms，解码下限不超过 300 Token/s。":"";
      answer.hidden=!active;
      options.hidden=true;options.replaceChildren();
      button.querySelector("span").textContent=active||invalid?"调整筛选条件":"第一段要等多久？试试限个时";
      if(!active)return;
      previous=displays.get(n);
      const data=byN.get(n);
      const passFirst=v=>!f||v.first<=f, passRate=v=>v.rate>=r;
      const ok=data.filter(v=>passFirst(v)&&passRate(v)).sort((a,b)=>b.total-a.total);
      const winners=ok.filter(v=>v.total===ok[0].total);
      for(const {col,r:item,mark} of previous.columns){
        col[3].textContent=item.avg;col[4].textContent=fmt(item.first);
        const grade=winners.includes(item)?"top":ok.includes(item)?"pass":"miss";
        col[0].dataset.eval=grade;
        if(mark)mark.dataset.eval=grade;
        if(grade==="top")col[1].dataset.eval="top";
        if(!passFirst(item))col[4].dataset.eval="over";
        if(!passRate(item))col[2].dataset.eval="over";
      }
      previous.caption.textContent=(n==="1"?"三条依次发。":"")+
        "前两行用 Token/s，首段时间用毫秒，整批用时用秒。"+(ok.length<data.length?"下划线标出未达标的数值。":"")+
        (data.length<3?"这一档只测了 "+data.map(v=>v.name).join("、")+"。":"");
      const limit=[f?"首段 P95 ≤ "+show(f)+" ms":"",r?"单条 ≥ "+show(r)+" Token/s":""].filter(Boolean);
      const target=limit.join("，");
      const names=winners.map(v=>v.name).join("、");
      outcome.textContent=ok.length===0?(data.length===1?"这档只测了一组，没达到要求":"这 "+data.length+" 组都没达到要求"):
        data.length===1?names+" 符合，这档只测了这一组":
        ok.length===1?"只有 "+names+" 符合":
        ok.length+" 组符合，"+names+(winners.length>1?" 的吞吐并列最高":" 的吞吐最高");
      let explanation=target+"。";
      if(ok.length){
        explanation+="整批吞吐 "+fmt(ok[0].total)+" Token/s。";
        if(n==="64"&&f===45000&&!r)
          explanation+="exp10b 的单条速度和整批吞吐都更高，但它的首段 P95 是 "+fmt(data.find(v=>v.name==="exp10b").first)+" ms。";
      }else{
        // Each suggestion changes one bound only to the nearest observed value.
        const add=(label,a,b)=>{
          const c=document.createElement("button");c.type="button";
          c.textContent=label;
          c.addEventListener("click",()=>{
            set([Number(n),a,b]);(a===f?minRate:maxFirst).focus({preventScroll:true});
          });
          options.append(c);
        };
        const times=data.filter(passRate).map(v=>v.first),rates=data.filter(passFirst).map(v=>v.rate);
        if(times.length){
          const best=Math.min(...times);
          add("首段放宽到 "+fmt(best)+" ms",best,r);
        }
        if(rates.length){
          const best=Math.max(...rates);
          add("单条降到 "+fmt(best)+" Token/s",f,best);
        }
        options.hidden=!options.childElementCount;
        explanation+=options.hidden?"只改一项还不够。":n==="256"&&f===170000&&r===3500?
          "exp10b 的首段 P95 超了 "+fmt(Math.min(...times)-f)+" ms，exp10d 每秒差 "+fmt(r-Math.max(...rates))+" 个 Token。":"试着只放宽一项。";
      }
      why.textContent=explanation;
      if(form.hidden){
        if(!ok.length&&!options.hidden)why.textContent=target+"。展开筛选，可以只改一项再试。";
        options.hidden=true;
      }
    }
    button.addEventListener("click",()=>{
      if(!error.hidden){(Number.isNaN(pair()[0])?maxFirst:minRate).focus();return}
      expand(form.hidden);draw();
    });
    for(const b of box.querySelectorAll("[data-limits]"))
      b.addEventListener("click",()=>set(b.dataset.limits.split(".").map(Number)));
    for(const field of [maxFirst,minRate]){
      field.addEventListener("input",draw);
      field.addEventListener("keydown",e=>{if(!e.isComposing&&e.key==="Enter"&&error.hidden)field.blur()});
    }
    $("#pro-clear").addEventListener("click",()=>{
      maxFirst.value=minRate.value="";draw();button.focus({preventScroll:true});
    });
    box.hidden=false;
    return {draw,set,valid,capture};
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
      limits?.draw();
    };
    const current=()=>choices.find(b=>b.getAttribute("aria-pressed")==="true")?.dataset.pick;
    const limits=requestLimits(root,panels,dots,show,current);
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
      if(limits)addExperimentLink(root,[1,3],limits.valid,limits.set,limits.capture);
      else addExperimentLink(root,1,
        ([n])=>choices.some(b=>b.dataset.pick===String(n)),
        ([n])=>show(String(n)),()=>[Number(current())]);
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
