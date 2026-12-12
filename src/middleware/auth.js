'use strict';

/** Chặn truy cập nếu chưa đăng nhập admin. */
function requireAdmin(req, res, next) {
  if (req.session && req.session.adminId) return next();
  if (req.accepts(['html', 'json']) === 'json' || req.get('x-csrf-token')) {
    return res.status(401).json({ error: 'Cần đăng nhập.' });
  }
  const nextUrl = encodeURIComponent(req.originalUrl);
  res.redirect(`/admin/login?next=${nextUrl}`);
}

module.exports = { requireAdmin };
