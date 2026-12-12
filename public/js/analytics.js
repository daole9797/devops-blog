/* analytics.js — gửi lượt xem + hành vi cơ bản về /api/analytics/*.
 * Không cookie, không fingerprint. Tôn trọng Do-Not-Track. Tắt hẳn khi <html data-analytics="0"> (admin / ANALYTICS_ENABLED=false). */
(function () {
  var enabled = document.documentElement.getAttribute('data-analytics') === '1';
  var dnt = navigator.doNotTrack === '1' || window.doNotTrack === '1';
  if (!enabled || dnt) { window.blogTrack = function () {}; return; }

  var path = location.pathname;

  function send(url, body) {
    var data = JSON.stringify(body);
    try {
      if (navigator.sendBeacon && navigator.sendBeacon(url, new Blob([data], { type: 'application/json' }))) return;
    } catch (e) {}
    try { fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: data, keepalive: true }); } catch (e) {}
  }

  // 1) Lượt xem trang
  send('/api/analytics/pageview', { path: path, ref: document.referrer || '' });

  // 2) Sự kiện tuỳ chọn: window.blogTrack('share', 'facebook')
  window.blogTrack = function (name, label, value) {
    var b = { name: name, label: label || '', path: path };
    if (typeof value === 'number') b.value = Math.round(value);
    send('/api/analytics/event', b);
  };

  // 3) Độ sâu cuộn trên trang bài viết: 25 / 50 / 75 / 100 %
  var body = document.getElementById('article-body');
  if (body) {
    var sent = {}, ticking = false;
    var check = function () {
      ticking = false;
      var r = body.getBoundingClientRect();
      var total = r.height - window.innerHeight * 0.5;
      var done = Math.min(1, Math.max(0, (window.innerHeight * 0.5 - r.top) / Math.max(1, r.height)));
      [25, 50, 75, 100].forEach(function (p) {
        if (!sent[p] && done * 100 >= p - (p === 100 ? 3 : 0) && total > 0) { sent[p] = 1; window.blogTrack('scroll', 'depth', p); }
      });
    };
    window.addEventListener('scroll', function () { if (!ticking) { ticking = true; requestAnimationFrame(check); } }, { passive: true });
  }
})();
