(() => {
  'use strict';
  const index = document.querySelector('[data-tag-index]');
  if (index) {
    const field = index.querySelector('input');
    const groups = [...index.querySelectorAll('.tag-cluster')];
    const jumps = [...index.querySelectorAll('.tag-jump a')];
    const status = index.querySelector('[data-tag-status]');
    index.querySelector('[data-tag-control]').hidden = false;
    const normalize = text => text.normalize('NFKC').toLocaleLowerCase().trim();
    const filter = () => {
      const term = normalize(field.value);
      let matches = 0;
      for (const group of groups) {
        let visible = 0;
        for (const item of group.querySelectorAll('[data-tag-name]')) {
          item.hidden = !normalize(item.dataset.tagName).includes(term);
          if (!item.hidden) visible++;
        }
        group.hidden = visible === 0;
        matches += visible;
      }
      for (const jump of jumps) jump.hidden = document.getElementById(jump.hash.slice(1)).hidden;
      status.hidden = !term;
      status.textContent = matches ? '找到 ' + matches + ' 个标签' : '未找到匹配的标签';
    };
    field.addEventListener('input', filter);
    filter();
  }

  const article = document.querySelector('.pond-reading');
  if (!article) return;
  const body = article.querySelector('.reading-body');
  const rail = article.querySelector('[data-reading-toc]');
  if (rail) {
    const mobile = matchMedia('(max-width:790px)');
    const adapt = () => { rail.open = !mobile.matches; };
    adapt();
    mobile.addEventListener('change', adapt);
    const anchors = [...rail.querySelectorAll('a[href^="#"]')];
    const items = anchors.map(link => {
      let id;
      try { id = decodeURIComponent(link.hash.slice(1)); } catch { id = link.hash.slice(1); }
      return { link, heading: document.getElementById(id) };
    }).filter(item => item.heading);
    let queued = false, active = null;
    function update() {
      queued = false;
      let lo = 0, hi = items.length;
      while (lo < hi) {
        const mid = (lo + hi) >>> 1;
        if (items[mid].heading.getBoundingClientRect().top <= 125) lo = mid + 1;
        else hi = mid;
      }
      const current = lo ? items[lo - 1].link : null;
      if (current !== active) {
        if (active) active.removeAttribute('aria-current');
        if (current) current.setAttribute('aria-current', 'location');
        active = current;
      }
    }
    const schedule = () => { if (!queued) { queued = true; requestAnimationFrame(update); } };
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule, { passive: true });
    rail.addEventListener('click', e => { if (mobile.matches && e.target.closest('nav a')) rail.open = false; });
    update();
  }

  const timers = new WeakMap();
  function feedback(button, text, normal) {
    button.textContent = text;
    clearTimeout(timers.get(button));
    timers.set(button, setTimeout(() => {button.textContent = normal;}, 1600));
  }
  async function copy(button, value, label) {
    try { await navigator.clipboard.writeText(value); feedback(button, '已复制', label); }
    catch { feedback(button, '复制失败', label); }
  }
  for (const block of body.querySelectorAll('figure.highlight')) {
    const pre = block.querySelector('td.code pre') || block.querySelector('pre');
    if (!pre) continue;
    const bar = document.createElement('div');
    bar.className = 'code-toolbar';
    const lang = [...block.classList].find(name => name !== 'highlight') || 'code';
    const label = document.createElement('span');
    label.textContent = lang.toUpperCase();
    bar.append(label);
    if (navigator.clipboard?.writeText) {
      const button = document.createElement('button');
      button.type = 'button'; button.textContent = '复制代码'; button.setAttribute('aria-live','polite');
      button.addEventListener('click', () => {
        const lines = [...pre.children].filter(el => el.classList.contains('line'));
        const code = lines.length ? lines.map(line=>line.textContent).join('\n') : pre.innerText;
        copy(button, code, '复制代码');
      });
      bar.append(button);
    }
    block.prepend(bar);
  }
  const share = article.querySelector('[data-native-share]');
  if (share && navigator.share) {
    share.hidden = false;
    share.addEventListener('click', async () => {
      try { await navigator.share({title:article.querySelector('h1').textContent,url:location.href.split('#')[0]}); }
      catch (err) { if (err.name !== 'AbortError') feedback(share, '分享失败', '系统分享'); }
    });
  }
  const copyAddress = article.querySelector('[data-copy-address]');
  if (copyAddress && navigator.clipboard?.writeText) {
    copyAddress.hidden = false;
    copyAddress.addEventListener('click', () => copy(copyAddress, location.href.split('#')[0], '复制链接'));
  }

  if (!window.HTMLDialogElement) return;
  const photos = [];
  for (const img of body.querySelectorAll('img')) {
    const src = img.currentSrc || img.src;
    const existing = img.closest('a');
    if (!src || (existing && existing.href !== src)) continue;
    const anchor = existing || document.createElement('a');
    if (!existing) { anchor.href = src; img.replaceWith(anchor); anchor.append(img); }
    anchor.classList.add('reading-zoom');
    anchor.setAttribute('aria-label', img.alt ? '放大图片：' + img.alt : '放大查看图片');
    photos.push({anchor,img});
  }
  if (!photos.length) return;
  const modal = document.createElement('dialog');
  modal.className = 'reading-photo';
  modal.setAttribute('aria-label','图片预览');
  const full = document.createElement('img');
  const nav = document.createElement('div');
  const counter = document.createElement('span'); counter.setAttribute('aria-live','polite');
  const prev = document.createElement('button'), next = document.createElement('button'), close = document.createElement('button');
  prev.type = next.type = close.type = 'button';
  prev.textContent = '上一张'; next.textContent = '下一张'; close.textContent = '关闭';
  nav.append(prev, counter, next, close); modal.append(full,nav); document.body.append(modal);
  let current = 0;
  function show(i) {
    current = Math.min(Math.max(0,i),photos.length-1);
    const img = photos[current].img;
    full.src = img.currentSrc || img.src; full.alt = img.alt;
    counter.textContent = (current+1) + ' / ' + photos.length;
    prev.disabled = current === 0; next.disabled = current === photos.length-1;
  }
  photos.forEach(({anchor},i) => anchor.addEventListener('click', e => {
    if (e.ctrlKey||e.metaKey||e.altKey||e.shiftKey) return;
    e.preventDefault(); show(i); modal.showModal(); close.focus();
  }));
  prev.addEventListener('click', () => show(current-1));
  next.addEventListener('click', () => show(current+1));
  close.addEventListener('click', () => modal.close());
  modal.addEventListener('click',e=>{if(e.target===modal)modal.close();});
  modal.addEventListener('keydown',e=>{
    if(e.key==='ArrowLeft'){e.preventDefault();show(current-1);}
    if(e.key==='ArrowRight'){e.preventDefault();show(current+1);}
  });
})();
