(async () => {
  "use strict";
  // Restore permalink settings if the shared script needed a second request.
  if (window.siteRecovery) await window.siteRecovery;
  const one = (root, selector) => root.querySelector(selector);
  const many = (root, selector) => Array.from(root.querySelectorAll(selector));
  const show = root => many(root, "[hidden]").forEach(element => { element.hidden = false; });
  const mark = (buttons, key, value) => buttons.forEach(button =>
    button.setAttribute("aria-pressed", String(Number(button.dataset[key]) === value)));
  const bar = slider => {
    const percent = 100 * (Number(slider.value) - Number(slider.min)) / (Number(slider.max) - Number(slider.min));
    slider.style.setProperty("--amount", percent + "%");
  };

  function rankLab(root) {
    const get = selector => one(root, selector);
    const presets = JSON.parse(root.dataset.sets);
    const letters = "ABCDEFGH";
    const cards = many(root, ".ticket");
    const slider = get("#ticket-f");
    const sizes = many(root, "[data-width]");
    const scenes = many(root, "[data-scene]");
    let scene = 0, width = 4;

    function render() {
      const score = presets[scene].slice();
      score[5] = Number(slider.value);
      const ticket = i => letters[i] + " " + score[i];
      const pair = ids => ids.map(ticket).join(" · ");
      const bucket = i => Math.floor(score[i] / 10);
      const exact = (a,b) => score[b] - score[a] || a - b;
      const order = score.map((_,i) => i).sort((a,b) => bucket(b) - bucket(a) || a - b);
      const lo = Math.max(0, 2 - (width - 2) / 2);
      const hi = Math.min(lo + width, order.length);
      const left = lo > 0 && bucket(order[lo]) === bucket(order[2]);
      const right = hi < order.length && bucket(order[hi - 1]) === bucket(order[3]);
      const local = order.slice(lo,hi).sort(exact).slice(2 - lo,4 - lo);
      const fallback = left || right;
      const final = fallback ? order.slice().sort(exact).slice(2,4) : local;

      cards.forEach((card,i) => {
        const position = order.indexOf(i);
        card.style.setProperty("--jump", String(position - i));
        card.dataset.inside = String(position >= lo && position < hi);
        one(card, "b").textContent = String(score[i]);
      });
      const track = get(".ticket-rack");
      track.style.setProperty("--start", (lo * 12.5) + "%");
      track.style.setProperty("--extent", ((hi - lo) * 12.5) + "%");
      track.setAttribute("aria-label", "按十位粗排，" + order.map(ticket).join("、"));
      get("#rack-range").textContent = width === 8 ? "窗口覆盖全部 8 张" : "只看第 " + (lo + 1) + " 至 " + hi + " 张";
      get("#f-now").textContent = String(score[5]);
      get("#rank-local").textContent = pair(local);
      get("#rank-final").textContent = pair(final);
      root.dataset.mode = fallback ? "fallback" : "certain";
      mark(sizes,"width",width);
      mark(scenes,"scene",scene);
      bar(slider);

      let label = "只排窗口就够了";
      let note;
      if (fallback) {
        label = "回到整组排序";
        const edge = left && right ? "两端都可能漏票" : left ? "左端和第 3 张同桶" : "右端和第 4 张同桶";
        const wrong = local.findIndex((id,i) => id !== final[i]);
        note = edge + "。";
        if (wrong < 0) {
          note += "这次恰好选对了，但只读窗口无法排除外面的票。";
        } else {
          const place = order.indexOf(final[wrong]);
          const from = place < lo || place >= hi ? "窗口外的 " : "";
          note += "第 " + (3 + wrong) + " 名应为" + from + ticket(final[wrong]) + "，只排窗口会交出 " + ticket(local[wrong]) + "。";
        }
      } else if (width === 8) {
        label = "已看到整组";
        note = "八张票都在眼前。直接按分数排，同分时原始下标小的在前。";
      } else {
        note = (lo === 0 ? "左端已到队首" : "左端与第 3 张不同桶") + "，右端也与第 4 张不同桶。两张目标票所在的桶都在窗口内。";
      }
      get("#rank-choice").textContent = label;
      get("#rank-note").textContent = note;
    }

    function changeScene(i) {
      scene = i;
      width = i === 3 ? 6 : 4;
      slider.value = presets[scene][5];
      render();
    }
    scenes.forEach(button => { button.onclick = () => changeScene(Number(button.dataset.scene)); });
    sizes.forEach(button => { button.onclick = () => { width = Number(button.dataset.width); render(); }; });
    get(".lab-reset").onclick = () => changeScene(0);
    // The link in the counterexample opens the same board at its six-ticket setting.
    const jump = document.querySelector('.prose a[href="#rank-demo"]');
    if (jump) jump.addEventListener("click", () => changeScene(3));
    slider.oninput = render;
    if (typeof addExperimentLink==="function") addExperimentLink(root,3,
      ([s,w,f])=>s>=0 && s<presets.length && sizes.some(button=>Number(button.dataset.width)===w) && f>=40 && f<=99,
      ([s,w,f])=>{ scene=s; width=w; slider.value=f; },
      ()=>[scene,width,+slider.value]);
    render();
    show(root);
  }

  function gatherLab(root) {
    const matrix = JSON.parse(root.dataset.matrix);
    const get = s => one(root,s);
    const source = many(root, ".mail-a .matrix-row");
    const result = many(root, ".mail-d .matrix-row");
    const compact = many(root, ".mail-c .matrix-row");
    const picks = many(root, ".index-controls select");
    const modes = many(root, "[data-fill]");
    const defaultOrder = picks.map(s => Number(s.value));
    const letters = ["第一","第二","第三"];
    const num = n => String(n).replace("-","−");
    const array = row => "[" + row.map(num).join(", ") + "]";
    const product = ([x,y]) => [2*x + y, x - y];
    let order = defaultOrder.slice(), mode = 1, active = 0;

    function values(cell, pair) {
      many(cell,"b").forEach((item,col)=>{ item.textContent = num(pair[col]); });
    }
    function draw() {
      const missing = [];
      const before = mode === 0 ? 0 : 9;
      const output = matrix.map(() => mode === 2 ? [0,0] : [before,before]);
      const gathered = order.map(r => product(matrix[r]));
      order.forEach((r,j) => {
        output[r] = gathered[j];
        picks[j].value = String(r);
        values(compact[j],gathered[j]);
        compact[j].setAttribute("aria-label", letters[j] + "份结果 " + array(gathered[j]) + "，写回第 " + r + " 行");
        compact[j].setAttribute("aria-pressed", String(j===active));
        many(root,'[data-trace="'+j+'"]').forEach(path => {
          const y = 25 + 50*r, v = 75 + 50*j;
          const [a,b] = path.parentNode.dataset.side === "in" ? [y,v] : [v,y];
          path.setAttribute("d", "M0 " + a + " C55 " + a + " 45 " + b + " 100 " + b);
          path.dataset.hot = String(j===active);
        });
      });
      matrix.forEach((row,r) => {
        const j = order.indexOf(r), assigned = j !== -1;
        const stale = !assigned && output[r].some(n=>n!==0);
        if (!assigned) missing.push(r);
        const channel = assigned ? String(j) : "idle";
        values(result[r],output[r]);
        source[r].dataset.slot = channel;
        result[r].dataset.slot = stale ? "stale" : channel;
        result[r].dataset.hot = source[r].dataset.hot = String(j===active);
      });
      const r = order[active], other = "第 " + missing.join("、") + " 行";
      const state = mode === 2 ? "先填 9 再清零" : "原值 " + before + "，未清零";
      const status = [
        "看似全对。" + other + "原本就是零，漏写也能通过。",
        "三行都算对了，" + other + "还留着 9。",
        "五行都对。" + other + "已清零，另外三行写回了计算结果。"
      ];
      mark(modes,"fill",mode);
      root.dataset.mode = mode === 2 ? "certain" : "fallback";
      root.dataset.focus = String(active);
      get(".mail-state").textContent = "索引 " + array(order) + "，" + state + "。";
      get("#check-rows").textContent = status[mode];
      get("#row-journey").textContent = letters[active] + "份结果来自 A[" + r + "]。把 " +
        array(matrix[r]) + " 乘上 B 得到 " + array(gathered[active]) + "，写回 D[" + r + "]。";
    }

    modes.forEach(b => { b.onclick = ()=>{ mode = Number(b.dataset.fill); draw(); }; });
    compact.forEach((button,j)=>{
      button.disabled = false;
      button.onclick = ()=>{ active = j; draw(); };
    });
    picks.forEach((pick,j)=>{
      pick.onchange = ()=>{
        const next = Number(pick.value);
        const taken = order.indexOf(next);
        if (taken !== -1) order[taken] = order[j];
        order[j] = next;
        active = j;
        draw();
      };
    });
    get("#flip-order").onclick = ()=>{ order.reverse(); active = 2 - active; draw(); };
    get(".lab-reset").onclick = ()=>{ order = defaultOrder.slice(); mode = 1; active = 0; draw(); };
    if (typeof addExperimentLink==="function") addExperimentLink(root,5,
      ([x,y,z,m,j])=>new Set([x,y,z]).size===3 && [x,y,z].every(n=>n>=0 && n<5)
        && m>=0 && m<=2 && j>=0 && j<=2,
      ([x,y,z,m,j])=>{ order=[x,y,z]; mode=m; active=j; },
      ()=>[...order,mode,active]);
    draw();
    show(root);
  }

  function strideLab(root) {
    const get = s => one(root,s);
    const sources = [[1,2,3,4,5,6], [6,5,4,3,2,1]];
    const inputs = many(root, ".logical-map button");
    const slots = many(root, ".film-grid span");
    const groups = ["batch", "trans", "lda"].map(key => [key, many(root,"[data-"+key+"]")]);
    const defaults = {batch:0,trans:0,lda:2};
    const format = row => "[" + row.join(", ").replaceAll("-","−") + "]";
    const vector = mat => [0,3].map(i => mat[i] - mat[i+1] + 2*mat[i+2]);
    const state = {...defaults};
    let current = 2;
    function draw() {
      const { batch, trans, lda } = state;
      const a = sources[batch];
      const pos = (n,ld) => {
        const row = Math.floor(n/3), col = n%3;
        return trans ? col + row*ld : row + col*ld;
      };
      // Preserve op(A). Store its transpose only when the user also switches the flag.
      const buf = Array(trans ? 8 : 12).fill(9);
      const used = new Set();
      a.forEach((x,i)=>{
        const spot = pos(i,4);
        buf[spot] = x;
        used.add(spot);
        inputs[i].textContent = String(x);
        inputs[i].setAttribute("aria-pressed",String(current === i));
        inputs[i].setAttribute("aria-label", "第 " + Math.floor(i/3) + " 行第 " + i%3 + " 列，" + x);
      });
      const minimum = trans ? 3 : 2;
      const invalid = lda < minimum;
      const desired = pos(current,4);
      const hit = invalid ? -1 : pos(current,lda);
      const grid = get(".film-grid");
      grid.dataset.columns = trans ? "2" : "3";
      slots.forEach((node,offset)=>{
        node.hidden = offset >= buf.length;
        if (node.hidden) return;
        node.dataset.pad = String(!used.has(offset));
        node.dataset.mark = offset === desired ? "wanted" : offset === hit ? "read" : "";
        one(node,"b").textContent = String(buf[offset]);
      });
      groups.forEach(([key,buttons])=>mark(buttons,key,state[key]));
      get(".stride-state").textContent = "第 " + (batch+1) + " 组，" + (trans ? "T" : "N") +
        "，传入的 lda 为 " + lda + "，实际列距为 4。";
      const row = Math.floor(current/3), col = current%3;
      const formula = (trans ? col + " + " + row : row + " + " + col) + " × " + lda;
      const target = "第 " + row + " 行第 " + col + " 列的 " + a[current];
      const measured = invalid ? null : vector(a.map((x,n)=>buf[pos(n,lda)]));
      const exact = vector(a);
      const correct = lda === 4;
      root.dataset.mode = correct ? "certain" : "fallback";
      get("#stride-gold").textContent = format(exact);
      get("#stride-value").textContent = measured ? format(measured) : "未计算";
      let headline, explain;
      if (invalid) {
        headline = "参数检查未通过，尚未读取矩阵。";
        explain = "按 T 存放，每列至少需要 3 格。传入 2 太小，改成 3 或 4 再看。";
      } else if (correct) {
        headline = "列距一致，两行结果都正确。";
        explain = target + "，偏移是 " + formula + " = " + hit + "。";
      } else if (hit === desired) {
        headline = "这个数碰巧读对了，其他列仍可能错位。";
        explain = target + " 在偏移 " + hit + "。它就在存储的第一列，计算这个位置用不到列距。";
      } else {
        headline = "lda 满足下限，却和实际列距不符。";
        explain = "要找" + target + "。按 " + formula + " 算，读到偏移 " + hit + " 的 " + buf[hit] +
          (used.has(hit) ? "" : "（填充位）") + "，应该读偏移 " + desired + "。";
      }
      get("#stride-verdict").textContent = headline;
      get("#stride-why").textContent = explain;
    }
    inputs.forEach((button,i)=>{
      button.disabled=false;
      button.onclick = ()=>{current=i;draw();};
    });
    groups.forEach(([key,buttons])=>buttons.forEach(b=>{
      b.onclick = ()=>{state[key] = Number(b.dataset[key]); draw();};
    }));
    get(".lab-reset").onclick = ()=>{Object.assign(state,defaults); current=2; draw();};
    if (typeof addExperimentLink==="function") addExperimentLink(root,4,
      ([b,t,ld,i])=>[0,1].includes(b) && [0,1].includes(t) && ld>=2 && ld<=4 && i>=0 && i<6,
      ([batch,trans,lda,i])=>{ Object.assign(state,{batch,trans,lda}); current=i; },
      ()=>[state.batch,state.trans,state.lda,current]);
    show(root);
    draw();
  }

  function tileLab(root) {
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
      ()=>[m,m===128?256:128,level,+column.value]);
    update();
    show(root);
  }

  const pane = document.querySelector("#tile-demo");
  if(pane)tileLab(pane);

  function starsLab(root) {
    const q=s=>one(root,s), modes=many(root,"[data-drift]");
    const slider=q("#star-phase"), play=q("#star-play"), voice=q(".lab-voice");
    const reduce=matchMedia("(prefers-reduced-motion: reduce)");
    const speed=10, height=600, pitch=1080;
    let mode=1, position=1000, playFrom=0, started=0, handle=0;
    const limit=()=>mode===2 ? pitch : 1000;
    const fmt=n=>n.toLocaleString("en-US");
    const time=d=>d/speed+" s";
    function draw(){
      const edge=position===limit(), box=mode===0;
      const clear=box ? Math.min(height,position) : 0;
      const tail=pitch-position;
      const y=188-position+(position>188?pitch:0);
      const canMark=!box && edge && tail>0;
      q("#star-bounds").setAttribute("height",height-clear);
      // Wrap the tile origin itself at a full period to avoid renderer jitter.
      const offset=box?position:position%pitch;
      q("#star-translation").setAttribute("transform","translate(0 "+(-offset)+")");
      q("#missing-night").setAttribute("y",height-clear);
      q("#missing-night").setAttribute("height",clear);
      q("#star-offset").setAttribute("visibility",canMark?"visible":"hidden");
      q("#star-print-mode").textContent=modes[mode].textContent+" · ";
      q("#sky-at").textContent=edge?"本轮终点":position?"本轮途中":"本轮起点";
      q("#sky-clock").textContent=time(position);
      slider.max=limit();
      slider.value=position;
      slider.setAttribute("aria-valuetext","第 "+position/speed+" 秒，共 "+limit()/speed+" 秒");
      bar(slider);
      q("#star-count").textContent=position/speed+" / "+time(limit());
      root.dataset.mode=((box&&clear)||(edge&&tail))?"fallback":"certain";
      if(handle)return;
      one(play,"span").textContent=position&&!edge?"继续快放":"快放一轮";
      let lead, explanation;
      if(!position){
        lead="两边从同一颗星星开始。";
        explanation="图案高 1,080 px，窗口高 600 px。每秒向上走 10 px。";
      }else if(box){
        lead=clear===height?"整层都移出了窗口。":"下方空出了 "+clear+" px。";
        explanation="图层向上走了 "+fmt(position)+" px，窗口里还剩 "+(height-clear)+" px 有这层星空。斜线表示没有覆盖的区域。";
      }else if(edge&&tail){
        lead="金色星星还在虚线下方 "+tail+" px。";
        explanation="背景走了 "+fmt(position)+" px，窗口一直铺满。接回开头时，这颗星会突然向上跳 "+tail+" px。";
      }else if(edge){
        lead="两颗金色星星都在虚线上。";
        explanation="整个窗口都有星空。背景走满 1,080 px，跟下一轮的起点重合，只多用了 8 秒。";
      }else{
        lead="窗口一直铺满。背景向上走了 "+fmt(position)+" px。";
        explanation=y>=height?"金色星星暂时在窗口外。再走 "+fmt(tail)+" px，图案就能和起点重合。":
          "金色星星在虚线"+(y<188?"上":"下")+"方 "+Math.abs(y-188)+" px。当前这轮会在第 "+limit()/speed+" 秒结束。";
      }
      q("#stars-choice").textContent=lead;
      q("#stars-info").textContent=explanation;
    }
    function stop(){
      cancelAnimationFrame(handle);
      handle=0;
      root.dataset.playing="false";
      voice.setAttribute("aria-live","polite");
      one(play,"span").textContent="快放一轮";
    }
    function change(i,d){
      stop();
      mode=i;
      position=Math.min(d,limit());
      mark(modes,"drift",mode);
      draw();
    }
    function tick(now){
      position=Math.min(limit(),playFrom+Math.max(0,Math.floor((now-started)*.12)));
      if(position>=limit()){stop();draw();return;}
      draw();
      handle=requestAnimationFrame(tick);
    }
    play.onclick=()=>{
      if(handle){stop();draw();return;}
      playFrom=position===limit()?0:position;
      started=performance.now();
      root.dataset.playing="true";
      one(play,"span").textContent="暂停";
      voice.setAttribute("aria-live","off");
      q("#stars-choice").textContent="正在快放，左边的星空向上移动。";
      q("#stars-info").textContent="以 12 倍速度演示，停在本轮终点。拖动滑块可以随时停下来。";
      handle=requestAnimationFrame(tick);
      position=playFrom;
      draw();
    };
    const keepStill=()=>{
      const pref=document.documentElement.dataset.motion;
      play.hidden=pref ? pref==="off" : reduce.matches;
      if(play.hidden&&handle){ stop(); draw(); }
    };
    const pause=()=>{ if(handle){stop();draw();} };
    root.addEventListener("click",e=>{if(e.target.closest(".trial-copy,.trial-attach"))pause();},true);
    addEventListener("beforeprint",pause);
    document.addEventListener("visibilitychange",()=>{ if(document.hidden)pause(); });
    addEventListener("pagehide",pause);
    if("IntersectionObserver" in window)new IntersectionObserver(([entry])=>{
      if(!entry.isIntersecting)pause();
    }).observe(root);
    new MutationObserver(keepStill).observe(document.documentElement,{attributes:true,attributeFilter:["data-motion"]});
    reduce.addEventListener("change",keepStill);
    modes.forEach(b=>{b.onclick=()=>{
      const next=+b.dataset.drift;
      change(next,position===limit()?(next===2?pitch:1000):position);
    };});
    many(root,"[data-instant]").forEach(b=>{b.onclick=()=>{
      change(mode,b.dataset.instant==="end"?limit():+b.dataset.instant*speed);
    };});
    slider.oninput=()=>change(mode,+slider.value);
    q(".lab-reset").onclick=()=>change(1,1000);
    show(root);
    keepStill();
    draw();
    if(typeof addExperimentLink==="function") addExperimentLink(root,2,
      ([m,d])=>m>=0 && m<=2 && d>=0 && d<=(m===2?pitch:1000),
      ([m,d])=>change(m,d),()=>[mode,position]);
  }
  const stars=document.querySelector("#stars-demo");
  if(stars)starsLab(stars);

  function mtpLab(root) {
    const q = selector => one(root,selector);
    const runs = JSON.parse(root.dataset.runs);
    // The sample limits are questions for the reader, not measured service targets.
    const limits = {
      1:[30,32,35], 32:[225,250,275], 64:[400,415,450],
      96:[520,550,600], 128:[640,700,900], 256:[1000,1500,2000]
    };
    const caps = many(root,"[data-ceiling]");
    const modes = many(root,"[data-latency]");
    const loads = many(root,"[data-concurrency]");
    const rows = many(root,"[data-k]");
    const example = {c:256,stat:1,limit:0}, state = {...example};
    const rule = ms => ms>=1000 ? (ms/1000)+" 秒" : ms+" ms";
    const who = k => k ? "猜 "+k+" 个" : "关闭预测";
    const shortcuts=new Map();
    let resetLink;
    function update() {
      const {c,stat,limit} = state, cases=runs[c];
      const cap=limit===0?Infinity:limits[c][limit-1];
      const series=["","平均","P95","最长"][stat];
      const unit=c===1 ? "平均解码速度" : "整批吞吐";
      const samples=cases.map(([rate],k)=>({rate,k,time:cases[k][stat]}));
      const peak=Math.max(...samples.map(row=>row.rate));
      const allowed=samples.filter(item=>item.time<=cap).sort((a,b)=>b.rate-a.rate);
      const winner=allowed[0];
      shortcuts.forEach((button,n)=>button.setAttribute("aria-pressed",String(n===c)));
      mark(loads,"concurrency",c);
      mark(caps,"ceiling",limit);
      mark(modes,"latency",stat);
      modes.slice(1).forEach(button=>{button.disabled=c===1;});
      caps.slice(1).forEach((button,i)=>{button.textContent=rule(limits[c][i]);});
      q("#mtp-unit").textContent=c===1?"单请求 · 平均解码速度":c+" 并发 · 整批输出吞吐";
      q("#mtp-budget").textContent=series+(stat===2?" 等待":"等待")+(limit ? " ≤ "+rule(cap) : "不限");
      q("#mtp-metric").textContent=series+" ms";
      for (const {k,rate,time} of samples) {
        const row=rows[k];
        const best=winner?.k===k;
        row.dataset.pass=best?"first":time>cap?"over":"in";
        one(row,".wake i").style.width=(rate/peak*100)+"%";
        const gain=one(row,".mtp-delta");
        const change=100*(rate/cases[0][0]-1);
        gain.dataset.change=!k?"base":change>0?"up":"down";
        gain.textContent=k?(change<0?"−":"+")+Math.abs(change).toFixed(1)+"%":"基准";
        one(row,".mtp-rate").textContent=rate.toFixed(2);
        one(row,".mtp-time").textContent=time.toFixed(2);
        one(row,".mtp-state").textContent=best?"选中":time>cap?"超限":"可选";
      }
      const caption=q("#mtp-choice"), details=q("#mtp-info");
      root.dataset.mode=winner?"chosen":"fallback";
      if (!winner) {
        const quickest=samples.reduce((a,b)=>b.time<a.time?b:a);
        caption.textContent="6 组都超过了 "+rule(cap)+"。";
        details.textContent="最接近的是"+who(quickest.k)+"，首 Token 等待"+(stat===2?" P95 ":series)+"为 "+quickest.time.toFixed(2)+" ms。";
      } else {
        caption.textContent=allowed.length===1?"只剩 1 组可选，"+who(winner.k)+"。":
          allowed.length+" 组可选，"+who(winner.k)+"的"+unit+"最高。";
        details.textContent=winner.rate.toFixed(2)+" Token/s，首 Token "+series+(stat===2?" 等待 ":"等待 ")+winner.time.toFixed(2)+" ms。";
      }
      q("#mtp-foot").textContent=c===1 ?
        "变化按关闭预测时的平均解码速度计算。单请求只测了 3 条固定输入，这里只列平均等待。" :
        "以同一并发下关闭预测的吞吐为基准。飞机飞得越远，吞吐越高。";
    }
    loads.forEach(button=>{button.onclick=()=>{
      const next=Number(button.dataset.concurrency);
      if(next===state.c)return;
      state.c=next;state.limit=0;
      if(next===1)state.stat=1;
      update();
    };});
    caps.forEach(button=>{button.onclick=()=>{state.limit=Number(button.dataset.ceiling);update();};});
    modes.forEach(button=>{button.onclick=()=>{state.stat=Number(button.dataset.latency);update();};});
    q(".lab-reset").onclick=()=>{Object.assign(state,example);update();};
    // Encode a ceiling in ms, not its position in a list of presets.
    if (typeof addExperimentLink==="function") resetLink=addExperimentLink(root,3,
      ([c,stat,ms])=>Array.isArray(limits[c]) && stat>=1 && stat<=(c===1?1:3)
        && (!ms || limits[c].includes(ms)),
      ([c,stat,ms])=>{ Object.assign(state,{c,stat,limit:limits[c].indexOf(ms)+1}); },
      ()=>[state.c,state.stat,limits[state.c][state.limit-1] || 0]);
    // Connect only this article's exact shorthand table. Other drafts can reuse the lab.
    const table=root.closest("#article-content")?.querySelector("table");
    const entries=Array.from(table?.tBodies[0]?.rows || []);
    if (table?.tHead?.rows[0]?.textContent.replace(/\s/g,"")==="并发关闭k=1k=2k=3" &&
        entries.length===loads.length && entries.every((entry,i)=>{
          const c=Number(loads[i].dataset.concurrency);
          const expected=[String(c),...runs[c].slice(0,4).map(([rate])=>rate.toFixed(2))];
          return entry.cells.length===expected.length && expected.every((value,j)=>entry.cells[j].textContent.trim()===value);
        })) {
      table.classList.add("mtp-summary");
      const note=table.createCaption();
      note.textContent="点并发数，比较这一行的 6 种设置";
      entries.forEach((entry,i)=>{
        const cell=entry.cells[0], n=Number(cell.textContent);
        const button=document.createElement("button");
        button.type="button";
        button.textContent=String(n);
        button.setAttribute("aria-controls",root.id);
        button.setAttribute("aria-label",n===1?"查看单请求的 6 种设置":"查看 "+n+" 并发的 6 种设置");
        button.onclick=()=>{
          Object.assign(state,{c:n,stat:1,limit:0});
          resetLink?.();
          update();
          loads[i].focus({preventScroll:true});
          root.scrollIntoView({block:"start",behavior:"instant"});
        };
        cell.replaceChildren(button);
        shortcuts.set(n,button);
      });
    }
    show(root);
    const save=q(".mtp-save");
    if(typeof URL.createObjectURL==="function") {
      q(".trial-share")?.prepend(save);
      save.onclick=()=>{
        const lines=["concurrency,k,mean_decode_token_s,batch_output_token_s,ttft_mean_ms,ttft_p95_ms,ttft_max_ms"];
        for(const [c,rows] of Object.entries(runs)) {
          rows.forEach(([rate,...times],k)=>{
            const speed=rate.toFixed(2);
            lines.push([c,k,c==="1"?speed:"",c==="1"?"":speed,...times.map(t=>t==null?"":t.toFixed(2))].join(","));
          });
        }
        const a=document.createElement("a");
        a.download="mtp-36.csv";
        a.href=URL.createObjectURL(new Blob([lines.join("\r\n")+"\r\n"],{type:"text/csv;charset=utf-8"}));
        a.click();
        setTimeout(()=>URL.revokeObjectURL(a.href),30000);
      };
    } else save.hidden=true;
    update();
  }

  function tideLab(root) {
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
      values=>values.every(v=>v>=100 && v<=130),restore,read);
    draw();
    show(root);
  }

  const tide=document.querySelector("#tide-demo");
  if(tide)tideLab(tide);

  function streakLab(root) {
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
      ([m,k])=>{month=m;cut=k;},()=>[month,cut]);
    draw();
    show(root);
  }

  function crateLab(root) {
    const q = selector => one(root,selector);
    const both = many(root,".crate-slider input");
    const take = many(root,"[data-take]");
    const presets = many(root,"[data-crate-case]");
    const choices = [[2,6,6],[2,1,1],[2,11,6],[1,12,1]];
    const tracks = many(root,".crate-card").map((item,order) => ({
      item, order, letter:item.dataset.song, singer:item.dataset.singer,
      plays:Number(one(item,".crate-plays b").textContent)
    }));
    const precedes = (a,b) => b.plays-a.plays || a.order-b.order;
    const best = (group,n) => group.slice().sort(precedes).slice(0,n);
    // Even if C stays in the box, its singer still uses C for the tie break.
    function tally(group) {
      const totals = new Map();
      for (const s of group) totals.set(s.singer,(totals.get(s.singer)||0)+s.plays);
      const ranks = Array.from(totals, ([singer,plays]) =>
        ({singer, plays, order:tracks.findIndex(s=>s.singer===singer)}));
      const top = best(ranks,1)[0];
      return {songs:best(group,2).map(s=>s.letter).join("、"), singer:top.singer, n:top.plays,
              duo:totals.get("小满")||0, first:top.singer+" "+top.plays+" 次"};
    }

    let perBox = 2;
    const values = () => [perBox, ...both.map(slider=>Number(slider.value))];
    function load([n,c,f]) {
      perBox=n;
      both[0].value=String(c);
      both[1].value=String(f);
    }
    function report(id,part,whole) {
      const row=q("#crate-"+id), cells=many(row,"b");
      cells[0].textContent=part; cells[1].textContent=whole;
      row.dataset.match=String(part===whole);
    }
    function draw() {
      const state=values();
      mark(take,"take",perBox);
      mark(presets,"crateCase",choices.findIndex(row=>row.every((v,i)=>v===state[i])));
      const chosen=[];
      both.forEach((slider,b)=>{
        const value=state[b+1];
        slider.setAttribute("aria-valuetext",value+" 次");
        slider.nextElementSibling.value=value+" 次";
        bar(slider);
        const box=tracks.slice(3*b,3*b+3);
        box[2].plays=value;
        one(box[2].item,".crate-plays b").textContent=value;
        const picks=best(box,perBox);
        chosen.push(...picks);
        q("#crate-picked-"+box[2].letter).textContent="取出 "+picks.map(t=>t.letter).join("、");
        for(const t of box) {
          const active=picks.includes(t);
          if(t.item.dataset.keep!==String(active)){
            t.item.dataset.keep=String(active);
            one(t.item,".crate-tag").textContent=active?"取出":"留箱";
          }
        }
      });
      const part=tally(chosen), full=tally(tracks);
      q("#crate-scope").textContent="演示数据 · 每箱取 "+perBox+" 首";
      q("#crate-kept").textContent="只看取出的 "+chosen.length+" 首";
      report("songs",part.songs,full.songs);
      report("artists",part.first,full.first);
      const songsOK=part.songs===full.songs;
      const artistOK=part.singer===full.singer;
      const exact=part.first===full.first;
      const missed=tracks.filter(t=>!chosen.includes(t) && t.singer==="小满");
      const omitted=full.songs.split("、").find(letter=>!part.songs.includes(letter));
      const trackText=songsOK?"单曲选对了":"单曲漏了 "+omitted;
      const artistText=!artistOK?"歌手换了人":!exact?"歌手选对但次数少了":"歌手和次数也对了";
      const verdict=songsOK && exact?"两项都算对了":trackText+"，"+(!songsOK&&exact?"歌手和次数没错":artistText);
      const sum=state[1]+" + "+state[2]+" = "+full.duo+" 次。";
      const note=missed.length===2?"小满的 C 和 F 都留在箱里。":
        missed.length?"小满的 "+missed[0].letter+" 还留在箱里。":"小满的 C 和 F 都取出来了。";
      const message=part.duo===full.duo?note+"两边都是 "+sum:
                    note+"只看取出的唱片是 "+part.duo+" 次，算全了是 "+sum;
      q("#crate-verdict").textContent=verdict;
      q("#crate-note").textContent=message;
    }
    for (const slider of both) slider.oninput=draw;
    for (const button of take) button.onclick=()=>{perBox=Number(button.dataset.take);draw();};
    for (const button of presets) button.onclick=()=>{load(choices[Number(button.dataset.crateCase)]);draw();};
    if(typeof addExperimentLink==="function")addExperimentLink(root,3,
      ([n,c,f])=>n>=1&&n<=3&&c>=1&&c<=12&&f>=1&&f<=12,load,values);
    draw();
    show(root);
  }
  const crates=document.querySelector("#crate-demo");
  if (crates) crateLab(crates);

  const streak=document.querySelector("#streak-demo");
  if (streak) streakLab(streak);

  const flight = document.querySelector("#mtp-demo");
  if (flight) mtpLab(flight);


  const stride = document.querySelector("#stride-demo");
  if (stride) strideLab(stride);
  const gather = document.querySelector("#gather-demo");
  if (gather) gatherLab(gather);
  const rank = document.querySelector("#rank-demo");
  if (rank) rankLab(rank);
})();
