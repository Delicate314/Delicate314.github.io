(() => {
  "use strict";
  const root=document.getElementById("meters-demo");
  if(!root)return;
  const get=s=>root.querySelector(s), all=s=>Array.from(root.querySelectorAll(s));
  const rows=JSON.parse(root.dataset.meterRows), tabs=all(".lab-pills");
  const reset=get(".lab-reset"), estimate=get(".meters-infer"), save=get(".meters-file");
  const refs=all(".meters-foot a"), urls=refs.map(el=>el.href.split("#")[0]);
  const fmt=(n,k=0)=>n.toLocaleString("en-US",{minimumFractionDigits:k,maximumFractionDigits:k});
  const pct=n=>n.toFixed(2)+"%";
  const limits=[[2250,6750],[1727.3,5186.7]];
  let state=[0,0,0,0];
  const valid=([i,p,e,w])=>i>=0&&i<rows.length&&[p,e,w].every(x=>x===0||x===1)&&(!w||rows[i][2]!==null);
  function calculate(i,p,e,w){
    const [,n,step,points]=rows[i], [rate,acc]=points[p], [bf,fp]=limits[e];
    const dt=w||step===null?n*1000*acc/rate:step;
    const positions=n*8000/dt;
    // Seconds per second, in percent. Work is in GFLOP, ceilings are in TFLOP/s.
    const work=4.6335/bf+(32.2123*2*8/256)/fp;
    return {rate,acc,dt,positions,out:rate*work/10,run:positions*(work+1.7971/bf)/10};
  }
  function show(group,value,label){
    const d=get(group);
    d.querySelector("b").textContent=pct(value);
    d.querySelector("small").textContent=label;
    d.querySelector(".meters-hand").style.transform="rotate("+(value*9.2-115).toFixed(4)+"deg)";
  }
  function paint(){
    const [i,p,e,w]=state;
    const [name,n,given,,line,record]=rows[i];
    const x=calculate(i,p,e,w), other=calculate(i,1-p,e,w);
    const inferred=given===null;
    const mode=p?"服务端峰值":"整批", target=p?"整批":"峰值";
    for(const [k,tab] of tabs.entries()){
      Array.from(tab.children).forEach((b,j)=>b.setAttribute("aria-pressed",String(state[k]===j)));
    }
    estimate.disabled=inferred;
    estimate.lastChild.textContent=inferred?"自动反推":"留空步时";
    estimate.setAttribute("aria-checked",String(Boolean(w||inferred)));
    get("#meters-reading").textContent=name+" · "+n+" 并发 · "+mode+(w?" · 试算":"");
    show(".meters-out",x.out,fmt(x.rate,1)+" Token/s");
    show(".meters-run",x.run,fmt(x.positions)+" 位置/s");
    const ms=fmt(x.dt,2)+" 毫秒";
    get("#meters-method").textContent=w||inferred?
      (w?"试算步时":"原表反推步时")+" · "+n+" × "+x.acc.toFixed(2)+" ÷ "+fmt(x.rate,1)+" × 1000 ≈ "+ms:
      "原表给定 · "+n+" × 8 个位置 ÷ "+ms;
    const left="换到"+target+"，左针从 "+pct(x.out)+" 走到 "+pct(other.out);
    const right=x.run===other.run?"停在 "+pct(x.run):"从 "+pct(x.run)+" 走到 "+pct(other.run);
    get("#meters-compare").textContent=left+"，右针"+right+"。";
    get(".meters-limits").textContent=(e?"经验":"规格")+" · BF16 / NVFP4 · "+limits[e].map(x=>fmt(x,e)).join(" / ")+" TFLOP/s";
    refs[0].href=urls[0]+"#L"+(line+p);
    const first=record+23*p;
    refs[1].href=urls[1]+"#L"+first+"-L"+(first+21);
    root.dataset.mode=w?"inferred":inferred?"source-inferred":"source";
  }
  tabs.forEach((tab,k)=>Array.from(tab.children).forEach((b,j)=>b.addEventListener("click",()=>{
    state[k]=j;
    if(rows[state[0]][2]===null)state[3]=0;
    paint();
  })));
  estimate.addEventListener("click",()=>{
    if(!estimate.disabled){state[3]=1-state[3];paint()}
  });
  reset.addEventListener("click",()=>{state=[0,0,0,0];paint()});
  save.addEventListener("click",()=>{
    const lines=["version,concurrency,throughput_window,output_tok_s,acc_len,step_origin,step_ms,positions_s,output_mfu_spec_pct,exec_mfu_spec_pct,output_mfu_emp_pct,exec_mfu_emp_pct,source_input,source_result"];
    rows.forEach(([name,n,step,,line,record],i)=>{
      for(const p of [0,1]){
        const x=calculate(i,p,0,0), emp=calculate(i,p,1,0), first=record+23*p;
        lines.push([name,n,p?"server_peak":"wall",x.rate.toFixed(1),x.acc.toFixed(2),
          step===null?"derived":"given",x.dt.toFixed(8),x.positions.toFixed(4),
          ...[x.out,x.run,emp.out,emp.run].map(n=>n.toFixed(2)),
          urls[0]+"#L"+(line+p),urls[1]+"#L"+first+"-L"+(first+21)].join(","));
      }
    });
    const file=new Blob([lines.join("\r\n")+"\r\n"],{type:"text/csv;charset=utf-8"});
    const url=URL.createObjectURL(file), link=document.createElement("a");
    link.href=url;link.download="b300-mfu-6.csv";
    document.body.append(link);link.click();link.remove();
    setTimeout(()=>URL.revokeObjectURL(url),45000);
  });
  if(typeof addExperimentLink==="function")addExperimentLink(root,4,valid,
    v=>{state=v.slice()},()=>state.slice(),paint);
  paint();
  for(const el of [get(".meters-picks"),get(".meters-extra"),reset,save])el.hidden=false;
  root.dataset.interactive="yes";
})();

