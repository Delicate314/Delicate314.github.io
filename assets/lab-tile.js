"use strict";
(window.articleLabs = window.articleLabs || []).push(["tile", function tileLab(root, {one, many, mark, bar, show}) {
  const q = selector => one(root,selector);
  const shapes = many(root,"[data-tile]"), sums = many(root,"[data-ledger]");
  const column = q("#tile-column");
  const side=4096, bytes=2, step=256;
  const pretty = n => n.toLocaleString("en-US");
  let m=128, level=0;
  const update=()=>{
    const n=m===128?256:128;
    const a=m*step*bytes, b=step*n*bytes;
    const rows=side/m, cols=side/n, steps=side/step;
    const scale=[1,steps,steps*rows*cols][level] / 1024**(level+1);
    const unit=[" KiB"," MiB"," GiB"][level];
    const x=+column.value, start=Math.floor(x/n)*n;
    const current=m===128?"横窗":"竖窗", sum=(a+b)*scale+unit;
    mark(shapes,"tile",m);
    mark(sums,"ledger",level);
    for(const button of shapes) button.parentElement.dataset.lit=button.getAttribute("aria-pressed");
    q("#tile-scope").textContent=["一步","一个输出块","整次乘法"][level]+"送入 L1";
    q("#tile-sum").textContent=sum;
    q("#tile-a").textContent="A · "+a*scale+unit;
    q("#tile-b").textContent="B · "+b*scale+unit;
    q(".tile-meter i").style.width=(a/(a+b)*100)+"%";
    q("#tile-at").textContent=pretty(x);
    q("#tile-width").textContent="连续 "+n*bytes+" 字节";
    const segment=q(".tile-strip i");
    segment.style.width=(n/side*100)+"%";
    segment.style.left=(start/side*100)+"%";
    q(".tile-strip").style.setProperty("--mark",((x+.5)/side*100)+"%");
    bar(column);
    const first=pretty(start*bytes), next=pretty((side+start)*bytes);
    const line="B 的第 "+pretty(start)+" 到 "+pretty(start+n-1)+" 列";
    column.setAttribute("aria-valuetext","下标 "+pretty(x)+"，"+line+"，连续 "+n*bytes+" 字节");
    const formula=[a/1024+" KiB + "+b/1024+" KiB",
      (a+b)/1024+" KiB × "+steps+" 步",
      (a+b)*steps/1024**2+" MiB × "+rows+" × "+cols+" 块"][level];
    q("#tile-choice").textContent=current+" · "+formula+" = "+sum;
    q("#tile-offset").textContent=line+"，连续 "+n*bytes+" 字节。前两行这段的起始偏移分别是 "+
      first+" 和 "+next+" 字节，相隔 "+pretty(side*bytes)+" 字节。";
  };
  shapes.forEach(button=>button.onclick=()=>{m=+button.dataset.tile;update();});
  sums.forEach(button=>button.onclick=()=>{level=+button.dataset.ledger;update();});
  column.oninput=update;
  q(".lab-reset").onclick=()=>{m=128;level=0;column.value=192;update();};
  if(typeof addExperimentLink==="function") addExperimentLink(root,4,
    ([h,w,s,x])=>((h===128 && w===256) || (h===256 && w===128)) && s>=0 && s<=2 && x>=0 && x<side,
    ([h,,s,x])=>{m=h;level=s;column.value=x;},
    ()=>[m,m===128?256:128,level,+column.value],update);
  update();
  show(root);
}]);
