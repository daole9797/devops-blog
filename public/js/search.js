/* search.js — tìm kiếm tức thì phía trình duyệt.
 * Tải /search-index.json một lần (khi mở hộp thoại lần đầu), rồi lọc ngay trên máy: không gọi server mỗi phím gõ.
 * Công thức chấm điểm phải giống src/modules/search/search.service.js. Không phân biệt dấu tiếng Việt. */
(function () {
  var dlg = document.getElementById('search-dialog');
  var input = document.getElementById('search-input');
  var list = document.getElementById('search-results');
  var status = document.getElementById('search-status');
  var openBtn = document.getElementById('search-open');
  var closeBtn = document.getElementById('search-close');
  if (!dlg || !input || !list || typeof dlg.showModal !== 'function') {
    // Trình duyệt quá cũ: nút tìm kiếm dẫn tới trang /search
    if (openBtn) openBtn.addEventListener('click', function () { location.href = '/search'; });
    return;
  }

  var index = null, folded = null, loading = null, active = -1, rows = [], lastQuery = '';

  function fold(s) {
    return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'd').toLowerCase();
  }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
  }

  function load() {
    if (index) return Promise.resolve();
    if (loading) return loading;
    status.textContent = 'Đang tải chỉ mục…';
    loading = fetch('/search-index.json', { credentials: 'same-origin' })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (data) {
        index = data;
        folded = data.map(function (i) { return { t: fold(i.t), g: fold(i.g.join(' ')), e: fold(i.e), c: fold(i.c) }; });
        status.textContent = '';
      })
      .catch(function () { loading = null; status.textContent = 'Không tải được chỉ mục tìm kiếm. Nhấn Enter để tìm trên trang kết quả.'; });
    return loading;
  }

  function score(tokens) {
    var out = [];
    for (var i = 0; i < index.length; i++) {
      var f = folded[i], total = 0, ok = true;
      for (var k = 0; k < tokens.length; k++) {
        var tk = tokens[k], s = 0;
        if (f.t.indexOf(tk) !== -1) s += f.t.indexOf(tk) === 0 ? 15 : 10;
        if (f.g.indexOf(tk) !== -1) s += 6;
        if (f.e.indexOf(tk) !== -1) s += 3;
        if (f.c.indexOf(tk) !== -1) s += 1;
        if (!s) { ok = false; break; }
        total += s;
      }
      if (ok) out.push({ item: index[i], score: total });
    }
    out.sort(function (a, b) { return b.score - a.score; });
    return out.slice(0, 8);
  }

  // Tô sáng từ khoá trong tiêu đề (so khớp không dấu nhưng hiển thị chữ gốc)
  function highlight(text, tokens) {
    var plain = '', map = [];
    for (var i = 0; i < text.length; i++) {
      var f = fold(text[i]);
      for (var j = 0; j < f.length; j++) { plain += f[j]; map.push(i); }
    }
    var marks = new Array(text.length + 1).fill(false);
    tokens.forEach(function (tk) {
      var from = 0, pos;
      while ((pos = plain.indexOf(tk, from)) !== -1) {
        for (var p = pos; p < pos + tk.length; p++) marks[map[p]] = true;
        from = pos + tk.length;
      }
    });
    var html = '', open = false;
    for (var c = 0; c < text.length; c++) {
      if (marks[c] && !open) { html += '<mark>'; open = true; }
      if (!marks[c] && open) { html += '</mark>'; open = false; }
      html += esc(text[c]);
    }
    return html + (open ? '</mark>' : '');
  }

  function render(q) {
    var tokens = fold(q).split(/\s+/).filter(Boolean).slice(0, 6);
    list.innerHTML = ''; active = -1; rows = [];
    if (!tokens.length) { status.textContent = ''; return; }
    if (!index) return;
    var res = score(tokens);
    if (!res.length) { status.textContent = 'Không có kết quả cho “' + q + '”.'; return; }
    status.textContent = res.length + ' kết quả';
    res.forEach(function (r, n) {
      var li = document.createElement('li');
      var a = document.createElement('a');
      a.href = r.item.u; a.setAttribute('role', 'option'); a.id = 'sr-' + n;
      var tags = r.item.g.length ? r.item.g.map(function (t) { return '#' + t; }).join(' ') : '';
      a.innerHTML = '<span class="sr-title">' + highlight(r.item.t, tokens) + '</span>' +
        '<span class="sr-meta">' + esc(tags ? tags + ' · ' : '') + esc(r.item.e.slice(0, 90)) + '</span>';
      li.appendChild(a); list.appendChild(li); rows.push(a);
    });
  }

  function select(n) {
    if (!rows.length) return;
    active = (n + rows.length) % rows.length;
    rows.forEach(function (a, i) { a.setAttribute('aria-selected', i === active ? 'true' : 'false'); });
    rows[active].scrollIntoView({ block: 'nearest' });
    input.setAttribute('aria-activedescendant', rows[active].id);
  }

  function track(q) {
    if (window.blogTrack && q.length >= 2) window.blogTrack('search', q.toLowerCase().slice(0, 60));
  }

  function open() {
    if (!dlg.open) dlg.showModal();
    input.focus(); input.select();
    load().then(function () { render(input.value); });
  }
  function close() { if (dlg.open) dlg.close(); }

  if (openBtn) openBtn.addEventListener('click', open);
  if (closeBtn) closeBtn.addEventListener('click', close);
  dlg.addEventListener('click', function (e) { if (e.target === dlg) close(); });

  document.addEventListener('keydown', function (e) {
    var t = e.target, typing = t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable);
    if ((e.key === '/' && !typing && !e.ctrlKey && !e.metaKey) || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k')) {
      e.preventDefault(); open();
    }
  });

  input.addEventListener('input', function () { lastQuery = input.value; render(input.value); });
  input.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowDown') { e.preventDefault(); select(active + 1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); select(active - 1); }
  });
  // Enter: mở kết quả đang chọn (hoặc kết quả đầu tiên); không có kết quả → trang /search
  dlg.querySelector('form').addEventListener('submit', function (e) {
    if (rows.length) {
      e.preventDefault();
      var target = rows[active >= 0 ? active : 0];
      track(lastQuery);
      location.href = target.href;
    }
  });
  list.addEventListener('click', function () { track(lastQuery); });
})();
