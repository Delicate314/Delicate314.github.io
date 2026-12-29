// This file is requested only from a public article, on the first "分享卡片".
(() => {
  "use strict";
  const by=id=>document.getElementById(id);
  const modal=by("postcard");
  if(!modal||modal.hasAttribute("data-ready"))return;
  const save=by("postcard-save"), close=by("postcard-close"), retry=by("postcard-retry");
  const preview=by("postcard-shot"), progress=by("postcard-wait"), status=by("postcard-status");
  const proof=modal.querySelector(".postcard-proof"), choices=Array.from(modal.querySelectorAll("[data-stock]"));
  const canonical=new URL(document.querySelector('link[rel="canonical"]').href);
  const topic=modal.dataset.topic==="life"?"生活日志":"技术博客";
  const date=document.querySelector(".post-heading time").dateTime.replaceAll("-",".");
  const title=document.querySelector(".post-heading h1").textContent.trim();
  const meta=name=>document.querySelector('meta[property="og:'+name+'"]').content;
  const lead=meta("description").trim(), coverPath=new URL(meta("image")).pathname;
  const catPath="/assets/cat.svg";
  const [size,bitmap]=modal.dataset.matrix.split(".");
  const mask=atob(bitmap), n=Number(size);
  if(!/^\/posts\/[a-z0-9-]+\/$/.test(canonical.pathname)||!/^\/assets\/[a-z0-9-]+\.webp$/.test(coverPath)||
     !Number.isInteger(n)||n<29||n>185||mask.length!==Math.ceil(n*n/8))return;
  const palettes={
    ink:{bg:"#0b2241",sky:"#122f57",text:"#fffdf5",copy:"#d7e6f7",label:"#9ebeda",ink:"#93efdd",
      line:"#355878",stamp:"#ffbd91",sea:"#112f51",tide:"#24476a",mist:"#235582",light:"#ffce93"},
    paper:{bg:"#fcf6e9",sky:"#fffdf5",text:"#122b4b",copy:"#324863",label:"#4d6680",ink:"#156980",
      line:"#c8ced0",stamp:"#bd573f",sea:"#c5d9e5",tide:"#aec9db",mist:"#b5d3e0",light:"#bd5835"}
  };
  const sans='"PingFang SC", "Microsoft YaHei", -apple-system, "Noto Sans CJK SC", sans-serif';
  const mono='"SFMono-Regular",Consolas,"Liberation Mono",monospace';
  const font=(weight,px,face=sans)=>weight+" "+px+"px "+face;
  const space=text=>text.replace(/\s+/g," ").trim();

  // Measure against the actual device fonts. Keep numbers, English words and
  // closing punctuation together; fit the whole title before laying out the lead.
  function chunks(value) {
    const text=space(value);
    const units=text.match(/[0-9A-Za-z]+(?:[-./_][A-Za-z0-9]+)*[%×]?|./gu)||[];
    const out=[];
    for(const u of units){
      if(out.length&&(/^[，。、：？！；)）”’》」】〉…,.!?%\-—\s]/.test(u)||/[“《（「【‘〈(]$/.test(out[out.length-1])))out[out.length-1]+=u;
      else out.push(u);
    }
    return out;
  }
  function wrap(ctx,value,width) {
    const lines=[];
    let line="";
    for(const chunk of chunks(value)){
      if(ctx.measureText(line+chunk.trimEnd()).width<=width){line+=chunk;continue;}
      if(line)lines.push(line.trimEnd());
      line=chunk;
      if(ctx.measureText(chunk.trimEnd()).width<=width)continue;
      line="";
      for(const char of chunk) {
        if(line&&ctx.measureText(line+char).width>width){lines.push(line);line="";}
        line+=char;
      }
    }
    if(line.trim())lines.push(line.trim());
    return lines;
  }
  const maxText=955;
  function balance(ctx,value,lines,heading=false) {
    if(lines.length<2)return lines;
    const tokens=chunks(value);
    if(lines.length===2){
      let best=Infinity,first,second;
      for(let k=1;k<tokens.length;k++){
        const a=tokens.slice(0,k).join("").trim(),b=tokens.slice(k).join("").trim();
        const w=ctx.measureText(a).width,h=ctx.measureText(b).width;
        if(!a||!b||Math.max(w,h)>maxText)continue;
        const pause=/[，。？！、]/.test(a.slice(-1));
        const penalty=Math.abs(w-h)+(pause?0:heading?maxText:256)+(/^\d/.test(b)&&/[一二三四五六七八九十\d]$/.test(a)?90:0);
        if(penalty<best){first=a;second=b;best=penalty;}
      }
      if(first)return [first,second];
    }
    // Avoid a one-character last line in a longer paragraph.
    const n=lines.length;
    if(ctx.measureText(lines[n-1]).width<maxText*.33){
      for(let pct=97;pct>=68;pct-=3){
        const loose=wrap(ctx,value,maxText*pct/100);
        if(loose.length!==n)break;
        lines=loose;
      }
    }
    return lines;
  }
  // Preserve a four-module white border. A 53-module code now has six
  // pixels per module before the image is scaled down for a phone.
  const chartQr={x:724,y:1104,size:320};
  function layout(ctx,run) {
    let heading,pt;
    for(pt=72;pt>=30;pt-=2){
      ctx.font=font(700,pt);
      heading=wrap(ctx,title,maxText);
      if(heading.length<=2||pt<=48&&heading.length*Math.ceil(pt*1.22)<=186)break;
    }
    heading=balance(ctx,title,heading,true);
    const h=Math.round(pt*1.26);
    const remaining=(run?375:397)-heading.length*h-23;
    let paragraph,px;
    const body=run?run.label:lead, min=run?26:32;
    for(px=39;px>=min;px--){
      ctx.font=font(400,px);
      paragraph=wrap(ctx,body,maxText);
      if(paragraph.length*Math.round(1.51*px)<=remaining||px===min)break;
    }
    const step=Math.round(1.51*px),count=Math.max(1,Math.floor(remaining/step));
    if(paragraph.length>count){
      paragraph=paragraph.slice(0,count);
      let tail=Array.from(paragraph.pop());
      while(tail.length&&ctx.measureText(tail.join("")+"…").width>maxText)tail.pop();
      paragraph.push(tail.join("").replace(/[，、：；\s]$/,"")+"…");
    }else paragraph=balance(ctx,body,paragraph);
    return {heading,pt,h,paragraph,px,step};
  }

  function code(ctx,grid) {
    // Integer modules, including a four-module quiet zone inside the white paper.
    const width=grid?grid.length:n;
    const step=Math.floor((grid?chartQr.size:240)/width), half=Math.floor(width*step/2);
    const left=(grid?chartQr.x+chartQr.size/2:906)-half;
    const top=(grid?chartQr.y+chartQr.size/2:1276)-half;
    ctx.save();
    ctx.fillStyle="#09182b";
    for(let y=0;y<width;y++)for(let x=0;x<width;x++){
      const i=y*width+x;
      if(grid?grid[y][x]:mask.charCodeAt(i>>3)&(128>>(i&7)))
        ctx.fillRect(left+x*step,top+y*step,step,step);
    }
    ctx.restore();
  }

  function seafront(ctx,c) {
    // A little headland at the foot of the card, below the signature.
    const wave=(fill,d)=>{ctx.fillStyle=fill;ctx.fill(new Path2D(d));};
    wave(c.sea,"M0 1378Q84 1364 192 1378T425 1370Q525 1352 627 1368T872 1368L1080 1333V1440H0Z");
    wave(c.tide,"M0 1420Q96 1378 201 1401T441 1392Q494 1392 557 1372L596 1360 619 1356 656 1360 695 1383Q725 1395 826 1404T1080 1394V1440H0Z");
    wave(c.line,"M532 1400L559 1378 579 1373 607 1342 632 1344 650 1358 675 1367 718 1396 648 1380 577 1388Z");
    wave(c.ink,"M610 1344L614 1297H628L631 1347Z");
    wave(c.tide,"M624 1297H628L632 1347H625Z");
    wave(c.stamp,"M613 1310H629L630 1319H612ZM608 1284L621 1272 634 1284ZM608 1295H634V1299H608Z");
    ctx.fillStyle=c.light;ctx.fillRect(615,1286,12,7);
    const lamp=ctx.createRadialGradient(621,1290,0,621,1290,62);
    lamp.addColorStop(0,c.light+"66");lamp.addColorStop(1,c.light+"00");
    ctx.fillStyle=lamp;ctx.fillRect(559,1228,124,124);
    ctx.fillStyle=c.light;
    for(let i=0;i<9;i++)ctx.fillRect(578+i*39,1400+(i*7)%22,8+(i%4)*5,2);
    ctx.fillStyle=c.ink;
    for(const [x,y,r] of [[533,1283,3],[659,1214,3],[717,1295,4],[581,1245,3],[693,1262,2]]){
      ctx.fillRect(x-r,y-1,2*r,2);ctx.fillRect(x-1,y-r,2,r*2);
    }
  }
  function paint(canvas,cover,cat,stock,run,grid) {
    const ctx=canvas.getContext("2d",{alpha:false});
    if(!ctx)throw Error("canvas");
    const c=palettes[stock], light=stock==="paper";
    const text=(s,x,y,style,color,align="left")=>{
      ctx.font=style;ctx.fillStyle=color;ctx.textAlign=align;
      ctx.textBaseline="middle";ctx.fillText(s,x,y);
    };
    const fill=ctx.createLinearGradient(0,30,50,1440);
    fill.addColorStop(0,c.sky);fill.addColorStop(.93,c.bg);
    ctx.fillStyle=fill;ctx.fillRect(0,0,1080,1440);
    const curve=(x,y,w,h,r)=>{
      ctx.beginPath();ctx.moveTo(x+r,y);
      ctx.arcTo(x+w,y,x+w,y+h,r);ctx.arcTo(x+w,y+h,x,y+h,r);
      ctx.arcTo(x,y+h,x,y,r);ctx.arcTo(x,y,x+w,y,r);ctx.closePath();
    };
    // Masthead. The cover uses the same file that was selected in Studio.
    if(cat){
      if(light){ctx.fillStyle="#163554";curve(51,24,70,70,17);ctx.fill();}
      ctx.imageSmoothingEnabled=false;
      ctx.drawImage(cat,57,30,58,56);ctx.imageSmoothingEnabled=true;
    }
    text("Delicate314",cat?135:55,62,font(700,42),c.text);
    text(date,1025,62,font(500,32,mono),c.copy,"right");
    ctx.save();
    curve(50,115,980,490,19);ctx.clip();
    const w=cover.naturalWidth,h=cover.naturalHeight, ratio=w/h;
    const scale=ratio<1.44||ratio>2.8?Math.min(980/w,490/h):Math.max(980/w,490/h);
    ctx.fillStyle=c.sea;ctx.fillRect(50,115,980,490);
    ctx.imageSmoothingQuality="high";
    ctx.drawImage(cover,540-w*scale/2,360-h*scale/2,w*scale,h*scale);
    ctx.restore();
    ctx.lineWidth=2;ctx.strokeStyle=c.line;curve(50,115,980,490,19);ctx.stroke();
    const {heading,pt,h:line,paragraph,px,step}=layout(ctx,run);
    const used=heading.length*line+paragraph.length*step+23;
    const offset=Math.max(0,Math.round(((run?375:397)-used)*.27));
    // Editorial labels and real article text, independent of comments and search state.
    text(topic,60,662+offset,font(600,30),c.ink);
    ctx.fillStyle=c.line;ctx.fillRect(207,661+offset,64,2);
    text(modal.dataset.minutes+" 分钟阅读",298,662+offset,font(500,29),c.label);
    if(run)text("演示参数",1019,662+offset,font(600,30),c.ink,"right");
    let y=705+offset+Math.round(line*.48);
    for(const s of heading){
      text(s,58,y,font(700,pt),c.text);y+=line;
    }
    y+=24+Math.round((step-line)/2);
    for(const s of paragraph){
      text(s,61,y,font(400,px),c.copy);y+=step;
    }
    ctx.save();
    ctx.setLineDash([7,10]);ctx.lineWidth=2;ctx.strokeStyle=c.line;
    ctx.beginPath();ctx.moveTo(54,1131);ctx.lineTo(grid?chartQr.x-28:1026,1131);ctx.stroke();ctx.restore();
    seafront(ctx,c);
    text("张辰菁",58,1215,font(600,43),c.text);
    text("Rudy Chaplin",221,1215,'italic 42px Georgia, "Times New Roman", serif',c.ink);
    text(canonical.hostname,61,1280,font(400,28,mono),c.copy);
    text(run?"扫码试试这组参数":"扫码阅读原文",61,1332,font(500,27),c.label);
    ctx.fillStyle="#fff";
    if(grid)curve(chartQr.x,chartQr.y,chartQr.size,chartQr.size,22);
    else curve(781,1151,250,250,20);
    ctx.fill();
    code(ctx,grid);
  }

  // The article card stays available offline once its own art is cached.
  // Collect exactly one validated demonstration at the time the dialog opens.
  // Do not copy location.search, the selection, comments or anything from storage.
  const option=document.createElement("label"), attach=document.createElement("input");
  const hint=document.createElement("span");
  option.className="postcard-run";
  attach.type="checkbox";
  attach.id="postcard-trial";
  attach.autocomplete="off";
  attach.setAttribute("aria-controls",preview.id);
  hint.setAttribute("aria-hidden","true");
  option.hidden=true;
  const prompt=document.createTextNode("附上这组参数");
  option.append(attach,prompt,hint);
  proof.after(option);

  function selectedRun(){
    const trial=typeof currentArticleExperiment==="function"&&currentArticleExperiment();
    if(!trial||canonical.origin!=="https://delicate314.github.io")return null;
    const sweep=trial.sweep && /^(?:pro-(?:decode|prefill|flight)|decode-window|prefill-window)$/.test(trial.key);
    if(!sweep&&!/^[a-z]{2,24}$/.test(trial.key))return null;
    const href=trial.snapshot(), values=href&&trial.parse(href);
    if(!Array.isArray(values))return null;
    if(sweep){
      if(!values.every(Number.isSafeInteger)||values[0]<1||values[0]>32768)return null;
      if(values.length!==1&&!(trial.key==="decode-window"&&values.length===2&&[1,2].includes(values[1]))&&
         !(trial.key==="pro-flight"&&values.length===2&&values[1]>=0&&values[1]<=800&&values[1]%10===0)&&
         !(trial.key==="pro-decode"&&values.length===3&&
         values[1]>=0&&values[1]<=2000000&&values[2]>=0&&values[2]<=30000&&(values[1]||values[2])))return null;
    }else if(values.length<2||values.length>5||!values.every(v=>Number.isSafeInteger(v)&&Math.abs(v)<=9999))return null;
    const key=trial.key, id=sweep||key==="pace"?key:key+"-demo";
    const path=canonical.pathname+"?"+key+"="+values.join(".")+"#"+id;
    if(href!==path||trial.root.id!==id)return null;
    const label=space(trial.describe(values));
    const short=key==="decode-window"?values[0]+" 个请求 · "+(["解码日志","逐条计时","整批平摊"][values[1]||0]):
      key==="pro-flight"?values[0]+" 并发"+(values.length===2?" · 间隔 "+values[1]+" ms":""):
      sweep?values[0]+(key.includes("prefill")?" Token":values.length===3?" 并发和筛选条件":" 并发"):"";
    return label&&label.length<=300?{href:canonical.origin+path,label,short}:null;
  }

  // Same-origin, opt-in only. A failed module must not result in an image
  // that promises a saved configuration but contains just the article URL.
  let library, misses=0, currentRun;
  async function runCode(href){
    if(!library){
      const path="/assets/uqr-013.js"+(misses?"?retry="+misses:"");
      library=new Promise((resolve,reject)=>{
        const t=setTimeout(()=>reject(Error("timeout")),9500);
        import(path).then(resolve,reject).finally(()=>clearTimeout(t));
      }).catch(()=>{
        ++misses;
        library=null;
        throw Error("qr");
      });
    }
    const {encode}=await library;
    const {data,size}=encode(href,{ecc:"Q",border:4});
    if(size<29||size>61||data.length!==size||data.some(row=>row.length!==size))throw Error("qr");
    return data;
  }

  function picture(src) {
    const existing=Array.from(document.images).find(img=>{
      if(!img.currentSrc||!img.complete||!img.naturalWidth)return false;
      const url=new URL(img.currentSrc);
      return url.origin===location.origin&&url.pathname===src;
    });
    if(existing)return Promise.resolve(existing);
    return new Promise((resolve,reject)=>{
      const img=new Image();
      const timer=setTimeout(()=>reject(Error("image")),12000);
      img.onload=()=>{clearTimeout(timer);resolve(img);};
      img.onerror=()=>{clearTimeout(timer);reject(Error("image"));};
      img.src=src;
    });
  }
  let generation=0, stock="ink", url=null;
  function release() {
    preview.hidden=save.hidden=true;
    preview.removeAttribute("src");save.removeAttribute("href");
    if(url)URL.revokeObjectURL(url);
    url=null;
  }
  async function draw(){
    if(!modal.open)return;
    if(document.activeElement===retry)(attach.checked?attach:close).focus({preventScroll:true});
    const ticket=++generation,run=attach.checked&&currentRun;
    hint.textContent=run?"扫码打开演示":"扫码读原文";
    const active=()=>ticket===generation&&modal.open;
    for(const b of choices)b.setAttribute("aria-pressed",String(b.dataset.stock===stock));
    proof.setAttribute("aria-busy","true");
    release();
    progress.hidden=false;
    progress.textContent="正在制作卡片…";
    retry.hidden=true;
    status.textContent="";
    let canvas, qrFailed=false;
    try{
      const [image,cat,grid]=await Promise.all([
        picture(coverPath), picture(catPath).catch(()=>null),
        run?runCode(run.href).catch(e=>{qrFailed=true;throw e}):null
      ]);
      if(!active())return;
      canvas=document.createElement("canvas");
      canvas.width=1080;canvas.height=1440;
      paint(canvas,image,cat,stock,run,grid);
      const file=await new Promise(resolve=>canvas.toBlob(resolve,"image/png"));
      if(!active())return;
      if(!file)throw Error("encode");
      url=URL.createObjectURL(file);
      preview.alt=topic+"《"+title+"》"+(run?"，扫码打开演示，"+run.label:"，含原文二维码");
      preview.src=url;
      if(preview.decode)await preview.decode();
      if(!active())return;
      save.download="Delicate314-"+canonical.pathname.split("/")[2]+"-"+stock+(run?"-demo":"")+".png";
      save.href=url;
      progress.hidden=true;
      preview.hidden=save.hidden=false;
      status.textContent=matchMedia("(pointer:coarse)").matches?"也可以长按图片保存":"PNG · 1080 × 1440";
    }catch{
      if(!active())return;
      release();
      progress.textContent=qrFailed?"演示二维码生成失败。":"这次没能生成卡片。";
      status.textContent=qrFailed?"可以重试，或取消勾选，分享原文。":"可以重试或复制文章链接。";
      retry.hidden=false;
    }finally{
      if(canvas)canvas.width=canvas.height=0;
      if(active())proof.setAttribute("aria-busy","false");
    }
  }
  for(const b of choices)b.addEventListener("click",()=>{
    if(stock!==b.dataset.stock){stock=b.dataset.stock;draw();}
  });
  retry.addEventListener("click",draw);
  close.addEventListener("click",()=>modal.close());
  attach.addEventListener("change",draw);
  modal.addEventListener("close",()=>{
    if(!modal.open){generation++;release();currentRun=null;attach.checked=false;}
  });
  modal.addEventListener("postcardopen",()=>{
    try{currentRun=selectedRun();}catch{currentRun=null;}
    option.hidden=!currentRun;
    option.title=currentRun?.label||"";
    prompt.textContent=currentRun?.short?"附上 "+currentRun.short:"附上这组参数";
    modal.classList.toggle("has-run",!!currentRun);
    attach.checked=false;
    draw();
  });
  modal.setAttribute("data-ready","");
})();
