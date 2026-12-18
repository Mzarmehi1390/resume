/* Small, dependency-free behaviours for the public site.
   Replaces React client components for the theme toggle, header navigation,
   mobile menu, scroll reveal and page-view counter, so pages hydrate less JS. */
(function () {
  'use strict';
  var doc = document;
  var html = doc.documentElement;

  /* ---------------- theme toggle ---------------- */
  function storedTheme() {
    var t = 'light';
    try {
      t = localStorage.getItem('theme') || html.dataset.defaultTheme || 'light';
    } catch (err) {}
    if (t === 'system') t = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    return t === 'dark' ? 'dark' : 'light';
  }
  function syncThemeButtons() {
    var dark = html.dataset.theme === 'dark';
    var btns = doc.querySelectorAll('[data-theme-toggle]');
    for (var i = 0; i < btns.length; i++) {
      var label = btns[i].getAttribute(dark ? 'data-label-light' : 'data-label-dark');
      if (label) {
        btns[i].setAttribute('aria-label', label);
        btns[i].setAttribute('title', label);
      }
    }
  }
  function applyTheme() {
    // Hydration can drop the attribute that the inline head script set, so keep it in place.
    if (!html.dataset.theme) html.dataset.theme = storedTheme();
    syncThemeButtons();
  }
  doc.addEventListener('click', function (e) {
    var btn = e.target && e.target.closest ? e.target.closest('[data-theme-toggle]') : null;
    if (!btn) return;
    var next = html.dataset.theme === 'dark' ? 'light' : 'dark';
    html.dataset.theme = next;
    try {
      localStorage.setItem('theme', next);
    } catch (err) {}
    syncThemeButtons();
  });
  applyTheme();
  if ('MutationObserver' in window) {
    new MutationObserver(function () {
      if (!html.dataset.theme) applyTheme();
    }).observe(html, { attributes: true, attributeFilter: ['data-theme'] });
  }

  /* ---------------- path helpers ---------------- */
  function currentPath() {
    var p = location.pathname || '/';
    return p.length > 1 && p.charAt(p.length - 1) === '/' ? p.slice(0, -1) : p;
  }
  function splitHref(h) {
    var i = h.indexOf('#');
    return i >= 0 ? { base: h.slice(0, i), hash: h.slice(i + 1) } : { base: h, hash: '' };
  }

  /* ---------------- header scroll state ---------------- */
  var bar = doc.querySelector('[data-site-bar]');
  if (bar) {
    var raf = 0;
    var hasRaf = typeof window.requestAnimationFrame === 'function';
    var schedule = function (cb) {
      try {
        if (hasRaf) return window.requestAnimationFrame(cb);
        return window.setTimeout(cb, 16);
      } catch (err) {
        try { return window.setTimeout(cb, 16); } catch (e) { return 0; }
      }
    };
    var onScroll = function () {
      if (raf) return;
      raf = schedule(function () {
        raf = 0;
        try {
          if (!bar) return;
          var sy = 0;
          try { sy = window.scrollY || window.pageYOffset || 0; } catch (e) { sy = 0; }
          var down = sy > 12;
          if (down) bar.setAttribute('data-scrolled', '');
          else bar.removeAttribute('data-scrolled');
        } catch (err) {}
      });
    };
    try { onScroll(); } catch (err) {}
    try { window.addEventListener('scroll', onScroll, { passive: true }); } catch (err) {}
  }

  /* ---------------- nav links: active route + active section ---------------- */
  var section = '';
  function navLinks() {
    return doc.querySelectorAll('[data-nav-link]');
  }
  function hashIdsForPage() {
    var cur = currentPath();
    var ids = [];
    navLinks().forEach(function (a) {
      var h = a.getAttribute('data-nav-href') || '';
      var parts = splitHref(h);
      if (!parts.hash) return;
      if (parts.base !== '' && parts.base !== cur) return;
      if (ids.indexOf(parts.hash) < 0) ids.push(parts.hash);
    });
    return ids;
  }
  function paintNav() {
    var cur = currentPath();
    var atBottom = window.innerHeight + window.scrollY >= doc.documentElement.scrollHeight - 4;
    var ids = hashIdsForPage();
    var activeHash = section || '';
    if (atBottom && ids.length) activeHash = ids[ids.length - 1];
    navLinks().forEach(function (a) {
      var h = a.getAttribute('data-nav-href') || '';
      var parts = splitHref(h);
      var active = false;
      if (parts.hash) {
        active = (parts.base === '' || parts.base === cur) && activeHash === parts.hash;
      } else if (a.getAttribute('data-nav-home') !== '1') {
        active = cur === h || cur.indexOf(h + '/') === 0;
      }
      a.classList.toggle('is-active', active);
      if (active) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });
  }
  // Measure section offsets only when we need them (never during first paint).
  function computeSection() {
    var ids = hashIdsForPage();
    if (!ids.length) {
      section = '';
      paintNav();
      return;
    }
    var cur = '';
    for (var i = 0; i < ids.length; i++) {
      var el = doc.getElementById(ids[i]);
      // Sections sit below the sticky header + scroll margin (~208px), so use a little more.
      if (el && el.getBoundingClientRect().top <= 240) cur = ids[i];
    }
    var atBottom = window.innerHeight + window.scrollY >= doc.documentElement.scrollHeight - 4;
    if (atBottom) cur = ids[ids.length - 1];
    if (cur !== section) {
      section = cur;
      paintNav();
    }
  }
  var scrollTimer = 0;
  function onNavScroll() {
    if (scrollTimer) clearTimeout(scrollTimer);
    scrollTimer = setTimeout(computeSection, 140);
  }
  function readHash() {
    try {
      return decodeURIComponent(location.hash.slice(1));
    } catch (err) {
      return location.hash.slice(1);
    }
  }
  function onHashChange() {
    var h = readHash();
    var ids = hashIdsForPage();
    if (h && ids.indexOf(h) >= 0) {
      section = h;
      paintNav();
    }
    onNavScroll();
  }
  doc.addEventListener('click', function (e) {
    var a = e.target && e.target.closest ? e.target.closest('[data-nav-link]') : null;
    if (!a) return;
    var h = a.getAttribute('data-nav-href') || '';
    var parts = splitHref(h);
    if (parts.hash && (parts.base === '' || parts.base === currentPath())) {
      section = parts.hash;
      paintNav();
    }
    closeDrawer(false);
  });
  window.addEventListener('scroll', onNavScroll, { passive: true });
  window.addEventListener('resize', onNavScroll);
  window.addEventListener('hashchange', onHashChange);
  paintNav();
  // Defer first measurement so it does not block hydration/paint work.
  if (window.requestIdleCallback) window.requestIdleCallback(function () { computeSection(); }, { timeout: 1200 });
  else setTimeout(computeSection, 200);

  /* ---------------- mobile drawer (built on demand, so closed menus add no DOM) ---------------- */
  var headerEl = doc.querySelector('[data-site-header]');
  var menuBtn = doc.querySelector('[data-menu-open]');
  var drawerEl = null;
  var CLOSE_ICON =
    '<svg xmlns="http://www.w3.org/2000/svg" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6 6 18"></path><path d="m6 6 12 12"></path></svg>';
  function make(tag, className, text) {
    var el = doc.createElement(tag);
    if (className) el.className = className;
    if (text) el.textContent = text;
    return el;
  }
  function mobileLink(href, label, newTab, navHref, isHome) {
    var a = make('a', 'site-nav-link neu-btn w-full justify-start', label);
    a.setAttribute('href', href);
    if (newTab) {
      a.setAttribute('target', '_blank');
      a.setAttribute('rel', 'noopener noreferrer');
    }
    a.setAttribute('data-nav-link', '');
    a.setAttribute('data-nav-href', navHref || href);
    if (isHome) a.setAttribute('data-nav-home', '1');
    return a;
  }
  function openDrawer() {
    if (drawerEl || !menuBtn) return;
    var attr = function (name) {
      return (headerEl && headerEl.getAttribute(name)) || '';
    };
    var wrap = make('div', 'fixed inset-0 z-50 lg:hidden');
    var back = make('div', 'absolute inset-0 bg-canvas/60 backdrop-blur-sm');
    back.setAttribute('data-drawer-close', '');
    var panel = make('div', 'neu-lg animate-fade-up absolute inset-x-3 top-3 p-5');
    panel.id = 'mobile-nav';
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-modal', 'true');
    panel.setAttribute('aria-label', attr('data-menu-label'));
    var top = make('div', 'mb-4 flex items-center justify-between');
    top.appendChild(make('span', 'font-extrabold', attr('data-site-name')));
    var closeBtn = make('button', 'neu-btn neu-btn-icon');
    closeBtn.type = 'button';
    closeBtn.setAttribute('data-drawer-close', '');
    closeBtn.setAttribute('aria-label', attr('data-close-label'));
    closeBtn.innerHTML = CLOSE_ICON;
    top.appendChild(closeBtn);
    panel.appendChild(top);
    var ul = make('ul', 'grid gap-2.5');
    var source = doc.querySelectorAll('nav[aria-label="Main"] [data-nav-link]');
    for (var i = 0; i < source.length; i++) {
      var s = source[i];
      var li = doc.createElement('li');
      li.appendChild(
        mobileLink(
          s.getAttribute('href'),
          s.textContent.trim(),
          s.getAttribute('target') === '_blank',
          s.getAttribute('data-nav-href'),
          s.getAttribute('data-nav-home') === '1'
        )
      );
      ul.appendChild(li);
    }
    var searchLi = doc.createElement('li');
    searchLi.appendChild(mobileLink(attr('data-search-href'), attr('data-search-label'), false));
    ul.appendChild(searchLi);
    panel.appendChild(ul);
    var cta = make('a', 'neu-btn-primary mt-4 w-full', attr('data-cta-label'));
    cta.setAttribute('href', attr('data-contact-href'));
    panel.appendChild(cta);
    wrap.appendChild(back);
    wrap.appendChild(panel);
    doc.body.appendChild(wrap);
    drawerEl = wrap;
    menuBtn.setAttribute('aria-expanded', 'true');
    doc.body.style.overflow = 'hidden';
    paintNav();
    if (closeBtn.focus) closeBtn.focus();
  }
  function closeDrawer(refocus) {
    if (!drawerEl) return;
    if (drawerEl.parentNode) drawerEl.parentNode.removeChild(drawerEl);
    drawerEl = null;
    if (menuBtn) {
      menuBtn.setAttribute('aria-expanded', 'false');
      if (refocus !== false && menuBtn.focus) menuBtn.focus();
    }
    doc.body.style.overflow = '';
  }
  if (menuBtn) {
    menuBtn.addEventListener('click', openDrawer);
  }
  doc.addEventListener('click', function (e) {
    var t = e.target;
    if (!drawerEl || !t || !t.closest) return;
    if (t.closest('[data-drawer-close]')) closeDrawer(true);
  });
  doc.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && drawerEl) closeDrawer(true);
  });

  /* ---------------- scroll reveal ---------------- */
  var revealIO = 'IntersectionObserver' in window
    ? new IntersectionObserver(
        function (entries) {
          entries.forEach(function (entry) {
            if (!entry.isIntersecting) return;
            entry.target.classList.add('is-visible');
            revealIO.unobserve(entry.target);
          });
        },
        { rootMargin: '0px 0px -8% 0px', threshold: 0.08 }
      )
    : null;
  function revealScan(root) {
    var els = root && root.querySelectorAll ? root.querySelectorAll('.reveal:not(.is-visible)') : [];
    if (!els.length) return;
    if (revealIO) els.forEach(function (el) { revealIO.observe(el); });
    else els.forEach(function (el) { el.classList.add('is-visible'); });
  }
  revealScan(doc);
  if ('MutationObserver' in window) {
    new MutationObserver(function (muts) {
      for (var i = 0; i < muts.length; i++) {
        var nodes = muts[i].addedNodes;
        for (var j = 0; j < nodes.length; j++) {
          var n = nodes[j];
          if (!n || n.nodeType !== 1) continue;
          if (n.classList.contains('reveal') && !n.classList.contains('is-visible')) {
            if (revealIO) revealIO.observe(n);
            else n.classList.add('is-visible');
          }
          revealScan(n);
        }
      }
    }).observe(doc.body, { childList: true, subtree: true });
  }

  /* ---------------- page-view counter ---------------- */
  var lastTracked = '';
  function track() {
    if (doc.body.getAttribute('data-analytics') !== '1') return;
    var path = location.pathname;
    if (path === lastTracked) return;
    lastTracked = path;
    var body = JSON.stringify({ path: path });
    if (navigator.sendBeacon) navigator.sendBeacon('/api/track', new Blob([body], { type: 'application/json' }));
    else
      fetch('/api/track', {
        method: 'POST',
        body: body,
        keepalive: true,
        headers: { 'content-type': 'application/json' },
      }).catch(function () {});
  }
  track();

  /* ---------------- client-side navigation (App Router) ---------------- */
  function onNavigate() {
    // Next updates the URL and DOM asynchronously; refresh after the new view is in place.
    setTimeout(function () {
      closeDrawer(false);
      section = '';
      paintNav();
      onNavScroll();
      track();
    }, 0);
  }
  ['pushState', 'replaceState'].forEach(function (key) {
    var orig = history[key];
    if (typeof orig !== 'function') return;
    history[key] = function () {
      var r = orig.apply(this, arguments);
      onNavigate();
      return r;
    };
  });
  window.addEventListener('popstate', onNavigate);
  setTimeout(onNavScroll, 250);

  /* ---------------- small public page actions (no React needed) ---------------- */
  doc.addEventListener('click', function (e) {
    var t = e.target;
    if (!t || !t.closest) return;
    var reply = t.closest('[data-reply-id]');
    if (reply) {
      var form = doc.getElementById('comment-form');
      if (!form) return;
      e.preventDefault();
      var parent = form.querySelector('input[name="parentId"]');
      if (parent) parent.value = reply.getAttribute('data-reply-id') || '';
      var chip = doc.getElementById('reply-chip');
      if (chip) {
        var target = chip.querySelector('[data-reply-target]');
        if (target) target.textContent = reply.getAttribute('data-reply-name') || '';
        chip.classList.remove('hidden');
      }
      if (form.scrollIntoView) form.scrollIntoView({ behavior: 'smooth', block: 'center' });
      var body = doc.getElementById('cm-body');
      if (body && body.focus) {
        try { body.focus({ preventScroll: true }); } catch (err) { body.focus(); }
      }
      return;
    }
    var cancel = t.closest('[data-reply-cancel]');
    if (cancel) {
      var form2 = doc.getElementById('comment-form');
      if (form2) {
        var parent2 = form2.querySelector('input[name="parentId"]');
        if (parent2) parent2.value = '';
      }
      var chip2 = doc.getElementById('reply-chip');
      if (chip2) chip2.classList.add('hidden');
      return;
    }
    var copy = t.closest('[data-copy-url]');
    if (copy && navigator.clipboard && navigator.clipboard.writeText) {
      try {
        navigator.clipboard.writeText(copy.getAttribute('data-copy-url') || '').then(function () {
          var label = copy.querySelector('[data-copy-text]');
          if (!label) return;
          var original = copy.getAttribute('data-copy-label') || '';
          label.textContent = copy.getAttribute('data-copied-label') || original;
          setTimeout(function () { label.textContent = original; }, 1800);
        }).catch(function () {});
      } catch (err) {}
      return;
    }
    if (t.closest('[data-print]') && window.print) window.print();
  });
})();
