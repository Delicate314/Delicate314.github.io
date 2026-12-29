(async()=>{
  "use strict";
  const root=document.getElementById("trace-demo");
  if(!root)return;
  if(window.siteRecovery)await window.siteRecovery;
  const get=s=>root.querySelector(s);
  const all=s=>Array.from(root.querySelectorAll(s));
  const data=JSON.parse(root.dataset.runs);
  const tabs=all("[data-metric]"), loads=all("[data-requests]");
  const channels=all(".trace-channel"), selects=all("select");
  const grid=get(".trace-grid"), paths=all(".trace-path");
  const details=get(".trace-data"), pair=get(".trace-pair"), original=get(".trace-original");
  const modes=all("[data-detail]"), header=get(".trace-units"), table=get(".trace-data table");
  const lines=Array.from(table.tBodies[0].rows);
  let mode="pair";
  const counts=loads.map(b=>Number(b.dataset.requests));
  const metrics=[
    ["总吞吐","Token/s",1],["整批用时","秒",3],["平均首字","毫秒",2],["首字 P95","毫秒",2]
  ];
  const fmt=(n,d)=>n.toLocaleString("en-US",{minimumFractionDigits:d,maximumFractionDigits:d});
  const sample=(run,c)=>data[run][3].find(r=>r[0]===c);
  const valid=([a,b,c,m])=>!!data[a]&&!!data[b]&&a!==b&&
      counts.includes(c)&&!!(sample(a,c)||sample(b,c))&&m>=0&&m<metrics.length;
  let runs=[4,8], c=64, m=0, maxLoad=128;
  function drawTrace(track,points,ceiling) {
    const pairs=points.map(row=>[row[0]*100/maxLoad,100-row[m+1]*100/ceiling]);
    track.querySelector("polyline").setAttribute("points",
      pairs.map(([x,y])=>x.toFixed(3)+","+y.toFixed(3)).join(" "));
    const dots=Array.from(track.querySelectorAll("i"));
    while(dots.length<pairs.length) {
      const dot=document.createElement("i");
      dots.push(dot);
      track.append(dot);
    }
    dots.forEach((dot,i)=>{
      dot.hidden=i>=pairs.length;
      if(dot.hidden)return;
      const [x,y]=pairs[i];
      dot.style.left=x+"%";dot.style.top=y+"%";
      dot.dataset.c=points[i][0];
      dot.classList.toggle("selected",points[i][0]===c);
    });
  }
  function readout(values) {
    const [a,b]=runs, [first,second]=values;
    const [label,unit,digits]=metrics[m];
    if(first==null||second==null) {
      const missing=first==null?a:b;
      return "A"+missing+" 只测到 64 并发，"+c+" 这一档没有数据。";
    }
    if(first===second)return "两组记录在这个精度下相同。";
    const [higher,lower]=first>second?[a,b]:[b,a];
    const ratio=Math.max(...values)/Math.min(...values);
    const prefix=c+" 个请求一起发，";
    if(m===0&&ratio>=1.05)return prefix+"A"+higher+" 的总吞吐是 A"+lower+" 的 "+fmt(ratio,2)+" 倍。";
    const delta=fmt(Math.abs(second-first),digits);
    if(m===0)return prefix+"A"+higher+" 比 A"+lower+" 每秒多输出 "+delta+" 个 Token。";
    if(m===1)return prefix+"A"+lower+" 比 A"+higher+" 早 "+delta+" 秒跑完。";
    if(m===2)return prefix+"A"+higher+" 平均要比 A"+lower+" 多等 "+delta+" "+unit+"才看到首字。";
    return prefix+"首字等待的 P95，A"+higher+" 比 A"+lower+" 多 "+delta+" "+unit+"。";
  }
  function renderDetails() {
    if(!details.open)return;
    const compare=mode==="pair", same=mode==="same";
    modes.forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.detail===mode)));
    pair.hidden=!compare;
    original.hidden=compare;
    if(compare) {
      get("#pair-count").textContent=c+" 个请求";
      const rows=all(".trace-pair [role=row]");
      rows.forEach((line,i)=>line.classList.toggle("current",i===m+1));
      runs.forEach((id,j)=>{
        const row=sample(id,c);
        rows[0].children[j+1].textContent="A"+id;
        metrics.forEach(([,unit,digits],i)=>{
          rows[i+1].children[j+1].textContent=row?fmt(row[i+1],digits):"未测";
        });
      });
      return;
    }
    let visible=0;
    for(const row of lines) {
      const id=Number(row.cells[0].textContent.trim().slice(1));
      const load=Number(row.cells[1].textContent);
      row.hidden=same && c!==load;
      if(row.hidden)continue;
      visible++;
      row.classList.toggle("on-a",id===runs[0]&&c===load);
      row.classList.toggle("on-b",id===runs[1]&&c===load);
    }
    const scope=same?c+" 个请求 · "+visible+" 组记录":"全部 "+visible+" 组记录";
    const note="点配置名可以回到曲线。选新配置时，替换橙色一组。";
    header.textContent=scope+"。"+note;
    table.setAttribute("aria-label","B300 单卡实验 · "+scope);
  }
  function update() {
    const sets=runs.map(id=>data[id]);
    const samples=sets.map(parts=>parts[3]);
    const [label,unit,digits]=metrics[m];
    const values=runs.map(r=>sample(r,c)?.[m+1]);
    const max=Math.max(...samples.flat().map(r=>r[m+1]));
    const base=10**Math.floor(Math.log10(max/4));
    const step=base*([1,1.5,2,2.5,3,4,5,6,8,10].find(v=>v*base*4>=max)||10);
    maxLoad=Math.max(...samples.map(rows=>rows[rows.length-1][0]));
    get("#trace-unit").textContent=label+" · "+unit;
    get("#trace-load").textContent=c+" 个请求";
    all(".trace-y span").forEach((el,i)=>{
      const y=(4-i)*step;
      el.textContent=y>=1000?+(y/1000).toFixed(2)+"k":+y.toFixed(3);
    });
    all(".trace-x span").forEach((el,i)=>{
      const n=i?i*maxLoad/4:1;
      el.textContent=n;
      el.style.left=(n*100/maxLoad)+"%";
      el.classList.toggle("is-c",n===c);
    });
    get(".trace-cursor").style.left=c*100/maxLoad+"%";
    tabs.forEach((b,i)=>b.setAttribute("aria-pressed",String(i===m)));
    loads.forEach((b,i)=>{
      b.setAttribute("aria-pressed",String(counts[i]===c));
      b.disabled=counts[i]>maxLoad;
    });
    channels.forEach((channel,i)=>{
      selects[i].value=runs[i];
      channel.querySelector(".trace-limit").textContent="图上限 "+sets[i][1]+" · 运行 "+sets[i][2];
      channel.querySelector("strong").textContent=values[i]==null?"未测":fmt(values[i],digits);
      drawTrace(paths[i],samples[i],4*step);
    });
    const sentence=readout(values);
    get("#trace-readout").textContent=sentence;
    get("#trace-values").textContent=c+" 个请求，"+label+"，"+runs.map((n,i)=>
      "A"+n+" "+(values[i]==null?"未测":fmt(values[i],digits)+" "+unit)).join("，")+"。";
    renderDetails();
  }
  function choose(n) {
    if(c===n||n>maxLoad)return;
    c=n;
    update();
    grid.dispatchEvent(new Event("input",{bubbles:true}));
  }
  tabs.forEach((b,i)=>b.addEventListener("click",()=>{m=i;update();}));
  loads.forEach((b,i)=>b.addEventListener("click",()=>choose(counts[i])));
  selects.forEach((el,i)=>{
    el.disabled=false;
    el.addEventListener("change",()=>{
      const value=Number(el.value);
      if(value===runs[1-i])runs[1-i]=runs[i];
      runs[i]=value;
      if(!runs.some(key=>sample(key,c)))c=64;
      update();
    });
  });
  const closest=e=>{
    const box=grid.getBoundingClientRect();
    const cursor=(e.clientX-box.left)*maxLoad/box.width;
    return counts.filter(v=>v<=maxLoad).reduce((a,b)=>Math.abs(b-cursor)<Math.abs(a-cursor)?b:a);
  };
  grid.addEventListener("click",e=>choose(closest(e)));
  // A drag selects measured points only. Vertical touch scroll stays native.
  let drag, start;
  grid.addEventListener("pointerdown",e=>{
    if(!e.isPrimary||e.button!==0)return;
    drag=e.pointerId; start=[e.clientX,e.clientY];
    grid.setPointerCapture(drag);
  });
  grid.addEventListener("pointermove",e=>{
    if(drag!==e.pointerId)return;
    if(start) {
      const dx=Math.abs(e.clientX-start[0]),dy=Math.abs(e.clientY-start[1]);
      if(dx<5||dx<dy)return;
      start=null;
    }
    choose(closest(e));
  });
  grid.addEventListener("lostpointercapture",()=>{drag=undefined;});
  if(typeof addExperimentLink==="function") addExperimentLink(root,4,valid,([a,b,n,index])=>{
    runs=[a,b]; c=n; m=index;
  },()=>[...runs,c,m],update);
  update();
  get(".trace-tabs").hidden=get(".trace-steps").hidden=false;
  root.classList.add("trace-ready");
  const showChart=()=>{
    tabs[m].focus({preventScroll:true});
    root.scrollIntoView({block:"start",behavior:"instant"});
  };
  const back=get(".trace-return");
  back.addEventListener("click",showChart);
  back.hidden=get(".trace-views").hidden=false;
  // Each shortcut reads a verified row, never an interpolated point.
  for (const row of lines) {
    const cell=row.cells[0], run=Number(cell.textContent.slice(1)), n=Number(row.cells[1].textContent);
    const btn=document.createElement("button");
    btn.className="trace-point";
    btn.type="button";
    btn.textContent=cell.textContent;
    btn.setAttribute("aria-label","在曲线中看 A"+run+"，"+n+" 个请求");
    btn.addEventListener("click",()=>{
      if(!runs.includes(run))runs[0]=run;
      c=n;
      update();
      showChart();
    });
    cell.replaceChildren(btn);
  }
  const units=["配置","并发","吞吐 · Token/s","用时 · 秒","平均首字 · 毫秒","首字 P95 · 毫秒"];
  units.forEach((name,i)=>{table.tHead.rows[0].cells[i].textContent=name;});
  // Retain the native table relationships when narrow screens display each
  // record as a grid and a browser no longer infers roles from the markup.
  table.setAttribute("role","table");
  for(const group of [table.tHead,...table.tBodies]) {
    group.setAttribute("role","rowgroup");
    for(const row of group.rows) {
      row.setAttribute("role","row");
      for(const cell of row.cells)cell.setAttribute("role",group===table.tHead?"columnheader":cell.cellIndex?"cell":"rowheader");
    }
  }
  for (const b of modes)b.addEventListener("click",()=>{
    if(mode===b.dataset.detail)return;
    mode=b.dataset.detail;
    renderDetails();
    const frame=get(".trace-original .table-wrap");
    if(frame)frame.scrollTop=0;
  });
  details.addEventListener("toggle",renderDetails);
  renderDetails();
  const tableFrame=get(".trace-data .table-wrap");
  if(tableFrame) {
    tableFrame.tabIndex=0;
    tableFrame.setAttribute("role","region");
    tableFrame.setAttribute("aria-label","实测数据表，可用方向键滚动");
  }
  const download=get(".trace-download");
  if(typeof URL.createObjectURL==="function") {
    download.hidden=false;
    download.addEventListener("click",()=>{
      const table=["run,moe_runner_backend,cuda_graph_max_bs_decode,max_running_requests,concurrency,sys_tps,wall_s,ttft_avg_ms,ttft_p95_ms"];
      for(const [id,[backend,limit,cap,rows]] of Object.entries(data))
        for(const [n,tps,wall,avg,p95] of rows)
          table.push(["A"+id,backend,limit,cap,n,tps.toFixed(1),wall.toFixed(3),avg.toFixed(2),p95.toFixed(2)].join(","));
      const a=document.createElement("a");
      a.download="b300-41.csv";
      a.href=URL.createObjectURL(new Blob([table.join("\r\n")+"\r\n"],{type:"text/csv;charset=utf-8"}));
      a.click();
      setTimeout(()=>URL.revokeObjectURL(a.href),30000);
    });
  }
})();
