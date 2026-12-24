(() => {
  const quick = document.getElementById('quick');
  document.querySelector('[data-open-quick]').addEventListener('click', () => quick.showModal());
  document.querySelector('[data-close-quick]').addEventListener('click', () => quick.close());
  quick.addEventListener('click', (e) => { if (e.target === quick) quick.close(); });

  const tabs = [...document.querySelectorAll('[role="tab"]')];
  const pick = (tab, focus) => {
    tabs.forEach((t) => {
      const on = t === tab;
      t.setAttribute('aria-selected', on);
      t.tabIndex = on ? 0 : -1;
      document.getElementById(t.getAttribute('aria-controls')).classList.toggle('is-off', !on);
    });
    if (focus) tab.focus();
  };
  tabs.forEach((t, i) => {
    t.addEventListener('click', () => pick(t));
    t.addEventListener('keydown', (e) => { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') pick(tabs[(i + 1) % tabs.length], true); });
  });
  pick(tabs[0]);
})();
