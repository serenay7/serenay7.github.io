// One screen at a time, driven by the url hash.
(() => {
  const screens = [...document.querySelectorAll('main section')];
  const stops = [...document.querySelectorAll('.chapters li')];
  document.documentElement.classList.add('js');
  let current, selected;

  const links = () => [...current.querySelectorAll('nav a')];

  function mark(el) {
    current.querySelectorAll('[data-selected]').forEach(e => e.removeAttribute('data-selected'));
    el.setAttribute('data-selected', '');
    const box = el.getBoundingClientRect();
    cat.lookAt(box.right, box.top + box.height / 2);
  }

  function select(el) {
    if (el === selected || !el.dataset.shape) return;
    selected = el;
    mark(el);
    cat.become(el.dataset.shape, el.dataset.say);
  }

  function show(moveFocus) {
    const next = screens.find(s => '#' + s.id === location.hash) || screens[0];
    if (next === current) return;
    current = next;
    selected = null;
    document.body.dataset.screen = next.id;
    screens.forEach(s => s.classList.toggle('on', s === next));
    window.scrollTo(0, 0);
    if (moveFocus) (next.querySelector('h2') || links()[0]).focus({ preventScroll: true });
    // The screen's own line wins over its first link's.
    selected = null;
    mark(next.id === 'chapters' ? stops[0] : links()[0]);
    cat.become(next.dataset.shape, next.dataset.say);
  }

  // Scrolling walks through the timeline. The reading line moves from the top
  // of the window to the bottom, so the first and last stops both get a turn.
  function follow() {
    if (current.id !== 'chapters') return;
    const room = document.documentElement.scrollHeight - innerHeight;
    if (room < 1) return;
    const at = scrollY / room * innerHeight;
    const distance = li => {
      const box = li.getBoundingClientRect();
      return Math.max(box.top - at, at - box.bottom, 0);
    };
    select(stops.reduce((a, b) => distance(b) < distance(a) ? b : a));
  }

  document.addEventListener('pointerover', e => {
    const el = e.target.closest('nav a, .chapters li');
    if (el) select(el);
  });
  document.addEventListener('focusin', e => {
    if (e.target.matches('nav a')) select(e.target);
  });
  document.addEventListener('keydown', e => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === 'Escape' && current.id !== 'menu') location.hash = 'menu';
    if (current.id !== 'menu') return; // elsewhere, arrows just scroll
    const all = links();
    const at = all.findIndex(a => a.hasAttribute('data-selected'));
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      const step = e.key === 'ArrowDown' ? 1 : -1;
      all[(at + step + all.length) % all.length].focus();
      e.preventDefault();
    } else if (e.key === 'Enter' && !e.target.closest('a')) {
      all[at].click();
    }
  });
  addEventListener('scroll', follow, { passive: true });
  addEventListener('hashchange', () => show(true));
  show(false);
})();
