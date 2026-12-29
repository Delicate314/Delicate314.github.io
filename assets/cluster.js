(async()=>{
  "use strict";
  const root=document.getElementById("cluster-demo");
  if(!root)return;
  if(window.siteRecovery)await window.siteRecovery;
  const get=selector=>root.querySelector(selector);
  const all=selector=>Array.from(root.querySelectorAll(selector));
  const order=get("#cluster-order"),range=get("#cluster-step");
  const lamps=all(".firefly"),rows=all(".fly-labels div");
  const cases=all("[data-case]");
  // Retain the position in the *input*: in the old branch [clusterId]
  // accidentally indexes that list. Output is shown in physical order.
  const orders=new Map(Array.from(order.options,opt=>[opt.value,opt.text.replace(/[^A-D]/g,"")]));
  const initial=[3,1,2];
  let state=initial.slice();

  function trace(input,patched){
    const tags=Array(input.length).fill(-1), queue=[];
    const visits=[{tags:tags.slice(),queue:""}];
    const keys=Array.from(input,(_,i)=>i);
    const x=i=>(input.charCodeAt(i)-65)*0.75;
    // These two fixtures each have one cluster. A visit means a radius
    // query, including queries made after removing an item from the FIFO.
    function check(i,fromQueue){
      const nearby=keys.filter(j=>Math.abs(x(i)-x(j))<1);
      const core=nearby.length>=3;
      if(!fromQueue)tags[i]=core?1:0;
      if(core)for(const j of nearby){
        if(tags[j]===-1){
          queue.push(j);
          tags[j]=1;
        }else if(patched ? tags[j]===0 : fromQueue && tags[1]===0){
          tags[j]=1;
        }
      }
      visits.push({
        tags:tags.slice(), queue:queue.map(j=>input[j]).join("、"),
        at:input[i],near:nearby.map(j=>input[j]).sort(),core,fromQueue
      });
    }
    for(const i of keys)if(tags[i]===-1){
      check(i,false);
      while(queue.length)check(queue.shift(),true);
    }
    return visits;
  }

  function physical(input,frame){
    return [...input].sort().map(letter=>frame.tags[input.indexOf(letter)]);
  }
  const label=t=>t===-1?"–":String(t);
  function words(vals){
    return vals.map((v,i)=>"ABCD"[i]+(v===-1?" 待查":" "+v)).join("，");
  }
  function explain(input,old,now,pos){
    if(!pos)return "位置不动。这轮按 "+[...input].join(" → ")+" 的顺序输入。下一步先查 "+input[0]+"。";
    const point=old.at;
    const missed=old.near.filter(c=>old.tags[input.indexOf(c)]===0&&now.tags[input.indexOf(c)]===1);
    const q=old.queue?"排队等着查的有 "+old.queue+"。":"";
    if(!old.core){
      if(!old.fromQueue)return "算上自己也只有两只，先给 "+point+" 写个 0。";
      return point+" 已经进群了。只数到两只，不能再往外拉人。"+q;
    }
    if(missed.length){
      const who=missed.join("、");
      if(!old.fromQueue)return point+" 可以拉群。作业跳过了写着 0 的 "+who+"，改后把它"+(missed.length>1?"们":"")+"也拉进来了。"+q;
      // Show who was looked up, even when a previous step missed the point.
      return "轮到 "+point+" 接着拉人。作业用群号 1 查到了 "+input[1]+"，漏掉 "+who+"。改后查的是邻居自己。";
    }
    return (old.fromQueue?point+" 也能接着往外拉人。":point+" 数够了三只，可以拉群了。")+q;
  }
  function render(){
    const [n,index,pos]=state,token=n+"."+index,input=orders.get(token);
    const old=trace(input,false)[pos],now=trace(input,true)[pos];
    const before=physical(input,old),after=physical(input,now);
    root.style.setProperty("--flies",n);
    order.value=token;
    range.max=n;
    range.value=pos;
    const step=pos?"第 "+pos+" / "+n+" 步":"还没开始";
    range.setAttribute("aria-valuetext",step);
    get("#cluster-position").textContent=step;
    get("[data-back]").disabled=pos===0;
    get("[data-forth]").textContent=pos===n?"从头看":"下一步";
    cases.forEach(el=>el.setAttribute("aria-pressed",String(el.dataset.case===token)));
    lamps.forEach((el,i)=>{
      el.hidden=i>=n;
      el.dataset.light=el.dataset.fly===old.at?"yes":"no";
      el.dataset.seen=!pos||old.near.includes(el.dataset.fly)?"yes":"no";
    });
    [before,after].forEach((tags,i)=>{
      rows[i].querySelectorAll("b").forEach((el,j)=>{
        el.hidden=j>=n;
        if(el.hidden){
          el.textContent="–";
          el.removeAttribute("data-tag");
          el.classList.remove("fly-change");
          return;
        }
        el.dataset.tag=String(tags[j]);
        el.textContent=label(tags[j]);
        el.classList.toggle("fly-change",before[j]!==after[j]);
      });
    });
    range.style.setProperty("--amount",(pos*100/n)+"%");
    const end=pos===n;
    const title=!pos?"还没查邻居":(old.fromQueue?"出队查 ":"查 ")+old.at+" · 数到 "+old.near.join("、");
    get("#cluster-visit").textContent=title;
    let reason=explain(input,old,now,pos);
    if(end&&!old.core){
      const left=before.map((t,i)=>t===0?"ABCD"[i]:"").filter(Boolean);
      reason+="这轮看完，"+(left.length?"作业把 "+left.join("、")+" 留在了群外。":"两行结果一样。");
    }
    get("#cluster-reason").textContent=reason;
    get(".fly-scene").setAttribute("aria-label","相邻两只相距 0.75，距离小于 1 才能看到。"+title+"。");
    get("#cluster-voice").textContent=step+"。作业里的标签，"+words(before)+"。改过的标签，"+words(after)+"。";
  }
  function choose(token){
    if(!orders.has(token))return;
    const [n,i]=token.split(".").map(Number);
    state=[n,i,n];
    render();
  }
  cases.forEach(el=>el.addEventListener("click",()=>choose(el.dataset.case)));
  order.addEventListener("change",()=>choose(order.value));
  range.addEventListener("input",()=>{state[2]=Number(range.value);render()});
  get("[data-back]").addEventListener("click",()=>{state[2]=Math.max(0,state[2]-1);render()});
  get("[data-forth]").addEventListener("click",()=>{state[2]=(state[2]+1)%(state[0]+1);render()});
  get(".lab-reset").addEventListener("click",()=>{state=initial.slice();render()});
  const valid=([n,i,pos])=>orders.has(n+"."+i)&&pos>=0&&pos<=n;
  if(typeof addExperimentLink==="function")addExperimentLink(root,3,valid,
    values=>{state=values.slice()},()=>state.slice(),render);
  render();
  all(".lab-reset,.fly-controls,.fly-nav").forEach(el=>{el.hidden=false});
})();
