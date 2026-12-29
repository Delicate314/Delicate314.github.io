// Educational 4 x 4 example. One cell corresponds to 64 x 64 original pixels.
// The low and high bytes, side in cells, and zero-based candidate index are shareable.
(async () => {
  "use strict";
  if(window.siteRecovery)await window.siteRecovery;
  const root=document.getElementById("windows-demo");
  if(!root)return;
  const one=s=>root.querySelector(s);
  const many=s=>Array.from(root.querySelectorAll(s));
  const lamps=many("[data-window]"),tiles=many(".win-tile");
  const preset=many("[data-block-preset]"),lengths=many("[data-block-size]");
  const choices=[0xffff^(1<<6),0xffff^(1<<10),1025,1024,65535,0];
  const label=["一","二","三","四"];
  const coordinate=(x,y)=>"("+x+", "+y+")";
  const lit=(bits,i)=>!!(bits&(1<<i));

  function grid(bits,side) {
    let left=4,top=4,right=-1,bottom=-1;
    for(let i=0;i<16;i++){
      if(!lit(bits,i))continue;
      const x=i%4,y=Math.floor(i/4);
      left=Math.min(left,x);right=Math.max(right,x);
      top=Math.min(top,y);bottom=Math.max(bottom,y);
    }
    const patches=[];
    for(let y=top;y<=bottom;y+=side){
      for(let x=left;x<=right;x+=side){
        const cx=x+Math.floor(side/2),cy=y+Math.floor(side/2);
        const outside=cx>=4||cy>=4;
        const keep=!outside&&lit(bits,cy*4+cx);
        patches.push({x,y,cx,cy,outside,keep});
      }
    }
    return patches;
  }

  function validate([lo,hi,side,k]){
    if(![lo,hi,side,k].every(Number.isSafeInteger))return false;
    if(!(lo>=0&&lo<256&&hi>=0&&hi<256&&side>=2&&side<=4&&k>=0))return false;
    const n=grid(lo+256*hi,side).length;
    return n?k<n:k===0;
  }
  let bits=choices[0],side=4,index=0,resetLink;
  const packed=()=>[bits&255,bits>>8,side,index];
  const output=one(".win-output");
  const switches=Array.from({length:4},(_,i)=>{
    const b=document.createElement("button");
    b.type="button";
    b.append(document.createElement("b"),document.createElement("span"));
    b.onclick=()=>{index=i;resetLink?.();draw();};
    output.appendChild(b);
    return b;
  });
  function draw() {
    const all=grid(bits,side);
    if(index>=all.length)index=0;
    const patch=all[index];
    const kept=all.filter(p=>p.keep).length;
    const total=lamps.reduce((n,_,i)=>n+Number(lit(bits,i)),0);
    one(".win-total b").textContent=total+" / 16";
    one("#win-width").textContent=side*64+" px";
    one("#win-total").textContent=all.length;
    one("#win-kept").textContent=kept;
    one(".win-description").textContent="亮灯 "+total+" 盏，块边长 "+side+" 格，候选 "+all.length+" 个，留下 "+kept+" 个。";
    preset.forEach((b,i)=>b.setAttribute("aria-pressed",String(bits===choices[i])));
    lengths.forEach(b=>b.setAttribute("aria-pressed",String(side===+b.dataset.blockSize)));
    switches.forEach((b,i)=>{
      const p=all[i];
      b.hidden=!p;
      if(!p)return;
      b.setAttribute("aria-pressed",String(i===index));
      b.dataset.verdict=p.keep?"keep":"skip";
      b.querySelector("b").textContent=coordinate(p.x*64,p.y*64);
      b.querySelector("span").textContent=p.outside?"越界":p.keep?"留下":"灯暗";
    });
    output.hidden=!patch;
    for(const [i,b] of lamps.entries()){
      const x=i%4,y=Math.floor(i/4),on=lit(bits,i);
      const selected=!!patch&&patch.cx===x&&patch.cy===y;
      const covered=!!patch&&x>=patch.x&&y>=patch.y&&x<patch.x+side&&y<patch.y+side;
      b.setAttribute("aria-pressed",String(on));
      b.dataset.inside=String(covered);
      b.dataset.selected=String(selected);
      b.setAttribute("aria-label","第 "+(y+1)+" 排第 "+(x+1)+" 列"+(selected?"，取样格":""));
      tiles[i].dataset.lit=String(on);
    }
    many(".win-water i").forEach((r,x)=>{
      const count=[0,1,2,3].reduce((v,y)=>v+Number(lit(bits,4*y+x)),0);
      r.style.setProperty("--light",String(count/4));
    });
    one(".win-geometry").style.display=patch?"":"none";
    one("#win-origin").textContent=patch?coordinate(patch.x*64,patch.y*64):"—";
    one("#win-probe").textContent=patch?coordinate(patch.cx,patch.cy):"—";
    const status=one(".win-hit"), heading=one("#win-state"),why=one("#win-why");
    status.dataset.verdict=!patch?"empty":patch.keep?"keep":"skip";
    if(!patch){
      heading.textContent="没有候选框";
      why.textContent="没有一扇亮窗，找不到起点。试着点亮左上角和第三排第三列。";
      return;
    }
    const {x,y,cx,cy,keep,outside}=patch;
    for(const outline of many(".win-outline,.win-boundary")){
      for(const [k,v] of Object.entries({x,y,width:side,height:side}))outline.setAttribute(k,v*20);
    }
    const start=one(".win-start"),cross=one(".win-cross");
    start.setAttribute("cx",x*20);
    start.setAttribute("cy",y*20);
    cross.setAttribute("transform","translate("+((x+side/2)*20)+" "+((y+side/2)*20)+")");
    heading.textContent=keep?"留下这个坐标":outside?"中心越界，跳过":"取样格没亮，跳过";
    const centre=coordinate(x*64+side*32,y*64+side*32);
    const cell=coordinate(cx,cy);
    const spot=outside?"":("第"+label[cy]+"排第"+label[cx]+"列");
    if(bits===choices[0]&&side===4)why.textContent="第三排第三列亮着。候选框虽然覆盖十六扇窗，这一步只查一格。";
    else if(bits===choices[1]&&side===4)why.textContent="还是十五盏灯，唯一的暗窗正好落在第三排第三列。";
    else if(bits===choices[2]&&side===4)why.textContent="左上角确定起点，第三排第三列负责被查到。两盏灯就够了。";
    else why.textContent="原图中心 "+centre+"，换到小图是 "+cell+"。"+
      (outside?"横纵下标都只能在 0 到 3 之间。":spot+(keep?"亮着。":"是暗的。"));
  }
  function change(value,s=side) {
    bits=value;side=s;index=0;
    resetLink?.();
    draw();
  }
  preset.forEach((b,i)=>{b.onclick=()=>change(choices[i]);});
  lengths.forEach(b=>{b.onclick=()=>change(bits,Number(b.dataset.blockSize));});
  lamps.forEach((b,i)=>{
    b.disabled=false;
    b.tabIndex=i===0?0:-1;
    b.onclick=()=>{
      const previous=grid(bits,side)[index];
      bits^=1<<i;
      index=previous?Math.max(0,grid(bits,side).findIndex(p=>p.x===previous.x&&p.y===previous.y)):0;
      resetLink?.();draw();
    };
    b.onfocus=()=>{for(const lamp of lamps)lamp.tabIndex=lamp===b?0:-1;};
    b.onkeydown=e=>{
      if(e.metaKey||e.ctrlKey||e.altKey||e.shiftKey)return;
      const target={ArrowLeft:Math.max(i-i%4,i-1),ArrowRight:Math.min(i-i%4+3,i+1),
        ArrowUp:i>=4?i-4:i,ArrowDown:i<12?i+4:i,Home:0,End:15}[e.key];
      if(!Number.isInteger(target))return;
      e.preventDefault();lamps[target].focus({preventScroll:true});
    };
  });
  if(typeof addExperimentLink==="function"){
    resetLink=addExperimentLink(root,4,validate,([lo,hi,s,i])=>{
      bits=lo+hi*256;side=s;index=i;
    },packed,draw);
  }
  draw();
  one(".win-live").hidden=false;
  one(".win-presets").hidden=false;
  one(".win-static").hidden=true;
  root.classList.add("ready");
})();
