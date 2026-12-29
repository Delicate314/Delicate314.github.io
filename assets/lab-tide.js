"use strict";
(window.articleLabs = window.articleLabs || []).push(["tide", function tideLab(root, {one, show}) {
  const q = selector => one(root,selector);
  const rows = ["a","b"].map((key,i)=>({
    name:i?"乙":"甲", limit:i?120:110, line:q("#tide-"+key), slider:q("#tide-set-"+key),
    amount:q("#tide-error-"+key), gap:q("#tide-gap-"+key)
  }));
  // Use integer multiples of 0.0001 so that equality is exact.
  const fmt = units => "0."+String(Math.abs(units)).padStart(4,"0");
  const signed = n => (n<0?"−":n>0?"+":"")+fmt(n);
  const read = () => rows.map(r=>Number(r.slider.value));
  const write = (node,value)=>{if(node.textContent!==value)node.textContent=value;};
  function draw(){
    const values=read();
    const excess=values.map((v,i)=>v-rows[i].limit);
    const count=excess.filter(x=>x>0).length;
    const highest=Math.max(...excess);
    rows.forEach((row,i)=>{
      const diff=excess[i], short=diff===0?"刚好压线":(diff>0?"超出 ":"还剩 ")+fmt(diff);
      write(row.amount,fmt(values[i]));
      write(row.gap,short);
      row.line.dataset.state=diff>0?"over":diff<0?"under":"even";
      row.line.style.setProperty("--point",((values[i]-100)*100/30)+"%");
      row.slider.setAttribute("aria-valuetext",fmt(values[i])+"，上限 "+fmt(row.limit)+"，"+short);
    });
    const most=excess[0]===excess[1]?"两处":excess[0]===highest?"甲":"乙";
    const same=most==="两处";
    let why;
    if(highest>0)why=same?"两处各超出 "+fmt(highest)+"。":
      most+(count===2?"超得更多，超出 ":"超出上限 ")+fmt(highest)+"。";
    else if(highest===0)why=same?"两处都恰好压线。":most+"恰好压线，等号也通过。";
    else why=same?"两处各剩 "+fmt(highest)+"。":most+"最接近上限，还剩 "+fmt(highest)+"。";
    root.dataset.result=count?"over":"pass";
    write(q("#tide-peak"),fmt(Math.max(...values)));
    write(q("#tide-excess"),signed(highest));
    write(q("#tide-verdict"),["两处通过","一处超限","两处超限"][count]);
    write(q("#tide-why"),why);
  }
  function restore(values){rows.forEach((r,i)=>{r.slider.value=String(values[i]);});}
  function set(values){root.classList.add("tide-glide");restore(values);draw();}
  for(const {slider} of rows)slider.oninput=()=>{root.classList.remove("tide-glide");draw();};
  q("#tide-switch").onclick=()=>set(read().reverse());
  q("#tide-touch").onclick=()=>set(rows.map(r=>r.limit));
  q(".lab-reset").onclick=()=>set(rows.map(r=>Number(r.slider.defaultValue)));
  if(typeof addExperimentLink==="function") addExperimentLink(root,2,
    values=>values.every(v=>v>=100 && v<=130),restore,read,draw);
  draw();
  show(root);
}]);
