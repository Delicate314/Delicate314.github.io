(async()=>{
  "use strict";
  const root=document.getElementById("offset-demo");
  if(!root)return;
  if(window.siteRecovery)await window.siteRecovery;
  const get=selector=>root.querySelector(selector);
  const all=selector=>Array.from(root.querySelectorAll(selector));
  const inputs=["breaks","guitars"];
  const initial=[1,1,0,0];
  let state=initial.slice();

  // Render the text, but size and index each glyph in the units used by slice.
  function strip(row,text,pos,lo){
    row.textContent="";
    for(const ch of text){
      const cell=document.createElement("span");
      const label=document.createElement("b");
      const index=document.createElement("small");
      cell.className="glyph";
      cell.style.setProperty("--units",ch.length);
      if(ch==="\n")cell.classList.add("gap");
      if(ch.length===2)cell.classList.add("guitar");
      if(pos>=lo&&pos<lo+2)cell.classList.add("painted");
      label.textContent=ch==="\n"?"↵":ch;
      index.textContent=ch.length===2?pos+"–"+(pos+1):pos;
      cell.append(label,index);
      row.append(cell);
      pos+=ch.length;
    }
  }
  function render(){
    const [breaks,guitars,countBreaks,inUnits]=state;
    const first="雨停了。", line=first+"\n".repeat(breaks);
    const before="🎸".repeat(guitars)+"旁边有只";
    const next=before+"蓝猫。", text=line+next;
    const gaps=countBreaks?breaks:0;
    const prefix=inUnits?before.length:Array.from(before).length;
    const lo=first.length+gaps+prefix;
    const match=text.slice(lo,lo+2);
    const delta=text.indexOf("蓝猫")-lo;
    get(".offset-strips").setAttribute("aria-label",
      first+"换行 "+breaks+" 次，吉他表情 "+guitars+" 个，旁边有只蓝猫。");
    strip(get("#offset-first"),line,0,lo);
    strip(get("#offset-next"),next,line.length,lo);
    get("#offset-gaps").textContent=gaps;
    get("#offset-prefix").textContent=prefix;
    get("#offset-lo").textContent=lo;
    get("#offset-slice").textContent="slice("+lo+", "+(lo+2)+")";
    get("#offset-match").textContent=match;
    get("#offset-distance").textContent=delta?"往左偏了 "+delta+" 格":"圈对了";
    root.classList.toggle("found",!delta);
    const reasons=[];
    if(!countBreaks&&breaks)reasons.push(breaks===1?"少算了一个换行。":"两个换行都漏了。");
    if(!inUnits&&guitars)reasons.push(guitars===1?
      "吉他在浏览器里"+(reasons.length?"也":"")+"多占一格。":"两把吉他，每把在浏览器里都多占一格。");
    if(!delta){
      if(!breaks&&!guitars)reasons.push("去掉换行和吉他，两把尺子从头到尾都对得上。");
      else if(!breaks)reasons.push("没有换行，只要数对吉他占的格子就行。");
      else if(!guitars)reasons.push("吉他拿走了，补回换行就够了。");
      else reasons.push("下标 "+lo+" 和 "+(lo+1)+"，刚好是「蓝猫」。");
    }
    get("#offset-explain").textContent=reasons.join("");
    inputs.forEach((key,i)=>all("[data-"+key+"]").forEach(button=>
      button.setAttribute("aria-pressed",String(Number(button.dataset[key])===state[i]))));
    all("[data-adjust]").forEach(button=>
      button.setAttribute("aria-pressed",String(!!state[button.dataset.adjust])));
  }
  inputs.forEach((key,i)=>all("[data-"+key+"]").forEach(button=>{
    button.addEventListener("click",()=>{state[i]=Number(button.dataset[key]);render()});
  }));
  all("[data-adjust]").forEach(button=>{
    const key=button.dataset.adjust;
    button.addEventListener("click",()=>{state[key]=1-state[key];render()});
  });
  get(".lab-reset").addEventListener("click",()=>{state=initial.slice();render()});
  const valid=values=>values.every((v,i)=>v>=0&&v<=(i<2?2:1));
  if(typeof addExperimentLink==="function")
    addExperimentLink(root,4,valid,values=>{state=values},()=>state,render);
  render();
  all(".lab-reset,.offset-settings,.offset-switches,.lab-pills").forEach(el=>{el.hidden=false});
})();
