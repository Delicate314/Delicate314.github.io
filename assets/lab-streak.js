"use strict";
(window.articleLabs = window.articleLabs || []).push(["streak", function streakLab(root, {one, many, mark, bar, show}) {
  const q=selector=>one(root,selector);
  const months=root.dataset.months.split(".");
  const pair=q("#streak-pair"), slider=q("#streak-cut");
  const presets=many(root,"[data-split]"), bank=q(".streak-bulbs"), bridge=q(".streak-bridge");
  let month=5, cut=months[4].length;
  function summarize(bits) {
    let best=0, start=0, tail=0, head=0;
    for (let i=0;i<bits.length;++i) {
      tail=bits[i]==="1"?tail+1:0;
      if(tail===i+1) head=tail;
      if(tail>best){ best=tail; start=i+1-best; }
    }
    return {best,start,head,tail};
  }
  function boundaries() {
    const a=months[month-1], bits=a+months[month], {start,best}=summarize(bits);
    const gap=bits.indexOf("0",start+best);
    // If the longest run ends on the very last date, use the gap before it.
    return [a.length,start+Math.ceil(best/2),gap>0?gap:Math.max(1,start)];
  }
  function draw() {
    const a=months[month-1], bits=a+months[month];
    const left=summarize(bits.slice(0,cut)), right=summarize(bits.slice(cut));
    const total=left.tail+right.head;
    // A one-sided total is already covered by left.best or right.best. Resolve ties by date.
    const options=[
      {n:left.best,from:left.start,why:"最长的一段在左边"},
      {n:right.best,from:cut+right.start,why:"最长的一段在右边"}
    ];
    if(left.tail && right.head)options.push({n:total,from:cut-left.tail,why:"这段跨过了分界线"});
    const win=options.sort((x,y)=>y.n-x.n || x.from-y.from)[0];
    const date=i=>i<a.length?month+" 月 "+(i+1)+" 日":(month+1)+" 月 "+(i-a.length+1)+" 日";
    const span=(i,j)=>i===j?date(i):date(i)+" 至 "+date(j);
    pair.value=String(month);
    slider.max=String(bits.length-1);
    slider.value=String(cut);
    slider.setAttribute("aria-valuetext",date(cut-1)+" 与 "+date(cut)+" 之间");
    bar(slider);
    q("#streak-less").disabled=cut===1;
    q("#streak-more").disabled=cut===bits.length-1;
    mark(presets,"split",boundaries().indexOf(cut));
    bridge.style.setProperty("--cut",100*cut/bits.length+"%");
    bridge.setAttribute("aria-label",month+" 月和 "+(month+1)+" 月共 "+bits.length+" 天，分界线在 "+
      date(cut-1)+"之后，左段结尾 "+left.tail+" 天，右段开头 "+right.head+" 天。");
    while(bank.children.length>bits.length)bank.lastElementChild.remove();
    while(bank.children.length<bits.length)bank.append(document.createElement("i"));
    for(let i=0;i<bits.length;++i){
      const type=bits[i]==="0"?"off":(i>=cut-left.tail && i<cut+right.head?"cross":"on");
      if(bank.children[i].dataset.light!==type)bank.children[i].dataset.light=type;
    }
    const fields={
      "l-best":left.best,"r-best":right.best,"l-dates":span(0,cut-1),"r-dates":span(cut,bits.length-1),
      "tail":left.tail,"head":right.head,"sum":total,
      "verdict":"最长 "+win.n+" 天",
      "why":span(win.from,win.from+win.n-1)+"，"+win.why+"。"
    };
    for(const [key,value] of Object.entries(fields)){
      const node=q("#streak-"+key);
      if(node.textContent!==String(value))node.textContent=value;
    }
  }
  function reset(value){month=value; cut=months[month-1].length; draw();}
  pair.onchange=()=>reset(Number(pair.value));
  slider.oninput=()=>{cut=Number(slider.value);draw();};
  q("#streak-more").onclick=()=>{++cut;draw();};
  q("#streak-less").onclick=()=>{--cut;draw();};
  q(".lab-reset").onclick=()=>reset(5);
  for(const button of presets)button.onclick=()=>{cut=boundaries()[Number(button.dataset.split)];draw();};
  if(typeof addExperimentLink==="function")addExperimentLink(root,2,
    ([m,k])=>m>=1 && m<months.length && k>=1 && k<months[m-1].length+months[m].length,
    ([m,k])=>{month=m;cut=k;},()=>[month,cut],draw);
  draw();
  show(root);
}]);
