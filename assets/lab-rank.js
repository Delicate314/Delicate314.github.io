"use strict";
(window.articleLabs = window.articleLabs || []).push(["rank", function rankLab(root, {one, many, mark, bar, show}) {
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
    ()=>[scene,width,+slider.value],render);
  render();
  show(root);
}]);
