(() => {
  const panel = document.getElementById('sidebar');
  const open = document.getElementById('menu-open');
  const close = document.getElementById('menu-close');
  const mask = document.getElementById('menu-mask');
  const pane = document.querySelector('.reading-pane');
  const small = matchMedia('(max-width: 849px)');
  const show = (expanded) => {
    panel.classList.toggle('expanded', expanded);
    open.setAttribute('aria-expanded', String(expanded));
    mask.hidden = !expanded;
    pane.inert = expanded;
    open.inert = expanded;
    if (small.matches) (expanded ? close : open).focus();
  };
  open.onclick = () => show(true);
  close.onclick = mask.onclick = () => show(false);
  small.addEventListener('change', () => show(false));
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && !mask.hidden) show(false);
  });
})();
