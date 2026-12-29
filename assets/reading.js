(() => {
  "use strict";
  const $ = (s, scope = document) => scope.querySelector(s);
  const $$ = (s, scope = document) => Array.from(scope.querySelectorAll(s));
  document.documentElement.dataset.reader = "ready";

  // Only include a validated experiment state in the paper copy. The page URL
  // can also contain search terms and unrelated parameters from a referrer.
  const paperLink=$(".post-heading .paper-source a");
  if (paperLink) {
    const original=new URL(paperLink.href);
    const show=url=>{
      // A PDF renderer may turn a same-document fragment into an internal
      // page jump. Encode one separator in an otherwise identical query so
      // the PDF keeps a web link. URLSearchParams reads the same numbers.
      const same=url.hash && url.origin===location.origin &&
        url.pathname===location.pathname && url.search===location.search;
      paperLink.href=same ? url.origin+url.pathname+url.search.replace(/[.-]/,s=>s==="."?"%2E":"%2D")+url.hash : url.href;
      paperLink.textContent=url.host+url.pathname+url.search+url.hash;
    };
    window.addEventListener("beforeprint",()=>{
      show(original);
      const trial=typeof currentArticleExperiment==="function"&&currentArticleExperiment();
      if (!trial) return;
      const path=trial.snapshot();
      if (!path || !trial.parse(path)) return;
      const url=new URL(path,original);
      if (url.origin===original.origin && url.pathname===original.pathname) show(url);
    });
    window.addEventListener("afterprint",()=>show(original));
  }

  // Fetch the card renderer only after a reader asks for a card.
  function postcards() {
    const modal=$("#postcard"), button=$("#postcard-open");
    if(!button || typeof modal?.showModal!=="function" ||
      typeof HTMLCanvasElement.prototype.toBlob!=="function" || typeof URL.createObjectURL!=="function")return;
    let busy=false, script, style, dismissed=false;
    function load(kind) {
      const sheet=kind==="style";
      const url=new URL(modal.dataset[sheet?"styleHref":"scriptSrc"],location.origin);
      if(url.origin!==location.origin||url.pathname!=="/assets/postcard."+(sheet?"css":"js"))throw Error("asset");
      return new Promise((resolve,reject)=>{
        const request=(attempt)=>{
          const node=document.createElement(sheet?"link":"script");
          const fail=()=>{
            clearTimeout(clock);
            node.onload=node.onerror=null;
            node.remove();
            if(attempt)reject(new Error(kind));
            else request(1);
          };
          const clock=setTimeout(fail,8000);
          node.onload=()=>{clearTimeout(clock);resolve();};
          node.onerror=fail;
          if(attempt)url.searchParams.set("retry","1");
          if(sheet){node.rel="stylesheet";node.href=url.href;}
          else node.src=url.href;
          document.head.append(node);
        };
        request(0);
      });
    }
    const cancel=()=>{dismissed=true;};
    const abandon=event=>{if(event.key==="Escape")cancel();};
    button.addEventListener("click",async()=>{
      if(busy || modal.open)return;
      const caption=$("span",button);
      dismissed=false;
      busy=true;
      button.setAttribute("aria-busy","true");
      addEventListener("pagehide",cancel,{once:true});
      addEventListener("keydown",abandon);
      try {
        if(!style||!script)caption.textContent="制作中…";
        if(!style)style=load("style").catch(e=>{style=null;throw e;});
        if(!script)script=load("script").catch(e=>{script=null;throw e;});
        await Promise.all([style,script]);
        if(!modal.hasAttribute("data-ready")){script=null;throw Error("painter");}
        caption.textContent="分享卡片";
        if(!dismissed&&!document.hidden&&modal.isConnected&&!$("dialog[open]")){
          modal.showModal();
          modal.dispatchEvent(new Event("postcardopen"));
        }
      }catch{
        caption.textContent="重试制卡";
      }finally{
        busy=false;
        button.removeAttribute("aria-busy");
        removeEventListener("pagehide",cancel);
        removeEventListener("keydown",abandon);
      }
    });
    button.hidden=false;
  }
  postcards();


  function select(group, button) {
    for (const btn of $$("button",group)) btn.setAttribute("aria-pressed", String(btn === button));
  }
  // Date links also work on paper and without JS. Enhance only this diary.
  const pairs=$("#same-days");
  if(pairs){
    const links=$$("nav a",pairs), pages=$$(".pair-sheet",pairs);
    const chosen=$("#link-pair",pairs), label=$("span",chosen);
    // Anchor all six URLs above the controls, even when the browser restores
    // a fragment after the deferred script. Without JS each pin stays by its page.
    pairs.classList.add("paired-index");
    let active=null;
    const reveal=(hash,scroll=false)=>{
      const link=links.find(a=>a.hash===hash)||links.find(a=>a.hash==="#pair-20240416")||links[0];
      if(active!==link){
        active=link;
        label.textContent="复制这一天";
        for(const a of links){
          if(a===link)a.setAttribute("aria-current","date");
          else a.removeAttribute("aria-current");
        }
        for(const page of pages)page.hidden=("#"+page.previousElementSibling.id)!==link.hash;
      }
      if(scroll&&(hash===link.hash||hash==="#same-days"))pairs.scrollIntoView({block:"start",behavior:"instant"});
    };
    reveal(location.hash,true);
    chosen.hidden=false;
    copyButton(chosen,label,()=>location.origin+location.pathname+active.hash,"链接已复制","复制这一天");
    for(const [i,a] of links.entries()){
      a.addEventListener("click",e=>{
        if(e.defaultPrevented||e.button||e.metaKey||e.altKey||e.ctrlKey||e.shiftKey)return;
        e.preventDefault();
        if(location.hash!==a.hash)history.pushState(null,"",a.hash);
        const box=pairs.getBoundingClientRect();
        reveal(a.hash,box.top<0||box.bottom>innerHeight);
      });
      a.addEventListener("keydown",e=>{
        if(e.altKey||e.ctrlKey||e.metaKey||e.shiftKey)return;
        const pos={ArrowRight:(i+1)%links.length,ArrowLeft:(i+links.length-1)%links.length,
                   Home:0,End:links.length-1}[e.key];
        if(!Number.isInteger(pos))return;
        e.preventDefault();
        links[pos].focus({preventScroll:true});
        links[pos].click();
      });
    }
    addEventListener("popstate",()=>reveal(location.hash,true));
    addEventListener("hashchange",()=>reveal(location.hash,true));
    addEventListener("pageshow",e=>{if(e.persisted)reveal(location.hash);});
  }

  const diagram = $("#sync-demo");
  if (diagram) {
    const a = $("#a-tail"), b = $("#b-tail"), needsB = $("#requires-b");
    const lanes = $$(".lane",diagram), ticks = $$(".ticks span",diagram);
    const reset = $("#sync-reset");
    function drawLane(lane,parts,end) {
      $$("i",lane).forEach((bar,i)=>{
        bar.style.width = parts[i]/end*100+"%";
        bar.textContent = parts[i] || "";
      });
    }
    function refresh() {
      // The two preparation stages always take 2 and 5 units in the essay.
      const ta=+a.value, tb=+b.value, linked=needsB.checked;
      const aReady=linked ? 5 : 2;
      const barrier=5+Math.max(ta,tb);
      const endB=5+tb;
      const byBlock=Math.max(aReady+ta,endB);
      const saved=barrier-byBlock;
      const global=diagram.dataset.mode==="barrier";
      const start=global ? 5 : aReady;
      const endA=start+ta;
      diagram.style.setProperty("--span",barrier);
      drawLane(lanes[0],[2,start-2,ta],barrier);
      drawLane(lanes[1],[5,0,tb],barrier);
      [0,2,5,barrier].forEach((time,i)=>{
        ticks[i].style.left=time/barrier*100+"%";
        ticks[i].textContent=time;
      });
      $("#sync-all").textContent=barrier;
      $("#sync-local").textContent=byBlock;
      $("#sync-saved").textContent=saved;
      [a,b].forEach(input=>{
        input.nextElementSibling.textContent=input.value;
        input.style.setProperty("--filled",(input.value-input.min)/(input.max-input.min)*100+"%");
        input.setAttribute("aria-valuetext",input.value+" 个时间单位");
      });
      const wait=start===2 ? "在第 2 格就能开始" : "从第 2 格等到第 5 格";
      $("#sync-summary").textContent=(global?"全局同步":"块级通知")+"时，A "+wait+"，最后在第 "+endA+" 格做完。B 在第 "+endB+" 格做完。";
      let why;
      if (linked) {
        why="A 用得到 B 的数据。即使一块一块通知，也得等到第 5 格，两种方案都是 "+barrier+" 格。";
      } else if (!saved) {
        why="按块通知让 A 少等 3 格。B 仍要做到第 "+endB+" 格，整段耗时没变。";
      } else if (saved===3 && endB===aReady+ta) {
        why="块级通知下，两条路径都能在第 "+endB+" 格做完，整段省下 3 格。";
      } else if (saved===3) {
        why="A 决定最后的完成时间。少等 3 格，整段也省下 3 格。";
      } else {
        why="按块通知后，A 提前 3 格做完，最后要等 B 收尾。整段只省下 "+saved+" 格。";
      }
      $("#sync-why").textContent=why;
      $(".sync-unit",diagram).textContent=(ta!==4 || tb!==1 || linked
        ? "正文按 A 用 4 格、B 用 1 格且互不依赖的初始值讲解。"
        : "每格一个时间单位。")+"示例只考虑两条路径的数据依赖，忽略通知本身的开销。";
    }
    const modes=$$(".time-controls button",diagram);
    function mode(button) {
      select(button.parentNode,button);
      diagram.dataset.mode=button.dataset.mode;
      refresh();
    }
    modes.forEach(button=>{button.onclick=()=>mode(button);});
    $$(".time-cases button",diagram).forEach(button=>{
      button.onclick=()=>{
        a.value=4;
        b.value=button.dataset.scenario==="short" ? 5 : 1;
        needsB.checked=button.dataset.scenario==="linked";
        mode(modes[1]);
      };
    });
    reset.onclick=()=>{
      a.value=a.defaultValue;
      b.value=b.defaultValue;
      needsB.checked=false;
      mode(modes[0]);
    };
    diagram.addEventListener("input",refresh);
    if (typeof addExperimentLink==="function") addExperimentLink(diagram,4,
      ([x,y,linked,kind])=>x>=1 && x<=7 && y>=1 && y<=7 && [0,1].includes(linked) && [0,1].includes(kind),
      ([x,y,linked,kind])=>{ a.value=x; b.value=y; needsB.checked=!!linked; mode(modes[kind]); },
      ()=>[+a.value,+b.value,+needsB.checked,Number(diagram.dataset.mode==="block")]);
    refresh();
    $$("[hidden]",diagram).forEach(el=>{el.hidden=false;});
  }

  // Product gradients in one scatter bucket, with a second bucket left untouched.
  const product = $("#product-demo");
  if (product) {
    const cells = $$(".tube-cell",product);
    const sliders = cells.map(cell=>$("input",cell));
    const include = $("#use-self",product), upstream = $("#product-upstream",product);
    const presets = $$("[data-factors]",product);
    const num = value => String(value).replace("-","−");
    const array = values => "["+values.map(num).join(", ")+"]";
    function update() {
      const x = sliders.map(s=>Number(s.value)), g = Number(upstream.value);
      const left = [], right = [], dx = [];
      let forward = include.checked ? 5 : 1;
      for (const v of x) {
        left.push(forward);
        forward *= v;
      }
      let suffix = 1;
      for (let i=x.length-1;i>=0;i--) {
        right[i] = suffix;
        dx[i] = g * left[i] * suffix;
        suffix *= x[i];
      }
      const original = include.checked ? suffix*g : 0;
      presets.forEach(btn=>btn.setAttribute("aria-pressed",String(btn.dataset.factors === x.join(","))));
      cells.forEach((cell,i)=>{
        const meter = sliders[i], pair = $$(".exclude b",cell);
        meter.style.setProperty("--filled",((x[i]+3)*100/6)+"%");
        $(".bulb b",cell).textContent = num(x[i]);
        pair[0].textContent = num(left[i]);
        pair[1].textContent = num(right[i]);
        $(".grad-value b",cell).textContent = num(dx[i]);
        cell.dataset.lit = dx[i] ? "1" : "0";
      });
      $("#product-settings").textContent = "原值 5 "+(include.checked ? "参与" : "不参与")+"，上游梯度为 "+num(g)+"。";
      $("#product-out").textContent = array([forward,7]);
      $("#product-gs").textContent = array(dx);
      $("#product-gp").textContent = array([original,g]);
      let note;
      const zeros = x.filter(v=>v===0).length;
      if (!g) note = "上游传回 0，所有梯度都乘上了 0。前向输出不受影响。";
      else if (zeros>1) note = "去掉任何一项，剩下的因子里都还有 0。三个输入的梯度同时归零。";
      else {
        const k = zeros ? x.indexOf(0) : 1, which = "abc"[k];
        note = (zeros ? "三个输入里，只有 "+which+" 的梯度非零" : "拿中间的 b 来看")+
          "。左积 "+num(left[k])+" × 右积 "+num(right[k])+" × 上游梯度 "+num(g)+" = "+num(dx[k])+"。";
      }
      $("#product-reading").textContent = note;
    }
    function setFactors(values) {
      sliders.forEach((s,i)=>{s.value=values[i];});
      update();
    }
    presets.forEach(btn=>{btn.onclick=()=>setFactors(btn.dataset.factors.split(","));});
    $("#product-reset",product).onclick = ()=>{
      include.checked=false;
      upstream.value="1";
      setFactors([2,0,3]);
    };
    product.addEventListener("input",update);
    if (typeof addExperimentLink==="function") addExperimentLink(product,5,
      ([x,y,z,self,g])=>[x,y,z].every(n=>n>=-3 && n<=3) && [0,1].includes(self) && [1,-2,0].includes(g),
      ([x,y,z,self,g])=>{ include.checked=!!self; upstream.value=g; setFactors([x,y,z]); },
      ()=>[...sliders.map(s=>+s.value),+include.checked,+upstream.value]);
    update();
    $$("[hidden]",product).forEach(el=>{el.hidden=false;});
  }

  // The first token is already present when subsequent generation starts.
  const pace = $("#pace");
  if (pace) {
    const controls=$$("input",pace);
    const [firstInput,genInput,countInput]=controls;
    const arrival=$$("#pace [data-arrival]");
    const dots=$("#pace-arrivals"), reset=$("#pace-reset");
    const fmt=n=>Number(n.toFixed(2));
    const describe=n=>Math.abs(fmt(n)-n)>1e-9 ? "约 "+fmt(n) : fmt(n);
    let stall=false;
    function updateClock() {
      const n=+countInput.value, first=+firstInput.value;
      const intervals=n-1;
      if (!intervals && !genInput.disabled) {
        genInput.dataset.previous=genInput.value;
        genInput.value=0;
      } else if (intervals && genInput.disabled) {
        genInput.value=genInput.dataset.previous ?? genInput.defaultValue;
      }
      genInput.disabled=!intervals;
      const after=intervals ? +genInput.value : 0;
      const total=first+after, ratio=total? first/total : 0;
      const average=intervals ? after/intervals : null;
      arrival[1].disabled=intervals<2 || !after;
      if (arrival[1].disabled) stall=false;
      select(arrival[0].parentNode,arrival[Number(stall)]);
      $(".pace-strip i",pace).style.width=ratio*100+"%";
      $(".pace-strip span",pace).style.width=(total? 1-ratio : 0)*100+"%";
      $("#first-ms").textContent=first+" ms";
      $("#gap-ms").textContent=intervals ? fmt(average)+" ms" : "—";
      $("#all-ms").textContent=total+" ms";
      controls.forEach((input,i)=>{
        const value=input.disabled ? 0 : +input.value;
        input.nextElementSibling.textContent=value+(i<2?" ms":"");
        input.style.setProperty("--filled",(value-input.min)/(input.max-input.min)*100+"%");
        input.setAttribute("aria-valuetext",value+(i<2?" 毫秒":" 个 Token"));
      });
      // Keep both endpoints fixed. Put half the generation budget in one gap,
      // then distribute the remaining half equally among every gap.
      const delay=Math.ceil(intervals/2);
      const at=j=>{
        if (!intervals) return first;
        if (!stall) return first+after*j/intervals;
        return first+after*.5*(j/intervals+Number(j>=delay));
      };
      const fragment=document.createDocumentFragment();
      for(let j=0;j<n;j++){
        const dot=document.createElement("i");
        dot.style.left=(total ? at(j)/total*100 : 0)+"%";
        if (stall && (j===delay-1 || j===delay)) dot.className="edge";
        fragment.append(dot);
      }
      dots.replaceChildren(fragment);
      const calc=$("#pace-calc"), why=$("#pace-why");
      if (!intervals) {
        calc.textContent="1 个 Token，0 个后续间隔";
        why.textContent="第一枚 Token 也是最后一枚。总耗时等于首 Token 时延，没有可供平均的后续间隔。";
        return;
      }
      const op=fmt(average)===average ? " = " : " ≈ ";
      calc.textContent=after+" ms ÷ "+intervals+" 个间隔"+op+fmt(average)+" ms";
      if (!after) {
        why.textContent="在这个示例里，所有 Token 同时到达，圆点叠在了一起。";
      } else if (intervals===1) {
        why.textContent="两枚 Token 之间只有一个间隔，最长间隔就是平均间隔。";
      } else if (stall) {
        const longest=at(delay)-at(delay-1);
        why.textContent="第 "+delay+" 个 Token 之后，等了 "+describe(longest)+" ms。其余间隔各为 "+describe(average/2)+" ms，平均值没变。";
      } else {
        why.textContent="每个圆点代表一个 Token。"+n+" 个 Token 均匀到达，最长间隔和平均间隔都是 "+describe(average)+" ms。";
      }
    }
    for (const button of arrival) {
      button.onclick=()=>{stall=button.dataset.arrival==="stall";updateClock();};
    }
    reset.onclick=()=>{
      genInput.disabled=false;
      for (const input of controls) input.value=input.defaultValue;
      stall=false;
      updateClock();
    };
    pace.addEventListener("input",updateClock);
    if (typeof addExperimentLink==="function") addExperimentLink(pace,4,
      ([first,after,n,pause])=>first>=0 && first<=1000 && first%10===0 && after>=0 && after<=2000
        && after%10===0 && n>=1 && n<=51 && (n>1 || !after)
        && (pause===0 || (pause===1 && n>2 && after>0)),
      ([first,after,n,pause])=>{
        firstInput.value=first;
        // Restoring a multi-token run after a single token must win over the old slider value.
        genInput.disabled=false;
        genInput.value=n===1 ? genInput.defaultValue : after;
        countInput.value=n; stall=!!pause;
      },
      ()=>[+firstInput.value,+genInput.value,+countInput.value,+stall],updateClock);
    updateClock();
    $$("[hidden]",pace).forEach(el=>{el.hidden=false;});
  }

  let clearManual,copySequence=0;
  function manualCopy(button, label, payload) {
    clearManual?.();
    const helper=document.createElement("div"), input=document.createElement("textarea");
    const note=document.createElement("span"), close=document.createElement("button");
    helper.className="manual-copy";
    note.textContent="浏览器没有自动复制，请手动复制已选中的内容。";
    close.type="button";
    close.textContent="收起";
    input.readOnly=true;
    input.spellcheck=false;
    input.setAttribute("aria-label",label);
    input.rows=Math.min(6,Math.max(2,payload.split("\n").length));
    input.value=payload;
    if(button.classList.contains("toc-copy")){
      note.textContent="链接已选中，请手动复制";
      note.id="toc-copy-note";
      input.setAttribute("aria-describedby",note.id);
    }
    helper.append(note,close,input);
    (button.closest(".post-heading,.code-wrap,.day-pairs header")||button).after(helper);
    if (button.classList.contains("toc-copy")) revealSection();
    input.focus();input.select();input.setSelectionRange(0,payload.length);
    clearManual=()=>{helper.remove();clearManual=null;};
    const dismiss=()=>{clearManual?.();button.focus({preventScroll:true});};
    close.addEventListener("click",dismiss);
    helper.addEventListener("keydown",e=>{if(e.key==="Escape"){e.stopPropagation();dismiss();}});
  }
  function copyButton(button, caption, text, copied, label) {
    const original = caption.textContent;
    const reset=()=>{
      const text=typeof label==="function"?label():original;
      if (caption.textContent!==text) caption.textContent=text;
    };
    let timer;
    button.onclick = async () => {
      clearTimeout(timer);
      const payload=text(), sequence=++copySequence;
      clearManual?.();
      reset();
      try {
        await navigator.clipboard.writeText(payload);
        if(sequence!==copySequence||payload!==text())return;
        caption.textContent = copied;
      } catch {
        if(sequence===copySequence && payload===text() && button.getClientRects().length){
          manualCopy(button,typeof label==="function"?label():label,payload);
        }
      }
      timer = setTimeout(reset,1800);
    };
    return reset;
  }
  copyButton($("#copy"), $("#copy span"), () => location.origin + location.pathname, "链接已复制", "复制文章链接");
  const sourceRows = new Map();
  for (const code of $$(".prose pre > code")) {
    const block = code.closest(".snippet");
    if (block) {
      const copy=$(".code-copy",block), wrap=$(".code-break",block);
      const together=$(".code-together",block);
      const pre=code.parentNode;
      copy.hidden=wrap.hidden=false;
      copyButton(copy,copy,()=>code.textContent,"已复制","复制代码");
      if(together){
        const first=$('.snippet[data-example="1"] pre code');
        if(first){
          const both=$("button",together);
          together.hidden=false;
          copyButton(both,both,()=>first.textContent+"\n"+code.textContent,"已复制两段","复制两段代码");
        }
      }
      wrap.onclick=()=>{
        const straight=block.classList.toggle("keep-lines");
        wrap.setAttribute("aria-pressed",String(!straight));
        if(straight && pre.scrollWidth>pre.clientWidth)pre.tabIndex=0;
        else {pre.removeAttribute("tabindex");pre.scrollLeft=0;}
      };
      // Only one stop in each gutter. Leave the original text and whitespace intact.
      let current;
      const change=link=>{
        if(current)current.tabIndex=-1;
        current=link;
        link.tabIndex=0;
      };
      const gutter=$$(".code-row",code).map((row,i)=>{
        const link=document.createElement("a");
        link.className="line-number";
        link.href="#"+row.id;
        link.setAttribute("aria-label","定位到第 "+(i+1)+" 行");
        link.title="第 "+(i+1)+" 行的链接";
        link.dataset.n=String(i+1);
        link.tabIndex=-1;
        link.addEventListener("focus",()=>change(link));
        link.addEventListener("keydown",e=>{
          if(e.metaKey||e.altKey||e.ctrlKey||e.shiftKey)return;
          const next={ArrowUp:i-1,ArrowDown:i+1,Home:0,End:gutter.length-1}[e.key];
          if(typeof next!=="number")return;
          e.preventDefault();
          gutter[next]?.focus();
        });
        row.prepend(link);
        sourceRows.set(link.hash,()=>change(link));
        return link;
      });
      if(gutter.length)change(gutter[0]);
      continue;
    }
    const wrapper = document.createElement("div"), pre = code.parentNode;
    const button = document.createElement("button");
    wrapper.className = "code-wrap";
    button.className = "subtle";
    button.type = "button";
    button.textContent = "复制代码";
    button.setAttribute("aria-live","polite");
    pre.before(wrapper);
    wrapper.append(button,pre);
    copyButton(button,button,() => code.textContent,"已复制","复制代码");
  }
  if(sourceRows.size){
    const follow=()=>sourceRows.get(location.hash)?.();
    follow();
    addEventListener("hashchange",follow);
  }
  for (const table of $$(".prose table")) {
    const wrapper = document.createElement("div");
    wrapper.className = "table-wrap";
    table.before(wrapper);
    wrapper.append(table);
  }

  const bar = $("#progress"), prose = $("#article-content"), outline = $(".contents details");
  const links = $$(".toc-body a").map(a => [a,document.getElementById(decodeURIComponent(a.hash.slice(1)))]).filter(pair => pair[1]);
  const compact = matchMedia("(max-width: 1319px)");
  let frame=0, current, refreshCopy;
  // Opening a long outline should reveal the current section without moving the prose.
  function revealSection() {
    if (!outline?.open) return;
    const list=$(".toc-body",outline);
    if (!current) { list.scrollTop=0;return; }
    if (list.scrollHeight<=list.clientHeight) return;
    const a=current.getBoundingClientRect(), box=list.getBoundingClientRect();
    if (a.top<box.top || a.bottom>box.bottom)
      list.scrollTop+=(a.top+a.bottom-box.top-box.bottom)/2;
  }
  if (outline) {
    const button=document.createElement("button"), caption=document.createElement("span");
    button.type="button";
    button.className="toc-copy";
    caption.setAttribute("aria-live","polite");
    button.append($("#copy svg").cloneNode(true),caption);
    outline.append(button);
    // The fragment comes from a rendered Markdown heading, never from the referrer.
    const href=()=>location.origin+location.pathname+(current?.hash||"");
    refreshCopy=copyButton(button,caption,href,"链接已复制",()=>current?"复制本节链接":"复制文章链接");
    refreshCopy();
    outline.addEventListener("toggle",()=>{
      if (outline.open) requestAnimationFrame(revealSection);
      else if ($(".manual-copy",outline)) clearManual?.();
    });
    const fold = () => { outline.open = !compact.matches; };
    fold();
    compact.addEventListener("change",fold);
    outline.addEventListener("click", e => {
      if (compact.matches && e.target.closest("a") && !e.ctrlKey && !e.metaKey) {
        outline.open = false;
      }
    });
    document.addEventListener("click",e => {
      if (compact.matches && !e.composedPath().includes(outline)) outline.open = false;
    });
    outline.addEventListener("keydown",e => {
      if (e.key === "Escape" && outline.open) {
        outline.open = false;
        $("summary",outline).focus();
      }
    });
  }
  // Measure the end of the prose. A growing comment thread cannot move the finish line.
  function updateProgress() {
    frame = 0;
    const end = scrollY + prose.getBoundingClientRect().bottom;
    const fraction = scrollY / Math.max(1,end - innerHeight);
    bar.style.transform = "scaleX(" + Math.min(1,Math.max(0,fraction)) + ")";
    if (!links.length) return;
    let active;
    for (const [a,section] of links) {
      if (section.getBoundingClientRect().top > Math.max(100,innerHeight*.26)) break;
      active = a;
    }
    if (current === active) return;
    if (current) current.removeAttribute("aria-current");
    if (active) active.setAttribute("aria-current","location");
    $("summary span",outline).textContent = active?.textContent || "";
    current = active;
    if ($(".manual-copy",outline)) clearManual?.();
    refreshCopy();
    const button=$(".toc-copy",outline);
    button.title=active?"复制本节链接 · "+active.textContent:"复制文章链接";
    if (!compact.matches && !$(".toc-body",outline).contains(document.activeElement)) revealSection();
  }
  function requestUpdate() {
    if (!frame) frame = requestAnimationFrame(updateProgress);
  }
  addEventListener("scroll", requestUpdate,{passive:true});
  addEventListener("resize",requestUpdate);
  addEventListener("load",requestUpdate);
  if ("ResizeObserver" in window) new ResizeObserver(requestUpdate).observe($(".reading"));
  requestUpdate();
})();
