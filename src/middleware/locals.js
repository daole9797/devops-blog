'use strict';
/** Biến & helper dùng chung trong mọi view EJS. */
const fs = require('fs');
const path = require('path');
const env = require('../config/env');
const { icon } = require('../lib/icons');
const { responsiveImg } = require('../lib/images');
const { resolveFlash } = require('../lib/flash');

const PUBLIC_DIR = path.join(env.ROOT, 'public');
const assetCache = new Map();

/** /css/base.css → /css/base.css?v=<mtime>  (cache vĩnh viễn ở trình duyệt, tự đổi khi file đổi) */
function asset(p) {
  if (env.isProd && assetCache.has(p)) return assetCache.get(p);
  let v = '0';
  try {
    v = Math.floor(fs.statSync(path.join(PUBLIC_DIR, p)).mtimeMs / 1000).toString(36);
  } catch (_) {
    /* thiếu file → vẫn trả URL */
  }
  const url = `${p}?v=${v}`;
  if (env.isProd) assetCache.set(p, url);
  return url;
}

const dateFmt = new Intl.DateTimeFormat('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: env.tz });
const dateTimeFmt = new Intl.DateTimeFormat('vi-VN', {
  day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: env.tz,
});
const fmtDate = (d) => (d ? dateFmt.format(new Date(d)) : '');
const fmtDateTime = (d) => (d ? dateTimeFmt.format(new Date(d)) : '');
const isoDate = (d) => (d ? new Date(d).toISOString() : '');

const NAV = [
  { href: '/', label: 'Trang chủ', match: (p) => p === '/' },
  { href: '/blog', label: 'Blog', match: (p) => p.startsWith('/blog') || p.startsWith('/tag/') },
  { href: '/about', label: 'Giới thiệu', match: (p) => p === '/about' },
  { href: '/contact', label: 'Liên hệ', match: (p) => p === '/contact' },
];

module.exports = function locals(req, res, next) {
  const isAdmin = !!(req.session && req.session.adminId);
  Object.assign(res.locals, {
    site: env.site,
    nav: NAV,
    currentPath: req.path,
    isAdmin,
    analyticsOn: env.analyticsEnabled && !isAdmin,
    flash: resolveFlash(req.query.msg),
    asset,
    icon,
    responsiveImg,
    fmtDate,
    fmtDateTime,
    isoDate,
    year: new Date().getFullYear(),
  });
  next();
};
