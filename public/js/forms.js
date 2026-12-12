/* forms.js — chống bấm gửi 2 lần; cuộn tới thông báo; dọn ?msg= khỏi URL sau khi hiển thị */
(function () {
  document.addEventListener('submit', function (e) {
    var form = e.target;
    if (!(form instanceof HTMLFormElement) || form.method.toLowerCase() !== 'post') return;
    if (form.dataset.noLock) return;
    var btn = form.querySelector('button[type="submit"]');
    if (btn) { setTimeout(function () { btn.disabled = true; }, 0); }
  });

  // Quay lại bằng nút Back (bfcache) thì mở khoá nút lại
  window.addEventListener('pageshow', function (e) {
    if (e.persisted) document.querySelectorAll('form button[type="submit"]').forEach(function (b) { b.disabled = false; });
  });

  var flash = document.querySelector('.flash');
  if (flash) {
    flash.scrollIntoView({ block: 'nearest' });
    try {
      var u = new URL(location.href);
      if (u.searchParams.has('msg')) {
        u.searchParams.delete('msg');
        history.replaceState(null, '', u.pathname + u.search + u.hash);
      }
    } catch (err) {}
  }
})();
