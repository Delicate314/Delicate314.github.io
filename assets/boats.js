(async()=>{
  "use strict";
  const root=document.getElementById("boats-demo");
  if(!root)return;
  if(window.siteRecovery)await window.siteRecovery;
  const select=(s,el=root)=>el.querySelector(s);
  const all=(s,el=root)=>Array.from(el.querySelectorAll(s));
  // This explanatory figure has no effect on timed rows or shared experiment links.
  for(const box of document.querySelectorAll(".warp-example")){
    const controls=all(".warp-top button",box);
    for(const [i,button] of controls.entries())button.addEventListener("click",()=>{
      if(button.getAttribute("aria-pressed")==="true")return;
      controls.forEach(b=>b.setAttribute("aria-pressed",String(b===button)));
      box.classList.toggle("warp-over",i===1);
      select(".warp-result strong",box).textContent=i?"31 票通过":"32 票通过";
      select(".warp-result span",box).textContent=i?"整组回到硬件 tanh":"整组用线性近似";
    });
    select(".warp-box",box).hidden=false;
    box.classList.add("warp-active");
  }
  const reset=select(".lab-reset"),tabs=all(".lab-pills button"),voice=select("#boats-voice");
  const courses=all(".boat-course").map(el=>{
    const items=all(".boat-item",el).map(node=>({
      node,input:select("input",node),a:+node.dataset.a,b:+node.dataset.b
    }));
    return {el,items,menu:select("select",el)};
  });
  // The two rows already cited in the article, in integer ns. Keep the old
  // device.mask URLs intact. Three fields are for this pair, four for the full search.
  const pair=12;
  const mix=select(".boat-repeat"),opener=select(".boat-rerun"),back=select(".boat-back");
  const slider=select("#boat-times"),limit=Number(slider.max);
  const cross=select(".boat-cross"),exact=typeof BigInt==="function";
  const valid=([device,mask,n,side])=>side!==undefined ?
    exact && device===0 && mask===1023 && n>=2 && n<=22 && (side===0||side===1) :
    n===undefined ?
    (device===0||device===1)&&mask>=1&&mask<=1023 :
    device===0&&mask===pair&&n>=0&&n<=limit;
  let state=[0,1023],previous=pair,chosen=Number(slider.defaultValue);
  const us=ns=>(ns/1000).toFixed(3);
  const [once,chunk]=courses[0].items.filter((item,i)=>pair&(1<<i));
  const cost=(key,n)=>once[key]+n*chunk[key];
  const savings=n=>cost("a",n)-cost("b",n);
  const maximum=Math.max(Math.abs(savings(0)),Math.abs(savings(limit)));
  const bars=Array.from({length:limit+1},(_,n)=>{
    const mark=document.createElement("i"),amount=savings(n);
    mark.dataset.lower=amount>0?"b":"a";
    mark.style.setProperty("--gap",Math.abs(amount)*47/maximum+"%");
    select(".boat-bars").append(mark);
    return mark;
  });
  const quick=all("[data-trips]"),steps=all("[data-step]");
  select(".boat-assume span").textContent="Neon 在 8K 上省了 "+us(savings(0))+" 微秒。每多跑一次分块，Astra 就能追回 "+us(chunk.b-chunk.a)+" 微秒。";
  function repeat(n){
    chosen=n;
    slider.value=String(n);
    slider.style.setProperty("--amount",100*n/limit+"%");
    select("#boat-repeat-n").textContent=n;
    const gap=savings(n),lower=gap>0?"Neon":"Astra";
    const result=gap===0?"两边用时相同。":lower+" 少用 "+us(Math.abs(gap))+" 微秒。";
    slider.setAttribute("aria-valuetext",n+" 次");
    for(const [i,line] of all(".boat-equation").entries()){
      const which=i===0?"a":"b";
      line.children[1].textContent=us(once[which])+" + "+us(chunk[which])+" × "+n;
      line.children[2].textContent=us(cost(which,n))+" μs";
    }
    for(const [i,bar] of bars.entries())bar.classList.toggle("counted",i===n);
    for(const btn of quick)btn.setAttribute("aria-pressed",String(Number(btn.dataset.trips)===n));
    for(const btn of steps)btn.setAttribute("aria-disabled",String(n===0&&btn.dataset.step==="-1" || n===limit&&btn.dataset.step==="1"));
    const line=select(".boat-versus");
    line.dataset.lower=gap>0?"b":"a";
    line.textContent=result;
    voice.textContent=(document.activeElement===slider?"":"分块 "+n+" 次，")+result;
  }
  const sum=ns=>ns.reduce((v,n)=>v+n,0);
  const mean=ns=>Math.exp(sum(ns.map(x=>Math.log(x)))/ns.length);
  function row(total,a,b){
    const [,x,y]=total.children;
    x.textContent=us(a);
    y.textContent=us(b);
    x.dataset.faster=a<b?"yes":"no";
    y.dataset.faster=b<a?"yes":"no";
    return a<b?"Astra":"Neon";
  }
  // A strictly smaller sum must coincide with a larger product. For the same
  // remaining rows, every difference receives the same increment, while both
  // ratios are scaled by the same positive factor. Only keep the upper frontier.
  // Never discard a partial combination merely because its present sum is high.
  const sweeps=new Map();
  function frontier(side){
    if(sweeps.has(side))return sweeps.get(side);
    const choices=courses[0].items.map(({a,b},i)=>{
      if(side)[a,b]=[b,a];
      return {gap:a-b,x:BigInt(a),y:BigInt(b),i};
    });
    const one=BigInt(1),series=[];
    let active=[{gap:0,x:one,y:one}],checks=0;
    for(let n=1;n<=22;n++){
      const next=[];
      for(const prev of active)for(const row of choices){
        next.push({gap:prev.gap+row.gap,x:prev.x*row.x,y:prev.y*row.y,prev,i:row.i});
      }
      checks+=next.length;
      next.sort((a,b)=>a.gap-b.gap);
      active=[];
      let best;
      for(const t of next){
        const last=active[active.length-1];
        if(last && t.x*last.y<=last.x*t.y)continue;
        if(last && t.gap===last.gap)active.pop();
        active.push(t);
        if(t.gap<0)best=t;
      }
      const counts=Array(10).fill(0);
      for(let at=best;at.prev;at=at.prev)counts[at.i]++;
      const logs=[0,0],totals=[0,0];
      counts.forEach((m,i)=>{
        if(!m)return;
        const {a,b}=courses[0].items[i];
        logs[0]+=m*Math.log(a); logs[1]+=m*Math.log(b);
        totals[0]+=m*a; totals[1]+=m*b;
      });
      // The plotted percentage and labels are approximate. The decision is exact.
      const pct=100*Math.expm1((logs[side]-logs[1-side])/n);
      series.push({n,counts,totals,geo:logs.map(x=>Math.exp(x/n)),pct,
        flip:best.x>best.y,gap:-best.gap,kept:active.length,checks});
    }
    sweeps.set(side,series);
    return series;
  }
  const calls=select("#boat-calls"),sides=all("[data-sum]"),jumps=all("[data-jump]"),
        chart=select(".boat-graph"),plot=select(".boat-graph-data");
  const names=["Astra","Neon"];
  function plotCross(series,side){
    chart.dataset.side=String(side);
    const lo=side?-2:-.24,hi=side?28:.06, ticks=side?[24,12,0]:[0,-.10,-.20];
    const y=pct=>100*(hi-pct)/(hi-lo);
    chart.style.setProperty("--base",y(0)+"%");
    all(".boat-y",chart).forEach((line,i)=>{
      line.textContent=ticks[i]===0?"0%":(ticks[i]>0?"+":"")+ticks[i].toFixed(side?0:2).replace("-","−")+"%";
      line.classList.toggle("zero",ticks[i]===0);
      line.style.top=y(ticks[i])+"%";
    });
    plot.replaceChildren(...series.slice(1).map(point=>{
      const mark=document.createElement("i");
      mark.dataset.at=point.n;
      mark.dataset.flip=point.flip?"yes":"no";
      mark.style.setProperty("--y",y(point.pct)+"%");
      return mark;
    }));
    const who=names[side],other=names[1-side];
    select("#boat-cross-desc").textContent="先让 "+who+" 加起来更快，再看它的几何平均最多能比 "+other+" 高多少。超过 0% 就反转。";
    select(".boat-scan").textContent="最早在 "+series.find(t=>t.flip).n+" 次反转。";
  }
  function crossing(n,side){
    const series=frontier(side),point=series[n-1],who=names[side];
    if(+chart.dataset.side!==side)plotCross(series,side);
    const pct=(point.pct>0?"+":"")+point.pct.toFixed(5).replace("-","−")+"%";
    for(const [i,button] of sides.entries())button.setAttribute("aria-pressed",String(side===i));
    calls.value=n;
    calls.setAttribute("aria-valuetext",n+" 次");
    calls.style.setProperty("--amount",100*(n-2)/20+"%");
    select("#boat-calls-n").textContent=n;
    for(const b of jumps)b.setAttribute("aria-disabled",String(n===2&&b.dataset.jump==="-1"||n===22&&b.dataset.jump==="1"));
    for(const dot of plot.children)dot.classList.toggle("chosen",Number(dot.dataset.at)===n);
    select("#boat-cross-ratio").textContent="几何平均 "+pct;
    cross.dataset.flip=point.flip?"yes":"no";
    const parts=point.counts.flatMap((m,i)=>{
      if(!m)return [];
      const el=document.createElement("span");
      el.setAttribute("role","listitem");
      const label=select(".boat-key span",courses[0].items[i].node).textContent;
      el.textContent=label+" × "+m;
      return [el];
    });
    select(".boat-parts").replaceChildren(...parts);
    row(select('[data-cross="sum"]'),...point.totals);
    row(select('[data-cross="geo"]'),...point.geo);
    const words=who+" 加起来少 "+us(point.gap)+"\u00a0μs，几何平均"+(point.flip?"反而更高。":"也更低。");
    select("#boat-cross-result").textContent=words;
    voice.textContent=(document.activeElement===calls?"":"共 "+n+" 次。")+words+parts.map(x=>x.textContent).join("，");
  }
  function render(message=""){
    const [device,mask,nTimes]=state;
    const {el,menu,items}=courses[device];
    mix.hidden=state.length!==3;
    cross.hidden=state.length!==4;
    for(const [i,c] of courses.entries()){
      c.el.hidden=i!==device || !mix.hidden || !cross.hidden;
      tabs[i].setAttribute("aria-pressed",String(i===device));
    }
    if(!mix.hidden){repeat(nTimes);return}
    if(!cross.hidden){crossing(nTimes,state[3]);return}
    menu.value=all("option",menu).some(o=>Number(o.value)===mask)?String(mask):"0";
    const rows=items.filter(({node,input},i)=>{
      input.checked=!!(mask & (1<<i));
      node.dataset.selected=input.checked?"yes":"no";
      return input.checked;
    });
    const a=rows.map(r=>r.a),b=rows.map(r=>r.b),n=a.length;
    const count=rows.filter(t=>t.a<t.b).length;
    select("[data-count]",el).textContent=n;
    select('[data-wins="a"]',el).textContent=count;
    select('[data-wins="b"]',el).textContent=n-count;
    const g=row(select('[data-metric="geo"]',el),mean(a),mean(b));
    const s=row(select('[data-metric="sum"]',el),sum(a),sum(b));
    const words=n===1 ? g+" 少用 "+us(Math.abs(a[0]-b[0]))+" 微秒。" : g===s ?
      "两种算法都是 "+g+" 用时更低。" : "几何平均，"+g+" 更低。耗时相加，"+s+" 更低。";
    select(".boat-caption",el).textContent=message||words;
    select(".boat-results span",el).textContent="查看 "+n+" 组结果";
    voice.textContent=message||("选中 "+n+" 组。Astra "+count+" 分，Neon "+(n-count)+" 分。"+words);
  }
  function change(...values){
    if(!valid(values))return;
    state=values;
    render();
  }
  function save(device,list){
    // The selected rows are fixed, local data. No field comes from the URL.
    const name=device===0?"B300":"910B3";
    const dims=device===0?"B,Hq,Hkv,Sq,Skv,D,softcap":"M,N";
    const rows=["device,set,case,"+dims+",astra_us,neon_us"];
    for(const [i,{input,node,a,b}] of list.entries())if(input.checked){
      rows.push([name,i<6?"visible":"hidden",node.dataset.caseId,node.dataset.dims,us(a),us(b)].join(","));
    }
    const link=document.createElement("a");
    const url=URL.createObjectURL(new Blob([rows.join("\r\n")+"\r\n"],{type:"text/csv;charset=utf-8"}));
    link.href=url;
    link.download="gpu-npu-infra-bench-"+name+"-"+state[1]+".csv";
    link.hidden=true;
    root.append(link);
    try{link.click()}finally{link.remove();setTimeout(()=>URL.revokeObjectURL(url),45000)}
  }
  tabs.forEach((tab,i)=>tab.addEventListener("click",()=>{
    if(state[0]!==i)change(i,1023);
    else if(!mix.hidden||!cross.hidden)change(0,previous);
  }));
  function switchView(target){
    target.focus({preventScroll:true});
    root.scrollIntoView({behavior:"instant",block:"start"});
    const edge=(target===slider?quick[0]:target).getBoundingClientRect().bottom;
    const height=window.visualViewport?.height||innerHeight;
    if(edge>height-16)scrollBy({top:edge-height+16,behavior:"instant"});
  }
  const proof=document.querySelector(".boat-proof");
  if(proof){
    let closeAfterPrint=false;
    window.addEventListener("beforeprint",()=>{
      if(!proof.open){proof.open=true;closeAfterPrint=true}
    });
    window.addEventListener("afterprint",()=>{
      if(closeAfterPrint){proof.open=false;closeAfterPrint=false}
    });
  }
  if(exact){
    const find=select(".boat-find"),starter=document.querySelector(".boat-start");
    const appendix=select(".boat-cross .boat-assume a");
    const open=(n,side)=>{
      if(state.length===2)previous=state[0]===0?state[1]:1023;
      change(0,1023,n,side);
      switchView(calls);
    };
    find.hidden=false;
    find.addEventListener("click",()=>open(22,0));
    if(starter){
      appendix.setAttribute("href","#reversal");
      appendix.hidden=starter.hidden=false;
      starter.addEventListener("click",()=>find.click());
    }
    select(".boat-cross-back").addEventListener("click",()=>{
      change(0,previous);
      switchView(opener);
    });
    const seek=n=>change(0,1023,n,state[3]);
    sides.forEach((button,i)=>button.addEventListener("click",()=>change(0,1023,Number(calls.value),i)));
    calls.addEventListener("input",()=>seek(Number(calls.value)));
    for(const b of jumps)b.addEventListener("click",()=>seek(Number(calls.value)+Number(b.dataset.jump)));
    chart.addEventListener("click",e=>{
      const bounds=plot.getBoundingClientRect();
      if(!bounds.width)return;
      const i=Math.floor((e.clientX-bounds.left)*21/bounds.width);
      seek(Math.min(22,Math.max(2,i+2)));
    });
  }
  opener.addEventListener("click",()=>{
    previous=state[1];
    change(0,pair,chosen);
    switchView(slider);
  });
  back.addEventListener("click",()=>{
    change(0,previous);
    switchView(opener);
  });
  slider.addEventListener("input",()=>change(0,pair,Number(slider.value)));
  // The bars mirror the keyboard-accessible slider. Taps also work in the gaps.
  select(".boat-difference").addEventListener("click",event=>{
    const bounds=select(".boat-bars").getBoundingClientRect();
    if(!bounds.width)return;
    const n=Math.floor((event.clientX-bounds.left)*(limit+1)/bounds.width);
    change(0,pair,Math.max(0,Math.min(n,limit)));
  });
  for(const btn of quick)btn.addEventListener("click",()=>change(0,pair,Number(btn.dataset.trips)));
  for(const btn of steps)btn.addEventListener("click",()=>change(0,pair,chosen+Number(btn.dataset.step)));
  for(const [device,{el,menu,items}] of courses.entries()){
    menu.addEventListener("change",()=>change(device,Number(menu.value)));
    for(const [i,{input}] of items.entries()){
      input.addEventListener("change",()=>{
        const mask=input.checked?state[1]|(1<<i):state[1]&~(1<<i);
        if(mask===0){render("至少保留一组。可以在「范围」里换一组。");return}
        change(device,mask);
      });
      input.hidden=false;
    }
    const button=select(".boat-save",el);
    if(typeof URL.createObjectURL==="function"&&typeof Blob==="function"&&"download" in document.createElement("a")){
      button.addEventListener("click",()=>save(device,items));
      button.hidden=false;
    }
    select(".boat-results",el).addEventListener("click",()=>{
      menu.focus({preventScroll:true});
      root.scrollIntoView({block:"start"});
    });
    menu.parentElement.hidden=false;
    select(".boat-foot",el).hidden=false;
  }
  reset.addEventListener("click",()=>{
    chosen=Number(slider.defaultValue);
    change(0,1023);
  });
  if(typeof addExperimentLink==="function")addExperimentLink(root,[2,3,4],valid,
    values=>{state=values},()=>state.slice(),render);
  render();
  root.dataset.interactive="yes";
  opener.hidden=false;
  select(".lab-pills").hidden=reset.hidden=false;
})();
