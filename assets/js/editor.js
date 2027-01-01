/* 편집기 (/write/)
   - ?path=_posts/…md        있는 글이나 위키 항목을 고친다
   - ?new=post | ?new=wiki   새로 쓴다 (&title= 로 제목을 미리 채울 수 있다)
   - &find=문장              원문에서 그 문장을 찾아 골라 둔다
   읽는 사람은 「제안 보내기」, 주인은 깃허브 토큰을 넣고 「발행」과 「그림」(단추 · 붙여 넣기 · 끌어다 놓기). */
(function () {
  'use strict';
  var SITE = window.SITE || {}, ED = window.EDITOR || {};
  var $ = function (id) { return document.getElementById(id); };
  var q = new URLSearchParams(location.search);
  var RAW = 'https://raw.githubusercontent.com/' + SITE.repo + '/' + SITE.branch + '/';
  var API = 'https://api.github.com/repos/' + SITE.repo + '/contents/';
  var box = $('editor'), text = $('ed-text'), form = $('ed-form'), statusEl = $('ed-status');
  if (!box) return;

  var state = { mode: 'post', path: null, original: '', suggestionId: null };

  function store(k, v) {
    try {
      if (v === undefined) return localStorage.getItem(k);
      if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v);
    } catch (e) { /* 저장소를 못 쓰면 넘어간다 */ }
    return null;
  }
  function say(msg, bad) { statusEl.textContent = msg || ''; statusEl.style.color = bad ? 'var(--fix)' : ''; }
  function encPath(p) { return p.split('/').map(encodeURIComponent).join('/'); }
  function okPath(p) { return /^(_posts|_wiki)\/[^\\]+\.md$/.test(p) && p.indexOf('..') === -1; }
  function today() { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function b64(s) {
    var bytes = new TextEncoder().encode(s), bin = '';
    for (var i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin);
  }
  function clean(name) { return name.replace(/[\/\\?%*:|"<>#]/g, ' ').replace(/\s+/g, ' ').trim(); }
  function list(v) { return v.split(',').map(function (s) { return s.trim(); }).filter(Boolean); }

  /* ----- 지금 편집 중인 파일의 경로와 전체 내용 ----- */
  function targetPath() {
    if (state.mode === 'edit') return state.path;
    var title = clean(form.title.value);
    if (!title) return null;
    if (state.mode === 'wiki') return '_wiki/' + title + '.md';
    return '_posts/' + form.category.value.toLowerCase() + '/' + (form.date.value || today()) + '-' + title + '.md';
  }
  function fullText() {
    if (state.mode === 'edit') return text.value;
    var f = form, y = JSON.stringify, head;
    if (state.mode === 'wiki') {
      head = ['title: ' + y(f.title.value.trim()), 'aliases: [' + list(f.aliases.value).map(y).join(', ') + ']',
        'field: ' + y(f.field.value.trim()), 'summary: ' + y(f.summary.value.trim())];
    } else {
      var d = f.date.value || today();
      head = ['title: ' + y(f.title.value.trim()), 'excerpt: ' + y(f.excerpt.value.trim()),
        'categories:\n  - ' + f.category.value, 'tags:\n  - [' + list(f.tags.value).join(', ') + ']',
        'date: ' + d, 'last_modified_at: ' + d];
    }
    return '---\n' + head.join('\n') + '\n---\n\n' + text.value.replace(/^\s+/, '') + (/\n$/.test(text.value) ? '' : '\n');
  }
  function draftKey() { return 'pc-draft:' + (state.mode === 'edit' ? state.path : 'new-' + state.mode); }

  /* ----- 미리보기 ----- */
  function esc(s) { return s.replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  var previewTimer, fresh = {}; // fresh: 이번에 올린 그림 주소 → 이 기기의 사본
  function preview() {
    var out = $('ed-preview');
    if (!window.marked) { out.textContent = '미리보기 도구를 불러오지 못했습니다.'; return; }
    var src = text.value;
    if (state.mode === 'edit') src = src.replace(/^---\n[\s\S]*?\n---\n?/, '');
    // 수식은 마크다운이 건드리지 않게 잠시 빼 둔다
    var math = [];
    src = src.replace(/\$\$[\s\S]+?\$\$|\$[^$\n]+\$/g, function (m) { math.push(m); return '@@M' + (math.length - 1) + '@@'; });
    src = src.replace(/\{%\s*include quiz\.html\s+question="([^"]*)"[^%]*%\}/g, function (_, qn) { return '<div class="quiz-ph">O/X 퀴즈: ' + esc(qn) + '</div>'; });
    src = src.replace(/\{%[\s\S]*?%\}/g, '');
    var html = window.marked.parse(src, { gfm: true, breaks: false });
    html = html.replace(/@@M(\d+)@@/g, function (_, i) { return esc(math[+i]); });
    out.innerHTML = html.replace(/(<\/a>|<img[^>]*>)((?:\{:[^}]*\})+)(?=\S)/g, '$1');
    // 방금 올려 아직 사이트에 없는 그림은 이 기기의 사본이나 저장소 원본으로 보여 준다
    Array.prototype.forEach.call(out.querySelectorAll('img[src^="/assets/"]'), function (im) {
      var src = im.getAttribute('src'), key = src;
      try { key = decodeURI(src); } catch (e) { /* 깨진 주소는 그대로 */ }
      if (fresh[key]) { im.src = fresh[key]; return; }
      im.addEventListener('error', function () { im.src = RAW + src.slice(1); }, { once: true });
    });
    // kramdown의 {: .class} 줄을 앞 문단의 class로 옮긴다
    Array.prototype.slice.call(out.querySelectorAll('p, li, h1, h2, h3')).forEach(function (el) {
      var m = el.innerHTML.match(/\s*\{:\s*([^}]*)\}\s*$/);
      if (!m) return;
      el.innerHTML = el.innerHTML.slice(0, m.index);
      (m[1].match(/\.[\w-]+/g) || []).forEach(function (c) { el.classList.add(c.slice(1)); });
      if (!el.textContent.trim() && !el.children.length) el.remove();
    });
    // [[위키]] 표시
    var w = document.createTreeWalker(out, NodeFilter.SHOW_TEXT, null), nodes = [], n;
    while ((n = w.nextNode())) if (n.nodeValue.indexOf('[[') !== -1 && !n.parentElement.closest('code, pre')) nodes.push(n);
    nodes.forEach(function (node) {
      var span = document.createElement('span');
      span.innerHTML = esc(node.nodeValue).replace(/\[\[([^\[\]|]+)(?:\|([^\[\]]+))?\]\]/g, function (_, a, b) { return '<span class="wikilink">' + (b || a) + '</span>'; });
      node.parentNode.replaceChild(span, node);
    });
    if (window.MathJax && MathJax.Hub) MathJax.Hub.Queue(['Typeset', MathJax.Hub, out]);
  }
  function changed() {
    clearTimeout(previewTimer);
    previewTimer = setTimeout(function () {
      preview();
      store(draftKey(), JSON.stringify({ text: text.value, form: formValues(), at: Date.now() }));
    }, 350);
    $('ed-path').textContent = targetPath() || '';
  }
  function formValues() { var o = {}; Array.prototype.forEach.call(form.elements, function (e) { if (e.name) o[e.name] = e.value; }); return o; }

  /* ----- 줄 단위 비교 ----- */
  function diff(a, b) {
    var A = a.split('\n'), B = b.split('\n'), n = A.length, m = B.length, i, j;
    var L = []; for (i = 0; i <= n; i++) { L.push(new Uint16Array(m + 1)); }
    for (i = n - 1; i >= 0; i--) for (j = m - 1; j >= 0; j--) L[i][j] = A[i] === B[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
    var out = []; i = 0; j = 0;
    while (i < n && j < m) {
      if (A[i] === B[j]) { out.push([' ', A[i]]); i++; j++; }
      else if (L[i + 1][j] >= L[i][j + 1]) out.push(['-', A[i++]]);
      else out.push(['+', B[j++]]);
    }
    while (i < n) out.push(['-', A[i++]]);
    while (j < m) out.push(['+', B[j++]]);
    return out;
  }
  function hunks(d, ctx) {
    var keep = d.map(function () { return false; });
    d.forEach(function (r, i) { if (r[0] !== ' ') for (var k = Math.max(0, i - ctx); k <= Math.min(d.length - 1, i + ctx); k++) keep[k] = true; });
    var out = [], gap = false;
    d.forEach(function (r, i) { if (keep[i]) { out.push(r); gap = false; } else if (!gap) { out.push(['…', '']); gap = true; } });
    return out;
  }
  function countChanges(d) { return d.filter(function (r) { return r[0] !== ' '; }).length; }
  function showDiff() {
    var d = diff(state.original, fullText()), listEl = $('ed-difflist');
    listEl.textContent = '';
    if (!countChanges(d)) { listEl.appendChild(document.createElement('div')).textContent = '바뀐 곳이 없습니다.'; }
    hunks(d, 2).forEach(function (r) {
      var row = listEl.appendChild(document.createElement('div'));
      row.className = r[0] === '+' ? 'd-add' : r[0] === '-' ? 'd-del' : r[0] === '…' ? 'd-gap' : '';
      row.textContent = r[0] === '…' ? '⋯' : (r[0] + ' ' + r[1]);
    });
    $('ed-diff').showModal();
  }

  /* ----- 제안 보내기 (읽는 사람) ----- */
  function openSend() {
    var path = targetPath();
    if (!path) return say('제목을 먼저 적어 주십시오.', true);
    var n = countChanges(diff(state.original, fullText()));
    if (!n) return say('바뀐 곳이 없습니다. 고친 뒤에 보내 주십시오.', true);
    $('ed-send-sum').textContent = (state.mode === 'edit' ? '고친 줄 ' : '새로 쓴 줄 ') + n + '개를 보냅니다.';
    $('ed-send-how').textContent = ED.api
      ? '보내신 내용은 확인한 뒤 반영합니다. 깃허브 계정은 필요 없습니다.'
      : '「보내기」를 누르면 고친 내용이 담긴 깃허브 이슈 창이 열립니다. 거기서 한 번 더 제출해 주십시오.';
    $('ed-name').value = store('pc-name') || '';
    $('ed-send').showModal();
  }
  function send() {
    var path = targetPath(), body = fullText(), why = $('ed-why').value.trim(), name = $('ed-name').value.trim();
    store('pc-name', name || null);
    if (ED.api) {
      $('ed-send-go').disabled = true;
      fetch(ED.api.replace(/\/$/, '') + '/suggest', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ path: path, kind: state.mode, name: name, note: why, base: state.original, text: body })
      }).then(function (r) { return r.json().then(function (j) { return { ok: r.ok, j: j }; }); }).then(function (res) {
        $('ed-send-go').disabled = false;
        if (!res.ok) throw new Error(res.j.error || '보내지 못했습니다.');
        $('ed-send').close(); store(draftKey(), null); state.dirtyWarn = false;
        say('제안을 보냈습니다. 고맙습니다. 확인한 뒤 반영하겠습니다.');
      }).catch(function (e) { $('ed-send-go').disabled = false; say(e.message || '보내지 못했습니다. 잠시 뒤에 다시 해 주십시오.', true); $('ed-send').close(); });
      return;
    }
    // 받는 서버가 없으면 깃허브 이슈로
    var d = hunks(diff(state.original, body), 1).map(function (r) { return r[0] === '…' ? '@@' : r[0] + r[1]; }).join('\n');
    var cut = d.length > 4500;
    var issue = (why ? why + '\n\n' : '') + '**파일**: `' + path + '`' + (name ? '\n**보낸 사람**: ' + name : '') +
      '\n\n```diff\n' + (cut ? d.slice(0, 4500) + '\n… (길어서 잘렸습니다. 전체 원문은 클립보드에 복사해 두었으니 아래에 붙여 넣어 주십시오.)' : d) + '\n```\n';
    if (cut && navigator.clipboard) navigator.clipboard.writeText(body).catch(function () {});
    window.open('https://github.com/' + SITE.repo + '/issues/new?title=' + encodeURIComponent('[수정 제안] ' + path.replace(/^_(posts|wiki)\//, '')) + '&body=' + encodeURIComponent(issue), '_blank', 'noopener');
    $('ed-send').close();
    say('깃허브 이슈 창을 열었습니다. 거기서 제출하면 제안이 전달됩니다.');
  }

  /* ----- 발행 (주인) ----- */
  function gh(url, opt) {
    opt = opt || {};
    opt.headers = Object.assign({ Authorization: 'Bearer ' + store('pc-gh-token'), Accept: 'application/vnd.github+json' }, opt.headers || {});
    return fetch(url, opt);
  }
  function publish() {
    var path = targetPath(), body = fullText();
    if (!path || !okPath(path)) return say('제목을 먼저 적어 주십시오.', true);
    if (state.mode !== 'edit' && !text.value.trim()) return say('본문이 비어 있습니다.', true);
    if (body === state.original) return say('바뀐 곳이 없습니다.', true);
    if (!confirm('「' + path + '」을(를) 사이트에 발행합니다.')) return;
    var btn = $('ed-publish'); btn.disabled = true; say('발행하는 중입니다.');
    var url = API + encPath(path);
    gh(url + '?ref=' + encodeURIComponent(SITE.branch)).then(function (r) {
      if (r.status === 404) return null;
      if (r.status === 401 || r.status === 403) throw new Error('토큰이 틀렸거나 권한이 없습니다.');
      if (!r.ok) throw new Error('원본을 확인하지 못했습니다 (' + r.status + ').');
      return r.json();
    }).then(function (cur) {
      if (state.mode !== 'edit' && cur) throw new Error('같은 이름의 파일이 이미 있습니다. 제목을 바꿔 주십시오.');
      var payload = { message: (cur ? '고침: ' : '새 글: ') + path.replace(/^_(posts|wiki)\//, ''), content: b64(body), branch: SITE.branch };
      if (cur) payload.sha = cur.sha;
      return gh(url, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
    }).then(function (r) {
      if (!r.ok) throw new Error(r.status === 409 ? '그 사이 원본이 바뀌었습니다. 새로 고친 뒤 다시 해 주십시오.' : '발행하지 못했습니다 (' + r.status + ').');
      store(draftKey(), null); state.dirtyWarn = false;
      if (state.mode !== 'edit') { state.path = path; state.mode = 'edit'; text.value = body; form.hidden = true; }
      state.original = body;
      say('발행했습니다. 사이트에는 1~2분 뒤에 반영됩니다.');
      if (state.suggestionId) closeSuggestion(state.suggestionId, 'done');
    }).catch(function (e) { say(e.message, true); }).then(function () { btn.disabled = false; });
  }

  /* ----- 그림 올리기 (주인) ----- */
  var IMG_MAX = 1600, IMG_BYTES = 5 * 1024 * 1024, pic = null, picJob = 0;
  function kb(n) { return n < 1048576 ? Math.max(1, Math.round(n / 1024)) + 'KB' : (n / 1048576).toFixed(1) + 'MB'; }
  function imgInfo(msg, bad) { $('ed-img-info').textContent = msg; $('ed-img-info').style.color = bad ? 'var(--fix)' : ''; }
  function slug(s) {
    return s.normalize('NFC').replace(/\.[^.]*$/, '').toLowerCase().replace(/[^0-9a-z가-힣ㄱ-ㆎ_-]+/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '').slice(0, 50);
  }
  // 큰 그림은 줄이고 다시 저장한다. 다시 저장하면 사진에 든 촬영 위치 같은 정보도 빠진다. 움직이는 GIF는 그대로 둔다.
  function shrink(file) {
    if (file.type === 'image/gif') return Promise.resolve(file);
    return new Promise(function (ok, no) {
      var url = URL.createObjectURL(file), im = new Image();
      im.onerror = function () { URL.revokeObjectURL(url); no(new Error('그림을 읽지 못했습니다.')); };
      im.onload = function () {
        var k = Math.min(1, IMG_MAX / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(im.naturalWidth * k)); c.height = Math.max(1, Math.round(im.naturalHeight * k));
        c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        // WebP로 저장하지 못하는 브라우저는 PNG를 내놓는다. 사진이면 그때는 JPEG로 한다.
        c.toBlob(function (b) {
          if (b && b.type !== 'image/webp' && file.type === 'image/jpeg') return c.toBlob(function (j) { done(j); }, 'image/jpeg', 0.88);
          done(b);
        }, 'image/webp', 0.9);
        function done(b) { if (b) ok(b); else no(new Error('그림을 바꾸지 못했습니다.')); }
      };
      im.src = url;
    });
  }
  function pickImage(file) {
    var job = ++picJob;
    pic = null; $('ed-img-go').disabled = true; $('ed-img-view').hidden = true;
    if (!file) return;
    if (!/^image\/(png|jpeg|webp|gif)$/.test(file.type)) return imgInfo('PNG · JPG · WebP · GIF 그림만 올릴 수 있습니다.', true);
    imgInfo('그림을 준비하는 중입니다.');
    shrink(file).then(function (b) {
      if (job !== picJob) return;
      if (b.size > IMG_BYTES) throw new Error('그림이 너무 큽니다 (' + kb(b.size) + '). 5MB까지 올릴 수 있습니다.');
      pic = { blob: b, url: URL.createObjectURL(b), ext: { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/gif': 'gif' }[b.type] };
      $('ed-img-view').src = pic.url; $('ed-img-view').hidden = false;
      if (!$('ed-img-name').value.trim()) $('ed-img-name').value = slug(file.name || '') || 'image';
      imgInfo(kb(file.size) + ' → ' + kb(b.size) + '. 「올리기」를 누르면 바로 저장소에 저장되고, 글의 커서 자리에 들어갑니다.');
      $('ed-img-go').disabled = false;
    }).catch(function (e) { if (job === picJob) imgInfo(e.message, true); });
  }
  function openImage(file) {
    $('ed-img-file').value = ''; $('ed-img-name').value = ''; $('ed-img-alt').value = '';
    imgInfo('「올리기」를 누르면 바로 저장소에 저장되고, 글의 커서 자리에 들어갑니다.');
    pickImage(file || null);
    if (!$('ed-img').open) $('ed-img').showModal();
  }
  function blob64(b) {
    return new Promise(function (ok, no) {
      var r = new FileReader();
      r.onload = function () { ok(String(r.result).split(',')[1]); }; r.onerror = function () { no(new Error('그림을 읽지 못했습니다.')); };
      r.readAsDataURL(b);
    });
  }
  // 같은 이름이 있으면 덮어쓰지 않고 뒤에 번호를 붙인다
  function freePath(base, ext, n) {
    var p = base + (n > 1 ? '-' + n : '') + '.' + ext;
    return gh(API + encPath(p) + '?ref=' + encodeURIComponent(SITE.branch)).then(function (r) {
      if (r.status === 404) return p;
      if (r.status === 401 || r.status === 403) throw new Error('토큰이 틀렸거나 권한이 없습니다.');
      if (!r.ok) throw new Error('저장소를 확인하지 못했습니다 (' + r.status + ').');
      if (n >= 20) throw new Error('같은 이름의 그림이 너무 많습니다. 이름을 바꿔 주십시오.');
      return freePath(base, ext, n + 1);
    });
  }
  function uploadImage() {
    if (!pic) return;
    var p = pic, alt = $('ed-img-alt').value.replace(/[\[\]\n]/g, ' ').trim(), go = $('ed-img-go'), pub = $('ed-publish'), path;
    go.disabled = true; pub.disabled = true; imgInfo('올리는 중입니다.');
    var day = today();
    freePath('assets/images/posts/' + day.slice(0, 4) + '/' + day.slice(5) + '-' + (slug($('ed-img-name').value + '.') || 'image'), p.ext, 1).then(function (f) {
      path = f; return blob64(p.blob);
    }).then(function (data) {
      return gh(API + encPath(path), { method: 'PUT', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: '그림: ' + path.replace(/^assets\/images\/posts\//, ''), content: data, branch: SITE.branch }) });
    }).then(function (r) {
      if (!r.ok) throw new Error(r.status === 401 || r.status === 403 ? '토큰이 틀렸거나 권한이 없습니다.' : '올리지 못했습니다 (' + r.status + ').');
      fresh['/' + path] = p.url;
      $('ed-img').close();
      insertImage('![' + alt + '](/' + path + '){: .align-center}');
      say('그림을 올려 글에 넣었습니다. 글도 「발행」해야 사이트에 보입니다.');
    }).catch(function (e) { imgInfo(e.message, true); go.disabled = false; }).then(function () { pub.disabled = false; });
  }
  function insertImage(md) {
    var at = text.selectionEnd, v = text.value, a = v.slice(0, at), b = v.slice(at);
    a += !a ? '' : /\n\n$/.test(a) ? '' : /\n$/.test(a) ? '\n' : '\n\n';
    b = b.replace(/^\n{0,2}/, '');
    text.value = a + md + '\n\n' + b;
    text.focus(); text.selectionStart = text.selectionEnd = a.length + md.length + 2;
    state.dirtyWarn = true; changed();
  }
  function firstImage(dt) { return Array.prototype.filter.call((dt && dt.files) || [], function (f) { return /^image\//.test(f.type); })[0]; }
  $('ed-img-btn').addEventListener('click', function () { openImage(); });
  $('ed-img-file').addEventListener('change', function () { pickImage(this.files[0]); });
  $('ed-img-go').addEventListener('click', uploadImage);
  text.addEventListener('paste', function (e) {
    var f = firstImage(e.clipboardData);
    if (!f || e.clipboardData.getData('text/plain')) return; // 글이 함께 있으면 글을 붙인다
    e.preventDefault();
    if (store('pc-gh-token')) openImage(f); else say('그림은 사이트 주인만 올릴 수 있습니다.', true);
  });
  text.addEventListener('dragover', function (e) { if (Array.prototype.indexOf.call(e.dataTransfer.types, 'Files') !== -1) e.preventDefault(); });
  text.addEventListener('drop', function (e) {
    if (!e.dataTransfer.files.length) return;
    e.preventDefault(); // 막지 않으면 브라우저가 편집기를 떠나 그 파일을 연다
    var f = firstImage(e.dataTransfer);
    if (!store('pc-gh-token')) say('그림은 사이트 주인만 올릴 수 있습니다.', true);
    else if (f) openImage(f); else say('그림 파일만 놓을 수 있습니다.', true);
  });

  /* ----- 받은 제안 (주인) ----- */
  function admin(pathname, opt) {
    opt = opt || {};
    opt.headers = Object.assign({ Authorization: 'Bearer ' + store('pc-admin-key'), 'Content-Type': 'application/json' }, opt.headers || {});
    return fetch(ED.api.replace(/\/$/, '') + pathname, opt);
  }
  function closeSuggestion(id, status) {
    return admin('/suggestions/' + id, { method: 'POST', body: JSON.stringify({ status: status }) }).then(loadInbox).catch(function () {});
  }
  function loadInbox() {
    var sec = $('ed-inbox');
    if (!ED.api || !store('pc-admin-key')) { sec.hidden = true; return; }
    sec.hidden = false;
    admin('/suggestions?status=open').then(function (r) { if (!r.ok) throw new Error(); return r.json(); }).then(function (j) {
      var ul = $('ed-inbox-list'); ul.textContent = '';
      $('ed-inbox-empty').hidden = j.items.length > 0;
      j.items.forEach(function (s) {
        var li = ul.appendChild(document.createElement('li'));
        li.appendChild(document.createElement('b')).textContent = s.path.replace(/^_(posts|wiki)\//, '');
        li.appendChild(document.createElement('small')).textContent = (s.name || '이름 없음') + ' · ' + s.created.slice(0, 10) + (s.note ? ' · ' + s.note : '');
        var acts = li.appendChild(document.createElement('div')); acts.className = 'ed-dlg-acts';
        var open = acts.appendChild(document.createElement('button')); open.className = 'btn'; open.type = 'button'; open.textContent = '열어 보기';
        open.addEventListener('click', function () { openSuggestion(s); });
        var no = acts.appendChild(document.createElement('button')); no.className = 'btn btn-quiet'; no.type = 'button'; no.textContent = '닫기';
        no.addEventListener('click', function () { if (confirm('이 제안을 반영하지 않고 닫습니다.')) closeSuggestion(s.id, 'rejected'); });
      });
    }).catch(function () { $('ed-inbox-empty').hidden = false; $('ed-inbox-empty').textContent = '제안함을 열지 못했습니다. 관리 열쇠를 확인해 주십시오.'; });
  }
  function openSuggestion(s) {
    fetch(RAW + encPath(s.path), { cache: 'no-store' }).then(function (r) { return r.ok ? r.text() : ''; }).then(function (cur) {
      state.mode = 'edit'; state.path = s.path; state.original = cur; state.suggestionId = s.id;
      form.hidden = true; text.value = s.text;
      $('ed-title').textContent = '받은 제안 검토';
      changed(); showDiff();
      say('제안 내용을 불러왔습니다. 손본 뒤 「발행」하면 반영되고 제안은 닫힙니다.');
      window.scrollTo(0, 0);
    });
  }

  /* ----- 서식 단추 ----- */
  function insert(before, after, block) {
    var s = text.selectionStart, e = text.selectionEnd, v = text.value, sel = v.slice(s, e);
    if (block && s > 0 && v[s - 1] !== '\n') before = '\n' + before;
    text.value = v.slice(0, s) + before + sel + after + v.slice(e);
    text.focus(); text.selectionStart = s + before.length; text.selectionEnd = s + before.length + sel.length;
    changed();
  }
  Array.prototype.forEach.call(document.querySelectorAll('.ed-bar button:not([id])'), function (b) {
    b.addEventListener('click', function () {
      var un = function (x) { return x.replace(/\\n/g, '\n'); }, p;
      if (b.dataset.wrap) { p = un(b.dataset.wrap).split('|'); insert(p[0], p[1]); }
      else if (b.dataset.block) { p = un(b.dataset.block).split('|'); insert(p[0], p[1] + '\n', true); }
      else if (b.dataset.line) {
        var s = text.value.lastIndexOf('\n', text.selectionStart - 1) + 1;
        text.value = text.value.slice(0, s) + b.dataset.line + text.value.slice(s);
        text.focus(); text.selectionStart = text.selectionEnd = s + b.dataset.line.length; changed();
      } else if (b.dataset.after) {
        var e = text.value.indexOf('\n', text.selectionEnd); if (e === -1) e = text.value.length;
        text.value = text.value.slice(0, e) + un(b.dataset.after) + text.value.slice(e);
        text.focus(); changed();
      }
    });
  });

  /* ----- 주인 설정 ----- */
  function ownerUi() {
    var has = !!store('pc-gh-token');
    $('ed-publish').hidden = !has;
    $('ed-img-btn').hidden = !has;
    $('ed-suggest').classList.toggle('btn-quiet', has);
    $('ed-suggest').classList.toggle('btn-fix', !has);
    $('ed-key-row').hidden = !ED.api;
    loadInbox();
  }
  $('ed-owner-save').addEventListener('click', function () {
    var t = $('ed-token').value.trim(), k = $('ed-key').value.trim();
    if (t) store('pc-gh-token', t); if (k) store('pc-admin-key', k);
    $('ed-token').value = ''; $('ed-key').value = ''; ownerUi(); say('이 기기에 저장했습니다.');
  });
  $('ed-owner-clear').addEventListener('click', function () { store('pc-gh-token', null); store('pc-admin-key', null); ownerUi(); say('이 기기에서 지웠습니다.'); });

  /* ----- 단추 ----- */
  $('ed-diff-btn').addEventListener('click', showDiff);
  $('ed-suggest').addEventListener('click', openSend);
  $('ed-send-go').addEventListener('click', send);
  $('ed-publish').addEventListener('click', publish);
  $('ed-toggle').addEventListener('click', function () {
    var on = $('ed-panes').classList.toggle('show-preview');
    $('ed-toggle').textContent = on ? '원문' : '미리보기';
    if (on) preview();
  });
  Array.prototype.forEach.call(document.querySelectorAll('.ed-dlg [data-close]'), function (b) { b.addEventListener('click', function () { b.closest('dialog').close(); }); });
  text.addEventListener('input', changed);
  form.addEventListener('input', changed);
  window.addEventListener('beforeunload', function (e) { if (fullText() !== state.original && state.dirtyWarn) { e.preventDefault(); e.returnValue = ''; } });
  text.addEventListener('input', function () { state.dirtyWarn = true; });

  /* ----- 시작 ----- */
  function restoreDraft() {
    var raw = store(draftKey()); if (!raw) return false;
    try {
      var d = JSON.parse(raw);
      if (state.mode === 'edit' && d.text === state.original) return false;
      text.value = d.text;
      for (var k in d.form || {}) if (form[k] && d.form[k]) form[k].value = d.form[k];
      say('이 기기에 남아 있던 쓰던 글을 이어서 불러왔습니다.');
      return true;
    } catch (e) { return false; }
  }
  function selectFind() {
    var f = q.get('find'); if (!f) return;
    var v = text.value, i = v.indexOf(f), len = f.length;
    if (i === -1) { var head = f.slice(0, 14); i = v.indexOf(head); len = head.length; }
    if (i === -1) return;
    text.focus(); text.setSelectionRange(i, i + len);
    var line = v.slice(0, i).split('\n').length;
    text.scrollTop = Math.max(0, (line - 4) * parseFloat(getComputedStyle(text).lineHeight));
  }
  function start() {
    box.hidden = false;
    var path = q.get('path');
    if (path && okPath(path)) {
      state.mode = 'edit'; state.path = path;
      $('ed-title').textContent = '고치기'; say('원문을 불러오는 중입니다.');
      fetch(RAW + encPath(path), { cache: 'no-store' }).then(function (r) { if (!r.ok) throw new Error(); return r.text(); }).then(function (t) {
        state.original = t.replace(/\r\n/g, '\n'); text.value = state.original; say('');
        restoreDraft(); changed(); selectFind(); ownerUi();
      }).catch(function () { say('원문을 불러오지 못했습니다. 주소를 확인해 주십시오.', true); ownerUi(); });
      return;
    }
    state.mode = q.get('new') === 'wiki' ? 'wiki' : 'post';
    $('ed-title').textContent = state.mode === 'wiki' ? '새 위키 항목' : '새 글';
    form.hidden = false;
    Array.prototype.forEach.call(form.querySelectorAll('[data-for]'), function (el) { el.hidden = el.dataset.for !== state.mode; });
    form.date.value = today();
    if (!restoreDraft() && q.get('title')) form.title.value = q.get('title');
    changed(); ownerUi();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
