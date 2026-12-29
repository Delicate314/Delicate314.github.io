
// Two measurement windows per article. Leave the original demos independent.
// The extra wall_per_user_tps series is only rendered for the matching frozen rows.
(() => {
  "use strict";
  for(const entry of document.querySelectorAll(".revised-sweep")) {
    const frame=entry.querySelector(".table-wrap")||entry;
    frame.tabIndex=0;
    frame.setAttribute("role","region");
    frame.setAttribute("aria-label",entry.dataset.label+"数据表，可横向滚动");
  }
  // A toy likelihood calculation, deliberately separate from the replay log.
  const toy=document.getElementById("ppl-demo");
  if (toy) {
    const el=id=>toy.querySelector("#ppl-"+id);
    const x=el("first"),y=el("last"),presets=toy.querySelectorAll("[data-ppl]");
    const read=()=>[Number(x.value),Number(y.value)];
    const valid=pair=>pair.every(t=>Number.isInteger(t)&&t>=1&&t<=100);
    const decimal=p=>(p/100).toFixed(2);
    const draw=()=>{
      const [a,b]=read(),pa=a+"%",pb=b+"%";
      const pair=decimal(a)+" × "+decimal(a);
      el("original").textContent=el("prev").textContent=pa;
      el("next").textContent=pb;
      x.setAttribute("aria-valuetext",pa);y.setAttribute("aria-valuetext",pb);
      for(const range of [x,y])range.style.setProperty("--played",(Number(range.value)-1)*100/99+"%");
      el("two").textContent="1 ÷ √("+pair+")";
      el("three").textContent="1 ÷ ∛("+pair+" × "+decimal(b)+")";
      el("start").textContent=(100/a).toFixed(6);
      el("end").textContent=(100/Math.cbrt(a*a*b)).toFixed(6);
      const same=a===b,down=b>a;
      toy.dataset.direction=same?"flat":down?"down":"up";
      el("result").textContent=same?"没变":down?"降了":"升了";
      el("reason").textContent=same?"三步都是 "+pa+"。写两个还是三个，PPL 都一样。":
        "第三步给了 "+pb+"，"+(down?"高于":"低于")+"前两步的 "+pa+"。"+(down?"多写一个，PPL 反而更低。":"这一步把 PPL 拉高了。");
      for(const btn of presets){
        const v=btn.dataset.ppl;
        btn.setAttribute("aria-pressed",String(same?v==="same":b===Number(v)));
      }
    };
    const set=([a,b])=>{x.value=a;y.value=b;draw()};
    for(const input of [x,y])input.addEventListener("input",draw);
    for(const btn of presets)btn.addEventListener("click",()=>{
      const [a]=read();set([a,btn.dataset.ppl==="same"?a:Number(btn.dataset.ppl)]);
    });
    draw();toy.querySelector(".ppl-knobs").hidden=false;
    if(typeof addExperimentLink==="function")addExperimentLink(toy,2,valid,set,read);
  }

  const repro=document.getElementById("pool-test");
  if (repro) {
    const reveal=()=>{ if (location.hash==="#pool-test") repro.open=true };
    reveal();
    window.addEventListener("hashchange",reveal);
  }
  // Include the code and all observations on paper, restoring the reader's choices.
  const panels=[...document.querySelectorAll(".sweep-source,#pool-test,.rp-more")];
  if (panels.length) {
    const temporarilyOpen=new Set();
    window.addEventListener("beforeprint",()=>{
      for (const panel of panels) if (!panel.open) {
        temporarilyOpen.add(panel);
        panel.open=true;
      }
    });
    window.addEventListener("afterprint",()=>{
      for (const panel of temporarilyOpen) panel.open=false;
      temporarilyOpen.clear();
    });
  }

  // Filter the original per-configuration measurements, not the rounded
  // seconds in the compact comparison. Times and rates use integer hundredths.
  function requestLimits(root, panels, dots, pick, current){
    const box=root.querySelector(".pro-filter");
    if(!box)return;
    const rows=root.querySelector(".sweep-source table")?.tBodies[0]?.rows;
    if(!rows?.length)return;
    const byN=new Map(), displays=new Map();
    const hundredths=s=>Math.round(Number(s)*100);
    const fmt=n=>(n/100).toFixed(2);
    const show=n=>n?String(n/100):"";
    const $=s=>box.querySelector(s);
    for(const row of rows){
      const [name,n,rate,total,,avg,first]=[...row.cells].map(c=>c.textContent.trim());
      if(!byN.has(n))byN.set(n,[]);
      byN.get(n).push({name,rate:hundredths(rate),total:hundredths(total),avg,first:hundredths(first)});
    }
    for(const node of panels){
      const data=byN.get(node.dataset.at), table=node.querySelector("table"),
            caption=node.querySelector(":scope > span");
      if(!data||!caption||table?.rows.length!==6||data.map(r=>r.name).join(" ")!==node.dataset.keys)return;
      const columns=data.map((r,i)=>{
        const col=[...table.rows].map(row=>row.cells[i+1]);
        const mark=dots.find(d=>d.dataset.at===node.dataset.at&&d.classList.contains(r.name));
        return {r,col,mark,avg:col[3].textContent,p95:col[4].textContent};
      });
      displays.set(node.dataset.at,{columns,caption,original:caption.textContent});
    }
    const button=$("#pro-filter-open"),form=$("#pro-filter-form");
    const maxFirst=$("#pro-first"),minRate=$("#pro-rate"),error=$("#pro-error");
    const answer=$(".pro-answer"),outcome=$("#pro-outcome"),why=$("#pro-why"),options=$(".pro-options");
    const parse=(input,high)=>{
      const value=input.value.normalize("NFKC").trim();
      if(!value)return 0;
      if(!/^(?:(?:\d+|\d{1,3},\d{3})(?:\.\d{0,2})?|\.\d{1,2})$/.test(value))return NaN;
      const units=hundredths(value.replace(",",""));
      return units>0&&units<=high?units:NaN;
    };
    const pair=()=>[parse(maxFirst,2000000),parse(minRate,30000)];
    const expand=open=>{
      button.setAttribute("aria-expanded",String(open));
      form.hidden=!open;
    };
    const valid=([n,f,r])=>byN.has(String(n))&&(f===undefined&&r===undefined||
      f>=0&&f<=2000000&&r>=0&&r<=30000&&(f>0||r>0));
    const capture=()=>{
      const [f,r]=pair(),n=Number(current());
      return f===0&&r===0?[n]:[n,f,r];
    };
    const set=([n,f=0,r=0])=>{
      maxFirst.value=show(f);minRate.value=show(r);
      expand(Boolean(f||r));pick(String(n));
    };
    let previous=null;
    function clearReading(){
      if(!previous)return;
      for(const {col,avg,p95,mark} of previous.columns){
        for(const cell of col)cell.removeAttribute("data-eval");
        mark?.removeAttribute("data-eval");
        col[3].textContent=avg;col[4].textContent=p95;
      }
      previous.caption.textContent=previous.original;
      previous=null;
    }
    function draw(){
      const n=current(), [f,r]=pair();
      const invalid=Number.isNaN(f)||Number.isNaN(r);
      const active=!invalid&&Boolean(f||r);
      root.querySelector(".sweep-reading").setAttribute("aria-live",active?"off":"polite");
      $("#pro-clear").hidden=!invalid&&!active;
      clearReading();
      for(const b of box.querySelectorAll("[data-limits]"))
        b.setAttribute("aria-pressed",String(b.dataset.limits===[n,f,r].join(".")));
      maxFirst.setAttribute("aria-invalid",String(Number.isNaN(f)));
      minRate.setAttribute("aria-invalid",String(Number.isNaN(r)));
      error.hidden=!invalid;
      error.textContent=invalid?"请填正数，最多两位小数。首段上限不超过 20,000 ms，解码下限不超过 300 Token/s。":"";
      answer.hidden=!active;
      options.hidden=true;options.replaceChildren();
      button.querySelector("span").textContent=active||invalid?"调整筛选条件":"第一段要等多久？试试限个时";
      if(!active)return;
      previous=displays.get(n);
      const data=byN.get(n);
      const passFirst=v=>!f||v.first<=f, passRate=v=>v.rate>=r;
      const ok=data.filter(v=>passFirst(v)&&passRate(v)).sort((a,b)=>b.total-a.total);
      const winners=ok.filter(v=>v.total===ok[0].total);
      for(const {col,r:item,mark} of previous.columns){
        col[3].textContent=item.avg;col[4].textContent=fmt(item.first);
        const grade=winners.includes(item)?"top":ok.includes(item)?"pass":"miss";
        col[0].dataset.eval=grade;
        if(mark)mark.dataset.eval=grade;
        if(grade==="top")col[1].dataset.eval="top";
        if(!passFirst(item))col[4].dataset.eval="over";
        if(!passRate(item))col[2].dataset.eval="over";
      }
      previous.caption.textContent=(n==="1"?"三条依次发。":"")+
        "前两行用 Token/s，首段时间用毫秒，整批用时用秒。"+(ok.length<data.length?"下划线标出未达标的数值。":"")+
        (data.length<3?"这一档只测了 "+data.map(v=>v.name).join("、")+"。":"");
      const limit=[f?"首段 P95 ≤ "+show(f)+" ms":"",r?"单条 ≥ "+show(r)+" Token/s":""].filter(Boolean);
      const target=limit.join("，");
      const names=winners.map(v=>v.name).join("、");
      outcome.textContent=ok.length===0?(data.length===1?"这档只测了一组，没达到要求":"这 "+data.length+" 组都没达到要求"):
        data.length===1?names+" 符合，这档只测了这一组":
        ok.length===1?"只有 "+names+" 符合":
        ok.length+" 组符合，"+names+(winners.length>1?" 的吞吐并列最高":" 的吞吐最高");
      let explanation=target+"。";
      if(ok.length){
        explanation+="整批吞吐 "+fmt(ok[0].total)+" Token/s。";
        if(n==="64"&&f===45000&&!r)
          explanation+="exp10b 的单条速度和整批吞吐都更高，但它的首段 P95 是 "+fmt(data.find(v=>v.name==="exp10b").first)+" ms。";
      }else{
        // Each suggestion changes one bound only to the nearest observed value.
        const add=(label,a,b)=>{
          const c=document.createElement("button");c.type="button";
          c.textContent=label;
          c.addEventListener("click",()=>{
            set([Number(n),a,b]);(a===f?minRate:maxFirst).focus({preventScroll:true});
          });
          options.append(c);
        };
        const times=data.filter(passRate).map(v=>v.first),rates=data.filter(passFirst).map(v=>v.rate);
        if(times.length){
          const best=Math.min(...times);
          add("首段放宽到 "+fmt(best)+" ms",best,r);
        }
        if(rates.length){
          const best=Math.max(...rates);
          add("单条降到 "+fmt(best)+" Token/s",f,best);
        }
        options.hidden=!options.childElementCount;
        explanation+=options.hidden?"只改一项还不够。":n==="256"&&f===170000&&r===3500?
          "exp10b 的首段 P95 超了 "+fmt(Math.min(...times)-f)+" ms，exp10d 每秒差 "+fmt(r-Math.max(...rates))+" 个 Token。":"试着只放宽一项。";
      }
      why.textContent=explanation;
      if(form.hidden){
        if(!ok.length&&!options.hidden)why.textContent=target+"。展开筛选，可以只改一项再试。";
        options.hidden=true;
      }
    }
    button.addEventListener("click",()=>{
      if(!error.hidden){(Number.isNaN(pair()[0])?maxFirst:minRate).focus();return}
      expand(form.hidden);draw();
    });
    for(const b of box.querySelectorAll("[data-limits]"))
      b.addEventListener("click",()=>set(b.dataset.limits.split(".").map(Number)));
    for(const field of [maxFirst,minRate]){
      field.addEventListener("input",draw);
      field.addEventListener("keydown",e=>{if(!e.isComposing&&e.key==="Enter"&&error.hidden)field.blur()});
    }
    $("#pro-clear").addEventListener("click",()=>{
      maxFirst.value=minRate.value="";draw();button.focus({preventScroll:true});
    });
    box.hidden=false;
    return {draw,set,valid,capture};
  }

  // Keep the same requests, colors and axes across all three clocks. A hollow
  // symbol describes the log filter only, never an endpoint time measurement.
  // A point can only displace another point in its own output-length group.
  // Keep the comparisons on the displayed precision. The extra local selection
  // picks a row to explain, while the original query still reproduces both axes.
  function comparePeers(root,points,show,clocks){
    const panel=root.querySelector(".peer-pad");
    if(!panel||points.some(p=>!p.dot.dataset.tokens))return;
    const fold=panel.closest("details");
    const reveal=()=>{if(location.hash==="#"+fold.id)fold.open=true};
    reveal();
    window.addEventListener("hashchange",reveal);
    panel.querySelector(".peer-up").addEventListener("click",()=>{
      clocks.find(b=>b.getAttribute("aria-pressed")==="true")?.focus({preventScroll:true});
      root.scrollIntoView({block:"start"});
    });
    const lengths=[...panel.querySelectorAll("[data-length]")];
    const times=[...panel.querySelectorAll("[data-time]")];
    const body=panel.querySelector("tbody"), verdict=panel.querySelector(".peer-detail");
    const length=p=>p.dot.dataset.tokens, key=p=>p.tag+" × "+p.n;
    const rows=new Map();
    let focusTag="O8b";
    for(const p of points.slice().sort((a,b)=>a.n-b.n||a.tag.localeCompare(b.tag))){
      const tr=document.createElement("tr"), head=document.createElement("th");
      const button=document.createElement("button");
      head.scope="row";
      button.type="button";
      button.textContent=key(p);
      button.addEventListener("click",()=>{focusTag=p.tag;show(p.n)});
      head.append(button);tr.append(head);
      const cells=Array.from({length:3},()=>tr.insertCell());
      rows.set(p,{tr,button,cells});
      body.append(tr);
    }
    const examples={"256":"256","384":"64","512":"8"};
    lengths.forEach(b=>b.addEventListener("click",()=>{
      if(b.getAttribute("aria-pressed")==="true")return;
      focusTag="O8b";show(examples[b.dataset.length]);
    }));
    times.forEach((b,i)=>b.addEventListener("click",()=>clocks[i].click()));
    panel.hidden=false;
    return (clock,rate,total,records)=>{
      const here=records.find(p=>p.tag===focusTag)||records[0];
      focusTag=here.tag;
      const tokens=length(here), peers=[...rows.keys()].filter(p=>length(p)===tokens);
      const higher=p=>peers.filter(q=>Number(rate(q))>=Number(rate(p))&&Number(total(q))>=Number(total(p))&&
        (Number(rate(q))>Number(rate(p))||Number(total(q))>Number(total(p))));
      for(const b of lengths)b.setAttribute("aria-pressed",String(b.dataset.length===tokens));
      times.forEach((b,i)=>b.setAttribute("aria-pressed",String(i===clock)));
      const frontier=peers.filter(p=>!higher(p).length);
      panel.querySelector("caption").textContent=clocks[clock].textContent+" · "+peers.length+" 档里有 "+frontier.length+" 档在前沿 · Token/s";
      for(const [p,{tr,button,cells}] of rows){
        tr.hidden=length(p)!==tokens;
        button.setAttribute("aria-pressed",String(p===here));
        if(tr.hidden)continue;
        const others=higher(p);
        tr.dataset.edge=String(!others.length);
        cells[0].textContent=rate(p);
        cells[1].textContent=total(p);
        cells[2].textContent=others.length?others.length+" 档":"无";
      }
      const ahead=higher(here);
      const below=peers.filter(p=>higher(p).includes(here));
      const list=group=>group.map(key).join("、");
      const who=key(here);
      const brief=here.n+" 个请求 · 每条生成 "+tokens+" 个 Token";
      panel.querySelector(".peer-up").setAttribute("aria-label","回到图上看"+brief);
      let line;
      if(ahead.length){
        const rival=ahead.find(p=>p.n===here.n)||ahead.reduce((a,b)=>
          Math.abs(a.n-here.n)<=Math.abs(b.n-here.n)?a:b);
        const dx=(Number(rate(rival))-Number(rate(here))).toFixed(clock===2?2:1);
        const dy=(Number(total(rival))-Number(total(here))).toFixed(1);
        const lead=ahead.length===1?"":who+" 的右上方有 "+list(ahead)+"。";
        line=lead+key(rival)+" 比 "+who+" 的单条速度高 "+dx+" Token/s，整卡吞吐高 "+dy+" Token/s。";
      }else{
        line=who+" 在前沿。"+(below.length?"它的单条速度和整卡吞吐都超过 "+list(below)+"。":"同组其他档位各有取舍。");
      }
      if(verdict.textContent!==line)verdict.textContent=line;
    };
  }

  function speedClocks(root, choices, dots, show, current){
    const tabs=root.querySelector(".speed-tabs");
    if(root.id!=="decode-window"||!tabs)return;
    const $=s=>root.querySelector(s);
    const buttons=[...tabs.querySelectorAll("[data-clock]")];
    const points=dots.map(dot=>({
      dot,n:dot.dataset.at,tag:dot.classList.contains("o8b")?"O8b":"A9",
      hollow:dot.classList.contains("hollow"),rates:(dot.dataset.speeds||"").split(" ")
    }));
    if(points.some(p=>p.rates.length!==5||p.rates.some(v=>!(+v>0))))return;
    const ticks=$(".sweep-x").children, base=Number(ticks[0].textContent);
    const span=ticks.length-1, max=Number($(".sweep-y span").textContent.replace(/,/g,""));
    const xText=$(".sweep-axis"), yText=$(".sweep-unit span"), note=$(".sweep-note");
    const xLabels=[xText.textContent,"逐条速度的平均值 · Token/s","整批平摊到每条 · Token/s"];
    const yLabels=[yText.textContent,"整批输出吞吐 · Token/s"];
    const notes=[note.textContent,"横轴每格翻一倍。每条回复的输出量除以各自的用时，算完再取平均。纵轴看整批。", ""];
    const read=$(".speed-now"), eight=$(".speed-eight");
    const compare=comparePeers(root,points,show,buttons);
    let clock=0;
    const draw=()=>{
      const n=current(), on=p=>p.n===n;
      const records=points.filter(on);
      const rate=p=>p.rates[[0,2,3][clock]];
      const total=p=>p.rates[clock?4:1];
      compare?.(clock,rate,total,records);
      root.dataset.clock=String(clock);
      for(const [i,b] of buttons.entries())b.setAttribute("aria-pressed",String(i===clock));
      for(const p of points){
        const x=rate(p), y=total(p);
        const dot=p.dot;
        dot.style.left=(Math.log2(x/base)/span*100).toFixed(4)+"%";
        dot.style.bottom=(100*y/max).toFixed(4)+"%";
        dot.classList.toggle("hollow",!clock&&p.hollow);
        dot.title=p.tag+" · "+p.n+" · "+x+" / "+y;
      }
      xText.textContent=xLabels[clock];
      yText.textContent=yLabels[Number(clock!==0)];
      $(".speed-what").textContent=n+" 个请求 · "+buttons[clock].textContent+" · Token/s";
      for(const name of ["O8b","A9"]){
        const p=records.find(p=>p.tag===name);
        $(".speed-"+name.toLowerCase()).textContent=name+" "+(p?rate(p):"未测");
      }
      note.textContent=notes[clock]||"横轴每格翻一倍。"+records.slice().reverse().map(p=>
        p.tag+"  "+total(p)+" ÷ "+n+" ≈ "+rate(p)).join("。")+"。";
    };
    const valid=([n,c])=>choices.some(b=>b.dataset.pick===String(n))&&(c===undefined||c===1||c===2);
    const set=([n,c=0])=>{clock=c;show(String(n))};
    const capture=()=>clock?[Number(current()),clock]:[Number(current())];
    buttons.forEach((b,i)=>{
      b.addEventListener("click",()=>{clock=i;draw()});
      b.addEventListener("keydown",e=>{
        if(e.altKey||e.ctrlKey||e.metaKey||e.shiftKey)return;
        const pos={ArrowLeft:i-1,ArrowRight:i+1,Home:0,End:buttons.length-1}[e.key];
        if(!buttons[pos])return;
        e.preventDefault();
        buttons[pos].focus({preventScroll:true});
        buttons[pos].click();
      });
    });
    eight.addEventListener("click",()=>{
      show("8");
      buttons[clock].focus({preventScroll:true});
      root.scrollIntoView({block:"start"});
    });
    tabs.hidden=read.hidden=eight.hidden=false;
    $(".sweep-reading").setAttribute("aria-live","off");
    draw();
    return {draw,set,valid,capture,points};
  }

  // The first lane is the only measured 96-request run. Read every other
  // lane from the same rounded seconds as the table, with integer ms for ties.
  function flightPlan(root,choices,dots,show,current){
    if(root.id!=="pro-flight")return;
    const $=s=>root.querySelector(s);
    const pack=$(".flight-budget"),pad=$(".flight-slider"),gap=$("#flight-gap");
    const presets=[...pad.querySelectorAll("button")];
    const lanes=[...pack.querySelectorAll("li[data-ms]")],quadrant=$(".flight-quadrant");
    const draw=()=>{
      const focus=dots.find(p=>p.dataset.at===current());
      quadrant.style.left=focus.style.left;
      quadrant.style.bottom=focus.style.bottom;
      quadrant.hidden=false;
      const ms=Number(gap.value),seconds=value=>(value/1000).toFixed(2);
      const totals=lanes.map(lane=>{
        const time=Number(lane.dataset.ms)+Number(lane.dataset.gaps)*ms;
        for(const bar of lane.querySelectorAll("i"))bar.style.width=(ms/105).toFixed(5)+"%";
        lane.querySelector(".flight-time").textContent=seconds(time)+" 秒";
        return time;
      });
      for(const b of presets)b.setAttribute("aria-pressed",String(b.dataset.gap===gap.value));
      $("#flight-ms").textContent=ms+" 毫秒";
      gap.setAttribute("aria-valuetext",ms+" 毫秒");
      gap.style.setProperty("--gap",ms/8+"%");
      const delta=totals[0]-totals[2];
      $(".flight-verdict b").textContent=delta===0?"按表中读数，分三批正好打平":
        "分三批，算下来"+(delta>0?"早 ":"晚 ")+seconds(Math.abs(delta))+" 秒";
      $(".flight-verdict span").textContent="3 × 2.15 秒 + 2 × "+ms+" 毫秒 = "+seconds(totals[2])+" 秒";
    };
    const valid=([n,g])=>choices.some(b=>b.dataset.pick===String(n))&&
      (g===undefined||(g>=0&&g<=800&&g%10===0));
    const set=([n,g])=>{
      pack.open=g!==undefined;
      gap.value=String(g??0);
      show(String(n));
    };
    const capture=()=>pack.open?[Number(current()),Number(gap.value)]:[Number(current())];
    for(const b of presets)b.addEventListener("click",()=>{gap.value=b.dataset.gap;draw()});
    gap.addEventListener("input",draw);
    pad.hidden=false;
    draw();
    return {draw,valid,set,capture};
  }

  for (const root of document.querySelectorAll(".point-sweep")) {
    const controls=root.querySelector(".sweep-pick");
    if(!controls?.hidden)continue;  // Already wired on a repeated script load.
    const choices=[...controls.querySelectorAll("button[data-pick]")];
    const dots=[...root.querySelectorAll(".sweep-point")];
    const panels=root.querySelectorAll(".sweep-reading > [data-at]");
    const calculations=root.querySelectorAll(".sweep-work [data-work]");
    const show=value=>{
      if(!choices.some(b=>b.dataset.pick===value))return;
      for(const b of choices)b.setAttribute("aria-pressed",String(b.dataset.pick===value));
      for(const n of dots)n.classList.toggle("chosen",n.dataset.at===value);
      for(const row of panels)row.hidden=row.dataset.at!==value;
      for(const steps of calculations)steps.hidden=steps.dataset.work!==value;
      limits?.draw();
      speeds?.draw();
      flight?.draw();
    };
    const current=()=>choices.find(b=>b.getAttribute("aria-pressed")==="true")?.dataset.pick;
    const flight=flightPlan(root,choices,dots,show,current);
    const speeds=speedClocks(root,choices,dots,show,current);
    const limits=requestLimits(root,panels,dots,show,current);
    choices.forEach((b,i)=>{
      b.addEventListener("click",()=>show(b.dataset.pick));
      b.addEventListener("keydown",e=>{
        if(e.altKey||e.ctrlKey||e.metaKey||e.shiftKey)return;
        const pos={ArrowLeft:i-1,ArrowRight:i+1,Home:0,End:choices.length-1}[e.key];
        if(!choices[pos])return;
        e.preventDefault();
        choices[pos].focus({preventScroll:true});
        show(choices[pos].dataset.pick);
      });
    });
    // The broad buttons also work where several plotted points almost coincide.
    root.querySelector(".sweep-grid").addEventListener("click",e=>{
      let best=18, picked;
      for(const dot of dots){
        const box=dot.getBoundingClientRect();
        const d=Math.hypot(e.clientX-box.left-box.width/2,e.clientY-box.top-box.height/2);
        if(d<best){best=d;picked=dot.dataset.at;}
      }
      if(picked)show(picked);
    });
    controls.hidden=false;
    if(typeof addExperimentLink==="function"){
      if(limits)addExperimentLink(root,[1,3],limits.valid,limits.set,limits.capture);
      else if(speeds||flight){
        const mode=speeds||flight;
        addExperimentLink(root,[1,2],mode.valid,mode.set,mode.capture);
      }
      else addExperimentLink(root,1,
        ([n])=>choices.some(b=>b.dataset.pick===String(n)),
        ([n])=>show(String(n)),()=>[Number(current())]);
    }
    const pro=root.id.startsWith("pro-");
    const decode=root.id==="decode-window"||root.id==="pro-decode"||root.id==="pro-flight";
    const raw=root.querySelector(".sweep-source");
    const frame=raw.querySelector(".table-wrap");
    if(frame){
      frame.tabIndex=0;
      frame.setAttribute("role","region");
      frame.setAttribute("aria-label",(decode?"解码":"预填充")+"数据表，可横向滚动");
    }
    if(typeof URL.createObjectURL!=="function")continue;
    const save=raw.querySelector("button");
    const columns={
      "decode-window":"profile,requests,active_tps,log_gpu_tps,samples,wall_gpu_tps,output_tokens_each",
      "prefill-window":"profile,input_tokens_each,requests,single_ms,amortized_ms,uncached_input_tps",
      "pro-decode":"profile,concurrency,per_req_decode_tps_avg,agg_output_tps,wall_time_s,ttft_ms_avg,ttft_ms_p95,tpot_ms_avg",
      "pro-flight":"framework,concurrency,per_req_decode_tps,sys_tps,wall_s,ttft_avg_ms,ttft_p95_ms,errors",
      "pro-prefill":"profile,target_tokens,actual_prompt_tokens,ttft_ms,prefill_tps"
    }[root.id];
    if(!columns)continue;
    const download=extended=>{
      const table=raw.querySelector("table");
      const rows=[...table.tBodies[0].rows].map(r=>[...r.cells].map(c=>c.textContent.trim()).join(","));
      const a=document.createElement("a");
      let heading=columns;
      if(extended){
        heading+=",wall_per_user_tps,wall_gpu_tps_per_request_approx";
        for(const [i,p] of speeds.points.entries())rows[i]+=","+p.rates.slice(2,4).join(",");
      }
      a.download=extended?"b300-three-speeds-dca7b68.csv":flight?"pro6000-sglang-nvfp4-dca7b68.csv":
        (pro?"pro6000-":"b300-")+(decode?"decode":"prefill")+"-dca7b68.csv";
      a.href=URL.createObjectURL(new Blob([[heading,...rows,""].join("\r\n")],{type:"text/csv;charset=utf-8"}));
      a.click();
      setTimeout(()=>URL.revokeObjectURL(a.href),30000);
    };
    if(speeds){
      const extra=root.querySelector(".speed-csv");
      extra.addEventListener("click",()=>download(true));
      extra.hidden=false;
    }
    save.addEventListener("click",()=>download(false));
    save.hidden=false;
  }
})();

