(function () {
  var toc = document.querySelector('.toc');
  var content = document.querySelector('.post-content');
  if (!toc || !content) return;

  var headings = Array.prototype.filter.call(
    content.querySelectorAll('h2, h3, h4'),
    function (h) { return h.id; }
  );
  if (headings.length < 2) return;

  var details = toc.querySelector('.toc-details');
  var list = toc.querySelector('.toc-list');
  // one entry per heading: { level, link, row, li, parent, sub, toggle }.
  // sub and toggle exist only on entries with subheadings
  var entries = [];

  function addSublist(entry) {
    var sub = document.createElement('ol');
    sub.id = 'toc-sub-' + entries.indexOf(entry);
    var toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = 'toc-toggle';
    toggle.setAttribute('aria-label', 'Subsections of ' + entry.link.textContent);
    toggle.setAttribute('aria-controls', sub.id);
    toggle.setAttribute('aria-expanded', 'true');
    toggle.addEventListener('click', function () {
      sub.hidden = !sub.hidden;
      toggle.setAttribute('aria-expanded', String(!sub.hidden));
      update();
    });
    entry.row.insertBefore(toggle, entry.link);
    entry.li.appendChild(sub);
    entry.sub = sub;
  }

  var parent = null;
  headings.forEach(function (h) {
    var level = Number(h.tagName[1]);
    while (parent && parent.level >= level) parent = parent.parent;

    var li = document.createElement('li');
    var row = document.createElement('div');
    row.className = 'toc-row';
    var a = document.createElement('a');
    a.href = '#' + h.id;
    a.textContent = h.textContent.trim();
    row.appendChild(a);
    li.appendChild(row);

    if (parent && !parent.sub) addSublist(parent);
    (parent ? parent.sub : list).appendChild(li);
    parent = { level: level, link: a, row: row, li: li, parent: parent, sub: null };
    entries.push(parent);
  });

  // link to highlight for an entry: its own, or the outermost collapsed
  // section hiding it
  function visibleLink(entry) {
    var link = entry.link;
    for (var p = entry.parent; p; p = p.parent) {
      if (p.sub.hidden) link = p.link;
    }
    return link;
  }

  toc.hidden = false;

  // wide screens: sidebar, open unless the reader hid it (remembered across
  // posts). Narrow screens: collapsible box, closed on load.
  var wide = window.matchMedia('(min-width: 1240px)');
  var STORE_KEY = 'toc-hidden';
  function sidebarHidden() {
    try { return localStorage.getItem(STORE_KEY) === '1'; } catch (e) { return false; }
  }
  function syncOpen() { details.open = wide.matches && !sidebarHidden(); }
  syncOpen();
  if (wide.addEventListener) wide.addEventListener('change', syncOpen);
  else wide.addListener(syncOpen);

  details.addEventListener('toggle', function () {
    if (!wide.matches) return;
    try {
      if (details.open) localStorage.removeItem(STORE_KEY);
      else localStorage.setItem(STORE_KEY, '1');
    } catch (e) { /* storage blocked: choice lasts for this page only */ }
    if (details.open) {
      updateFades();
      revealActive();
    }
  });

  // smooth jump to a section; on narrow screens also close the box.
  // done here, not with CSS scroll-behavior, which would also smooth the
  // j/k stepping in scroll-nav.js
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  list.addEventListener('click', function (event) {
    var a = event.target.closest('a');
    if (!a) return;
    var target = document.getElementById(a.hash.slice(1));
    if (!target) return;
    event.preventDefault();
    if (!wide.matches) details.open = false;
    target.scrollIntoView({ behavior: reduceMotion.matches ? 'auto' : 'smooth' });
    if (history.pushState) history.pushState(null, '', a.hash);
  });

  // highlight the section currently being read
  var current = null;
  var ticking = false;
  // sidebar list taller than the screen scrolls on its own (scrollbar hidden
  // in CSS); fade the edges that have more entries past them
  function updateFades() {
    var more = wide.matches && list.scrollHeight > list.clientHeight + 1;
    list.classList.toggle('fade-top', more && list.scrollTop > 1);
    list.classList.toggle('fade-bottom', more &&
      list.scrollTop + list.clientHeight < list.scrollHeight - 1);
  }
  list.addEventListener('scroll', updateFades, { passive: true });

  // while the pointer is on the list, leave its scroll position to the reader
  var hovering = false;
  list.addEventListener('mouseenter', function () { hovering = true; });
  list.addEventListener('mouseleave', function () { hovering = false; });

  // bring the active entry back into view when reading moves it off the list
  function revealActive() {
    if (!current || !wide.matches || hovering || list.scrollHeight <= list.clientHeight) return;
    var top = current.getBoundingClientRect().top - list.getBoundingClientRect().top + list.scrollTop;
    var bottom = top + current.offsetHeight;
    var edge = list.clientHeight * 0.2;
    if (top < list.scrollTop + edge || bottom > list.scrollTop + list.clientHeight - edge) {
      list.scrollTo({
        top: top - (list.clientHeight - current.offsetHeight) / 2,
        behavior: reduceMotion.matches ? 'auto' : 'smooth'
      });
    }
  }

  function update() {
    ticking = false;
    updateFades();
    var offset = window.innerHeight * 0.25;
    var active = 0;
    for (var i = 0; i < headings.length; i++) {
      if (headings[i].getBoundingClientRect().top - offset <= 0) active = i;
      else break;
    }
    // at the very bottom, the last heading may never reach the offset line
    if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2) {
      active = headings.length - 1;
    }
    var next = visibleLink(entries[active]);
    if (current === next) return;
    if (current) {
      current.classList.remove('active');
      current.removeAttribute('aria-current');
    }
    current = next;
    current.classList.add('active');
    current.setAttribute('aria-current', 'location');
    revealActive();
  }
  function onScroll() {
    if (!ticking) {
      ticking = true;
      window.requestAnimationFrame(update);
    }
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);
  update();
})();
