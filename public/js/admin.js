/* admin.js — dùng chung cho mọi trang quản trị: hộp xác nhận khi xoá, nút "copy" */
(function () {
  // <form data-confirm="Câu hỏi?"> → hỏi lại trước khi gửi
  document.addEventListener('submit', function (e) {
    var msg = e.target.getAttribute && e.target.getAttribute('data-confirm');
    if (msg && !window.confirm(msg)) { e.preventDefault(); e.stopImmediatePropagation(); }
  }, true);

  // <button data-copy="text">
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-copy]');
    if (!b) return;
    var text = b.getAttribute('data-copy'), old = b.textContent;
    var done = function () { b.textContent = 'Đã chép ✓'; setTimeout(function () { b.textContent = old; }, 1500); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done);
  });
})();
