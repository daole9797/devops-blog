'use strict';
/**
 * CSRF dạng "double-submit cookie" có ký HMAC — không cần session (khách thường không bị tạo session).
 *  - Cookie httpOnly `csrf_token` + token được nhúng vào form (<input name="_csrf">) hoặc <meta name="csrf-token">
 *  - POST/PUT/PATCH/DELETE phải gửi lại token qua body `_csrf` hoặc header `x-csrf-token`
 *  - /api/analytics/* được miễn (beacon, không thay đổi dữ liệu quan trọng)
 */
const crypto = require('crypto');
const env = require('../config/env');

const COOKIE = 'csrf_token';
const UNSAFE = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

const sign = (v) => crypto.createHmac('sha256', env.sessionSecret).update(v).digest('base64url');
const make = () => {
  const r = crypto.randomBytes(18).toString('base64url');
  return `${r}.${sign(r)}`;
};

function isValid(token) {
  if (typeof token !== 'string') return false;
  const [r, s] = token.split('.');
  if (!r || !s) return false;
  const expected = sign(r);
  return s.length === expected.length && crypto.timingSafeEqual(Buffer.from(s), Buffer.from(expected));
}

function readCookie(req, name) {
  const header = req.headers.cookie;
  if (!header) return null;
  for (const part of header.split(';')) {
    const i = part.indexOf('=');
    if (i > 0 && part.slice(0, i).trim() === name) return part.slice(i + 1).trim();
  }
  return null;
}

function same(a, b) {
  return typeof a === 'string' && typeof b === 'string' && a.length === b.length && crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));
}

function csrf(req, res, next) {
  let token = readCookie(req, COOKIE);
  if (!isValid(token)) {
    token = make();
    res.cookie(COOKIE, token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: env.cookieSecure,
      path: '/',
      maxAge: 30 * 24 * 3600 * 1000,
    });
  }
  res.locals.csrfToken = token;

  if (UNSAFE.has(req.method) && !req.path.startsWith('/api/analytics/')) {
    const sent = req.get('x-csrf-token') || (req.body && req.body._csrf);
    if (!same(sent, token)) {
      const msg = 'Phiên làm việc đã hết hạn hoặc yêu cầu không hợp lệ. Hãy tải lại trang rồi thử lại.';
      if (req.accepts(['html', 'json']) === 'json') return res.status(403).json({ error: msg });
      return res.status(403).render('error', { meta: { title: 'Yêu cầu bị từ chối' }, status: 403, message: msg });
    }
  }
  next();
}

module.exports = csrf;
