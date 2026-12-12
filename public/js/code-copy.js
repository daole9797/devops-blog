/* code-copy.js — bọc <pre> bằng khung có nút "Sao chép" */
(function () {
  document.querySelectorAll('.prose pre').forEach(function (pre) {
    if (pre.parentElement.classList.contains('code-wrap')) return;
    var wrap = document.createElement('div');
    wrap.className = 'code-wrap';
    pre.parentNode.insertBefore(wrap, pre);
    wrap.appendChild(pre);

    var btn = document.createElement('button');
    btn.type = 'button'; btn.className = 'code-copy'; btn.textContent = 'Sao chép';
    btn.setAttribute('aria-label', 'Sao chép đoạn code');
    btn.addEventListener('click', function () {
      var text = pre.innerText.replace(/\n$/, '');
      var ok = function () { btn.textContent = 'Đã chép ✓'; setTimeout(function () { btn.textContent = 'Sao chép'; }, 1800); };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(ok).catch(function () {});
      }
    });
    wrap.appendChild(btn);
  });
})();
