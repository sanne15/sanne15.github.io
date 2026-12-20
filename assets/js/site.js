/* Project Compactness — 화면 동작
   화면 모드 · 검색 · 분류 고르기 · 목차 · 위키 링크와 미리보기 · 위키 그래프 · 드래그한 문장 수정 제안 · 댓글 */
(function () {
  'use strict';

  var SITE = window.SITE || {};
  var root = document.documentElement;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var coarse = window.matchMedia && matchMedia('(hover: none)').matches;
  var GH = 'https://github.com/' + SITE.repo;

  function store(key, value) {
    try {
      if (value === undefined) return localStorage.getItem(key);
      localStorage.setItem(key, value);
    } catch (e) { /* 저장소를 못 쓰는 환경이면 그냥 넘어간다 */ }
    return null;
  }
  function el(tag, attrs, text) {
    var n = document.createElement(tag);
    for (var k in attrs || {}) n.setAttribute(k, attrs[k]);
    if (text != null) n.textContent = text;
    return n;
  }
  var toastTimer;
  function toast(msg) {
    var t = $('.toast') || document.body.appendChild(el('div', { class: 'toast', role: 'status' }));
    t.textContent = msg;
    t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.hidden = true; }, 2200);
  }
  function copy(text, done) {
    var ok = function () { toast(done || '복사했습니다.'); };
    var fallback = function () {
      var ta = el('textarea'); ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); ok(); } catch (e) { toast('복사하지 못했습니다.'); }
      ta.remove();
    };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(ok, fallback);
    else fallback();
  }
  function currentTheme() {
    return root.getAttribute('data-theme') ||
      (window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
  }

  /* ---------- 화면 모드 ---------- */
  $$('[data-theme-toggle]').forEach(function (b) {
    b.addEventListener('click', function () {
      var next = currentTheme() === 'dark' ? 'light' : 'dark';
      root.setAttribute('data-theme', next);
      store('theme', next);
      var frame = $('iframe.utterances-frame');
      if (frame) frame.contentWindow.postMessage({ type: 'set-theme', theme: 'github-' + next }, 'https://utteranc.es');
    });
  });

  /* ---------- 첫 화면: 층별 안내와 그림이 같이 움직인다 ---------- */
  $$('.guide [data-floor]').forEach(function (li) {
    var fl = $('.floors-fig .fl-' + li.getAttribute('data-floor'));
    if (!fl) return;
    var on = function (v) { return function () { fl.classList.toggle('on', v); li.classList.toggle('on', v); }; };
    li.addEventListener('mouseenter', on(true)); li.addEventListener('mouseleave', on(false));
    li.addEventListener('focusin', on(true)); li.addEventListener('focusout', on(false));
    fl.addEventListener('mouseenter', on(true)); fl.addEventListener('mouseleave', on(false));
  });

  /* ---------- 분류 고르기 (블로그 · 게임) ---------- */
  $$('[data-filter]').forEach(function (box) {
    var chips = $$('.chip[data-value]', box);
    var items = $$('[data-cat]', box);
    var empty = $('[data-empty]', box);
    function apply(value, push) {
      var shown = 0;
      chips.forEach(function (c) { c.setAttribute('aria-pressed', String(c.getAttribute('data-value') === value)); });
      items.forEach(function (it) {
        var ok = !value || it.getAttribute('data-cat') === value;
        it.hidden = !ok; if (ok) shown++;
      });
      $$('[data-group]', box).forEach(function (g) { g.hidden = !$$('[data-cat]', g).some(function (i) { return !i.hidden; }); });
      if (empty) empty.hidden = shown > 0;
      if (push && history.replaceState) {
        var u = new URL(location.href);
        if (value) u.searchParams.set('c', value); else u.searchParams.delete('c');
        history.replaceState(null, '', u);
      }
    }
    chips.forEach(function (c) { c.addEventListener('click', function () { apply(c.getAttribute('data-value'), true); }); });
    var want = new URLSearchParams(location.search).get('c');
    if (want && chips.some(function (c) { return c.getAttribute('data-value') === want; })) apply(want, false);
  });

  /* ---------- 위키 항목 찾기 ---------- */
  $$('[data-term-filter]').forEach(function (input) {
    var terms = $$('[data-term]');
    var empty = $('[data-empty]');
    input.addEventListener('input', function () {
      var q = input.value.trim().toLowerCase(), shown = 0;
      terms.forEach(function (t) {
        var ok = !q || t.getAttribute('data-term').toLowerCase().indexOf(q) !== -1;
        t.hidden = !ok; if (ok) shown++;
      });
      $$('[data-group]').forEach(function (g) { g.hidden = !$$('[data-term]', g).some(function (t) { return !t.hidden; }); });
      if (empty) empty.hidden = shown > 0;
    });
  });

  /* ---------- 목차 ---------- */
  (function () {
    var navs = $$('[data-toc]');
    var heads = $$('.prose h1[id], .prose h2[id], .prose h3[id]');
    if (!navs.length || heads.length < 3) return;
    var top = Math.min.apply(null, heads.map(function (h) { return +h.tagName[1]; }));
    var links = [];
    navs.forEach(function (nav) {
      nav.appendChild(el('h2', {}, '목차'));
      var ol = nav.appendChild(el('ol'));
      heads.forEach(function (h) {
        var a = el('a', { href: '#' + encodeURIComponent(h.id), class: 'd' + (+h.tagName[1] - top + 1) }, h.textContent);
        a.dataset.for = h.id;
        ol.appendChild(el('li')).appendChild(a);
        links.push(a);
      });
      nav.hidden = false;
      var fold = nav.closest('.toc-fold');
      if (fold) {
        fold.hidden = false;
        nav.addEventListener('click', function (e) { if (e.target.closest('a')) fold.open = false; });
      }
    });
    if (!('IntersectionObserver' in window)) return;
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        links.forEach(function (a) { a.classList.toggle('on', a.dataset.for === en.target.id); });
      });
    }, { rootMargin: '0px 0px -75% 0px' });
    heads.forEach(function (h) { io.observe(h); });
  })();

  /* ---------- 위키: [[항목]] 링크와 미리보기 ---------- */
  var wikiReady = null;
  function wikiIndex() {
    if (!wikiReady) {
      wikiReady = fetch(SITE.wikiIndex).then(function (r) { return r.json(); }).then(function (list) {
        var map = {};
        list.forEach(function (w) {
          [w.t].concat(w.a || []).forEach(function (name) { map[String(name).toLowerCase()] = w; });
        });
        return map;
      }).catch(function () { return {}; });
    }
    return wikiReady;
  }
  /* ---------- 위키: 항목 연결 그래프 ---------- */
  (function () {
    var box = $('[data-wiki-graph]');
    if (!box) return;
    var NS = 'http://www.w3.org/2000/svg';
    function svg(tag, attrs, text) {
      var n = document.createElementNS(NS, tag);
      for (var k in attrs || {}) n.setAttribute(k, attrs[k]);
      if (text != null) n.textContent = text;
      return n;
    }
    fetch(SITE.wikiIndex).then(function (r) { return r.json(); }).then(function (list) {
      if (!list || list.length < 2) return;
      var at = {};
      var nodes = list.map(function (w, i) {
        at[w.t] = i;
        return { w: w, x: 0, y: 0, dx: 0, dy: 0, near: {} };
      });
      var edges = [], seen = {};
      list.forEach(function (w, i) {
        (w.l || []).forEach(function (t) {
          var j = at[t];
          if (j == null || j === i) return;
          var key = Math.min(i, j) + '-' + Math.max(i, j);
          if (seen[key]) return;
          seen[key] = true;
          edges.push([i, j]);
          nodes[i].near[j] = nodes[j].near[i] = true;
        });
      });

      /* 자리 잡기: 원 위에서 시작해 밀고 당긴다. 난수를 쓰지 않아 늘 같은 그림이 나온다. */
      var n = nodes.length, k = Math.sqrt(1 / n);
      nodes.forEach(function (nd, i) {
        var t = 2 * Math.PI * i / n - Math.PI / 2;
        nd.x = 0.5 + 0.35 * Math.cos(t); nd.y = 0.5 + 0.35 * Math.sin(t);
      });
      for (var step = 0; step < 300; step++) {
        var heat = 0.1 * (1 - step / 300);
        nodes.forEach(function (a) { a.dx = (0.5 - a.x) * 0.02; a.dy = (0.5 - a.y) * 0.02; });
        for (var i = 0; i < n; i++) for (var j = i + 1; j < n; j++) {
          var a = nodes[i], b = nodes[j];
          var ux = a.x - b.x, uy = a.y - b.y, d = Math.sqrt(ux * ux + uy * uy) || 0.001;
          var f = k * k / d / d;
          a.dx += ux * f; a.dy += uy * f; b.dx -= ux * f; b.dy -= uy * f;
        }
        edges.forEach(function (e) {
          var a = nodes[e[0]], b = nodes[e[1]];
          var ux = a.x - b.x, uy = a.y - b.y, d = Math.sqrt(ux * ux + uy * uy) || 0.001;
          var f = d / k;
          a.dx -= ux * f; a.dy -= uy * f; b.dx += ux * f; b.dy += uy * f;
        });
        nodes.forEach(function (a) {
          var d = Math.sqrt(a.dx * a.dx + a.dy * a.dy) || 0.001, m = Math.min(d, heat);
          a.x += a.dx / d * m; a.y += a.dy / d * m;
        });
      }
      var W = 300, H = 250, PX = 52, PT = 22, PB = 36;
      var xs = nodes.map(function (a) { return a.x; }), ys = nodes.map(function (a) { return a.y; });
      var x0 = Math.min.apply(0, xs), x1 = Math.max.apply(0, xs), y0 = Math.min.apply(0, ys), y1 = Math.max.apply(0, ys);
      /* 가로는 이름표가 겹치지 않게 끝까지 펴고, 세로는 그보다 더 늘이지 않는다 */
      var sx = (W - 2 * PX) / Math.max(x1 - x0, 1e-6), sy = Math.min((H - PT - PB) / Math.max(y1 - y0, 1e-6), sx);
      nodes.forEach(function (a) {
        a.x = W / 2 + (a.x - (x0 + x1) / 2) * sx;
        a.y = (PT + H - PB) / 2 + (a.y - (y0 + y1) / 2) * sy;
      });

      var root = svg('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'group', 'aria-label': '위키 항목 연결 그래프' });
      var lines = edges.map(function (e) {
        var a = nodes[e[0]], b = nodes[e[1]];
        return root.appendChild(svg('line', { x1: a.x.toFixed(1), y1: a.y.toFixed(1), x2: b.x.toFixed(1), y2: b.y.toFixed(1) }));
      });
      var quiet = n > 12; /* 항목이 많아지면 이름은 가리킬 때만 보인다 */
      nodes.forEach(function (a, i) {
        var r = 7 + Math.min(a.w.p || 0, 6) * 1.2, h = r * 0.58;
        var link = svg('a', { href: a.w.u, class: 'gn' + (quiet ? ' quiet' : '') });
        link.appendChild(svg('title', {}, a.w.s ? a.w.t + ' — ' + a.w.s : a.w.t));
        link.appendChild(svg('polygon', { points: [a.x - r, a.y, a.x, a.y - h, a.x + r, a.y, a.x, a.y + h].map(function (v) { return v.toFixed(1); }).join(' ') }));
        link.appendChild(svg('text', { x: a.x.toFixed(1), y: (a.y + h + 14).toFixed(1), 'text-anchor': 'middle' }, a.w.t));
        a.el = root.appendChild(link);
        function light(on) {
          root.classList.toggle('hot', on);
          nodes.forEach(function (b, j) { b.el.classList.toggle('on', on && (j === i || !!a.near[j])); });
          edges.forEach(function (e, m) { lines[m].classList.toggle('on', on && (e[0] === i || e[1] === i)); });
        }
        link.addEventListener('mouseenter', function () { light(true); });
        link.addEventListener('mouseleave', function () { light(false); });
        link.addEventListener('focus', function () { light(true); });
        link.addEventListener('blur', function () { light(false); });
      });
      $('[data-wiki-graph-fig]', box).appendChild(root);
      box.hidden = false;
    }).catch(function () { /* 그래프를 못 그리면 상자를 감춘 채 둔다 */ });
  })();

  function newWikiUrl(name) {
    return SITE.write + '?new=wiki&title=' + encodeURIComponent(name);
  }
  var pop = null, popTimer;
  function hidePop() { if (pop) { pop.remove(); pop = null; } }
  function showPop(link, sheet) {
    hidePop();
    var w = link._wiki;
    pop = el('div', { class: 'wiki-pop' + (sheet ? ' sheet' : ''), role: 'dialog' });
    if (w) {
      pop.appendChild(el('b', {}, w.t));
      if (w.f) pop.appendChild(el('small', {}, w.f));
      pop.appendChild(el('p', {}, w.s || ''));
      pop.appendChild(el('a', { href: w.u }, '위키에서 항목 열기'));
    } else {
      pop.appendChild(el('b', {}, link.dataset.wiki));
      pop.appendChild(el('p', {}, '위키에 아직 없는 항목입니다. 직접 써서 보내 주실 수 있습니다.'));
      pop.appendChild(el('a', { href: link.href }, '새 항목 제안하기'));
    }
    document.body.appendChild(pop);
    if (!sheet) {
      var r = link.getBoundingClientRect();
      var left = Math.max(12, Math.min(r.left + scrollX, scrollX + innerWidth - pop.offsetWidth - 12));
      pop.style.left = left + 'px';
      pop.style.top = (r.bottom + scrollY + 8) + 'px';
      pop.addEventListener('mouseenter', function () { clearTimeout(popTimer); });
      pop.addEventListener('mouseleave', hidePop);
    }
  }
  function wireWikiLink(a) {
    if (coarse) {
      a.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); showPop(a, true); });
    } else {
      a.addEventListener('mouseenter', function () { clearTimeout(popTimer); showPop(a, false); });
      a.addEventListener('mouseleave', function () { popTimer = setTimeout(hidePop, 180); });
      a.addEventListener('focus', function () { showPop(a, false); });
      a.addEventListener('blur', hidePop);
    }
  }
  document.addEventListener('click', function (e) { if (pop && !pop.contains(e.target)) hidePop(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { hidePop(); hideSel(); } });

  var WIKI_RE = /\[\[([^\[\]|]+)(?:\|([^\[\]]+))?\]\]/g;
  $$('[data-wikilinks]').forEach(function (prose) {
    if (prose.textContent.indexOf('[[') === -1) return;
    wikiIndex().then(function (map) {
      var walker = document.createTreeWalker(prose, NodeFilter.SHOW_TEXT, null);
      var nodes = [], n;
      while ((n = walker.nextNode())) {
        if (n.nodeValue.indexOf('[[') === -1) continue;
        if (n.parentElement.closest('a, code, pre, script, style, .MathJax, .MathJax_Preview')) continue;
        nodes.push(n);
      }
      var cited = {};
      nodes.forEach(function (node) {
        var text = node.nodeValue, frag = document.createDocumentFragment(), last = 0, m;
        WIKI_RE.lastIndex = 0;
        while ((m = WIKI_RE.exec(text))) {
          frag.appendChild(document.createTextNode(text.slice(last, m.index)));
          var name = m[1].trim(), w = map[name.toLowerCase()];
          var a = el('a', { class: 'wikilink' + (w ? '' : ' missing'), href: w ? w.u : newWikiUrl(name) }, (m[2] || name).trim());
          a.dataset.wiki = name; a._wiki = w || null;
          if (w) cited[w.t] = w;
          wireWikiLink(a);
          frag.appendChild(a);
          last = m.index + m[0].length;
        }
        frag.appendChild(document.createTextNode(text.slice(last)));
        node.parentNode.replaceChild(frag, node);
      });
      var box = $('[data-cited]'), names = Object.keys(cited);
      if (box && names.length) {
        var ul = $('ul', box);
        names.forEach(function (t) { ul.appendChild(el('li')).appendChild(el('a', { class: 'chip', href: cited[t].u }, t)); });
        box.hidden = false;
      }
    });
  });

  /* ---------- 드래그한 문장: 수정 제안 · 위키 항목 제안 · 인용 링크 ---------- */
  var sel = null;
  function hideSel() { if (sel) { sel.remove(); sel = null; } }
  function fragmentUrl(text) {
    var enc = function (s) { return encodeURIComponent(s).replace(/-/g, '%2D').replace(/\(/g, '%28').replace(/\)/g, '%29'); };
    var t = text.replace(/\s+/g, ' ').trim();
    var directive = t.length <= 90 ? enc(t) : enc(t.slice(0, 40).trim()) + ',' + enc(t.slice(-40).trim());
    return SITE.page.url.split('#')[0] + '#:~:text=' + directive;
  }
  function suggestUrl(text) {
    return SITE.write + '?path=' + encodeURIComponent(SITE.page.path) + '&find=' + encodeURIComponent(text.slice(0, 200));
  }
  function onSelect() {
    var s = window.getSelection();
    if (!s || s.isCollapsed || !s.rangeCount) return hideSel();
    var range = s.getRangeAt(0);
    var host = range.commonAncestorContainer;
    host = host.nodeType === 1 ? host : host.parentElement;
    var area = host && host.closest('[data-suggest]');
    var text = s.toString().trim();
    if (!area || text.length < 2 || text.length > 600) return hideSel();
    hideSel();
    var demo = area.hasAttribute('data-demo');
    sel = el('div', { class: 'sel-pop', role: 'toolbar', 'aria-label': '고른 문장으로 할 일' });
    var add = function (label, cls, fn) {
      var b = el('button', { type: 'button', class: cls }, label);
      b.addEventListener('mousedown', function (e) { e.preventDefault(); });
      b.addEventListener('click', function () { fn(); hideSel(); });
      sel.appendChild(b);
    };
    add('수정 제안', 'sp-fix', function () {
      if (demo) return toast('연습용 문장입니다. 글에서는 여기서 제안 창이 열립니다.');
      if (!SITE.page.path) return toast('이 페이지는 편집기로 고칠 수 없습니다.');
      location.href = suggestUrl(text);
    });
    if (!demo && text.length <= 30 && text.indexOf('\n') === -1) {
      add('위키 항목 제안', '', function () { location.href = newWikiUrl(text); });
    }
    add('인용 링크 복사', '', function () { copy(fragmentUrl(text), '이 문장으로 바로 가는 링크를 복사했습니다.'); });
    document.body.appendChild(sel);
    var r = range.getBoundingClientRect();
    var left = r.left + scrollX + r.width / 2 - sel.offsetWidth / 2;
    left = Math.max(scrollX + 8, Math.min(left, scrollX + innerWidth - sel.offsetWidth - 8));
    var top = coarse ? r.bottom + scrollY + 12 : r.top + scrollY - sel.offsetHeight - 10;
    if (top < scrollY + 4) top = r.bottom + scrollY + 12;
    sel.style.left = left + 'px';
    sel.style.top = top + 'px';
  }
  if ($('[data-suggest]')) {
    var selTimer;
    document.addEventListener('selectionchange', function () { clearTimeout(selTimer); selTimer = setTimeout(onSelect, 250); });
  }

  /* ---------- 링크 복사 · 공유 ---------- */
  $$('[data-copy]').forEach(function (b) { b.addEventListener('click', function () { copy(b.getAttribute('data-copy')); }); });
  $$('[data-copy-link]').forEach(function (b) { b.addEventListener('click', function () { copy(location.href.split('#')[0], '이 페이지의 링크를 복사했습니다.'); }); });
  $$('[data-share]').forEach(function (b) {
    if (!navigator.share) return;
    b.hidden = false;
    b.addEventListener('click', function () { navigator.share({ title: document.title, url: location.href.split('#')[0] }).catch(function () {}); });
  });

  /* ---------- 댓글 (utterances) ---------- */
  $$('[data-utterances]').forEach(function (box) {
    var s = el('script', {
      src: 'https://utteranc.es/client.js', repo: box.getAttribute('data-repo'),
      'issue-term': box.getAttribute('data-term') || 'pathname',
      theme: 'github-' + currentTheme(), crossorigin: 'anonymous', async: ''
    });
    box.appendChild(s);
  });

  /* ---------- 검색 ---------- */
  (function () {
    var dlg = $('#search');
    if (!dlg || !dlg.showModal) { $$('[data-search-open]').forEach(function (b) { b.hidden = true; }); return; }
    var input = $('input', dlg), list = $('.search-list', dlg), none = $('.search-none', dlg);
    var data = null, active = -1;
    var KIND = { blog: '글', wiki: '위키', game: '게임' };
    function load() {
      if (data) return Promise.resolve(data);
      return fetch(SITE.searchIndex).then(function (r) { return r.json(); }).then(function (d) { data = d; return d; })
        .catch(function () { data = []; return data; });
    }
    function render() {
      var words = input.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
      var hits = (data || []).map(function (d) {
        var t = d.t.toLowerCase(), x = (d.x || '').toLowerCase(), s = (d.s || '').toLowerCase(), score = 0;
        for (var i = 0; i < words.length; i++) {
          var w = words[i];
          if (t.indexOf(w) !== -1) score += 3; else if (x.indexOf(w) !== -1) score += 2; else if (s.indexOf(w) !== -1) score += 1; else return null;
        }
        return { d: d, score: score };
      }).filter(Boolean);
      if (words.length) hits.sort(function (a, b) { return b.score - a.score; });
      hits = hits.slice(0, 12);
      list.textContent = '';
      hits.forEach(function (h) {
        var d = h.d;
        var a = el('a', { href: d.u, class: 'is-' + d.k, role: 'option' });
        if (d.out) { a.target = '_blank'; a.rel = 'noopener'; }
        a.appendChild(el('span', { class: 's-kind' }, KIND[d.k] || ''));
        var body = a.appendChild(el('span'));
        body.appendChild(el('span', { class: 's-title' }, d.t));
        if (d.s) body.appendChild(el('span', { class: 's-sub' }, d.s));
        list.appendChild(el('li')).appendChild(a);
      });
      none.hidden = hits.length > 0;
      active = -1;
    }
    function move(step) {
      var links = $$('a', list);
      if (!links.length) return;
      active = (active + step + links.length) % links.length;
      links.forEach(function (a, i) { a.classList.toggle('on', i === active); });
      links[active].scrollIntoView({ block: 'nearest' });
    }
    function open() { if (dlg.open) return; dlg.showModal(); input.value = ''; load().then(render); input.focus(); }
    $$('[data-search-open]').forEach(function (b) { b.addEventListener('click', open); });
    $$('[data-search-close]', dlg).forEach(function (b) { b.addEventListener('click', function () { dlg.close(); }); });
    dlg.addEventListener('click', function (e) { if (e.target === dlg) dlg.close(); });
    input.addEventListener('input', render);
    input.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown') { e.preventDefault(); move(1); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); move(-1); }
      else if (e.key === 'Enter') {
        var links = $$('a', list);
        var target = links[active] || links[0];
        if (target) target.click();
      }
    });
    document.addEventListener('keydown', function (e) {
      var typing = /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || e.target.isContentEditable;
      if ((e.key === '/' && !typing) || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k')) { e.preventDefault(); open(); }
    });
  })();
})();
