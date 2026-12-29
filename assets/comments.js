(() => {
  "use strict";
  const section = document.getElementById("comments");
  if (!section) return;
  const url = section.dataset.url;
  const thread = section.querySelector("#thread");
  const total = section.querySelector("#comment-total");
  const reload = section.querySelector("#reload-comments");
  const form = section.querySelector("form");
  const submit = form.querySelector("button[type=submit]");
  const feedback = section.querySelector("#feedback");
  const counter = section.querySelector("#length");
  const content = form.elements.body;
  const nameField = form.elements.name;
  const write = section.querySelector("#write-note");
  const refreshText = reload.textContent;
  let watcher;
  const threadStatus = document.createElement("p");
  threadStatus.id="thread-status";
  threadStatus.setAttribute("role","status");
  thread.before(threadStatus);

  // A reader chooses to attach one snapshot. Store a readable, local path in
  // the existing moderated message. A future version without the player can
  // still show the original path as ordinary text.
  const panels = new Set();
  let attachment = null, preview;
  function describe(key, [a,b,c,d,e]) {
    switch(key) {
      case "erqa": return "ERQA 第 "+a+" 题 · "+["质量评测","两轮对照，计时组","两轮对照，质量组"][b];
      case "boats": {
        if(c!==undefined)return "B300 · 预填充 8K 1 次，分块 257 "+c+" 次";
        const sets=document.querySelectorAll('.boat-course[data-device="'+a+'"] .boat-key span');
        const rows=Array.from(sets).filter((_,i)=>b&(1<<i));
        const names=rows.length<=2?rows.map(el=>el.textContent).join("、"):rows.length+" 组输入";
        return (a?"910B3":"B300")+" · "+names;
      }
      case "cluster": {
        const order=document.querySelector('#cluster-order option[value="'+a+'.'+b+'"]');
        return (order?order.textContent:a+" 只")+" · "+(c?"第 "+c+" 步":"开始前");
      }
      case "offset": return "换行 "+a+" 个 · 吉他 "+b+" 把 · "+(c?"计入":"跳过")+"换行 · "+(d?"UTF-16":"码点");
      case "trace": return "A"+a+" 和 A"+b+" · "+c+" 并发 · "+["总吞吐","整批用时","平均首字","首字 P95"][d];
      case "windows": return ((a+b*256).toString(2).split("1").length-1)+" 扇窗亮着 · "+c+" × "+c+" 窗口";
      case "linear": if (!a) return "棋盘上有 "+b+" 格白色";
      // fall through to a sample from a photograph
      case "swatch": return "照片 "+a+" · 坐标 ("+b+", "+c+") · "+d+" × "+d+" 取色";
      case "crate": return "每箱取 "+a+" 首 · C 播了 "+b+" 次，F 播了 "+c+" 次";
      case "tide": return "甲 "+(a/10000).toFixed(4)+" · 乙 "+(b/10000).toFixed(4);
      case "streak": return a+" 月和 "+(a+1)+" 月 · 第 "+b+" 天后分段";
      case "tile": return a+" × "+b+" 分块 · 列下标 "+d;
      case "stars": return ["移动整层","只移背景","对齐周期"][a]+" · "+(b/10)+" 秒";
      case "mtp": return a+" 并发 · 首字用"+["","平均值","P95","最长时间"][b]+(c?" · 上限 "+c+" ms":" · 不限时");
      case "stride": return "第 "+(a+1)+" 组 · "+(b?"转置":"原样")+" · lda = "+c;
      case "gather": return "行下标 ["+[a,b,c].join(", ")+"] · "+["原来是 0","原来是 9","先清零"][d];
      case "rank": return "窗口 "+b+" 张 · F 的分数 "+c;
      case "product": return "因子 "+[a,b,c].join("、")+" · "+(d?"计入":"不计")+"原值 · 上游梯度 "+e;
      case "sync": return "路径 A / B 后半段 "+a+" / "+b+" · "+(d?"分块通知":"全局同步");
      case "pace": return c+" 个 Token · 首字 "+a+" ms · 后续 "+b+" ms";
      case "starry": return (a/10)+" 秒 · "+(b?"分层":"同速");
      default: return "打开当时的演示";
    }
  }

  function replay(path) {
    for(const panel of panels){
      const values=panel.trial.parse(path);
      if(!values)continue;
      const link=document.createElement("a");
      const title=document.createElement("span");
      const value=document.createElement("b");
      link.className="trial-replay";
      link.href=path;
      link.target="_blank";
      link.rel="noopener noreferrer";
      title.textContent="打开这组设置 ↗";
      value.textContent=describe(panel.trial.key,values);
      link.title="在新标签页中打开演示";
      link.append(title,value);
      return link;
    }
  }
  function setAttachment(path) {
    if(!path){
      attachment=null;
      preview?.remove();
      preview=null;
      for(const panel of panels)panel.querySelector(".trial-attach span").textContent=write?"带到留言":"带到评论";
      count();
      return;
    }
    const link=replay(path);
    if(!link)return;
    attachment=path;
    if(!preview){
      preview=document.createElement("div");
      preview.className="trial-preview";
      content.closest("label").after(preview);
    }
    const remove=document.createElement("button");
    remove.type="button";
    remove.className="trial-remove";
    remove.textContent="移除";
    remove.setAttribute("aria-label","移除演示设置");
    const caption=document.createElement("small");
    caption.id="trial-attached";
    caption.setAttribute("role","status");
    caption.textContent="参数会随留言一起公开。";
    const origin=Array.from(panels).find(panel=>panel.trial.parse(path));
    const back=document.createElement("button");
    back.type="button";
    back.className="trial-return";
    back.textContent="回到演示";
    origin.querySelector(".trial-attach span").textContent=write?"更新到留言":"更新到评论";
    back.addEventListener("click",()=>{
      const demo=origin.trial.root;
      if(!demo.hasAttribute("tabindex"))demo.tabIndex=-1;
      demo.focus({preventScroll:true});
      demo.scrollIntoView({block:"start",behavior:"instant"});
    });
    remove.addEventListener("click",()=>{
      setAttachment(null);
      content.focus({preventScroll:true});
      revealField();
    });
    preview.replaceChildren(link,remove,caption,back);
    count();
  }
  function connectTrial(panel) {
    if(!panel.trial||panels.has(panel))return;
    panels.add(panel);
    const button=document.createElement("button");
    button.type="button";
    button.className="trial-attach";
    button.title="把当前的演示设置附在留言里，提交前可以移除";
    const icon=section.querySelector("#thread-title svg")?.cloneNode(true);
    if(icon)button.append(icon);
    const label=document.createElement("span");
    label.textContent=write?"带到留言":"带到评论";
    button.append(label);
    button.disabled=submit.disabled;
    button.addEventListener("click",()=>{
      if(submit.disabled)return;
      const path=panel.trial.snapshot();
      if(!path||!panel.trial.parse(path)){
        panel.querySelector(".trial-notice").textContent="请重新选择一组参数";
        return;
      }
      if(form.hidden&&write)write.click();
      setAttachment(path);
      feedback.textContent="";
      const next=nameField.value.trim()?content:nameField;
      next.focus({preventScroll:true});
      const available=window.visualViewport?.height||innerHeight;
      const anchor=form.offsetHeight+100>available?next:form;
      anchor.scrollIntoView({block:"center",behavior:"instant"});
      revealField();
    });
    panel.append(button);
    // A restored script may have registered after the first comment request.
    for (const body of thread.querySelectorAll("article > p")) {
      if (!body.nextElementSibling?.classList.contains("trial-replay")) showReplay(body);
    }
  }
  function showReplay(body) {
    const raw=body.textContent;
    const cut=raw.lastIndexOf("\n\n");
    if(cut<=0)return;
    const link=replay(raw.slice(cut+2));
    if(!link)return;
    body.textContent=raw.slice(0,cut);
    body.after(link);
  }

  async function request(options = {}) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);
    try {
      const response=await fetch(url, {
        credentials: "omit", referrerPolicy: "no-referrer", cache: "no-store",
        signal: controller.signal, ...options
      });
      const status=response.status;
      // Headers may arrive while the response body is still stalled.
      const data=status===200||status===201 ? await response.json() : null;
      return {status,data};
    } finally {
      clearTimeout(timer);
    }
  }

  function renderComment(item) {
    const comment = document.createElement("article");
    const name = document.createElement("strong");
    const time = document.createElement("time");
    const body = document.createElement("p");
    name.textContent = item.name;
    time.dateTime = item.created;
    time.textContent = new Date(item.created).toLocaleString("zh-CN", {
      year: "numeric", month: "long", day: "numeric", hour: "2-digit", minute: "2-digit"
    });
    body.textContent = item.body;
    comment.append(name, time, body);
    showReplay(body);
    if (item.reply) {
      const reply = document.createElement("div");
      reply.className = "author-reply";
      const author = document.createElement("strong"), text = document.createElement("p");
      author.textContent = "作者回复";
      text.textContent = item.reply;
      reply.append(author, text);
      comment.append(reply);
    }
    return comment;
  }

  async function load() {
    watcher?.disconnect();
    watcher = null;
    if (reload.disabled) return;
    reload.disabled = true;
    reload.textContent = "加载中…";
    thread.setAttribute("aria-busy","true");
    // The article thread sits above the composer. Keep a visible field in
    // place if a slow response arrives while someone is already typing.
    let pin;
    function rememberField(){
      const field=document.activeElement;
      if(write||pin||!form.contains(field))return;
      const rect=field.getBoundingClientRect();
      if(rect.bottom>0 && rect.top<innerHeight)pin={field,top:rect.top};
    }
    try {
      const {status,data:items} = await request();
      if (status!==200 || !Array.isArray(items)) throw Error();
      const fragment = document.createDocumentFragment();
      for (const item of items) {
        if(typeof item?.name!=="string"||typeof item.body!=="string"||
           typeof item.created!=="string"||!Number.isFinite(Date.parse(item.created))) throw Error();
        fragment.append(renderComment(item));
      }
      rememberField();
      thread.replaceChildren(fragment);
      threadStatus.textContent="";
      total.textContent = items.length ? String(items.length) : "";
      if (!items.length) thread.textContent = "";
      reload.textContent = refreshText;
    } catch {
      rememberField();
      threadStatus.textContent = thread.children.length
        ? "刷新没成功，下面还是上次读到的留言。"
        : "暂时读不到留言，稍后可以再试。";
      reload.textContent = "重试";
    } finally {
      reload.disabled = false;
      thread.setAttribute("aria-busy","false");
      if(pin&&pin.field===document.activeElement) {
        const shift=pin.field.getBoundingClientRect().top-pin.top;
        if(Math.abs(shift)>1)scrollBy({top:shift,behavior:"instant"});
      }
    }
  }

  // The soft keyboard may resize the visible area after focus was granted.
  const viewport = window.visualViewport || window;
  let frame = 0;
  function revealField() {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      const field = document.activeElement;
      if (form.hidden || (field !== content && field !== form.elements.name)) return;
      const view = window.visualViewport;
      if (view && view.scale > 1.05) return;
      const top = view?.offsetTop || 0, height = view?.height || innerHeight;
      const box = field.getBoundingClientRect();
      if (box.height + 16 > height) return;
      if (box.top < top + Math.min(68,height/5) || box.bottom > top + height - 8) {
        scrollBy({top:box.top - top - (height - box.height) / 3, behavior:"instant"});
      }
    });
  }
  viewport.addEventListener("resize", revealField);
  // Match the service's trimmed, NFC-normalized code point limits, including
  // the optional link. HTML maxlength counts UTF-16 units instead.
  const clean=value=>value.trim().normalize("NFC");
  const message=()=>clean(content.value)+(attachment?"\n\n"+attachment:"");
  function count() {
    const used=Array.from(message()).length;
    const over=used>1200;
    counter.textContent=used+" / 1200";
    counter.classList.toggle("too-long",over);
    content.setCustomValidity(over?"留言超过了 "+(used-1200)+" 字"+(attachment?"，可以缩短文字或移除演示设置。":"，请稍微写短一点。"):"");
    nameField.setCustomValidity(Array.from(clean(nameField.value)).length>24?"昵称最多 24 个字。":"");
  }
  function lock(locked){
    submit.disabled=content.readOnly=nameField.readOnly=locked;
    if(preview)preview.querySelector(".trial-remove").disabled=locked;
    for(const panel of panels)panel.querySelector(".trial-attach").disabled=locked;
  }
  nameField.removeAttribute("maxlength");
  content.removeAttribute("maxlength");
  form.addEventListener("input",()=>{count();if(!submit.disabled)feedback.textContent="";});
  window.addEventListener("pageshow",count);
  form.addEventListener("submit", async event => {
    event.preventDefault();
    if (submit.disabled) return;
    count();
    if(!form.reportValidity())return;
    const data = Object.fromEntries(new FormData(form));
    data.name = clean(nameField.value);
    data.body = clean(content.value);
    if (!data.name || !data.body) {
      feedback.textContent = "请填写昵称和留言内容。";
      return;
    }
    data.body=message();
    lock(true);
    feedback.textContent = "正在提交…";
    try {
      const response = await request({
        method: "POST",
        headers: {"Content-Type":"application/json"},
        body: JSON.stringify(data)
      });
      if (response.status === 409) {
        feedback.textContent = "这条留言已收到，请勿重复提交。";
      } else if (response.status === 429) {
        feedback.textContent = "提交过于频繁，请稍后再试。";
      } else if (response.status === 201 && response.data?.status === "pending") {
        form.reset();
        setAttachment(null);
        feedback.textContent = "留言已收到，审核通过后将在这里显示。";
      } else if (response.status===400) {
        feedback.textContent = "请检查是否有制表符或特殊控制字符，修改后再试。";
      } else {
        feedback.textContent = "没能确认留言是否送达，内容还在这里。";
      }
    } catch {
      feedback.textContent = "暂时无法确认提交结果，留言内容已保留，请稍后重试。";
    } finally {
      lock(false);
    }
  });
  reload.addEventListener("click",load);
  count();
  section.querySelector("#thread-help")?.setAttribute("hidden","");
  reload.hidden = false;
  if (write) {
    write.hidden = false;
    write.addEventListener("click", () => {
      if (watcher) load();
      form.hidden = !form.hidden;
      write.setAttribute("aria-expanded", String(!form.hidden));
      write.querySelector("span").textContent = form.hidden ? "写两句" : "收起";
      if (!form.hidden) {
        const next = form.elements.name.value.trim() ? content : form.elements.name;
        next.focus({preventScroll:true});
        form.scrollIntoView({block:"nearest", behavior:"instant"});
        revealField();
      }
    });
  } else {
    form.hidden = false;
  }
  document.addEventListener("trialready",event=>connectTrial(event.target));
  document.querySelectorAll(".trial-share").forEach(connectTrial);
  // No call to the comment service until a reader is close to the conversation.
  if (location.hash !== "#comments" && "IntersectionObserver" in window) {
    watcher = new IntersectionObserver(entries => {
      if (watcher && entries.some(entry => entry.isIntersecting)) load();
    }, {rootMargin:"360px 0px"});
    watcher.observe(section);
  } else {
    load();
  }
})();
