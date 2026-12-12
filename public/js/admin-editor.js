/* admin-editor.js — trình soạn bài: thanh công cụ Markdown, xem trước, tải/dán/kéo thả ảnh,
 * thư viện ảnh, chọn ảnh bìa, Ctrl+S, tự lưu nháp vào trình duyệt (localStorage) phòng mất bài khi sập mạng. */
(function () {
  var form = document.getElementById('editor-form');
  var ta = document.getElementById('f-md');
  if (!form || !ta) return;
  var csrf = document.querySelector('meta[name="csrf-token"]').content;
  var statusEl = document.getElementById('upload-status');
  var cover = document.getElementById('f-cover');
  var coverPrev = document.getElementById('cover-preview');

  function say(t) { statusEl.textContent = t ? ' · ' + t : ''; }

  // ---------- chèn Markdown ----------
  function wrap(before, after, placeholder) {
    var s = ta.selectionStart, e = ta.selectionEnd, sel = ta.value.slice(s, e) || placeholder;
    ta.setRangeText(before + sel + after, s, e, 'end');
    ta.setSelectionRange(s + before.length, s + before.length + sel.length);
    ta.focus(); ta.dispatchEvent(new Event('input'));
  }
  function insertLine(text) {
    var s = ta.selectionStart, pre = s > 0 && ta.value[s - 1] !== '\n' ? '\n\n' : '';
    ta.setRangeText(pre + text + '\n', s, ta.selectionEnd, 'end');
    ta.focus(); ta.dispatchEvent(new Event('input'));
  }
  function prefixLines(prefix) {
    var s = ta.selectionStart, e = ta.selectionEnd;
    var start = ta.value.lastIndexOf('\n', s - 1) + 1;
    if (s === e) { // chưa bôi đen: chỉ chèn tiền tố ở đầu dòng, con trỏ đứng sau tiền tố để gõ tiếp
      ta.setRangeText(prefix, start, start, 'preserve');
      ta.setSelectionRange(s + prefix.length, s + prefix.length);
      ta.focus(); ta.dispatchEvent(new Event('input'));
      return;
    }
    var block = ta.value.slice(start, e);
    ta.setRangeText(block.split('\n').map(function (l) { return prefix + l; }).join('\n'), start, e, 'end');
    ta.focus(); ta.dispatchEvent(new Event('input'));
  }

  var actions = {
    h2: function () { prefixLines('## '); },
    h3: function () { prefixLines('### '); },
    bold: function () { wrap('**', '**', 'chữ đậm'); },
    italic: function () { wrap('*', '*', 'chữ nghiêng'); },
    code: function () { wrap('`', '`', 'code'); },
    codeblock: function () { wrap('\n```bash\n', '\n```\n', 'lệnh hoặc code ở đây'); },
    link: function () { wrap('[', '](https://)', 'văn bản'); },
    list: function () { prefixLines('- '); },
    quote: function () { prefixLines('> '); },
    youtube: function () {
      var url = window.prompt('Dán link YouTube (hoặc ID video):');
      if (url && url.trim()) insertLine('::youtube[' + url.trim() + ']');
    },
  };
  document.querySelector('.toolbar').addEventListener('click', function (e) {
    var b = e.target.closest('[data-md]');
    if (b && actions[b.getAttribute('data-md')]) actions[b.getAttribute('data-md')]();
  });

  // ---------- tải ảnh ----------
  function uploadFiles(files) {
    files = [].slice.call(files).filter(function (f) { return /^image\//.test(f.type); });
    if (!files.length) return Promise.resolve();
    var fd = new FormData();
    files.forEach(function (f) { fd.append('files', f, f.name || 'anh-dan.png'); });
    say('đang tải ' + files.length + ' ảnh…');
    return fetch('/admin/media/upload', { method: 'POST', headers: { 'x-csrf-token': csrf, Accept: 'application/json' }, body: fd, credentials: 'same-origin' })
      .then(function (r) { return r.json(); })
      .then(function (j) {
        (j.files || []).forEach(function (f) { insertLine('![' + f.alt.replace(/[\[\]]/g, '') + '](' + f.url + ')'); });
        var errs = (j.errors || []).concat(j.error ? [j.error] : []);
        say(errs.length ? errs.join(' · ') : (j.files || []).length + ' ảnh đã chèn (đã tối ưu WebP).');
      })
      .catch(function () { say('lỗi mạng khi tải ảnh.'); });
  }
  document.getElementById('img-input').addEventListener('change', function (e) { uploadFiles(e.target.files); e.target.value = ''; });

  var panes = document.getElementById('panes');
  ta.addEventListener('paste', function (e) {
    var files = e.clipboardData && e.clipboardData.files;
    if (files && files.length) { e.preventDefault(); uploadFiles(files); }
  });
  ta.addEventListener('dragover', function (e) { e.preventDefault(); panes.classList.add('is-dragging'); });
  ta.addEventListener('dragleave', function () { panes.classList.remove('is-dragging'); });
  ta.addEventListener('drop', function (e) {
    panes.classList.remove('is-dragging');
    if (e.dataTransfer.files && e.dataTransfer.files.length) { e.preventDefault(); uploadFiles(e.dataTransfer.files); }
  });

  // ---------- thư viện ảnh (chèn vào bài hoặc chọn làm ảnh bìa) ----------
  var dlg = document.getElementById('media-dialog');
  var picker = document.getElementById('media-picker');
  var pickMode = 'insert';
  function openLibrary(mode) {
    pickMode = mode;
    picker.textContent = 'Đang tải…';
    dlg.showModal();
    fetch('/admin/media/list.json', { credentials: 'same-origin', headers: { Accept: 'application/json' } })
      .then(function (r) { return r.json(); })
      .then(function (items) {
        picker.textContent = '';
        if (!items.length) { picker.textContent = 'Chưa có ảnh nào. Hãy tải ảnh lên trước.'; return; }
        items.forEach(function (m) {
          var b = document.createElement('button');
          b.type = 'button'; b.title = m.original_name;
          var img = document.createElement('img');
          img.src = m.thumb; img.alt = m.original_name; img.loading = 'lazy';
          b.appendChild(img);
          b.addEventListener('click', function () {
            if (pickMode === 'cover') { cover.value = m.url; showCover(); }
            else insertLine('![' + m.original_name.replace(/\.[^.]+$/, '').replace(/[\[\]]/g, '') + '](' + m.url + ')');
            dlg.close();
          });
          picker.appendChild(b);
        });
      })
      .catch(function () { picker.textContent = 'Không tải được thư viện.'; });
  }
  document.getElementById('img-library').addEventListener('click', function () { openLibrary('insert'); });
  document.getElementById('cover-pick').addEventListener('click', function () { openLibrary('cover'); });
  document.getElementById('media-dialog-close').addEventListener('click', function () { dlg.close(); });
  dlg.addEventListener('click', function (e) { if (e.target === dlg) dlg.close(); });

  function showCover() {
    coverPrev.textContent = '';
    if (/^\/uploads\/[a-f0-9]{16}-\d+x\d+\.webp$/.test(cover.value)) {
      var img = document.createElement('img');
      img.src = cover.value; img.alt = 'Ảnh bìa'; coverPrev.appendChild(img);
    }
  }
  cover.addEventListener('input', showCover);
  document.getElementById('cover-clear').addEventListener('click', function () { cover.value = ''; showCover(); });
  showCover();

  // ---------- xem trước ----------
  var prevBtn = document.getElementById('preview-toggle');
  var prev = document.getElementById('preview');
  var timer = null, showing = false;
  function renderPreview() {
    fetch('/admin/preview', {
      method: 'POST', credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json', 'x-csrf-token': csrf, Accept: 'application/json' },
      body: JSON.stringify({ md: ta.value }),
    }).then(function (r) { return r.json(); }).then(function (j) {
      prev.innerHTML = j.html || '<p class="muted">(trống)</p>';
      prevBtn.textContent = 'Soạn thảo · ' + j.readingMinutes + ' phút đọc · ' + j.wordCount + ' từ';
    }).catch(function () { prev.textContent = 'Không xem trước được.'; });
  }
  prevBtn.addEventListener('click', function () {
    showing = !showing;
    ta.hidden = showing; prev.hidden = !showing;
    prevBtn.setAttribute('aria-pressed', String(showing));
    if (showing) renderPreview(); else prevBtn.textContent = 'Xem trước';
  });

  // ---------- Ctrl+S ----------
  document.addEventListener('keydown', function (e) {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); form.requestSubmit(); }
  });

  // ---------- tự lưu nháp cục bộ ----------
  var key = form.getAttribute('data-draft-key');
  var note = document.getElementById('draft-note');
  var fields = ['f-title', 'f-md', 'f-slug', 'f-excerpt', 'f-tags', 'f-cover'];
  function readDraft() { try { return JSON.parse(localStorage.getItem(key) || 'null'); } catch (e) { return null; } }
  function clearDraft() { try { localStorage.removeItem(key); } catch (e) {} }

  var saved = readDraft();
  var current = ta.value;
  if (saved && saved.md && saved.md !== current && saved.md.length >= current.length * 0.5) {
    note.hidden = false;
    note.textContent = 'Có bản nháp chưa lưu trong trình duyệt (' + new Date(saved.at).toLocaleString('vi-VN') + '). ';
    var restore = document.createElement('button');
    restore.type = 'button'; restore.className = 'btn btn-sm'; restore.textContent = 'Khôi phục';
    restore.addEventListener('click', function () {
      fields.forEach(function (id) { var el = document.getElementById(id); if (el && saved.f && saved.f[id] != null) el.value = saved.f[id]; });
      note.hidden = true; showCover();
    });
    var drop = document.createElement('button');
    drop.type = 'button'; drop.className = 'btn btn-sm btn-ghost'; drop.textContent = 'Bỏ';
    drop.addEventListener('click', function () { clearDraft(); note.hidden = true; });
    note.appendChild(restore); note.appendChild(drop);
  }

  var saveTimer = null;
  form.addEventListener('input', function () {
    clearTimeout(saveTimer);
    if (timer) clearTimeout(timer);
    if (showing) timer = setTimeout(renderPreview, 600);
    saveTimer = setTimeout(function () {
      var f = {};
      fields.forEach(function (id) { var el = document.getElementById(id); if (el) f[id] = el.value; });
      try { localStorage.setItem(key, JSON.stringify({ md: ta.value, f: f, at: Date.now() })); } catch (e) {}
    }, 800);
  });
  form.addEventListener('submit', clearDraft);

  // cảnh báo khi rời trang có thay đổi chưa lưu
  var dirty = false, submitting = false;
  form.addEventListener('input', function () { dirty = true; });
  form.addEventListener('submit', function () { submitting = true; });
  window.addEventListener('beforeunload', function (e) { if (dirty && !submitting) { e.preventDefault(); e.returnValue = ''; } });
})();
