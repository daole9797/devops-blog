/* admin-media.js — trang Thư viện ảnh: kéo thả / chọn file để tải lên */
(function () {
  var zone = document.getElementById('dropzone');
  var input = document.getElementById('media-input');
  var status = document.getElementById('media-status');
  if (!zone || !input) return;
  var csrf = document.querySelector('meta[name="csrf-token"]').content;

  function upload(files) {
    if (!files.length) return;
    var fd = new FormData();
    for (var i = 0; i < files.length; i++) fd.append('files', files[i]);
    status.textContent = 'Đang tải lên và tối ưu ' + files.length + ' ảnh…';
    fetch('/admin/media/upload', { method: 'POST', headers: { 'x-csrf-token': csrf, Accept: 'application/json' }, body: fd, credentials: 'same-origin' })
      .then(function (r) { return r.json().then(function (j) { return { ok: r.ok, j: j }; }); })
      .then(function (res) {
        var errs = (res.j.errors || []).concat(res.j.error ? [res.j.error] : []);
        if (res.j.files && res.j.files.length && !errs.length) { location.href = '/admin/media?msg=uploaded'; return; }
        status.textContent = errs.join(' · ') || 'Tải lên xong.';
        if (res.j.files && res.j.files.length) setTimeout(function () { location.reload(); }, 1500);
      })
      .catch(function () { status.textContent = 'Lỗi mạng khi tải lên.'; });
  }

  zone.addEventListener('click', function () { input.click(); });
  zone.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); input.click(); } });
  input.addEventListener('change', function () { upload(input.files); input.value = ''; });
  ['dragenter', 'dragover'].forEach(function (ev) { zone.addEventListener(ev, function (e) { e.preventDefault(); zone.classList.add('is-over'); }); });
  ['dragleave', 'drop'].forEach(function (ev) { zone.addEventListener(ev, function (e) { e.preventDefault(); zone.classList.remove('is-over'); }); });
  zone.addEventListener('drop', function (e) { upload(e.dataTransfer.files); });
})();
