(() => {
  const nav = document.querySelector('.post-outline');
  const button = nav.querySelector('button');
  const list = document.getElementById('outline-links');
  const links = Array.from(list.querySelectorAll('a'));
  const headings = links.map(a => document.getElementById(a.getAttribute('href').slice(1)));
  const desktop = matchMedia('(min-width: 1200px)');
  const expand = open => button.setAttribute('aria-expanded', String(open));
  const reset = () => expand(desktop.matches);
  reset();
  nav.classList.add('ready');
  button.onclick = () => expand(button.getAttribute('aria-expanded') !== 'true');
  nav.addEventListener('keydown', event => {
    if (!desktop.matches && event.key === 'Escape') {
      expand(false);
      button.focus();
    }
  });

  let active = -1;
  function select(index) {
    if (active === index) return;
    if (active >= 0) links[active].removeAttribute('aria-current');
    active = index;
    const link = links[index];
    link.setAttribute('aria-current', 'location');
    if (!desktop.matches || list.matches(':hover, :focus-within')) return;
    const box = list.getBoundingClientRect();
    const item = link.getBoundingClientRect();
    if (item.top < box.top) list.scrollTop += item.top - box.top;
    if (item.bottom > box.bottom) list.scrollTop += item.bottom - box.bottom;
  }

  // Near the end several headings may share the same scroll limit.
  // Honor an explicit fragment in that case, including browser back/forward.
  function sync() {
    const end = document.documentElement.scrollHeight - innerHeight;
    let index = 0;
    for (let i = 0; i < headings.length; i++) {
      if (headings[i].getBoundingClientRect().top > (desktop.matches ? 48 : 80)) break;
      index = i;
    }
    if (end > 0 && scrollY >= end - 2) {
      const target = headings.findIndex(h => h.matches(':target') && h.getBoundingClientRect().top >= 0);
      index = target >= 0 ? target : headings.length - 1;
    }
    select(index);
  }
  let frame;
  function schedule() {
    if (frame) return;
    frame = requestAnimationFrame(() => { frame = 0; sync(); });
  }
  list.addEventListener('click', event => {
    if (event.target.closest('a') && !desktop.matches) expand(false);
    schedule();
  });
  desktop.addEventListener('change', () => { reset(); schedule(); });
  window.addEventListener('scroll', schedule, {passive: true});
  for (const name of ['resize', 'hashchange', 'pageshow', 'load']) window.addEventListener(name, schedule);
  new ResizeObserver(schedule).observe(document.querySelector('#content .post'));
  sync();
})();
