(() => {
  'use strict';
  document.documentElement.classList.add('has-shell');
  const menu = document.querySelector('.pond-menu');
  const nav = document.querySelector('.pond-nav');
  function toggleMenu(open) {
    menu.setAttribute('aria-expanded', String(open));
    menu.setAttribute('aria-label', open ? '收起导航' : '打开导航');
    nav.classList.toggle('is-open', open);
  }
  menu.addEventListener('click', () => toggleMenu(menu.getAttribute('aria-expanded') !== 'true'));
  document.addEventListener('click', event => {
    if (!event.target.closest('.pond-mast') && nav.classList.contains('is-open')) toggleMenu(false);
  });

  const themeButton = document.querySelector('[data-theme-button]');
  if (themeButton) {
    const setDark = dark => {
      document.documentElement.dataset.theme = dark ? 'dark' : 'light';
      themeButton.setAttribute('aria-pressed', String(dark));
      document.querySelector('meta[name="theme-color"]').content = dark ? '#172b26' : '#f6f4eb';
    };
    setDark(document.documentElement.dataset.theme === 'dark');
    themeButton.hidden = false;
    themeButton.addEventListener('click', () => {
      setDark(document.documentElement.dataset.theme !== 'dark');
      try { localStorage.setItem('pond-theme', document.documentElement.dataset.theme); } catch {}
    });
  }
  const dialog = document.querySelector('#pond-search');
  const field = document.querySelector('#pond-query');
  const status = dialog.querySelector('[role=status]');
  const results = dialog.querySelector('ul');
  let articles, loading, opener;
  const normalize = value => String(value || '').normalize('NFKC').toLocaleLowerCase();
  const names = terms => (Array.isArray(terms) ? terms : []).map(term => typeof term === 'string' ? term : term.name).filter(Boolean);
  function renderResults() {
    results.replaceChildren();
    const tokens = normalize(field.value).trim().split(/\s+/).filter(Boolean);
    if (!tokens.length) { status.textContent = '输入关键词，查找技术文章。'; return; }
    if (!articles) { status.textContent = '正在读取文章索引…'; return; }
    const matches = [];
    for (const entry of articles) {
      let score = 0;
      for (const token of tokens) {
        const weight = entry.heading.includes(token) ? 8 : entry.topics.includes(token) ? 4 : entry.body.includes(token) ? 1 : 0;
        if (!weight) { score = 0; break; }
        score += weight;
      }
      if (score) matches.push({entry, score});
    }
    matches.sort((a, b) => b.score - a.score);
    status.textContent = matches.length ? '找到 ' + matches.length + ' 篇' + (matches.length > 12 ? '，显示前 12 篇。' : '。') : '没有找到相关文章，可以试试其他关键词。';
    for (const {entry} of matches.slice(0, 12)) {
      const li = document.createElement('li');
      const link = document.createElement('a');
      link.href = entry.path;
      const title = document.createElement('strong');
      title.textContent = entry.title;
      link.append(title);
      if (entry.meta) {
        const small = document.createElement('small');
        small.textContent = entry.meta;
        link.append(small);
      }
      li.append(link);
      results.append(li);
    }
  }
  async function fetchIndex() {
    if (articles || loading) return;
    loading = true;
    try {
      const res = await fetch('/search.json');
      if (!res.ok) throw new Error('index');
      const index = await res.json();
      articles = index.filter(item => item.url && item.title).map(item => {
        const topicNames = [...names(item.categories), ...names(item.tags)];
        return {title:item.title, heading:normalize(item.title), path:'/' + item.url.replace(/^[/\\]+/, ''), topics:normalize(topicNames.join(' ')), meta:topicNames.slice(0, 3).join(' · '), body:normalize(item.content)};
      });
      renderResults();
    } catch { status.textContent = '文章索引暂时无法读取，重新打开搜索可重试。'; }
    finally { loading = false; }
  }
  function openSearch() {
    if (dialog.open) return;
    opener = document.activeElement;
    toggleMenu(false);
    dialog.showModal();
    field.focus();
    renderResults();
    fetchIndex();
  }
  document.querySelector('[data-search-open]').addEventListener('click', openSearch);
  dialog.querySelector('[data-search-close]').addEventListener('click', () => dialog.close());
  dialog.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !event.isComposing) { event.preventDefault(); dialog.close(); }
  }, true);
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const bounds = dialog.getBoundingClientRect();
    if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) dialog.close();
  });
  dialog.addEventListener('close', () => { if (opener instanceof HTMLElement) opener.focus(); });
  field.addEventListener('input', renderResults);
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && nav.classList.contains('is-open')) { toggleMenu(false); menu.focus(); }
    if (event.key === '/' && !dialog.open && !(event.ctrlKey || event.metaKey || event.altKey || event.isComposing) && !event.target.closest('input,textarea,select,[contenteditable]')) {
      event.preventDefault(); openSearch();
    }
  });
})();
