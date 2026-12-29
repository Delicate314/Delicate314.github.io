(async()=>{
  "use strict";
  const root=document.getElementById("boats-demo");
  if(!root)return;
  if(window.siteRecovery)await window.siteRecovery;
  const select=(s,el=root)=>el.querySelector(s);
  const all=(s,el=root)=>Array.from(el.querySelectorAll(s));
  const reset=select(".lab-reset"),tabs=all(".lab-pills button"),voice=select("#boats-voice");
  const courses=all(".boat-course").map(el=>{
    const items=all(".boat-item",el).map(node=>({
      node,input:select("input",node),a:+node.dataset.a,b:+node.dataset.b
    }));
    return {el,items,menu:select("select",el)};
  });
  // The two rows already cited in the article, in integer ns. Keep the old
  // device.mask URLs intact. Only this pair permits a third field (repeat count).
  const pair=12;
  const mix=select(".boat-repeat"),opener=select(".boat-rerun"),back=select(".boat-back");
  const slider=select("#boat-times"),limit=Number(slider.max);
  const valid=([device,mask,n])=>n===undefined ?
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
  function render(message=""){
    const [device,mask,nTimes]=state;
    const {el,menu,items}=courses[device];
    mix.hidden=nTimes===undefined;
    for(const [i,c] of courses.entries()){
      c.el.hidden=i!==device || !mix.hidden;
      tabs[i].setAttribute("aria-pressed",String(i===device));
    }
    if(!mix.hidden){repeat(nTimes);return}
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
    else if(!mix.hidden)change(0,previous);
  }));
  function switchView(target){
    target.focus({preventScroll:true});
    root.scrollIntoView({behavior:"instant",block:"start"});
    const edge=(target===slider?quick[0]:target).getBoundingClientRect().bottom;
    const height=window.visualViewport?.height||innerHeight;
    if(edge>height-16)scrollBy({top:edge-height+16,behavior:"instant"});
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
  if(typeof addExperimentLink==="function")addExperimentLink(root,[2,3],valid,
    values=>{state=values},()=>state.slice(),render);
  render();
  root.dataset.interactive="yes";
  opener.hidden=false;
  select(".lab-pills").hidden=reset.hidden=false;
})();
