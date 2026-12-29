// Only offer links emitted by this build. Never echo a missing URL, forward
// its query, guess external destinations or redirect someone who is typing.
(() => {
  const card = document.getElementById('lost-match');
  if (!card || !card.dataset.routes || location.pathname.length > 160) return;
  const paths = JSON.parse(card.dataset.routes);
  const routes = Object.keys(paths).filter(k => /^\/(?:(?:posts|life)\/)?[a-z0-9-]+\/$/.test(k));
  let stem;
  try { stem = decodeURIComponent(location.pathname).toLowerCase(); }
  catch { return; }
  stem = stem.replace(/[.,;!?。，！？、）】\s]+$/, '').replace(/\/+/g, '/')
    .replace(/\/index\.html?\/?$/, '/').replace(/\.html?\/?$/, '/')
    .replace(/^\/post\//,'/posts/').replace(/_/g,'-');
  if (!/^\/[a-z0-9-]+(?:\/[a-z0-9-]+)?\/?$/.test(stem)) return;
  stem=stem.replace(/\/?$/, '/');
  const slug=path=>path.slice(0,-1).split('/').pop();
  const group=path=>path.slice(0,path.lastIndexOf('/',path.length-2)+1);
  const leaf=slug(stem), scope=group(stem);
  // Missed letter, extra letter, substitution or transposition at distance one.
  function near(a,b) {
    if (Math.abs(a.length-b.length)>1 || Math.max(a.length,b.length)<4) return false;
    let i=0;
    while(i<Math.min(a.length,b.length) && a[i]===b[i]) i++;
    if(a.length<b.length) return a.slice(i)===b.slice(i+1);
    if(a.length>b.length) return a.slice(i+1)===b.slice(i);
    return a.slice(i+1)===b.slice(i+1) ||
      (a[i]===b[i+1] && a[i+1]===b[i] && a.slice(i+2)===b.slice(i+2));
  }
  const exact = routes.filter(k=>k===stem);
  const simple = routes.filter(k=>slug(k)===leaf &&
    (['/','/life/','/tech/','/posts/'].includes(scope) || near(scope,group(k))));
  const similar = routes.filter(k=>(scope===group(k)||scope==='/') && near(leaf,slug(k)));
  const matches = exact.length ? exact : simple.length ? simple : similar;
  if (matches.length !== 1 || matches[0]===location.pathname) return;
  const url = matches[0];
  card.querySelector('strong').textContent=paths[url];
  card.setAttribute('href',url);
  card.hidden=false;
})();
