// Apply preferences before the editor module and its dependencies initialize.
try {
  const root = document.documentElement;
  const mode = localStorage.getItem('desk-overall') || localStorage.getItem('home-theme') || 'dark';
  root.dataset.shade = mode === 'system' ? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light') : mode;
  root.lang = localStorage.getItem('tinyleaf-lang') === 'zh' ? 'zh' : 'en';
} catch { /* Use the initial dark theme if storage is blocked. */ }
