/* theme.js — nút chuyển sáng/tối; nhớ lựa chọn; tự theo hệ điều hành nếu người dùng chưa chọn */
(function () {
  var root = document.documentElement;
  var btn = document.getElementById('theme-toggle');

  function apply(theme) { root.setAttribute('data-theme', theme); }

  if (btn) {
    btn.addEventListener('click', function () {
      var next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
      apply(next);
      try { localStorage.setItem('theme', next); } catch (e) {}
    });
  }

  if (window.matchMedia) {
    matchMedia('(prefers-color-scheme: dark)').addEventListener('change', function (e) {
      var saved = null;
      try { saved = localStorage.getItem('theme'); } catch (err) {}
      if (!saved) apply(e.matches ? 'dark' : 'light');
    });
  }
})();