/* The saved O8b JSON is the sole measurement. The other nine objects are
   edits of this sample. Never run or evaluate visitor-supplied code. */
(() => {
  "use strict";
  const root=document.getElementById("schema-demo");
  if(!root)return;
  const el=s=>root.querySelector(s), all=s=>Array.from(root.querySelectorAll(s));
  const target=JSON.parse(el("#schema-object").textContent);
  const buttons=all(".reply-values button"), extra=el("#schema-note"), marks=all(".reply-checks li");
  const forms=[true,"true",false,1,undefined];
  const names=Object.keys(target);
  let state=[0,0];
  const valid=([mode,note])=>Number.isInteger(mode)&&mode>=0&&mode<forms.length&&(note===0||note===1);
  const mark=(i,ok,pass,fail)=>{
    marks[i].dataset.pass=String(ok);
    marks[i].querySelector("b").textContent=ok?pass:fail;
  };
  function draw(){
    const [i,n]=state, original=i===0&&!n;
    buttons.forEach((b,j)=>b.setAttribute("aria-pressed",String(i===j)));
    extra.checked=!!n;
    // JSON.stringify omits the property when verified is undefined.
    const edited={...target,verified:forms[i]};
    if(n)edited.note="demo";
    const json=JSON.stringify(edited,null,2);
    const obj=JSON.parse(json);
    const has=names.every(k=>Object.prototype.hasOwnProperty.call(obj,k));
    // Only the schema for these ten fixed, parseable objects. Not a general validator.
    const fits=has&&Object.keys(obj).length===4&&typeof obj.gpu==="string"&&
      Number.isInteger(obj.sm_arch)&&Number.isInteger(obj.hbm_gb)&&typeof obj.verified==="boolean";
    const equal=names.every(k=>obj[k]===target[k]);
    mark(0,has,"通过","未通过");
    mark(1,fits,"符合","不符");
    mark(2,equal,"一致","不一致");
    const page=el("#schema-object");
    page.replaceChildren();
    json.split("\n").forEach((line,index)=>{
      if(index)page.append("\n");
      if(!line.includes('"verified"')&&!line.includes('"note"')){page.append(line);return}
      const highlight=document.createElement("b");
      highlight.textContent=line.slice(2);
      page.append("  ",highlight);
    });
    el("#schema-mode").textContent=original?"O8b · 原答卷":"手动改写";
    root.dataset.changed=String(!original);
    const explain=[
      original?"原答卷的四个键都在，类型和值也都对。试试给 true 加上一对引号。":"原来的四个值都没动。",
      '加了引号，"true" 就成了字符串。原脚本仍能找到 verified 这个键。',
      "false 的类型符合要求，值却跟题目要的 true 相反。",
      "1 在这里是数字。Schema 要求的是布尔值。",
      "删掉 verified 后，原脚本也找不到这个键了。"
    ];
    const why=explain[i]+(n?"Schema 不允许多写 note。":"");
    el("#schema-why").textContent=why;
  }
  buttons.forEach((b,i)=>b.addEventListener("click",()=>{state[0]=i;draw()}));
  extra.addEventListener("change",()=>{state[1]=Number(extra.checked);draw()});
  el(".reply-reset").addEventListener("click",()=>{state=[0,0];draw()});
  if(typeof addExperimentLink==="function")addExperimentLink(root,2,valid,v=>{state=v.slice()},()=>state.slice(),draw);
  draw();
  el(".reply-controls").hidden=false;
  root.dataset.interactive="yes";
})();
