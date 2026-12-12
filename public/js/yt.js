/* yt.js — YouTube "facade": chỉ tải iframe thật khi người đọc bấm play (trang nhanh hơn, riêng tư hơn).
 * Không có JS thì link vẫn mở video trên YouTube. */
(function () {
  document.addEventListener('click', function (e) {
    var link = e.target.closest('.yt .yt-play');
    if (!link) return;
    var box = link.closest('.yt');
    var id = box && box.getAttribute('data-yt');
    if (!id || !/^[A-Za-z0-9_-]{11}$/.test(id)) return;
    e.preventDefault();
    var f = document.createElement('iframe');
    f.src = 'https://www.youtube-nocookie.com/embed/' + id + '?autoplay=1&rel=0';
    f.title = 'Video YouTube';
    f.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen';
    f.allowFullscreen = true;
    f.referrerPolicy = 'strict-origin-when-cross-origin';
    box.replaceChildren(f);
    f.focus();
  });
})();
