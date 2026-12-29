// Shared by the diary and the experiment. Inputs are the four public sRGB thumbnails.
(async () => {
  "use strict";
  if (window.siteRecovery) await window.siteRecovery;
  const sizes = [1, 9, 33, 81];
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const hex = rgb => "#" + rgb.map(n => n.toString(16).padStart(2, "0")).join("").toUpperCase();
  const two = n => String(n).padStart(2, "0");
  const decode = Array.from({length:256}, (_, i) => {
    const s = i/255;
    return s <= 0.04045 ? s/12.92 : ((s + 0.055)/1.055)**2.4;
  });
  function encode(v) {
    const s = v <= 0.0031308 ? 12.92*v : 1.055*v**(1/2.4) - 0.055;
    return Math.round(255*clamp(s, 0, 1));
  }
  function pen(rgb) {
    const [r,g,b] = rgb.map(n => decode[n]);
    return .2126*r + .7152*g + .0722*b > .181 ? "#010409" : "#ffffff";
  }
  function patch(pixels, w, h, x, y, side) {
    const r = (side-1)/2;
    const left = Math.max(0,x-r), top = Math.max(0,y-r);
    const end = Math.min(w,x+r+1), bottom = Math.min(h,y+r+1);
    const count = (end-left)*(bottom-top);
    const raw = [0,0,0], light = [0,0,0];
    for (let row=top; row<bottom; row++) {
      for (let col=left; col<end; col++) {
        const index = (row*w+col)*4;
        for (let j=0;j<3;j++) {
          const value = pixels[index+j];
          raw[j] += value;
          light[j] += decode[value];
        }
      }
    }
    return {count, left, top, end, bottom,
      a:raw.map(v=>Math.round(v/count)), b:light.map(v=>encode(v/count))};
  }

  // Canvas is never displayed or scaled here. Read at the encoded image size.
  async function openPhoto(frame) {
    const img = new Image();
    img.alt = frame.alt;
    img.draggable = false;
    await new Promise((resolve,reject) => {
      img.onload = resolve;
      img.onerror = reject;
      img.src = frame.url;
    });
    if (img.naturalWidth!==frame.w || img.naturalHeight!==frame.h) throw Error("image size");
    const c = document.createElement("canvas");
    c.width=frame.w; c.height=frame.h;
    const ctx = c.getContext("2d",{willReadFrequently:true,colorSpace:"srgb"});
    ctx.drawImage(img,0,0);
    const pixels = ctx.getImageData(0,0,frame.w,frame.h).data;
    c.width=c.height=0;
    return {img,pixels};
  }

  function painted(ink, rgb, checker) {
    ink.style.setProperty("--ink",hex(rgb));
    ink.style.setProperty("--type",pen(rgb));
    ink.querySelector("b").textContent=hex(rgb);
    ink.querySelector("small").textContent=checker?"灰度 "+rgb[0]:"RGB "+rgb.join(" · ");
  }

  function compare(root, checker, a, b) {
    painted(root.querySelector('[data-ink="plain"]'),a,checker);
    painted(root.querySelector('[data-ink="light"]'),b,checker);
    const delta=root.querySelector(".opt-delta");
    const diff=b.map((v,j)=>Math.abs(v-a[j]));
    const index=diff.indexOf(Math.max(...diff));
    delta.querySelector("span").textContent=checker?"两者相差":"逐通道差值 · R G B";
    delta.querySelector("b").textContent=checker?diff[0]+" 级":diff.join(" · ");
    const key=["红","绿","蓝"][index];
    const axis=checker?"灰度":diff[index]?key+"色通道（"+"RGB"[index]+"）":"红色通道（R）";
    delta.querySelector("small").textContent=axis+"对比。上条为直接平均，下条为线性光平均。";
    delta.querySelectorAll(".opt-meter i").forEach((e,i)=>{
      e.style.setProperty("--value",100*[a,b][i][index]/255+"%");
    });
  }

  function install(root) {
    const one = query=>root.querySelector(query);
    const many = query=>Array.from(root.querySelectorAll(query));
    const tech=root.dataset.mode==="linear";
    const slides=many("button[data-scene]");
    const frames=new Map();
    for (const btn of slides) {
      btn.disabled=false;
      const n=Number(btn.dataset.scene), img=btn.querySelector("img");
      if(n) frames.set(n, {...btn.dataset, url:img.src, w:Number(img.getAttribute("width")), h:Number(img.getAttribute("height")),
        start:btn.dataset.start.split(".").map(Number), other:btn.dataset.other.split(".").map(Number)});
    }
    const box=one(".opt-photo"), win=one(".opt-window"), button=one(".opt-view");
    const note=one(".opt-feedback"), status=one(".opt-result");
    const board=one(".opt-test"), slider=one('input[type="range"]');
    const linked=one(".opt-peer"), initialLink=linked?.getAttribute("href");
    const home=n=>n?[n,...frames.get(n).start]:[0,50,0,0];
    const validate=([n,x,y,side])=>{
      if(n===0)return tech&&x>=0&&x<=100&&y===0&&side===0;
      const f=frames.get(n);
      return !!f&&x>=0&&x<f.w&&y>=0&&y<f.h&&sizes.includes(side);
    };
    let state=home(tech?0:1), current=null, color=null;
    let serial=0, resetShare;
    let savedWhite=50;
    const tiles=[];
    if(tech) {
      // The first 50 cells form a checkerboard. Distribute smaller steps over it.
      for(let i=0;i<100;i++) {
        const tile=document.createElement("i");
        const parity=(Math.floor(i/10)+i)%2;
        tiles.push([tile,50*parity+(Math.floor(i/2)*17)%50]);
        one(".opt-checker").append(tile);
      }
      one(".opt-rule").hidden=false;
      slider.oninput=()=>choose([0,Number(slider.value),0,0]);
      for(const b of many("[data-white]"))b.onclick=()=>choose([0,Number(b.dataset.white),0,0]);
    }
    const speak=(text,raw="")=>{
      note.textContent=text;
      note.hidden=!text;
      if(raw) {
        const field=document.createElement("input");
        field.readOnly=true;field.value=raw;
        field.setAttribute("aria-label","色号");
        note.append(field);
        field.focus();field.select();
      }
    };
    function pair() {
      if(!linked)return;
      const u=new URL(initialLink,location.href);
      if(state[0])u.searchParams.set(tech?"swatch":"linear",state.join("."));
      linked.setAttribute("href",u.pathname+u.search+u.hash);
      if(tech)linked.firstChild.nodeValue=state[0]?"把这个取色点做成色卡 ":"去相册挑一种蓝 ";
    }
    function monochrome(white) {
      savedWhite=white;
      slider.value=white;
      slider.style.setProperty("--amount",white+"%");
      slider.setAttribute("aria-valuetext",white+" 个白格，"+(100-white)+" 个黑格");
      one("output").textContent=white+" / 100";
      one(".opt-frame").textContent=white+" 白 · "+(100-white)+" 黑";
      tiles.forEach(([tile,order])=>tile.classList.toggle("white",order<white));
      for(const b of many("[data-white]"))b.setAttribute("aria-pressed",String(Number(b.dataset.white)===white));
      const a=Math.round(255*white/100),b=encode(white/100);
      compare(root,true,[a,a,a],[b,b,b]);
      status.textContent=white+" 个白格。直接平均 "+a+"，线性光平均 "+b+"。";
      one(".opt-instructions").textContent="把白格调到 20 格，再试一次全白。也可以换成照片，点一点明暗交界的地方。";
    }
    // The loupe always shows the 9 x 9 neighbourhood; sampling size stays independent.
    const lens=one("[data-lens]"),pane=one(".opt-loupe"),zoom=one(".opt-pixel");
    const steps=many("[data-step]");
    const directions={Left:[-1,0],Right:[1,0],Up:[0,-1],Down:[0,1]};
    function move(dx,dy) {
      const [n,x,y,s]=state, f=frames.get(n);
      if(!current||!f||x+dx<0||x+dx>=f.w||y+dy<0||y+dy>=f.h)return;
      choose([n,x+dx,y+dy,s]);
    }
    function loupe() {
      if(!current||pane.hidden)return;
      const [n,x,y]=state,{w,h}=frames.get(n);
      const ctx=one(".opt-pixel canvas").getContext("2d");
      for(let j=0;j<9;j++)for(let i=0;i<9;i++){
        const a=x+i-4,b=y+j-4,index=4*(b*w+a);
        const valid=a>=0&&a<w&&b>=0&&b<h;
        ctx.fillStyle=valid?hex(Array.from(current.pixels.subarray(index,index+3))):
          (i+j)%2?"#203653":"#152841";
        ctx.fillRect(i*20,j*20,20,20);
      }
      ctx.fillStyle="#0c1a3544";
      for(let i=1;i<9;i++){
        ctx.fillRect(i*20,0,1,180);
        ctx.fillRect(0,i*20,180,1);
      }
      ctx.lineWidth=6;ctx.strokeStyle="#0a1630";ctx.strokeRect(80,80,20,20);
      ctx.lineWidth=3;ctx.strokeStyle="#ffffff";ctx.strokeRect(80,80,20,20);
      for(const b of steps){
        const [dx,dy]=directions[b.dataset.step];
        b.setAttribute("aria-disabled",String(x+dx<0||x+dx>=w||y+dy<0||y+dy>=h));
      }
    }
    lens.hidden=false;
    lens.onclick=()=>{
      pane.hidden=!pane.hidden;
      lens.setAttribute("aria-expanded",String(!pane.hidden));
      loupe();
    };
    for(const b of steps)b.onclick=()=>move(...directions[b.dataset.step]);
    zoom.onclick=e=>{
      if(!current)return;
      if(!e.detail){choose(home(state[0]));return;}
      const r=zoom.querySelector("canvas").getBoundingClientRect();
      const offset=(v,total)=>clamp(Math.floor(9*v/total)-4,-4,4);
      move(offset(e.clientX-r.left,r.width),offset(e.clientY-r.top,r.height));
    };
    function sample() {
      const [n,x,y,side]=state,f=frames.get(n);
      const {w,h}=f;
      const p=patch(current.pixels,w,h,x,y,side);
      loupe();
      color=p.b;
      const pos=(v,total)=>100*v/total+"%";
      const pin=one(".opt-pin"), area=one(".opt-area");
      pin.style.left=pos(x+.5,w);pin.style.top=pos(y+.5,h);
      Object.assign(area.style,{left:pos(p.left,w),top:pos(p.top,h),width:pos(p.end-p.left,w),height:pos(p.bottom-p.top,h)});
      one(".opt-pos").textContent="X "+x+"　Y "+y;
      one(".opt-n").textContent=p.count+" 个像素";
      one(".opt-frame").textContent=f.date;
      one(".opt-album").href="/life/album/#leaf-"+f.key;
      one("[data-spot]").lastChild.nodeValue=f.shortcut;
      for (const b of many("[data-edge]"))b.setAttribute("aria-pressed",String(+b.dataset.edge===side));
      if(tech)compare(root,false,p.a,p.b);
      else {
        painted(one(".opt-ink"),color,false);
        one(".opt-ink i").textContent=two(n)+" / "+two(frames.size);
        one(".opt-entry b").textContent=f.title;
        one(".opt-entry time").textContent=f.date;
        one(".opt-entry span").textContent=f.line;
      }
      one(".opt-instructions").textContent=(p.count<side*side?"到了边缘，只计算图内像素。":"")+
        (tech?"点照片换位置，切换取样框大小。":"点照片取色，色卡使用线性光平均。")+
        (matchMedia("(pointer:coarse)").matches?"点「精调」可逐格移动。":"方向键可微调，按住 Shift 每次移十格。");
      status.textContent=f.title+"，横坐标 "+x+"，纵坐标 "+y+"，"+p.count+" 个像素。"+
        (tech?"直接平均 "+hex(p.a)+"，":"")+"线性光平均 "+hex(p.b)+"。";
    }
    function ready(working) {
      win.setAttribute("aria-busy",String(working));
      button.disabled=lens.disabled=zoom.disabled=working||!current;
      for(const b of steps)b.disabled=working||!current;
      for(const b of many(".opt-tune button,[data-copy-tone],[data-save-tone]"))b.disabled=working||!current;
    }
    async function choose(values) {
      if(!validate(values))return;
      const token=++serial;
      state=values;
      const n=state[0], f=frames.get(n);
      if(token>1)resetShare?.();
      speak("");
      for (const b of slides)b.setAttribute("aria-pressed",String(Number(b.dataset.scene)===n));
      one(".opt-error").hidden=true;
      one(".opt-instructions").hidden=false;
      one(".opt-tune").hidden=!n;
      one(".opt-actions").hidden=!n;
      one(".opt-album").hidden=!n;
      box.hidden=!n;
      if(board)board.hidden=!!n;
      pair();
      if(!n){
        current=null;
        root.removeAttribute("data-photo");
        win.removeAttribute("aria-busy");
        monochrome(state[1]);
        return;
      }
      if(current?.n===n){sample();return;}
      current=null;
      ready(true);
      one(".opt-album").href="/life/album/#leaf-"+f.key;
      one(".opt-frame").textContent=f.date;
      root.dataset.photo="loading";
      one(".opt-instructions").hidden=true;
      try {
        f.promise??=openPhoto(f);
        const photo=await f.promise;
        if(token!==serial)return;
        current={n,...photo};
        button.querySelector("img")?.remove();
        button.prepend(current.img);
        root.dataset.photo="ready";
        one(".opt-instructions").hidden=false;
        sample();
        ready(false);
      } catch {
        f.promise=null;
        if(token!==serial)return;
        current=null;
        root.dataset.photo="error";
        one(".opt-error").hidden=false;
        one(".opt-album").href="/life/album/#leaf-"+f.key;
        status.textContent="照片载入失败。";
        ready(false);
      }
    }
    slides.forEach(b=>{b.onclick=()=>{const n=+b.dataset.scene;choose(n?home(n):[0,savedWhite,0,0]);};});
    for (const b of many("[data-edge]"))b.onclick=()=>choose([...state.slice(0,3),Number(b.dataset.edge)]);
    one("[data-home]").onclick=()=>choose(home(state[0]));
    one("[data-spot]").onclick=()=>choose([state[0],...frames.get(state[0]).other]);
    function pick(e) {
      if(!current)return;
      const f=frames.get(state[0]),r=current.img.getBoundingClientRect();
      if(!r.width||!r.height)return;
      const x=clamp(Math.floor((e.clientX-r.left)/r.width*f.w),0,f.w-1);
      const y=clamp(Math.floor((e.clientY-r.top)/r.height*f.h),0,f.h-1);
      if(x!==state[1]||y!==state[2])choose([state[0],x,y,state[3]]);
    }
    button.onclick=e=>e.detail?pick(e):choose(home(state[0]));
    button.onpointermove=e=>{if(e.pointerType==="mouse"&&e.buttons===1)pick(e);};
    button.onkeydown=zoom.onkeydown=e=>{
      const dir=e.key.startsWith("Arrow")?directions[e.key.slice(5)]:null;
      if(!current||!dir||e.metaKey||e.ctrlKey||e.altKey)return;
      e.preventDefault();
      const [n,x,y,s]=state, f=frames.get(n), by=e.shiftKey?10:1;
      choose([n,clamp(x+by*dir[0],0,f.w-1),clamp(y+by*dir[1],0,f.h-1),s]);
    };
    if(!tech){
      one("[data-copy-tone]").onclick=async()=>{
        const value=hex(color), token=serial;
        try {
          await navigator.clipboard.writeText(value);
          if(serial===token)speak("已复制 "+value);
        } catch {
          if(serial===token)speak("请复制色号 ",value);
        }
      };
      one("[data-save-tone]").onclick=()=>{
        const token=serial;
        speak("正在生成色卡…");
        saveCard(frames.get(state[0]),current.img,state,color)
          .then(()=>{if(serial===token)speak("色卡已生成，可在浏览器的下载中查看。");})
          .catch(()=>{if(serial===token)speak("未能保存，请稍后重试或复制色号。");});
      };
    }
    if(typeof addExperimentLink==="function"){
      resetShare=addExperimentLink(root,4,validate,values=>{state=values;},()=>state,()=>choose(state));
    }
    one(".opt-static").hidden=true;
    root.classList.add("opt-active");
    choose(state);
  }

  // Export only the chosen, already public picture and numeric settings.
  // Keep its full frame. A portrait sits on the same paper as a landscape.
  async function saveCard(frame,img,[n,x,y,side],color) {
    const paper=document.createElement("canvas");
    paper.width=1200;paper.height=1600;
    const g=paper.getContext("2d"), ink=hex(color), type=pen(color);
    const navy="#102947",soft="#4f6481",ivory="#f8f6ef";
    const serif='"Songti SC","Noto Serif CJK SC",serif';
    const sans='"PingFang SC","Microsoft YaHei",sans-serif';
    const mono='Menlo,Consolas,monospace';
    function rect(bg,left,top,w,h) {
      g.fillStyle=bg;g.fillRect(left,top,w,h);
    }
    function say(s,px,py,size,fg,face=sans,weight=500,align="left",max=1040) {
      g.textAlign=align;g.font=weight+" "+size+"px "+face;
      g.fillStyle=fg;g.fillText(s,px,py,max);
    }
    function circle(cx,cy,r,bg) {
      g.beginPath();g.arc(cx,cy,r,0,Math.PI*2);g.fillStyle=bg;g.fill();
    }
    rect(ivory,0,0,1200,1600);
    rect(ink,0,0,1200,15);
    circle(88,91,17,ink); circle(132,91,17,navy);
    say("给博客挑一种蓝",174,104,37,navy,serif,600);
    say("BLUE NOTES    "+two(n)+" / 04",1128,102,26,soft,mono,500,"right");
    // A tinted folio with corners from the print registration marks.
    g.save();
    g.globalAlpha=.15;
    rect(ink,72,155,1056,795);
    g.globalAlpha=.27;
    for(let j=0;j<4;j++){
      g.save();g.translate(j%2?1098:102,j>=2?920:185);g.scale(j%2?-1:1,j>=2?-1:1);
      rect(navy,0,0,32,2);rect(navy,0,0,2,32);g.restore();
    }
    g.restore();
    const zoom=Math.min(938/frame.w,680/frame.h),w=frame.w*zoom,h=frame.h*zoom;
    g.save(); g.translate(600,552); g.rotate((n%2?-1:1)*.032);
    g.shadowColor="#09203445";g.shadowBlur=34;g.shadowOffsetY=16;
    rect("#fffefb",-w/2-16,-h/2-16,w+32,h+32);
    g.shadowColor="transparent";
    g.drawImage(img,-w/2,-h/2,w,h);
    const cx=(x+.5)*zoom-w/2, cy=(y+.5)*zoom-h/2;
    circle(cx,cy,16,"#091931aa");circle(cx,cy,14,"white");circle(cx,cy,10,ink);
    g.restore();
    rect(ink,72,950,1056,272);
    say(ink,120,1086,103,type,mono,650);
    say("sRGB   "+color.join(" · "),126,1167,34,type,mono);
    say("X "+x+"   Y "+y,1078,1055,29,type,mono,500,"right");
    const size=(a,b)=>Math.min(b,a+(side+1)/2)-Math.max(0,a-(side-1)/2);
    say(size(x,frame.w)+" × "+size(y,frame.h)+" px",1078,1127,29,type,mono,500,"right");
    say(frame.title,72,1324,60,navy,serif,650);
    say(frame.date,1128,1320,29,soft,mono,500,"right");
    say(frame.line,74,1408,39,navy,serif);
    rect("#ced3d2",72,1474,1056,2);
    say("Rudy Chaplin",72,1543,31,navy,sans,600);
    say("delicate314.github.io",1128,1543,27,soft,mono,500,"right");
    const blob=await new Promise(resolve=>paper.toBlob(resolve,"image/png"));
    if(!blob)throw Error("PNG");
    const url=URL.createObjectURL(blob);
    const a=document.createElement("a");
    a.download="blue-"+frame.key+"-"+x+"-"+y+"-"+side+"-"+ink.slice(1)+".png";
    a.href=url;
    document.body.appendChild(a);a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),60000);
  }
  for(const fig of document.querySelectorAll(".article-lab.optics"))install(fig);
})();
