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
    show(root);
    draw();
  }

  const stride = document.querySelector("#stride-demo");
  if (stride) strideLab(stride);
  const gather = document.querySelector("#gather-demo");
  if (gather) gatherLab(gather);
  const rank = document.querySelector("#rank-demo");
  if (rank) rankLab(rank);
})();
