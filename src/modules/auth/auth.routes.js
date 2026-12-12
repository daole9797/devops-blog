'use strict';
/** MODULE AUTH — đăng nhập / đăng xuất admin (session lưu trong PostgreSQL). */
const express = require('express');
const bcrypt = require('bcryptjs');
const db = require('../../config/db');
const { loginLimiter } = require('../../middleware/limiters');
const { redirectWithFlash, safeNext } = require('../../lib/flash');
const { qstr } = require('../../lib/text');

const router = express.Router();
// Băm giả để thời gian phản hồi giống nhau dù username có tồn tại hay không
const DUMMY_HASH = bcrypt.hashSync('khong-phai-mat-khau-that', 12);

router.get('/login', (req, res) => {
  if (req.session && req.session.adminId) return res.redirect('/admin');
  res.render('admin/login', { meta: { title: 'Đăng nhập', robots: 'noindex' }, next: safeNext(req.query.next, '/admin') });
});

router.post('/login', loginLimiter, async (req, res, next) => {
  const username = qstr(req.body.username, 50);
  const password = typeof req.body.password === 'string' ? req.body.password.slice(0, 200) : '';
  const nextUrl = safeNext(req.body.next, '/admin');

  const { rows } = await db.query('SELECT id, password_hash FROM admins WHERE username = $1', [username]);
  const ok = await bcrypt.compare(password, rows[0] ? rows[0].password_hash : DUMMY_HASH);
  if (!rows[0] || !ok) return redirectWithFlash(res, `/admin/login?next=${encodeURIComponent(nextUrl)}`, 'login_failed');

  // Tạo session mới sau khi đăng nhập (chống session fixation)
  req.session.regenerate((err) => {
    if (err) return next(err);
    req.session.adminId = rows[0].id;
    req.session.save((err2) => (err2 ? next(err2) : res.redirect(303, nextUrl)));
  });
});

router.post('/logout', (req, res, next) => {
  req.session.destroy((err) => {
    if (err) return next(err);
    res.clearCookie('blog.sid');
    res.redirect(303, '/');
  });
});

module.exports = router;
