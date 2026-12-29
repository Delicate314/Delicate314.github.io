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
  const valid=([device,mask])=>(device===0||device===1)&&mask>=1&&mask<=1023;
  const state=[0,1023];
  const us=ns=>(ns/1000).toFixed(3);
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
    const [device,mask]=state;
    const {el,menu,items}=courses[device];
    for(const [i,c] of courses.entries()){
      c.el.hidden=i!==device;
      tabs[i].setAttribute("aria-pressed",String(i===device));
    }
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
  function change(device,mask){
    if(!valid([device,mask]))return;
    state[0]=device;
    state[1]=mask;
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
  }));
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
  reset.addEventListener("click",()=>change(0,1023));
  if(typeof addExperimentLink==="function")addExperimentLink(root,2,valid,
    ([device,mask])=>{state[0]=device;state[1]=mask},()=>state.slice());
  render();
  root.dataset.interactive="yes";
  select(".lab-pills").hidden=reset.hidden=false;
})();
