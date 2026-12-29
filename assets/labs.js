(() => {
  "use strict";
  const one = (root, selector) => root.querySelector(selector);
  const many = (root, selector) => Array.from(root.querySelectorAll(selector));
  const show = root => many(root, "[hidden]").forEach(element => { element.hidden = false; });
  const mark = (buttons, key, value) => buttons.forEach(button =>
    button.setAttribute("aria-pressed", String(Number(button.dataset[key]) === value)));
  const bar = slider => {
    const percent = 100 * (Number(slider.value) - Number(slider.min)) / (Number(slider.max) - Number(slider.min));
    slider.style.setProperty("--amount", percent + "%");
  };

  // A deferred file may win a race against a retry. Drain early arrivals
  // once, then run newly arrived diagrams without waiting on other figures.
  const pending=window.articleLabs || [];
  const started=new Set();
  async function start([key,play]){
    const element=document.getElementById(key+"-demo");
    if (!element || started.has(element)) return;
    started.add(element);
    if (window.siteRecovery) await window.siteRecovery;
    play(element,{one,many,mark,bar,show});
  }
  window.articleLabs={push:start};
  pending.forEach(start);
})();