/* Compare estimates on the same 14,503-token input. The values in the
   exported sheet use the three original configurations, never the what-if. */
(() => {
  "use strict";
  const root=document.getElementById("traffic-demo");
  if(!root)return;
  const el=s=>root.querySelector(s), all=s=>Array.from(root.querySelectorAll(s));
  const data=JSON.parse(root.dataset.volumes);
  const modes=all(".lab-pills button"), lock=el("#traffic-hold"), list=all(".traffic-lines li");
  const result=(bytes,ms)=>bytes*100/(ms*8000000000);
  const gb=bytes=>(bytes/1e9).toFixed(2)+" GB";
  const valid=([a,b])=>a>=0&&a<=2&&(b===0||b===1);
  let state=[2,0];
  function draw(){
    const [a,b]=state;
    modes.forEach((m,i)=>m.setAttribute("aria-pressed",String(a===i)));
    lock.checked=!!b;
    const label=modes[a].textContent;
    el("#traffic-state").textContent=label+(b?" · 固定 A9 试算":" · 原表");
    root.dataset.locked=String(!!b);
    const rows=data.map((row,i)=>{
      const bytes=(b?data[0]:row)[3+a], ms=row[1], pct=result(bytes,ms);
      const amount=gb(bytes),value=pct.toFixed(2)+"%", li=list[i];
      li.querySelector(".traffic-bar i").style.width=(10*pct).toFixed(4)+"%";
      li.querySelector(".traffic-stat b").textContent=value;
      li.querySelector(".traffic-stat span").textContent=amount;
      return {amount,value,ms};
    });
    const [first,,last]=rows;
    el("#traffic-calc").textContent="O8 · "+last.amount+" ÷ "+last.ms+" ms ÷ 8 GB/ms ≈ "+last.value;
    const why=!a
      ? (b?"开关没动数字。只算一遍时，三行的搬运量原本就相同。":"每行只算一遍权重和相应状态读写。搬运量相同，耗时越短，估算的 MBU 越高。")
      : b ? "让三行都搬 "+first.amount+"。只换用时，O8 从表里的 "+result(data[2][3+a],last.ms).toFixed(2)+"% 变成 "+last.value+"。"
      : a===1?"按分块次数算权重和状态读写。A9 算两块，O3b 和 O8 各算一块。"
      :"三行各加约 50.18 GB 的激活读写。O8 比 A9 少搬约 21.80 GB。";
    el("#traffic-why").textContent=why;
  }
  modes.forEach((m,i)=>m.addEventListener("click",()=>{state[0]=i;draw()}));
  lock.addEventListener("change",()=>{state[1]=Number(lock.checked);draw()});
  el(".lab-reset").addEventListener("click",()=>{state=[2,0];draw()});
  if(typeof addExperimentLink==="function")addExperimentLink(root,2,valid,v=>{state=v.slice()},()=>state.slice(),draw);
  draw();
  el(".traffic-controls").hidden=false;
  el(".lab-reset").hidden=false;
  root.dataset.interactive="yes";
  const button=el("#traffic-file");
  button.addEventListener("click",()=>{
    const [formula,table]=all(".meters-foot a").map(a=>a.href.split("#")[0]);
    const lines=["run,prompt_tokens,chunks,pure_ms,cap_GB_s,once_bytes,chunks_bytes,effective_bytes,once_pct,chunks_pct,effective_pct,parameters,results"];
    for(const [i,[name,ms,n,...volumes]] of data.entries()){
      const k=810+i*23;
      lines.push([name,14503,n,ms,8000,...volumes,...volumes.map(z=>result(z,ms).toFixed(2)),
        formula+"#L"+(317+i),table+"#L"+k+"-L"+(k+22)].join(","));
    }
    const url=URL.createObjectURL(new Blob([lines.join("\r\n")+"\r\n"],{type:"text/csv;charset=utf-8"}));
    const file=document.createElement("a");
    file.href=url;file.download="b300-prefill-mbu.csv";document.body.append(file);file.click();file.remove();
    setTimeout(()=>URL.revokeObjectURL(url),45000);
  });
  button.hidden=false;
  const details=document.getElementById("traffic-clocks");
  if(!details)return;
  const follow=()=>{if(location.hash==="#traffic-clocks")details.open=true};
  addEventListener("hashchange",follow);follow();
  addEventListener("click",e=>{if(!e.defaultPrevented&&e.target.closest?.('a[href]')?.href===location.href)follow()});
  let temporary=false;
  addEventListener("beforeprint",()=>{if(!details.open){details.open=true;temporary=true}});
  addEventListener("afterprint",()=>{if(temporary)details.open=false;temporary=false});
})();
