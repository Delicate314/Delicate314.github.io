(async()=>{
  "use strict";
  const root=document.getElementById("erqa-demo");
  if(!root)return;
  if(window.siteRecovery)await window.siteRecovery;
  const data=JSON.parse(root.dataset.cases);
  const get=(sel,el=root)=>el.querySelector(sel);
  const all=(sel,el=root)=>Array.from(el.querySelectorAll(sel));
  const views=all(".erqa-grid"),tabs=all(".lab-pills button"),reset=get(".lab-reset");
  const controls=views.map(view=>new Map(all("input",view).map(el=>[Number(el.value),el])));
  const heads=all("[role=columnheader] span"),cells=all("[role=cell]");
  const compare=get("#erqa-compare"),results=all("[data-phase]");
  const pick=probs=>"ABCD"[probs.indexOf(Math.max(...probs))];
  // A link keeps the ERQA identifier, not a display position in the lists.
  // 0 = quality set, 1/2 = timing/quality columns for the common 240 IDs.
  const valid=([n,mode])=>[0,1,2].includes(mode)&&controls[mode?1:0].has(n);
  let state=[43,0];
  const last=[43,43];

  // Narrow screens share the same ordered IDs and groups with the radio sheet.
  // An optgroup also tells a native phone picker which set an ID belongs to.
  const picker=get(".erqa-nav select"),shortcuts=get(".erqa-jump");
  const groups=views.map(view=>all(".erqa-group",view).map(group=>({
    title:get("b",group).firstChild.textContent,
    items:all("input",group).map(el=>Number(el.value))
  })));
  const shortNames=[["错变对","对变错","错两次"],["仅质量","两轮都有","仅计时"]];
  let displayed=-1;
  function mobile(n,tab){
    if(displayed!==tab){
      get(".erqa-hint").textContent=tab?"这 13 道题，哪轮里两版选得不同？":"只列两版选得不同的 23 道题。";
      picker.textContent="";
      shortcuts.textContent="";
      for(const [index,{title,items}] of groups[tab].entries()){
        const list=document.createElement("optgroup");
        list.label=title+" · "+items.length+" 道";
        for(const id of items){
          const item=document.createElement("option");
          item.value=String(id);
          item.textContent="第 "+id+" 题";
          list.append(item);
        }
        picker.append(list);
        const key=document.createElement("button");
        key.type="button";
        key.textContent=shortNames[tab][index]+" "+items.length;
        key.setAttribute("aria-label",key.textContent+" 道，跳到"+title+"的第一道");
        key.addEventListener("click",()=>go(items[0],state[1]));
        shortcuts.append(key);
      }
      displayed=tab;
    }
    picker.value=String(n);
    groups[tab].forEach(({items},i)=>shortcuts.children[i].setAttribute("aria-pressed",String(items.includes(n))));
  }

  function verdict(left,right,ref) {
    if(left===right)return left===ref?"都答对":"都答错";
    if(left===ref)return "对变错";
    return right===ref?"错变对":"都答错";
  }
  function render(){
    const [n,mode]=state,tab=mode?1:0,timing=mode===1;
    const [kind,ref,a,b,c,x,y]=data[n];
    mobile(n,tab);
    for(const [i,view] of views.entries()){
      view.hidden=i!==tab;
      tabs[i].setAttribute("aria-pressed",String(i===tab));
      if(controls[i].has(n))last[i]=n;
      controls[i].get(last[i]).checked=true;
    }
    get("#erqa-id").textContent="第 "+n+" 题";
    get("#erqa-kind").textContent=kind;
    get("#erqa-key").textContent="答案 "+ref;
    const stage=timing?"性能计时":"质量评测";
    get("#erqa-stage").textContent=stage+" · 选项概率";
    const columns=timing?[x,y]:[a,b];
    const conc=timing?[c,c]:[8,64];
    for(const [index,probs] of columns.entries()){
      heads[index].textContent="并发 "+conc[index];
      const win=probs.indexOf(Math.max(...probs));
      probs.forEach((value,row)=>{
        const cell=cells[2*row+index],pct=(value/1000).toFixed(3)+"%";
        cell.toggleAttribute("data-selected",win===row);
        get("span",cell).textContent=pct;
        get("i",cell).style.width=pct;
      });
    }
    get(".erqa-voice").textContent="第 "+n+" 题，答案 "+ref+"。当前显示"+stage+"的选项概率，基线选 "+pick(columns[0])+"，优化版选 "+pick(columns[1])+"。";
    for(const [index,row] of results.entries()){
      row.hidden=index===1&&!c;
      row.toggleAttribute("data-current",index===Number(timing));
      if(row.hidden)continue;
      const left=pick(index?x:a),right=pick(index?y:b);
      get("span",row).textContent=index?"计时 · 并发 "+c:"测质量";
      get("strong",row).textContent=left+" → "+right;
      get("b",row).textContent=verdict(left,right,ref);
    }
    compare.hidden=!c;
    compare.textContent=timing?"看测质量时的概率":"看计时这轮的概率";
  }
  function go(n,mode){
    if(!valid([n,mode]))return;
    state=[n,mode];
    render();
  }
  for(const [i,view] of views.entries()){
    view.addEventListener("change",e=>{
      if(e.target.matches("input:checked"))go(Number(e.target.value),state[1]);
    });
    tabs[i].addEventListener("click",()=>{
      if(view.hidden)go(last[i],i);
    });
  }
  compare.addEventListener("click",()=>go(state[0],state[1]===1?2:1));
  picker.addEventListener("change",()=>go(Number(picker.value),state[1]));
  for(const step of all(".erqa-nav button")){
    step.addEventListener("click",()=>{
      const count=picker.options.length;
      const index=(picker.selectedIndex+Number(step.dataset.step)+count)%count;
      go(Number(picker.options[index].value),state[1]);
    });
  }
  reset.addEventListener("click",()=>go(43,0));
  if(typeof addExperimentLink==="function")addExperimentLink(root,2,valid,
    values=>{state=values},()=>state.slice(),render);
  render();
  root.dataset.interactive="yes";
  reset.hidden=get(".lab-pills").hidden=get(".erqa-compact").hidden=false;
})();
