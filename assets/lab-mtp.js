"use strict";
(window.articleLabs = window.articleLabs || []).push(["mtp", function mtpLab(root, {one, many, mark, show}) {
  const q = selector => one(root,selector);
  const runs = JSON.parse(root.dataset.runs);
  // The sample limits are questions for the reader, not measured service targets.
  const limits = {
    1:[30,32,35], 32:[225,250,275], 64:[400,415,450],
    96:[520,550,600], 128:[640,700,900], 256:[1000,1500,2000]
  };
  const caps = many(root,"[data-ceiling]");
  const modes = many(root,"[data-latency]");
  const loads = many(root,"[data-concurrency]");
  const rows = many(root,"[data-k]");
  const example = {c:256,stat:1,limit:0}, state = {...example};
  const rule = ms => ms>=1000 ? (ms/1000)+" 秒" : ms+" ms";
  const who = k => k ? "猜 "+k+" 个" : "关闭预测";
  const shortcuts=new Map();
  let resetLink;
  function update() {
    const {c,stat,limit} = state, cases=runs[c];
    const cap=limit===0?Infinity:limits[c][limit-1];
    const series=["","平均","P95","最长"][stat];
    const unit=c===1 ? "平均解码速度" : "整批吞吐";
    const samples=cases.map(([rate],k)=>({rate,k,time:cases[k][stat]}));
    const peak=Math.max(...samples.map(row=>row.rate));
    const allowed=samples.filter(item=>item.time<=cap).sort((a,b)=>b.rate-a.rate);
    const winner=allowed[0];
    shortcuts.forEach((button,n)=>button.setAttribute("aria-pressed",String(n===c)));
    mark(loads,"concurrency",c);
    mark(caps,"ceiling",limit);
    mark(modes,"latency",stat);
    modes.slice(1).forEach(button=>{button.disabled=c===1;});
    caps.slice(1).forEach((button,i)=>{button.textContent=rule(limits[c][i]);});
    q("#mtp-unit").textContent=c===1?"单请求 · 平均解码速度":c+" 并发 · 整批输出吞吐";
    q("#mtp-budget").textContent=series+(stat===2?" 等待":"等待")+(limit ? " ≤ "+rule(cap) : "不限");
    q("#mtp-metric").textContent=series+" ms";
    for (const {k,rate,time} of samples) {
      const row=rows[k];
      const best=winner?.k===k;
      row.dataset.pass=best?"first":time>cap?"over":"in";
      one(row,".wake i").style.width=(rate/peak*100)+"%";
      const gain=one(row,".mtp-delta");
      const change=100*(rate/cases[0][0]-1);
      gain.dataset.change=!k?"base":change>0?"up":"down";
      gain.textContent=k?(change<0?"−":"+")+Math.abs(change).toFixed(1)+"%":"基准";
      one(row,".mtp-rate").textContent=rate.toFixed(2);
      one(row,".mtp-time").textContent=time.toFixed(2);
      one(row,".mtp-state").textContent=best?"选中":time>cap?"超限":"可选";
    }
    const caption=q("#mtp-choice"), details=q("#mtp-info");
    root.dataset.mode=winner?"chosen":"fallback";
    if (!winner) {
      const quickest=samples.reduce((a,b)=>b.time<a.time?b:a);
      caption.textContent="6 组都超过了 "+rule(cap)+"。";
      details.textContent="最接近的是"+who(quickest.k)+"，首 Token 等待"+(stat===2?" P95 ":series)+"为 "+quickest.time.toFixed(2)+" ms。";
    } else {
      caption.textContent=allowed.length===1?"只剩 1 组可选，"+who(winner.k)+"。":
        allowed.length+" 组可选，"+who(winner.k)+"的"+unit+"最高。";
      details.textContent=winner.rate.toFixed(2)+" Token/s，首 Token "+series+(stat===2?" 等待 ":"等待 ")+winner.time.toFixed(2)+" ms。";
    }
    q("#mtp-foot").textContent=c===1 ?
      "变化按关闭预测时的平均解码速度计算。单请求只测了 3 条固定输入，这里只列平均等待。" :
      "以同一并发下关闭预测的吞吐为基准。飞机飞得越远，吞吐越高。";
  }
  loads.forEach(button=>{button.onclick=()=>{
    const next=Number(button.dataset.concurrency);
    if(next===state.c)return;
    state.c=next;state.limit=0;
    if(next===1)state.stat=1;
    update();
  };});
  caps.forEach(button=>{button.onclick=()=>{state.limit=Number(button.dataset.ceiling);update();};});
  modes.forEach(button=>{button.onclick=()=>{state.stat=Number(button.dataset.latency);update();};});
  q(".lab-reset").onclick=()=>{Object.assign(state,example);update();};
  // Encode a ceiling in ms, not its position in a list of presets.
  if (typeof addExperimentLink==="function") resetLink=addExperimentLink(root,3,
    ([c,stat,ms])=>Array.isArray(limits[c]) && stat>=1 && stat<=(c===1?1:3)
      && (!ms || limits[c].includes(ms)),
    ([c,stat,ms])=>{ Object.assign(state,{c,stat,limit:limits[c].indexOf(ms)+1}); },
    ()=>[state.c,state.stat,limits[state.c][state.limit-1] || 0],update);
  // Connect only this article's exact shorthand table. Other drafts can reuse the lab.
  const table=root.closest("#article-content")?.querySelector("table");
  const entries=Array.from(table?.tBodies[0]?.rows || []);
  if (table?.tHead?.rows[0]?.textContent.replace(/\s/g,"")==="并发关闭k=1k=2k=3" &&
      entries.length===loads.length && entries.every((entry,i)=>{
        const c=Number(loads[i].dataset.concurrency);
        const expected=[String(c),...runs[c].slice(0,4).map(([rate])=>rate.toFixed(2))];
        return entry.cells.length===expected.length && expected.every((value,j)=>entry.cells[j].textContent.trim()===value);
      })) {
    table.classList.add("mtp-summary");
    const note=table.createCaption();
    note.textContent="点并发数，比较这一行的 6 种设置";
    entries.forEach((entry,i)=>{
      const cell=entry.cells[0], n=Number(cell.textContent);
      const button=document.createElement("button");
      button.type="button";
      button.textContent=String(n);
      button.setAttribute("aria-controls",root.id);
      button.setAttribute("aria-label",n===1?"查看 1 个请求的 6 种设置":"查看 "+n+" 并发的 6 种设置");
      button.onclick=()=>{
        Object.assign(state,{c:n,stat:1,limit:0});
        resetLink?.();
        update();
        loads[i].focus({preventScroll:true});
        root.scrollIntoView({block:"start",behavior:"instant"});
      };
      cell.replaceChildren(button);
      shortcuts.set(n,button);
    });
  }
  show(root);
  const save=q(".mtp-save");
  if(typeof URL.createObjectURL==="function") {
    q(".trial-share")?.prepend(save);
    save.onclick=()=>{
      const lines=["concurrency,k,mean_decode_token_s,batch_output_token_s,ttft_mean_ms,ttft_p95_ms,ttft_max_ms"];
      for(const [c,rows] of Object.entries(runs)) {
        rows.forEach(([rate,...times],k)=>{
          const speed=rate.toFixed(2);
          lines.push([c,k,c==="1"?speed:"",c==="1"?"":speed,...times.map(t=>t==null?"":t.toFixed(2))].join(","));
        });
      }
      const a=document.createElement("a");
      a.download="mtp-36.csv";
      a.href=URL.createObjectURL(new Blob([lines.join("\r\n")+"\r\n"],{type:"text/csv;charset=utf-8"}));
      a.click();
      setTimeout(()=>URL.revokeObjectURL(a.href),30000);
    };
  } else save.hidden=true;
  update();
}]);
