/* Dayloom site: screenshot gallery.
   Every button with data-zoom opens the overlay (markup: tools/partials/lightbox.html, styles: site.css).
   All screenshots of a page form one gallery in page order; a showcase frame contributes the screenshots
   of all its feature cards. The overlay shows the largest file (2x WebP) in the visitor's screenshot language.
   The table between the shots markers is written by tools/bake.js from tools/shots.json. */
(function () {
  var W = window, D = document, html = D.documentElement;
  var SHOTS = /*[shots]*/{"ai-import":[640,560,[640,1280]],"ai-proposals":[680,772,[680,1360]],"calendar":[1120,720,[720,1120,2240]],"claude-run":[600,660,[600,1200]],"client-billing":[920,800,[720,920,1840]],"client":[920,540,[720,920,1840]],"day-review":[520,700,[520,1040]],"home":[1120,720,[720,1120,2240]],"import-columns":[680,772,[680,1360]],"inbox":[1120,720,[720,1120,2240]],"menubar":[320,358,[320,640]],"panel-dark":[400,387,[400,800]],"panel":[400,387,[400,800]],"plan-meetings":[1120,1180,[720,1120,2240]],"project-overview":[920,720,[720,920,1840]],"quick-capture":[616,142,[616,1232]],"report-open":[920,700,[720,920,1840]],"reports":[1120,720,[720,1120,2240]],"rewards":[1120,720,[720,1120,2240]],"task-work":[560,780,[560,1120]],"tasks-list":[1280,760,[720,1280,2560]],"tasks":[1280,760,[720,1280,2560]],"team-assign":[520,536,[520,1040]],"team-away":[500,374,[500,1000]],"team-board":[1400,800,[720,1400,2800]],"team-members":[1120,720,[720,1120,2240]],"team-permissions":[520,707,[520,1040]],"team-time":[580,520,[580,1160]],"time":[1120,720,[720,1120,2240]],"timesheet":[1120,720,[720,1120,2240]],"today":[1120,720,[720,1120,2240]]}/*[/shots]*/;
  var lb = D.getElementById('lightbox');
  if (!lb) return;
  var big = lb.querySelector('.lb-img'), cap = lb.querySelector('.lb-cap'), count = lb.querySelector('.lb-count'), live = lb.querySelector('.lb-live');
  var prevB = lb.querySelector('.lb-prev'), nextB = lb.querySelector('.lb-next');
  var items = [], at = 0, opener = null, token = 0, swiped = 0, sx = null, sy = 0;

  function each(sel, fn, root) { Array.prototype.forEach.call((root || D).querySelectorAll(sel), fn); }
  function t(k, vars) {
    var d = (W.DAYLOOM_I18N || {})[W.DAYLOOM_LANG] || {}, s = d[k] || '';
    if (vars) Object.keys(vars).forEach(function (v) { s = s.split('{' + v + '}').join(String(vars[v])); });
    return s;
  }
  function rtl() { return html.dir === 'rtl'; }
  function dir() { return (W.DAYLOOM_ROOT || '') + 'shots/' + (W.DAYLOOM_LANG === 'tr' ? 'tr' : 'en') + '/'; }

  // The screenshot a trigger shows right now: <picture data-shot="name">, or the image's alt key (alt.name).
  function nameOf(tr) {
    var pic = tr.querySelector('picture[data-shot]'), img = tr.querySelector('img');
    return (pic && pic.getAttribute('data-shot')) || (img && (img.getAttribute('data-alt') || '').replace(/^alt\./, '')) || '';
  }
  function item(name, tr) {
    var s = SHOTS[name], img = tr.querySelector('img');
    if (s) { var w = s[2][s[2].length - 1]; return { key: name, src: dir() + name + '-' + w + '.webp', w: w, h: Math.round(s[1] * w / s[0]), alt: t('alt.' + name) || (img && nameOf(tr) === name ? img.alt : '') }; }
    if (!img) return null;
    // An image that is not in shots.json: its own file, or the one named in data-full.
    var src = tr.getAttribute('data-full') || img.currentSrc || img.src;
    return src ? { key: src, src: src, w: img.naturalWidth || img.width, h: img.naturalHeight || img.height, alt: img.alt } : null;
  }
  function collect() {
    var list = [], seen = {};
    each('[data-zoom]', function (tr) {
      var own = nameOf(tr), names = [], scope = tr.closest('.cat-grid');
      if (scope) each('button.fc[data-shot]', function (b) { names.push(b.getAttribute('data-shot')); }, scope);
      if (names.indexOf(own) < 0) names.unshift(own);
      names.forEach(function (n) {
        var it = item(n, tr);
        if (it && !seen[it.key]) { seen[it.key] = 1; list.push(it); }
      });
    });
    return list;
  }

  function lock(on) {
    var s = html.style, b = D.body.style;
    if (!on) { s.overflow = ''; s.scrollbarGutter = ''; b.paddingInlineEnd = ''; return; }
    // Keep the space of a classic scrollbar, so the page behind does not move sideways.
    var gap = W.innerWidth - html.clientWidth;
    if (gap > 0) { if (W.CSS && CSS.supports && CSS.supports('scrollbar-gutter', 'stable')) s.scrollbarGutter = 'stable'; else b.paddingInlineEnd = gap + 'px'; }
    s.overflow = 'hidden';
  }
  function preload(i) { var it = items[(i + items.length) % items.length]; if (it && !it.img) { it.img = new Image(); it.img.decoding = 'async'; it.img.src = it.src; } }

  function show(placeholder) {
    var it = items[at], my = ++token, n = at + 1, total = items.length;
    lb.style.setProperty('--w', it.w + 'px');
    lb.style.setProperty('--r', String(it.w / it.h));
    big.alt = it.alt; big.width = it.w; big.height = it.h;
    cap.textContent = it.alt;
    count.textContent = n + ' / ' + total;
    live.textContent = (t('sc.count', { n: n, total: total }) || (n + ' / ' + total)) + (it.alt ? ': ' + it.alt : '');
    prevB.hidden = nextB.hidden = total < 2;
    // The frame's own (smaller) picture is shown at once when opening; between slides the old one dims until the new one has arrived.
    if (placeholder) { big.src = placeholder; big.classList.remove('wait'); } else big.classList.add('wait');
    preload(at);
    var done = function () { if (my !== token) return; big.src = it.src; big.classList.remove('wait'); };
    if (it.img.complete) done(); else { it.img.addEventListener('load', done); it.img.addEventListener('error', done); }
    if (total > 1) { preload(at + 1); preload(at - 1); }
  }
  function go(step) { if (items.length < 2) return; at = (at + step + items.length) % items.length; show(); }

  function open(tr) {
    items = collect(); if (!items.length) return;
    var own = nameOf(tr), img = tr.querySelector('img'), i;
    at = 0;
    for (i = 0; i < items.length; i++) if (items[i].key === own || (!SHOTS[own] && img && items[i].key === (tr.getAttribute('data-full') || img.currentSrc || img.src))) { at = i; break; }
    if (typeof lb.showModal !== 'function') { W.open(items[at].src, '_blank'); return; }
    opener = tr;
    show(img && img.complete && img.naturalWidth ? (img.currentSrc || img.src) : '');
    lock(true);
    lb.showModal();
  }

  D.addEventListener('click', function (e) {
    var tr = e.target && e.target.closest ? e.target.closest('[data-zoom]') : null;
    if (tr && !lb.open) { e.preventDefault(); open(tr); }
  });

  lb.addEventListener('click', function (e) {
    var b = e.target.closest('button');
    if (b) { if (b === prevB) go(-1); else if (b === nextB) go(1); else lb.close(); return; }
    if (e.target === big || e.target.closest('.lb-cap')) return;
    if (Date.now() - swiped < 500) return;     // the tap that ends a swipe is not a click on the backdrop
    lb.close();
  });
  lb.addEventListener('keydown', function (e) {
    var k = e.key, step = 0;
    if (k === 'Tab' && !(e.altKey || e.ctrlKey || e.metaKey)) {
      // Keep Tab inside the overlay (a modal dialog would otherwise let it move on to the browser's own controls).
      var f = Array.prototype.filter.call(lb.querySelectorAll('button'), function (b) { return !b.hidden && !b.disabled; }), i = f.indexOf(D.activeElement);
      if (!f.length) return;
      e.preventDefault();
      f[(i < 0 ? (e.shiftKey ? f.length - 1 : 0) : i + (e.shiftKey ? f.length - 1 : 1)) % f.length].focus();
      return;
    }
    if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    if (k === 'ArrowRight') step = rtl() ? -1 : 1;
    else if (k === 'ArrowLeft') step = rtl() ? 1 : -1;
    else if (k === 'Home') step = -at;
    else if (k === 'End') step = items.length - 1 - at;
    else return;
    e.preventDefault();
    if (step) go(step);
  });
  // Esc, the close button and a click on the backdrop all end here.
  lb.addEventListener('close', function () {
    lock(false); token++;
    big.removeAttribute('src'); big.classList.remove('wait');
    var o = opener; opener = null;
    if (o && D.contains(o) && o.focus) o.focus();
  });

  // Swipe: towards the start of the line for the next screenshot (left in left-to-right languages, right in Arabic and Urdu).
  lb.addEventListener('touchstart', function (e) {
    if (e.touches.length !== 1) { sx = null; return; }
    sx = e.touches[0].clientX; sy = e.touches[0].clientY;
  }, { passive: true });
  lb.addEventListener('touchcancel', function () { sx = null; }, { passive: true });
  lb.addEventListener('touchend', function (e) {
    if (sx === null || e.touches.length) return;
    var c = e.changedTouches[0], dx = c.clientX - sx, dy = c.clientY - sy;
    sx = null;
    if (W.visualViewport && W.visualViewport.scale > 1.05) return;     // pinch-zoomed: the finger is moving the picture
    if (Math.abs(dx) < 48 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
    swiped = Date.now();
    go((dx < 0) !== rtl() ? 1 : -1);
  }, { passive: true });
})();
