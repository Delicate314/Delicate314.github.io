"use strict";
(window.articleLabs = window.articleLabs || []).push(["gather", function gatherLab(root, {one, many, mark, show}) {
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
}]);
