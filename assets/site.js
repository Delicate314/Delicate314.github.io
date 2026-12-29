(() => {
  "use strict";
  const $ = (s, scope = document) => scope.querySelector(s);
  const $$ = (s, scope = document) => Array.from(scope.querySelectorAll(s));
  const root = document.documentElement;
  const scrollReady=()=>requestAnimationFrame(()=>{root.dataset.scrollReady="";});
  if (document.readyState==="complete") scrollReady();
  else addEventListener("pageshow",scrollReady,{once:true});

  function remember(name, value) {
    root.dataset[name] = value;
    try { localStorage.setItem("314-" + name, value); } catch {}
  }

  function paintTheme() {
    const light = root.dataset.theme === "light";
    const btn = $("#theme");
    btn.setAttribute("aria-label", btn.title = light ? "切换到深色" : "切换到浅色");
    $("meta[name=theme-color]").content = light && !$(".hero,.chapter") ? "#f3f8ff" : "#061124";
  }
  $("#theme").onclick = () => {
    remember("theme",root.dataset.theme === "light" ? "dark" : "light");
    paintTheme();
  };
  paintTheme();

  const menu = $("#menu"), nav = $("#nav");
  const narrowNav = window.matchMedia("(max-width: 760px)");
  const actions = menu.closest(".actions");
  function toggleNav(open) {
    menu.setAttribute("aria-expanded", String(open));
    nav.classList.toggle("open",open);
  }
  function arrangeNav() {
    // On narrow screens Tab should reach the links right after the disclosure.
    // Keep one navigation landmark, in visual order, without intercepting Tab.
    const focused = document.activeElement;
    const onLink = nav.contains(focused);
    if (narrowNav.matches) {
      if (actions.nextElementSibling !== nav) actions.after(nav);
    } else if (actions.previousElementSibling !== nav) actions.before(nav);
    toggleNav(narrowNav.matches && onLink);
    if (onLink) focused.focus({preventScroll:true});
    else if (!narrowNav.matches && focused === menu)
      ($("a[aria-current]",nav) || $("a",nav)).focus({preventScroll:true});
  }
  arrangeNav();
  menu.onclick = () => toggleNav(!nav.classList.contains("open"));
  document.addEventListener("click", e => { if (!menu.contains(e.target)) toggleNav(false); });
  document.addEventListener("focusin", e => {
    if (!menu.contains(e.target) && !nav.contains(e.target)) toggleNav(false);
  });
  narrowNav.addEventListener("change", arrangeNav);

  const dialog = $("#searchbox"), input = $("input",dialog), list = $("#search-results");
  const count = $("#search-count"), clearQuery=$("#reset-search");
  const node = (tag, text) => {
    const el = document.createElement(tag);
    if (text !== undefined) el.textContent = text;
    return el;
  };
  const retrySearch = $("#search-again") || node("button","重试");
  if (!retrySearch.isConnected) count.after(retrySearch);
  const sources = ["search","guide"].map(file=>({file, items:null, pending:false}));
  let records = [], loading = false, incomplete = false;
  const groups = [
    ["all","全部",["小面","GDN","随笔","吉他","星空","开源"]],
    ["tech","技术",["推理","B300 4K","GDN","TopK","梯度","CSS"]],
    ["life","生活",["随笔","朋友圈","说说","10月4日","年报","红心","吉他"]],
    ["works","作品",["弹唱","单车","像素","校园"]],
    ["about","关于我",["CANN","开源","研究","实习","荣誉"]]
  ];
  const defaultHint=input.placeholder;
  const scopes=$("#search-scope");
  let scope="all";
  const picks=groups.map(([key,label])=>{
    const btn=node("button");
    btn.type="button";
    btn.dataset.scope=key;
    btn.setAttribute("aria-controls","search-results");
    btn.append(node("span",label),node("small",""));
    btn.addEventListener("click",()=>{
      scope=key;
      renderResults();
    });
    scopes.append(btn);
    return btn;
  });
  function groupFor(r) {
    if(r.path.startsWith("/about/")) return "about";
    if(["弹唱手记","音乐作品","像素动画","校园记录"].includes(r.label)) return "works";
    if(r.category==="tech" || r.path.startsWith("/tech/") ||
       r.label==="交互演示" || ["/#topic-timing","/#topic-ops"].includes(r.path)) return "tech";
    return "life";
  }
  const clean = text => String(text).normalize("NFKC").toLowerCase();
  // Matching uses normalized text. Display and mark the corresponding original graphemes.
  const segmenter=typeof Intl.Segmenter==="function"?new Intl.Segmenter("zh",{granularity:"grapheme"}):null;
  function searchable(text) {
    const key=clean(text);
    if(key.length===text.length) return {key,start:i=>i,end:i=>i};
    const left=[],right=[];
    let at=0;
    const parts=segmenter ? segmenter.segment(text) : Array.from(text,ch=>({segment:ch}));
    for(const {segment} of parts) {
      const n=clean(segment).length;
      for(let i=0;i<n;i++) { left.push(at); right.push(at+segment.length); }
      at+=segment.length;
    }
    return {key,start:i=>left[i]??0,end:i=>right[i-1]??text.length};
  }
  function highlight(el,text,words) {
    if(!words.length) {el.textContent=text;return;}
    const {key,start,end}=searchable(text);
    let offset=0,done=0;
    while(offset<key.length) {
      let hit=-1,len=0;
      for(const w of words) {
        const i=key.indexOf(w,offset);
        if(i>=0 && (hit<0 || i<hit || i===hit&&w.length>len)) {hit=i;len=w.length;}
      }
      if(hit<0) break;
      const a=start(hit),b=end(hit+len);
      if(a>=done) {
        el.append(text.slice(done,a),node("mark",text.slice(a,b)));
        done=b;
      }
      offset=hit+len;
    }
    el.append(text.slice(done));
  }
  function snippet(record,words) {
    const body=record.text||"", summary=record.summary||"";
    const word=words.find(w=>!record.name.includes(w)&&!clean(record.label).includes(w)) || "";
    const tag=(record.tags||[]).find(t=>word&&clean(t).includes(word));
    let line=summary||body;
    if(word && !clean(line).includes(word) && tag) line=tag+" · "+line;
    else if(word && !clean(line).includes(word) && clean(body).includes(word)) line=body;
    let hit=0;
    if(word){
      const view=searchable(line);
      hit=view.start(Math.max(0,view.key.indexOf(word)));
    }
    let start=Math.max(0,hit-11),end=Math.min(line.length,start+150);
    // Avoid splitting a surrogate pair at either end of the excerpt.
    if(start>0 && /[\uDC00-\uDFFF]/.test(line[start]))start--;
    if(end<line.length && /[\uDC00-\uDFFF]/.test(line[end]))end++;
    return (start?"…":"")+line.slice(start,end)+(end<line.length?"…":"");
  }
  // A day may belong to a post, a photo, a timeline entry and a shared anniversary.
  const dayKey = (year,month,day) => (year||"") + "-" + month.padStart(2,"0") + "-" + day.padStart(2,"0");
  // In writing, only explicit calendar phrases count. Keep numbers in benchmarks literal.
  function mentionedDays(text) {
    const dates = [];
    const written = /(?:(\d{4})\s*年\s*)?(\d\d?)\s*月\s*(\d\d?)\s*[日号]/g;
    for (const [token,y,m,d] of text.matchAll(written)) dates.push({token,key:dayKey(y,m,d)});
    return dates;
  }
  function readQuery(text) {
    const parts = clean(text).trim();
    const full = parts.match(/(?:^|\D)((?:(\d{4})\s*年\s*)?(\d\d?)\s*月\s*(\d\d?)(?:\s*[日号]|(?=\s|$)))/) ||
      parts.match(/(?:^|\s)((\d{4})[-./](\d\d?)[-./](\d\d?))(?=\s|$)/) ||
      parts.match(/(?:^|\s)((\d{4})(\d\d)(\d\d))(?=\s|$)/);
    // Timeline cards print MM.DD. Avoid treating version names like Qwen3.6 as dates.
    const short = !full && parts.match(/(?:^|\s)(\d\d?\s*\/\s*\d\d?|\d\d\.\d\d)(?=\s|$)/);
    let date = "", rest = parts;
    if (full || short) {
      const [,token,year=""] = full || short;
      const [month,day] = full ? full.slice(3) : token.split(/\s*[./]\s*/);
      if (+month >= 1 && +month <= 12 && +day >= 1 && +day <= 31) {
        date = dayKey(year,month,day);
        rest = parts.replace(token, " ");
      } else if (short && token.includes("/")) {
        // An expression like 0/0 is one term, not a pair of numbers in photo dates.
        rest = parts.replace(token,month + " / " + day);
      }
    }
    return {date, words:[...new Set(rest.match(/\d+\s+\/\s+\d+|\S+/g)||[])]};
  }
  // Consider complete measured values alongside literal text. Keep the original
  // query (including dates, punctuation and version numbers) for the rest of the site.
  function readingQuery(text) {
    const raw=clean(text).trim();
    if(!/\d/.test(raw)||raw.length>80)return;
    const tokens=raw.replace(/\bpro\s+6000\b/g,"pro6000")
      .replace(/(\d)k\s*tokens?\b/g,"$1k")
      .replace(/(\d),(?=\d{3}(?:\D|$))/g,"$1")
      .replace(/(\d)\s+(?=(?:tok(?:ens?)?\/s|tps|ms|s|tokens?)\b|毫秒|秒|并发|个?请求|个)/g,"$1")
      .replace(/(^|\s)并发\s*(\d+)(?=$|\s)/g,"$1$2并发").split(/\s+/);
    const filters=[], values=[], profiles=[];
    for(const token of tokens) {
      if(/^(a9|o8b|exp\d+[a-z]?)$/.test(token)) { profiles.push(token); continue; }
      const part=/^(\d+(?:\.\d+)?)(k|并发|个?请求|个|ms|毫秒|s|秒|tokens?|tps|tok(?:ens?)?\/s)?$/.exec(token);
      if(!part) {filters.push(token);continue;}
      const [,value,tag=""]=part;
      const unit=!tag||tag==="个" ? tag : /^(并发|个?请求)$/.test(tag) ? "请求" :
        /^(ms|毫秒)$/.test(tag) ? "毫秒" : /^(s|秒)$/.test(tag) ? "秒" :
        /^(k|tokens?)$/.test(tag) ? "Token" : "Token/s";
      const number=Number(value)*(tag==="k"?1024:1);
      if(!Number.isFinite(number)||number<=0||value.length>13)return;
      if(tokens.length===1&&!tag&&!value.includes(".")&&number<16)return;
      values.push({number,unit});
    }
    if(values.length && values.length<=4)return {values,filters,profiles};
  }

  function readingHit(record,query) {
    const key=record.path.split("#")[1], steps=key==="pulse-demo";
    const spec=steps?record.steps:record.readings;
    if(!spec||!steps&&!/^(?:decode-window|prefill-window|pro-decode|pro-prefill|pro-flight)$/.test(key))return;
    const {rows}=spec;
    if(!Array.isArray(rows)||!Array.isArray(spec.fields)||!spec.fields.every(f=>
      Array.isArray(f)&&f.length===(steps?3:2)&&f.every(s=>typeof s==="string")))return;
    const fields=steps?spec.fields.map(([id,name,unit])=>[name,unit,id]):spec.fields;
    const decode=steps||key==="pro-flight"||key.includes("decode"), unit=decode?"请求":"Token";
    const titlePart=steps?"B300 解码节拍":record.title.split(" · ")[0];
    const subjectWords=clean(titlePart);
    const scope=clean((record.tags||[]).join(" "));
    const keys={sps:"sps decode_avg_sps 步速 每秒步数",samples:"srv_samples 行数 采样行数",
      avg:"decode_step_ms 平均每步",max:"decode_max_step_ms 行最大",accept:"measured_accept_len",wall:"wall_s 整批用时"};
    const speedKeys=key==="decode-window"?["decode_tokens_per_s_per_gpu","per_user_tokens_per_s 解码日志 日志单条",
      "wall_gpu_tps","","","wall_per_user_tps 逐条计时","wall_gpu_tps_per_request_approx 整批分摊"]:
      key==="pro-flight"?["per_req_decode_tps 单条速度","sys_tps 总吞吐","wall_s 收齐用时","ttft_avg_ms 平均首段","ttft_p95_ms"]:[];
    const labels=fields.map(([label,,id],i)=>clean(label+" "+(steps?keys[id]||"":speedKeys[i]||"")+
      (label.includes("首段")?" ttft":"")));
    const tests=[];
    for(const f of query.filters) {
      if(subjectWords.includes(f))continue;
      const indices=labels.map((label,i)=>(f.includes("_")?label.split(" ").includes(f):label.includes(f))?i:-1).filter(i=>i>=0);
      if(indices.length)tests.push(indices);
      else if(!scope.includes(f)||f==="e2e_latency"||f.includes("_")&&!scope.split(" ").includes(f))return;
    }
    const valid=labels.map((_,i)=>i).filter(i=>tests.every(indices=>indices.includes(i)));
    if(!valid.length)return;
    let matches=[];
    // No combining a profile on one row with a measurement on another.
    for(const row of rows) {
      if(!Array.isArray(row)||row.length!==fields.length+2||!/^[1-9]\d{0,4}$/.test(row[1]))continue;
      const [name,pick,...cells]=row;
      if(steps&&(!/^(?:A9|O8b)$/.test(name)||cells.some(s=>!/^\d+(?:\.\d+)?$/.test(s))))continue;
      if(query.profiles.length&&!query.profiles.includes(clean(name)))continue;
      const columns=query.values.map(v=>{
        if((!v.unit||v.unit===unit)&&v.number===Number(pick))return -1;
        return valid.find(i=>(!v.unit||fields[i][1]===v.unit)&&v.number===Number(cells[i]));
      });
      if(columns.includes(undefined))continue;
      // Without a metric, a bare request count still opens the main chart.
      if(steps&&!tests.length&&columns.every(c=>c===-1))continue;
      const column=columns.find(i=>i!==-1)??valid[0];
      matches.push({name,pick,column,value:cells[column],byPick:columns.includes(-1)});
    }
    // E.g. "32" can also be the sum of four samples at 8 requests.
    if(matches.some(r=>r.byPick)&&matches.some(r=>!r.byPick)) {
      matches=matches.filter(r=>tests.length?!r.byPick:r.byPick);
    }
    // The NVFP4 comparison shows these rows side by side. A bare number
    // can be both a rate and a latency, so retain both units in the result.
    if(key==="pro-flight"&&matches.length===2&&matches[0].pick==="32"&&matches[1].pick==="64"&&
       matches[0].value===matches[1].value&&matches[0].column!==matches[1].column){
      const line=matches.map(m=>m.pick+" 并发 "+fields[m.column][0]+" "+m.value+" "+fields[m.column][1]).join(" · ");
      return {key,pick:"64",clock:"",title:titlePart+" · 两个 "+matches[0].value,line,values:[matches[0].value]};
    }
    if(!matches.length || new Set(matches.map(r=>r.pick)).size!==1 ||
       !query.profiles.every(p=>matches.some(r=>clean(r.name)===p)))return;
    const {name,pick,column,value}=matches[0];
    const [metric,suffix,field]=fields[column];
    if(steps) {
      if(matches.length!==1||!/^(?:samples|sps|avg|max|accept|wall)$/.test(field))return;
      const cell="step-"+name.toLowerCase()+"-"+pick+"-"+field;
      const title="B300 解码 · "+name+" · "+pick+" 个请求";
      const line=metric+" "+value+(suffix?" "+suffix:"")+" · 查看这组记录";
      return {cell,pick,title,line,values:[value]};
    }
    const subject=decode ? (key==="decode-window"?pick+" 个请求":"并发 "+pick)
      : (key==="pro-prefill"?"目标 ":"输入 ")+pick+" Token"+(+pick%1024?"":" ("+(+pick/1024)+"K)");
    const title=titlePart+" · "+subject;
    const line=matches.length===1 ? name+" · "+metric+" "+value+" "+suffix
      : metric+" · "+matches.map(r=>r.name).join("、");
    const clock=key==="decode-window"&&column>=5?"."+(column-4):"";
    return {key,pick,clock,title,line,values:matches.length===1?[value]:[]};
  }

  function markDate(line, days) {
    const [,month,day] = days[0].split("-");
    const years = days.map(d=>d.slice(0,4)).join("、");
    line.prepend(node("mark", years + "年" + Number(month) + "月" + Number(day) + "日"), " · ");
  }
  // A title match opens at the top. Body-only matches can point at a heading,
  // without keeping a query string in the reader's address bar.
  function sectionFor(record, words) {
    if (!record.sections?.length || !words.length || record.path.includes("#")) return;
    const terms=words.filter(w=>!record.name.includes(w) && !clean(record.label).includes(w));
    if (!terms.length) return;
    const {sections,text}=record;
    const value=(body,title="")=>{
      const content=clean(body),heading=clean(title);
      return terms.reduce((points,w)=>points+(heading.includes(w)?3:content.includes(w)?2:0),0);
    };
    let high=value(text.slice(0,sections[0][0])),best;
    for(let i=0;i<sections.length;i++) {
      const [at,len,key]=sections[i];
      const title=text.slice(at,at+len),body=text.slice(at+len,sections[i+1]?.[0]).trim();
      const score=value(body,title);
      if(score<=high) continue;
      high=score;
      best={title,key,body};
    }
    return best;
  }
  function searchRow({record,days,mention,reading,shortcut,fraction},words) {
    if(fraction)words=fraction;
    const row=node("a"),badge=node("span"),title=node("strong"),line=node("small");
    const terms=mention ? [mention.token,...words] : words;
    const section=sectionFor(record,terms);
    row.href=record.path;
    row.dataset.path=record.path;
    highlight(badge,shortcut ? record.label+" · "+record.shortcut : record.label,words);
    if(reading) {
      if(reading.cell) {
        row.hash=reading.cell;
        row.dataset.cell=reading.cell;
      } else {
        row.search="?"+reading.key+"="+reading.pick+reading.clock;
        row.dataset.reading=reading.key;
      }
      const labels=terms.filter(t=>!/^\d/.test(t));
      highlight(title,reading.title,[...labels,reading.pick]);
      highlight(line,reading.line,[...labels,...reading.values]);
      row.append(badge,title,line);
      return row;
    }
    highlight(title,record.title,terms);
    row.append(badge,title);
    if(section) {
      row.hash=encodeURIComponent(section.key);
      const context=node("em");
      highlight(context,section.title,terms);
      row.append(context);
      const bodyTerms=terms.filter(w=>clean(section.body).includes(w));
      highlight(line,snippet({...record,summary:"",text:section.body,tags:[]},bodyTerms),terms);
    } else highlight(line,snippet(record,terms),terms);
    if(days?.length) markDate(line,days);
    row.append(line);
    return row;
  }
  const batch=18, more=node("button");
  more.type="button";
  more.className="search-more";
  let rows=[], currentWords=[], drawn=0;
  function drawRows(limit=drawn+batch) {
    const end=Math.min(limit,rows.length);
    if(drawn>=end)return;
    const part=document.createDocumentFragment();
    while(drawn<end) part.append(searchRow(rows[drawn++],currentWords));
    const first=part.firstElementChild, focus=document.activeElement===more;
    if(more.parentNode===list) more.before(part);
    else list.append(part);
    if(focus)first.focus({preventScroll:true});
    if(drawn<rows.length) {
      more.textContent="再看 "+Math.min(batch,rows.length-drawn)+" 条";
      if(!more.isConnected) list.append(more);
    } else more.remove();
  }
  more.addEventListener("click",()=>drawRows());
  list.addEventListener("scroll",()=>{
    if(list.scrollTop>0 && list.scrollHeight-list.clientHeight-list.scrollTop<320 &&
       document.activeElement!==more) drawRows();
  },{passive:true});
  function renderResults(keepPlace=false) {
    clearQuery.hidden=!input.value;
    input.placeholder=scope==="tech" ? "搜文章、配置或实测值…" : defaultHint;
    // The second response can arrive while someone is reading the first results.
    const focused=list.contains(document.activeElement) ? document.activeElement : null;
    const top=list.getBoundingClientRect().top;
    const anchor=keepPlace===true && (focused?.closest("a") ||
      (list.scrollTop>0 && $$("a",list).find(a=>a.getBoundingClientRect().bottom>top)));
    const delta=anchor ? anchor.getBoundingClientRect().top-top : 0;
    const {date,words}=readQuery(input.value);
    // A score such as 8/28 can also mean 28 August. Keep both interpretations
    // when a technical entry explicitly lists this exact fraction.
    const scoreText=clean(input.value).trim().replace(/(\d)\s*\/\s*(?=\d)/g,"$1/");
    const score=scoreText.match(/(?:^|\s)(\d+\/\d+)(?=\s|$)/)?.[1];
    const scoreTerms=score&&[score,...scoreText.split(/\s+/).filter(s=>s!==score)];
    const searching=!!date||!!words.length;
    const query=!date&&readingQuery(input.value);
    const stepQuery=!date&&readingQuery(clean(input.value)
      .replace(/(\d)\s*(?:sps|steps?\/s|步\/秒)(?=\s|$)/g,"$1 sps")
      .replace(/(\d)\s*行(?:日志)?(?=\s|$)/g,"$1 行数"));
    // Card names accept full-width Latin letters and optional spaces. Apply
    // the shortcut only to the entire phrase, preserving ordinary body search.
    const compact=!date&&clean(input.value).replace(/\s+/g,"");
    const matches=[];
    const totals={all:0,tech:0,life:0,works:0,about:0};
    for(const record of records) {
      const shortcut=compact&&typeof record.shortcut==="string"&&compact===clean(record.shortcut).replace(/\s+/g,"");
      const filter=record.steps?stepQuery:query;
      const reading=!shortcut&&filter&&(record.readings||record.steps)&&readingHit(record,filter);
      const fraction=score&&record.group==="tech"&&record.tags?.includes(score)&&scoreTerms;
      const terms=fraction||words;
      if(!shortcut&&!reading&&!terms.every(w=>record.key.includes(w))) continue;
      const days=date&&!fraction ? record.days.filter(d=>d.endsWith(date)) : null;
      const mention=days && !days.length && record.mentions.find(d=>d.key.endsWith(date));
      if(days && !days.length && !mention) continue;
      totals.all++;totals[record.group]++;
      if(scope!=="all" && record.group!==scope) continue;
      let rank=days?.length ? (record.path.startsWith("/life/moments/#day-") ? 6 : 1) : 0;
      for(const w of terms) {
        rank+=record.name.startsWith(w)?10:record.name.includes(w)?7:
          record.outline.includes(w)?5:record.heading.includes(w)?4:1;
      }
      if(shortcut)rank+=100;
      else if(reading)rank+=80;
      if(fraction)rank+=4;
      matches.push({record,rank,days,mention,reading,shortcut,fraction});
    }
    matches.sort((a,b)=>b.rank-a.rank);
    const [,label,choices]=groups.find(([key])=>key===scope);
    scopes.hidden=!records.length;
    for(const btn of picks) {
      const name=btn.dataset.scope;
      btn.setAttribute("aria-pressed",String(name===scope));
      $("small",btn).textContent=String(totals[name]);
      btn.setAttribute("aria-label",$("span",btn).textContent+"，"+totals[name]+" 条");
    }
    const status=searching?"找到 "+matches.length+" 条结果":"站内索引 · "+matches.length+" 条";
    const active=(scope==="all"?"":label+" · ")+status;
    count.textContent=!records.length ? (loading?"正在搜索…":"搜索暂时不可用")
      : active+(loading?" · 还在查找…":incomplete?" · 部分内容未加载":"");
    retrySearch.hidden=loading||!incomplete;
    list.setAttribute("aria-busy",String(!records.length&&loading));
    list.replaceChildren();
    rows=matches;
    drawn=0;
    currentWords=words;
    list.scrollTop=0;
    if(!matches.length && loading) return;
    if(!matches.length) {
      if(totals.all) {
        const other=node("button","查看其他栏目中的 "+totals.all+" 条结果");
        other.className="search-elsewhere";
        other.type="button";
        other.addEventListener("click",()=>{scope="all";input.focus();renderResults();});
        list.append(other);
      } else list.append(node("p",incomplete?"联网后可以重试，关键词会留在这里。":"换一个关键词，或试试空格分词。"));
    }
    if((!searching||!matches.length)&&records.length) {
      const suggestions=node("div");
      suggestions.className="suggestions";
      for(const tag of choices) {
        const probe=readingQuery(tag);
        if(!records.some(r=>(scope==="all"||r.group===scope)&&
          (r.key.includes(clean(tag))||probe&&r.readings&&readingHit(r,probe)))) continue;
        const btn=node("button",tag);
        btn.type="button";
        btn.addEventListener("click",()=>{input.value=tag;input.focus();renderResults();});
        suggestions.append(btn);
      }
      if(suggestions.childElementCount) list.append(suggestions);
    }
    const position=anchor ? matches.findIndex(m=>m.record.path===anchor.dataset.path) : -1;
    drawRows(Math.max(batch,position+batch));
    if(position>=0) {
      const replacement=$$("a",list)[position];
      if(focused)replacement.focus({preventScroll:true});
      list.scrollTop+=replacement.getBoundingClientRect().top-list.getBoundingClientRect().top-delta;
    } else if(keepPlace===true && focused) {
      const replacement=$$("button",list).find(btn=>btn.textContent===focused.textContent);
      (replacement||input).focus({preventScroll:true});
    }
  }
  async function getIndex(file) {
    const {revision,searchRevision}=document.body.dataset;
    const stamp = file==="search" ? (searchRevision || revision) : revision;
    const url = "/" + file + ".json?v=" + encodeURIComponent(stamp);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(),9000);
    let entries;
    try {
      const res = await fetch(url, {cache:"no-cache",signal:controller.signal});
      if (!res.ok) throw Error();
      entries = await res.json();
    } finally { clearTimeout(timer); }
    const parsed=entries.filter(r => r && typeof r.title==="string" && typeof r.path==="string" &&
      typeof r.text==="string" && (!r.tags||Array.isArray(r.tags)) && /^\/(?![\/\\])/.test(r.path) &&
      new URL(r.path,location.href).origin===location.origin).map(r => {
      const label = r.label || (r.category === "tech" ? "技术博客" : "生活日志");
      const name = clean(r.title);
      const heading = clean([label,r.title,(r.tags || []).join(" ")].join(" "));
      const key = heading + " " + clean([r.text,r.summary].join(" "));
      const days=[...new Set([r.date,...(r.tags||[])].filter(d=>typeof d==="string" && /^\d{4}-\d\d-\d\d$/.test(d)))];
      const mentions=mentionedDays(clean([r.title,r.text,r.summary].join(" ")));
      const sections=Array.isArray(r.sections) && r.sections.every(s=>Array.isArray(s)&&
        Number.isInteger(s[0])&&s[0]>=0&&Number.isInteger(s[1])&&s[1]>0&&s[0]+s[1]<=r.text.length&&
        typeof s[2]==="string"&&/^[\p{L}\p{N}_-]+$/u.test(s[2])) ? r.sections : [];
      const outline=clean(sections.map(([start,size])=>r.text.slice(start,start+size)).join(" "));
      return {...r,sections,outline,name,label,heading,key,days,mentions,group:groupFor(r)};
    });
    if(entries.length&&!parsed.length) throw Error();
    return parsed;
  }
  // Don't replace a link between pointerdown and click when the second index lands.
  let pressing=null, delayed=false, releaseTimer;
  function releasePick() {
    clearTimeout(releaseTimer);
    pressing=null;
    if(delayed) {
      delayed=false;
      syncResults(true);
    }
  }
  list.addEventListener("pointerdown",e=>{
    if(loading && e.isPrimary && e.target.closest("a,button")) {
      clearTimeout(releaseTimer);
      pressing=e.pointerId;
    }
  });
  window.addEventListener("pointerup",e=>{
    if(e.pointerId===pressing) releaseTimer=setTimeout(releasePick,350);
  },true);
  window.addEventListener("pointercancel",e=>{if(e.pointerId===pressing)releasePick();},true);
  window.addEventListener("blur",releasePick);
  dialog.addEventListener("close",releasePick);
  // Fetch both in parallel and expose each source immediately. Retain usable
  // records when one file fails, including on a later retry in the same tab.
  function syncResults(keepPlace) {
    if(pressing!==null && keepPlace) {delayed=true;return;}
    loading=sources.some(s=>s.pending);
    incomplete=sources.some(s=>!s.items&&!s.pending);
    records=sources.flatMap(s=>s.items||[]);
    if(dialog.open)renderResults(keepPlace);
  }
  function loadIndexes(keepPlace=false) {
    const pending=sources.filter(s=>!s.items&&!s.pending);
    for(const source of pending) source.pending=true;
    syncResults(keepPlace);
    for(const source of pending) {
      getIndex(source.file).then(items=>{source.items=items;},()=>{source.items=null;}).finally(()=>{
        source.pending=false;
        syncResults(true);
      });
    }
  }
  // The software keyboard may resize only the visual viewport. Keep results
  // above it and let the user zoom the page without chasing the viewport.
  function fitSearch() {
    const view=window.visualViewport;
    if(!view || !dialog.open)return;
    if(view.scale<=1.01 && view.height<innerHeight*.88) {
      dialog.style.maxHeight=Math.max(100,view.height-16)+"px";
      dialog.style.marginTop=(view.offsetTop+8)+"px";
    } else {
      dialog.style.removeProperty("max-height");
      dialog.style.removeProperty("margin-top");
    }
  }
  let composing=false;
  function openSearch() {
    toggleNav(false);
    if (!dialog.open) dialog.showModal();
    composing=false;
    fitSearch();
    scope="all";
    clearQuery.hidden=true;
    input.value = "";
    input.focus();
    loadIndexes();
  }
  $("#find").onclick = openSearch;
  const lostSearch = $("#lost-search");
  if (lostSearch && typeof dialog.showModal === "function") {
    lostSearch.onclick = openSearch;
    lostSearch.hidden = false;
  }
  window.visualViewport?.addEventListener("resize",fitSearch);
  window.visualViewport?.addEventListener("scroll",fitSearch);
  retrySearch.addEventListener("click",()=>{
    input.focus({preventScroll:true});
    loadIndexes(true);
  });
  $("#close-search").onclick = () => dialog.close();
  clearQuery.addEventListener("click",()=>{
    input.value="";
    input.focus();
    renderResults();
  });
  input.addEventListener("compositionstart",()=>{composing=true;});
  input.addEventListener("compositionend",()=>{composing=false;renderResults();});
  input.oninput = e => { if(!composing&&!e.isComposing)renderResults(); };
  list.addEventListener("click",e => {
    const row = e.target.closest("a");
    if (row && !e.defaultPrevented && !e.button && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
      // Leave the results on this document for the browser's Back action.
      // A jump within this page must instead reveal its destination now.
      if (row.pathname === location.pathname && row.search === location.search) {
        // Selecting a link already in the address bar will not reload the page.
        // Restore this explicit search hit even if the reader changed the chart.
        if(row.dataset.reading) {
          const panel=document.getElementById(row.dataset.reading)?.querySelector(".trial-share");
          panel?.trial?.recall(row.pathname+row.search+row.hash);
        }
        dialog.close();
        if(row.dataset.cell&&row.hash===location.hash)
          document.getElementById(row.dataset.cell)?.dispatchEvent(new Event("stepfocus",{bubbles:true}));
      } else row.focus({preventScroll:true});
    }
    releasePick();
  });
  addEventListener("pageshow",e=>{
    if(!e.persisted || !dialog.open)return;
    fitSearch();
    // On return, the results panel may be shorter than it was at the tap.
    const row=document.activeElement;
    if(!list.contains(row))return;
    const panel=list.getBoundingClientRect(),box=row.getBoundingClientRect();
    if(box.top<panel.top || box.bottom>panel.bottom)
      list.scrollTop+=box.top-panel.top-Math.max(0,(panel.height-box.height)/2);
  });
  $("form",dialog).onsubmit = e => {
    e.preventDefault();
    if(composing)return;
    $("a",list)?.click();
  };
  dialog.addEventListener("keydown", e => {
    if (composing || e.isComposing || e.keyCode===229 || e.metaKey || e.ctrlKey || e.altKey) return;
    if(e.key==="Escape") {
      e.preventDefault();
      dialog.close();
      return;
    }
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    const active=document.activeElement;
    if(e.key==="ArrowUp" && active===input)drawRows(rows.length);
    if(e.key==="ArrowDown" && active?.nextElementSibling===more)drawRows();
    const links = [input,...$$("a",list)];
    const i = links.indexOf(active);
    if (i < 0 || links.length < 2) return;
    e.preventDefault();
    const next = links[(i+(e.key === "ArrowDown" ? 1 : -1)+links.length) % links.length];
    next.focus({preventScroll:true});
    if (next === input) list.scrollTop = 0;
    else next.scrollIntoView({block:"nearest",behavior:"instant"});
  });
  const rss = $("#rss-panel");
  if (rss && typeof rss.showModal === "function") {
    const address = $("#rss-address"), copy = $("#rss-copy"), feedback = $("#rss-feedback");
    const trigger=$("#rss-open"), basic=$("#rss-fallback");
    const choices=$$(".rss-choices button",rss), latest=$$("[data-feed-item]",rss);
    const names={all:"最新文章",tech:"最新技术文章",life:"最近的日记"};
    let resetTimer, copyVersion = 0;
    function resetCopy() {
      copyVersion++;
      clearTimeout(resetTimer);
      copy.classList.remove("copied");
      $("span",copy).textContent = "复制地址";
      feedback.textContent = "";
    }
    function choose(button) {
      resetCopy();
      const {rss:kind,feed}=button.dataset;
      choices.forEach(b=>b.setAttribute("aria-pressed",String(button===b)));
      address.value=feed;
      address.setAttribute("aria-label",button.firstChild.textContent+"的 RSS 订阅地址");
      $("#rss-feedly").href="https://feedly.com/i/subscription/"+encodeURIComponent("feed/"+feed);
      $("#rss-inoreader").href="https://www.inoreader.com/?add_feed="+encodeURIComponent(feed);
      let shown=0;
      latest.forEach(link=>{
        const include=shown<3 && (kind==="all" || link.dataset.feedItem===kind);
        link.hidden=!include;
        if(include)shown++;
      });
      $("#rss-heading").textContent=shown?names[kind]:"这里还没有文章";
      $("#rss-journal").hidden=kind!=="life";
    }
    choices.forEach((button,i)=>{
      button.onclick=()=>choose(button);
      button.onkeydown=e=>{
        if(e.altKey||e.ctrlKey||e.metaKey||e.shiftKey)return;
        const n=choices.length;
        const to={ArrowLeft:(i+n-1)%n,ArrowRight:(i+1)%n,Home:0,End:n-1}[e.key];
        if(!Number.isInteger(to))return;
        e.preventDefault();
        choices[to].focus();
        choose(choices[to]);
      };
    });
    // Keep the existing link for readers using the browser's Copy Link command.
    trigger.onclick = e => {
      if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      if(choices.length)choose(choices[0]);else resetCopy();
      rss.showModal();
      rss.scrollTop = 0;
    };
    $("#rss-close").onclick = () => rss.close();
    rss.addEventListener("close",resetCopy);
    function enhance() {
      // Do not hide a selection the reader made while this script was loading.
      if(basic.open)return;
      const focused=basic.contains(document.activeElement);
      basic.hidden=true;
      trigger.hidden=false;
      if(focused)trigger.focus({preventScroll:true});
      basic.removeEventListener("toggle",enhance);
    }
    if(basic&&choices.length) {
      basic.addEventListener("toggle",enhance);
      enhance();
    }
    address.onclick = () => address.select();
    copy.onclick = async () => {
      resetCopy();
      const attempt = copyVersion;
      try {
        await navigator.clipboard.writeText(address.value);
      } catch {
        if (!rss.open || attempt !== copyVersion) return;
        address.focus();
        address.select();
        feedback.textContent = "浏览器未能自动复制。请手动复制上方选中的地址。";
        return;
      }
      if (!rss.open || attempt !== copyVersion) return;
      copy.classList.add("copied");
      $("span",copy).textContent = "已复制";
      resetTimer = setTimeout(resetCopy,2400);
    };
  }
  for (const modal of $$("dialog")) {
    modal.onclick = e => {
      if (e.target !== modal) return;
      const rect = modal.getBoundingClientRect();
      if (e.clientX < rect.left || e.clientX > rect.right ||
          e.clientY < rect.top || e.clientY > rect.bottom) modal.close();
    };
  }
  document.addEventListener("keydown", e => {
    if (e.key === "Escape" && nav.classList.contains("open")) {
      toggleNav(false);
      menu.focus();
    }
    if ($("dialog[open]") || e.isComposing || e.target.matches("input,textarea,[contenteditable]")) return;
    if ((e.key === "/" && !e.metaKey && !e.ctrlKey) || ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k")) {
      e.preventDefault();
      openSearch();
    }
  });

  // Full photographs are requested only on demand. The links still work without JS.
  const viewer = $("#photo-view");
  if (viewer && typeof viewer.showModal === "function") {
    const links = $$("a[data-roll]"), stage = $("#photo-stage");
    const status = $("span",stage), ordinal = $("#photo-ordinal");
    const desc = $("#photo-description"), steps = $$("[data-turn]",viewer);
    let group = [], position = 0, origin, gesture;
    const zoom = $("#photo-size");
    let enlarged = false;
    function sizing(expand=false,event=null) {
      const img = $("img",stage);
      const w=img?.naturalWidth || 0, h=img?.naturalHeight || 0;
      const canZoom = w>stage.clientWidth || h>stage.clientHeight;
      const rect = img?.getBoundingClientRect();
      const scale = w && h && rect ? Math.min(rect.width/w,rect.height/h) : 0;
      const [fx,fy] = (group[position]?.dataset.point || "0.5 0.5").split(" ").map(Number);
      const x=scale && event ? .5+(event.clientX-rect.left-rect.width/2)/(w*scale) : fx;
      const y=scale && event ? .5+(event.clientY-rect.top-rect.height/2)/(h*scale) : fy;
      if (!canZoom && document.activeElement===zoom) $("#close-photo").focus({preventScroll:true});
      enlarged = expand && canZoom && !!img && !img.hidden;
      zoom.hidden = !canZoom || !img || img.hidden;
      zoom.setAttribute("aria-pressed",String(enlarged));
      $("span",zoom).textContent = enlarged ? "适应窗口" : "原尺寸";
      stage.classList.toggle("native",enlarged);
      stage.classList.toggle("magnifiable",!zoom.hidden);
      stage.tabIndex = enlarged ? 0 : -1;
      if (!img || !w) return;
      // Cap enlargement of small paper fragments in the fitted view.
      img.style.maxWidth = w+"px";
      img.style.maxHeight = h+"px";
      if (enlarged) {
        stage.scrollLeft=x*w-stage.clientWidth/2;
        stage.scrollTop=y*h-stage.clientHeight/2;
        if (!event) stage.focus({preventScroll:true});
      } else {
        stage.scrollTop=stage.scrollLeft=0;
      }
    }
    zoom.onclick = () => sizing(!enlarged);
    stage.addEventListener("click", e => {
      if (!zoom.hidden && e.target.tagName==="IMG" && !e.defaultPrevented) sizing(!enlarged,e);
    });
    if (window.ResizeObserver) new ResizeObserver(()=>{
      if (viewer.open && !stage.hasAttribute("aria-busy")) sizing(enlarged);
    }).observe(stage);
    const fmt = i => String(i).padStart(2,"0");
    function show(index) {
      position = (index+group.length)%group.length;
      const item = group[position], preview = $("img",item);
      if(item.dataset.roll==="album"){
        // The album follows the lightbox, so its focused thumbnail is never hidden on close.
        origin=item;
        viewer.dispatchEvent(new CustomEvent("album-photo",{detail:item}));
      }
      const number = fmt(position+1)+" / "+fmt(group.length);
      ordinal.textContent = group.length>1 ? number : "PHOTO";
      steps.forEach(button => button.hidden = group.length === 1);
      $("span",desc).textContent = item.dataset.caption;
      $("p",desc).textContent = preview.alt;
      const full = new Image();
      full.alt = preview.alt;
      full.decoding = "async";
      full.draggable = false;
      status.hidden = true;
      stage.setAttribute("aria-busy","true");
      const done = () => {
        if (!stage.contains(full)) return;
        stage.removeAttribute("aria-busy");
        sizing();
      };
      full.onerror = () => {
        if (!stage.contains(full)) return;
        if (full.src !== preview.src && preview.naturalWidth) {
          full.src = preview.src;
        } else {
          full.hidden = true;
          status.hidden = false;
          done();
        }
      };
      full.onload = done;
      stage.replaceChildren(status,full);
      sizing();
      full.src = item.href;
    }
    links.forEach(link => {
      link.setAttribute("aria-haspopup","dialog");
      link.addEventListener("click", e => {
        if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
        e.preventDefault();
        origin = link;
        group = links.filter(a=>a.dataset.roll===link.dataset.roll);
        show(group.indexOf(link));
        viewer.showModal();
      });
    });
    steps.forEach(b=>b.onclick=()=>show(position+Number(b.dataset.turn)));
    $("#close-photo").onclick = () => viewer.close();
    viewer.addEventListener("close", () => {
      stage.replaceChildren(status);
      stage.removeAttribute("aria-busy");
      group = [];
      gesture = null;
      if (origin?.isConnected) origin.focus({preventScroll:true});
    });
    viewer.addEventListener("keydown", e => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.isComposing) return;
      if (enlarged && e.target===stage && (e.key==="Enter" || e.key===" ")) {
        e.preventDefault();
        sizing();
        zoom.focus({preventScroll:true});
        return;
      }
      if (group.length<2) return;
      if (enlarged && e.target===stage) return;
      const target = {ArrowLeft:position-1, ArrowRight:position+1, Home:0, End:group.length-1}[e.key];
      if (typeof target === "number") {
        e.preventDefault();
        show(target);
      }
    });
    stage.addEventListener("pointerdown", e => {
      gesture = !enlarged && e.pointerType==="touch" && e.isPrimary && group.length>1 &&
        (window.visualViewport?.scale ?? 1)<=1.01 ? [e.pointerId,e.clientX,e.clientY] : null;
    });
    stage.addEventListener("pointercancel", () => { gesture=null; });
    stage.addEventListener("pointerup", e => {
      const from=gesture;
      gesture=null;
      if (!from || from[0]!==e.pointerId) return;
      const x=e.clientX-from[1], y=e.clientY-from[2];
      if (Math.abs(x)>54 && Math.abs(x)>Math.abs(y)*1.5) show(position+(x<0?1:-1));
    });
  }


  // Allow a direct link to a reading path without recording what anyone has read.
  function readingPaths(root) {
    const cards=$(".cards",root), rows=$$(".card",cards);
    const header=$(".section-head",root), heading=$("#post-title span",root);
    const journal=$("#home-journal",root), count=$("#home-log-count",root);
    const book=$("#topics",root), switcher=$(".topic-switch",root);
    const filters=$$("button[data-filter]",root);
    const tabs=$$(".path-picker a",root), panels=tabs.map(a=>document.getElementById(a.hash.slice(1)));
    if(!book || !switcher || !tabs.length || panels.some(panel=>!panel)) return;
    const title=heading.textContent;
    let last=0;

    function choose(i,filter="all") {
      const reading=i>=0;
      if(reading) last=i;
      const showJournal=!reading && filter==="life" && !!journal;
      heading.textContent=reading?"主题阅读":showJournal?"生活日志":title;
      // Keep the covers inert until the first visit to Life. Reuse the same
      // nodes when changing sections or returning from an entry.
      if (showJournal) {
        const template=$("template",journal);
        if (template) template.replaceWith(template.content);
      }
      if (journal) journal.hidden=!showJournal;
      if (count) count.hidden=!showJournal;
      cards.hidden=reading || showJournal;
      book.hidden=!reading;
      if(reading) switcher.setAttribute("aria-current","location");
      else switcher.removeAttribute("aria-current");
      for(const btn of filters) btn.setAttribute("aria-pressed",String(!reading && btn.dataset.filter===filter));
      for(const row of rows) row.hidden=!reading && filter!=="all" && row.dataset.type!==filter;
      panels.forEach((panel,j)=>{
        panel.hidden=i!==j;
        if(i===j) tabs[j].setAttribute("aria-current","location");
        else tabs[j].removeAttribute("aria-current");
      });
    }
    // Native fragment positioning can run after pageshow. Include wrapped headers and the picker.
    function measure() {
      if(book.hidden) return;
      const top=header.getBoundingClientRect().top;
      const offset=el=>Math.ceil(el.getBoundingClientRect().top-top)+13+"px";
      book.style.scrollMarginTop=offset(book);
      book.style.setProperty("--path-offset",offset($(".path-pages",book)));
    }
    function align() {
      measure();
      header.scrollIntoView({block:"start",behavior:"instant"});
    }
    function move(hash,replace=false) {
      if(hash===location.hash) return;
      try {
        history[replace?"replaceState":"pushState"](history.state,"",hash);
      } catch { location.hash=hash; }
    }
    function select(i,arrows=false) {
      const top=header.getBoundingClientRect().top;
      choose(i);
      measure();
      move(tabs[i].hash,arrows);
      if(top<0 || top>innerHeight*.38) align();
    }
    function click(e, i) {
      if(e.defaultPrevented || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || e.button!==0) return;
      e.preventDefault();
      select(i);
    }
    function fromLocation() {
      const hash=location.hash;
      // /#life-stories and /#life-features can arrive before the template
      // exists in the DOM. Mount the same catalogue as the Life filter.
      if (journal && (hash==="#life-features" || hash==="#life-stories")) {
        choose(-1,"life");
        $(hash,journal)?.scrollIntoView({block:"start",behavior:"instant"});
        return;
      }
      const active=hash==="#topics"?0:tabs.findIndex(a=>a.hash===hash);
      const picked=filters.find(btn=>btn.id && "#"+btn.id===hash);
      choose(active,picked?.dataset.filter);
      if(active>=0 || picked) align();
    }
    switcher.addEventListener("click",e=>click(e,last));
    // When scripts are slow or unavailable the same buttons open the static lists.
    filters.forEach(btn=>btn.addEventListener("click",event=>{
      event.preventDefault();
      const top=header.getBoundingClientRect().top;
      choose(-1,btn.dataset.filter);
      move(btn.id?"#"+btn.id:"#posts");
      if(top<0) align();
    }));
    tabs.forEach((a,i)=>{
      a.addEventListener("click",e=>click(e,i));
      a.addEventListener("keydown",e=>{
        if(e.defaultPrevented || e.metaKey || e.altKey || e.ctrlKey || e.shiftKey) return;
        const n=tabs.length;
        const dest={ArrowRight:(i+1)%n,ArrowLeft:(i+n-1)%n,ArrowDown:(i+1)%n,ArrowUp:(i+n-1)%n,Home:0,End:n-1}[e.key];
        if(!Number.isInteger(dest)) return;
        e.preventDefault();
        select(dest,true);
        tabs[dest].focus({preventScroll:true});
      });
    });
    book.classList.add("bound");
    if ("ResizeObserver" in window) {
      const sizing=new ResizeObserver(measure);
      sizing.observe(header);sizing.observe($(".path-picker",book));
    }
    fromLocation();
    addEventListener("hashchange", fromLocation);
    addEventListener("pageshow",e=>{if(!e.persisted) fromLocation();});
  }
  const homePosts=$("#posts.latest");
  if(homePosts) readingPaths(homePosts);

  // The drawing button remains a normal link, including for new tabs.
  // Store just the last draw on this history entry so Back offers another.
  const draw = $("#dir-draw");
  if (draw) {
    const links = $$("#directory .dir-row").map(a=>a.getAttribute("href"));
    function deal() {
      const others=links.filter(path=>path!==history.state?.drawn);
      const group=others.length ? others : links;
      if (!group.length) return;
      draw.href=group[Math.floor(Math.random()*group.length)];
      draw.hidden=false;
    }
    draw.addEventListener("click",()=>{
      try { history.replaceState({...history.state,drawn:draw.getAttribute("href")},""); } catch {}
    });
    addEventListener("pageshow",e=>{ if(e.persisted)deal(); });
    deal();
  }

  // A history entry can come back with one column where there used to be three.
  // Keep the place on this entry only. Leave new links and other tabs alone.
  function returnToCard() {
    const areas = [".log-card h3 a[href]", ".cards > .card > a[href]", ".card .short-demos a[href]",
                   "#directory .dir-row", ".path-panel ol a[href]", ".route-grid .route[href]", "#demos a[data-try]"];
    const selector = areas.join(", ");
    // The same entry can appear in several sections. A cover can also move
    // above a title on a narrow screen. Follow the title in its original list.
    const heading = link => (link.querySelector("h3, strong") || link).getBoundingClientRect();
    const save = value => {
      try {
        const state = {...history.state};
        if (value) state.returnCard = value;
        else delete state.returnCard;
        history.replaceState(state, "");
      } catch { /* Native history still works in restricted browsing modes. */ }
    };
    document.addEventListener("click", event => {
      if (event.defaultPrevented || event.button || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
      const link = event.target.closest(selector);
      if (!link || link.target || link.hasAttribute("download") || link.origin !== location.origin) return;
      if (link.pathname === location.pathname) return;
      const rect = (link.closest(".log-card") || link).getBoundingClientRect();
      if (!rect.height || rect.bottom <= 0 || rect.top >= innerHeight) return;
      const area = areas.findIndex(s=>link.matches(s));
      save({path:link.pathname, jump:link.hash, hash:location.hash, area, top:Math.round(heading(link).top),
            width:innerWidth, height:innerHeight, keyboard:event.detail === 0});
    });
    addEventListener("pageshow", event => {
      const mark = history.state?.returnCard;
      if (!mark) return;
      save(null);
      if (!event.persisted && performance.getEntriesByType?.("navigation")?.[0]?.type !== "back_forward") return;
      if (mark.hash !== location.hash) return;
      // Allow the native scroll restoration and the active category to settle.
      let moved = false;
      const stop = () => { moved = true; };
      const inputs = ["pointerdown", "wheel", "keydown", "touchstart"];
      for (const name of inputs) addEventListener(name,stop,{passive:true,once:true});
      requestAnimationFrame(() => requestAnimationFrame(() => {
        for (const name of inputs) removeEventListener(name,stop);
        if (moved || location.hash !== mark.hash || $("dialog[open]")) return;
        const candidates = $$(areas[mark.area] || selector);
        const card = candidates.find(a=>a.pathname===mark.path && a.hash===mark.jump && a.getClientRects().length);
        if (!card) return;
        const box = heading(card);
        if (mark.keyboard && document.activeElement === document.body) card.focus({preventScroll:true});
        if (innerWidth === mark.width && Math.abs(box.top - mark.top) < 32 &&
            box.top >= 0 && box.bottom <= innerHeight) return;
        const goal = Math.max(16, Math.min(mark.top * innerHeight / mark.height,
          innerHeight * .7, innerHeight - box.height - 16));
        if (Math.abs(box.top - goal) > 8) scrollBy({top:box.top - goal,behavior:"instant"});
      }));
    });
  }
  if ($(".cards, .journal-list, #directory")) returnToCard();

  root.dataset.ui = "ready";

  const chosen = $(".chosen-tag"), tag = new URL(location.href).searchParams.get("tag");
  if (chosen && tag && !chosen.closest("[data-view]")) {
    let hits = 0;
    for (const card of $$(".archive .card")) {
      card.hidden = !JSON.parse(card.dataset.tags).includes(tag);
      if (!card.hidden) hits++;
    }
    $(".archive-head small").textContent = String(hits).padStart(2,"0");
    $("span",chosen).textContent = hits ? "# " + tag : "没有找到对应标签的文章。";
    chosen.hidden = false;
  }
})();
