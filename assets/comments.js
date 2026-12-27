(() => {
  "use strict";
  const section = document.getElementById("comments");
  if (!section) return;
  const url = section.dataset.url;
  const thread = section.querySelector("#thread");
  const total = section.querySelector("#comment-total");
  const reload = section.querySelector("#reload-comments");
  const form = section.querySelector("form");
  const submit = form.querySelector("button");
  const feedback = section.querySelector("#feedback");
  const counter = section.querySelector("#length");
  const content = form.elements.body;
  const write = section.querySelector("#write-note");
  const refreshText = reload.textContent;
  let watcher;

  async function request(options = {}) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);
    try {
      return await fetch(url, {
        credentials: "omit", referrerPolicy: "no-referrer", cache: "no-store",
        signal: controller.signal, ...options
      });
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
    try {
      const response = await request();
      if (!response.ok) throw Error();
      const items = await response.json();
      const fragment = document.createDocumentFragment();
      for (const item of items) fragment.append(renderComment(item));
      thread.replaceChildren(fragment);
      total.textContent = items.length ? String(items.length) : "";
      if (!items.length) thread.textContent = "";
      reload.textContent = refreshText;
    } catch {
      if (!thread.children.length) thread.textContent = "评论暂时无法加载，请稍后重试。";
      reload.textContent = "重试";
    } finally {
      reload.disabled = false;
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
      if (box.top < top + 8 || box.bottom > top + height - 8) {
        scrollBy({top:box.top - top - (height - box.height) / 3, behavior:"instant"});
      }
    });
  }
  viewport.addEventListener("resize", revealField);
  function count() { counter.textContent = content.value.length + " / 1200"; }
  content.addEventListener("input", count);
  form.addEventListener("submit", async event => {
    event.preventDefault();
    if (submit.disabled) return;
    const data = Object.fromEntries(new FormData(form));
    data.name = data.name.trim();
    data.body = data.body.trim();
    if (!data.name || !data.body) {
      feedback.textContent = "请填写昵称和留言内容。";
      return;
    }
    submit.disabled = true;
    content.readOnly = form.elements.name.readOnly = true;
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
      } else if (response.status === 201 && (await response.json()).status === "pending") {
        form.reset();
        count();
        feedback.textContent = "留言已收到，审核通过后将在这里显示。";
      } else {
        feedback.textContent = "未能提交，请检查内容后重试。";
      }
    } catch {
      feedback.textContent = "暂时无法确认提交结果，留言内容已保留，请稍后重试。";
    } finally {
      submit.disabled = false;
      content.readOnly = form.elements.name.readOnly = false;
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
  // Long diaries can be browsed without ever reaching the conversation.
  if (write && location.hash !== "#comments" && "IntersectionObserver" in window) {
    watcher = new IntersectionObserver(entries => {
      if (watcher && entries.some(entry => entry.isIntersecting)) load();
    }, {rootMargin:"360px 0px"});
    watcher.observe(section);
  } else {
    load();
  }
})();
