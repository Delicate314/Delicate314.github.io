(() => {
  "use strict";
  const root=document.getElementById("grade-demo");
  if(!root)return;
  const get=(s,el=root)=>el.querySelector(s);
  const all=(s,el=root)=>Array.from(el.querySelectorAll(s));
  const rows=JSON.parse(root.dataset.marks).map(([length,mark,line],id)=>({id,length,mark,line}));
  const retries=rows.filter(r=>r.line>0);
  const retained=rows.filter(r=>!r.line);
  const valid=([mode,id])=>(mode===0||mode===1)&&!!rows[id]?.line;
  const tabs=all(".lab-pills button");
  const grid=get(".grade-grid"), record=get(".grade-record"), reveal=get(".grade-drawer");
  const source=record.href.split("#")[0], selected=get("#grade-outcome");
  const verdict={P:"答对",F:"答错",L:"达到上限，截断"};
  const symbol={P:"✓",F:"×",L:"–"};
  const start=[0,173];
  const n=x=>x.toLocaleString("en-US");
  let state=start.slice(),modeShown=-1;
  const buttons=retries.map(row=>{
    const b=document.createElement("button");
    b.type="button";
    b.setAttribute("role","radio");
    b.dataset.mark=row.mark;
    b.dataset.number=String(row.id);
    b.setAttribute("aria-label","GPQA/"+row.id+"，"+verdict[row.mark]+"，"+n(row.length)+" 个 Token");
    const icon=document.createElement("span");
    icon.textContent=symbol[row.mark];
    b.append(icon,String(row.id));
    b.addEventListener("click",()=>choose(row.id));
    grid.append(b);
    return b;
  });
  function score(key,items,denominator){
    const points=items.filter(r=>r.mark==="P").length;
    const group=get('[data-score="'+key+'"]');
    get("b",group).textContent=(100*points/denominator).toFixed(2)+"%";
    get(".grade-ratio",group).textContent=points+" / "+denominator+" 题";
  }
  function paint(){
    const [mode,id]=state;
    if(mode!==modeShown){
      modeShown=mode;
      tabs.forEach((t,i)=>t.setAttribute("aria-pressed",String(i===mode)));
      root.dataset.finished=String(mode===1);
      score("first",retained,mode?retained.length:rows.length);
      score("final",rows,mode?rows.filter(r=>r.mark!=="L").length:rows.length);
      get(".grade-reason").textContent=mode
        ?"多算进来 17 题，答对 11 道。这些题的正确率只有 64.71%。"
        :"两边都是 198 道。多答对 11 道，分数就涨了。";
    }
    for(const b of buttons){
      const active=Number(b.dataset.number)===id;
      b.setAttribute("aria-checked",String(active));
      b.tabIndex=active?0:-1;
    }
    const row=rows[id];
    record.href=source+"#L"+row.line+"-L"+(row.line+11);
    get("span",record).textContent="GPQA/"+id;
    record.setAttribute("aria-label","到 GitHub 看 GPQA/"+id+" 的原始记录（新窗口）");
    const fill=get(".grade-track i");
    fill.style.width=100*row.length/32768+"%";
    fill.dataset.mark=row.mark;
    const note=row.length<=16384?"没超过原上限。":"比原上限多 "+n(row.length-16384)+" 个。";
    selected.textContent=row.mark==="L"
      ?"写到 32,768 个 Token 被截断，"+(mode?"不计入分母。":"计入分母。")
      :verdict[row.mark]+"，用了 "+n(row.length)+" 个 Token。"+note;
  }
  function choose(id,focus=false){
    if(!valid([state[0],id]))return;
    state[1]=id;
    paint();
    if(focus)buttons[retries.indexOf(rows[id])].focus();
  }
  function move(step,focus=false){
    const index=retries.indexOf(rows[state[1]]);
    choose(retries[(index+step+retries.length)%retries.length].id,focus);
  }
  grid.addEventListener("keydown",e=>{
    if(e.altKey||e.metaKey||e.ctrlKey||e.shiftKey)return;
    const cols=getComputedStyle(grid).gridTemplateColumns.split(" ").length;
    const steps={ArrowUp:-cols,ArrowDown:cols,ArrowLeft:-1,ArrowRight:1};
    if(!Object.prototype.hasOwnProperty.call(steps,e.key)&&e.key!=="Home"&&e.key!=="End")return;
    e.preventDefault();
    if(e.key==="Home"||e.key==="End")choose(retries[e.key==="Home"?0:retries.length-1].id,true);
    else move(steps[e.key],true);
  });
  for(const b of all("[data-move]"))b.addEventListener("click",()=>move(Number(b.dataset.move)));
  tabs.forEach((b,i)=>b.addEventListener("click",()=>{state[0]=i;paint()}));
  get(".lab-reset").addEventListener("click",()=>{state=start.slice();paint()});
  get(".grade-file").addEventListener("click",()=>{
    const lines=["id,retried_32k,completion_tokens,finish_reason,passed"];
    for(const x of rows)lines.push(["GPQA/"+x.id,!!x.line,x.length,x.mark==="L"?"length":"stop",x.mark==="P"].join(","));
    const file=new Blob([lines.join("\r\n")+"\r\n"],{type:"text/csv;charset=utf-8"});
    const url=URL.createObjectURL(file);
    const link=document.createElement("a");
    link.href=url;link.download="gpqa-198.csv";
    document.body.append(link);link.click();link.remove();
    setTimeout(()=>URL.revokeObjectURL(url),45000);
  });
  if(typeof addExperimentLink==="function")addExperimentLink(root,2,valid,
    v=>{state=v.slice()},()=>state.slice(),paint);
  paint();
  get(".lab-reset").hidden=get(".lab-pills").hidden=reveal.hidden=false;
  root.dataset.interactive="yes";
})();
