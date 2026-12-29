"use strict";
(window.articleLabs = window.articleLabs || []).push(["crate", function crateLab(root, {one, many, mark, bar, show}) {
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
    ([n,c,f])=>n>=1&&n<=3&&c>=1&&c<=12&&f>=1&&f<=12,load,values,draw);
  draw();
  show(root);
}]);
