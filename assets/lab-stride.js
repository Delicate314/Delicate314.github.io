"use strict";
(window.articleLabs = window.articleLabs || []).push(["stride", function strideLab(root, {one, many, mark, show}) {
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
    ()=>[state.batch,state.trans,state.lda,current],draw);
  show(root);
  draw();
}]);
