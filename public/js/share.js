/* share.js — nút chia sẻ: Web Share API (điện thoại), sao chép link, popup cho mạng xã hội, ghi nhận lượt bấm */
(function () {
  var box = document.querySelector('[data-share]');
  if (!box) return;
  var url = box.getAttribute('data-url'), title = box.getAttribute('data-title');

  function track(net) { if (window.blogTrack) window.blogTrack('share', net); }

  var nativeBtn = box.querySelector('[data-net="native"]');
  if (nativeBtn && navigator.share) {
    nativeBtn.hidden = false;
    nativeBtn.addEventListener('click', function () {
      navigator.share({ title: title, url: url }).then(function () { track('native'); }).catch(function () {});
    });
  }

  var copyBtn = box.querySelector('[data-net="copy"]');
  if (copyBtn) {
    var label = copyBtn.querySelector('.copy-label');
    copyBtn.addEventListener('click', function () {
      function done() {
        track('copy');
        copyBtn.classList.add('is-done'); label.textContent = 'Đã sao chép!';
        setTimeout(function () { copyBtn.classList.remove('is-done'); label.textContent = 'Sao chép link'; }, 2000);
      }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(url).then(done).catch(fallback);
      } else { fallback(); }
      function fallback() {
        var t = document.createElement('textarea');
        t.value = url; t.setAttribute('readonly', ''); t.className = 'sr-only';
        document.body.appendChild(t); t.select();
        try { document.execCommand('copy'); done(); } catch (e) {}
        document.body.removeChild(t);
      }
    });
  }

  box.querySelectorAll('a[data-net]').forEach(function (a) {
    a.addEventListener('click', function (e) {
      track(a.getAttribute('data-net'));
      if (window.innerWidth > 700) { // máy tính: mở popup gọn; điện thoại: mở tab mới như link thường
        e.preventDefault();
        window.open(a.href, 'share', 'noopener,noreferrer,width=620,height=520');
      }
    });
  });
})();
