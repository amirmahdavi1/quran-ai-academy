(() => {
  const key = 'academy.preview.theme';
  const root = document.documentElement;
  let saved;
  try { saved = JSON.parse(localStorage.getItem(key)); } catch {}
  root.dataset.theme = ['light', 'dark'].includes(saved)
    ? saved : matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';

  const init = () => {
    const button = document.getElementById('theme');
    if (!button) return;
    const update = () => {
      const dark = root.dataset.theme === 'dark';
      button.textContent = dark ? '☀︎' : '☾';
      button.setAttribute('aria-label', dark ? 'حالت روشن' : 'حالت تاریک');
      button.title = button.getAttribute('aria-label');
      button.setAttribute('aria-pressed', String(dark));
    };
    update();
    button.onclick = () => {
      root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
      try { localStorage.setItem(key, JSON.stringify(root.dataset.theme)); } catch {}
      update();
    };
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, {once:true});
  else init();
})();
