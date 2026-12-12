/* progress.js — thanh tiến trình đọc + "còn ~N phút" + đánh dấu mục hiện tại trong mục lục */
(function () {
  var bar = document.querySelector('#read-progress .progress-bar');
  var wrap = document.getElementById('read-progress');
  var body = document.getElementById('article-body');
  if (!bar || !body) return;

  var total = parseInt((document.getElementById('reading-time') || {}).textContent, 10) || 1;
  var left = document.getElementById('time-left');
  var tocLinks = [].slice.call(document.querySelectorAll('.toc-box a'));
  var heads = tocLinks.map(function (a) { return document.getElementById(decodeURIComponent(a.hash.slice(1))); });
  var ticking = false;

  function update() {
    ticking = false;
    var top = body.getBoundingClientRect().top + window.scrollY;
    var height = body.offsetHeight;
    var end = top + height - window.innerHeight * 0.6;
    var p = end > top ? (window.scrollY - top) / (end - top) : 1;
    p = Math.min(1, Math.max(0, p));

    bar.style.transform = 'scaleX(' + p + ')';
    wrap.setAttribute('aria-valuenow', String(Math.round(p * 100)));

    if (left) {
      var remain = Math.ceil(total * (1 - p));
      if (p > 0.03 && p < 0.97 && total > 1) { left.hidden = false; left.textContent = '· còn ~' + Math.max(1, remain) + ' phút'; }
      else if (p >= 0.97) { left.hidden = false; left.textContent = '· đã đọc xong 🎉'; }
      else { left.hidden = true; }
    }

    if (tocLinks.length) {
      var cur = -1, line = window.scrollY + 120;
      for (var i = 0; i < heads.length; i++) { if (heads[i] && heads[i].getBoundingClientRect().top + window.scrollY <= line) cur = i; }
      tocLinks.forEach(function (a, i) { a.classList.toggle('is-current', i === cur); });
    }
  }

  window.addEventListener('scroll', function () { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
  window.addEventListener('resize', update);
  update();
})();
