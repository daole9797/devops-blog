'use strict';
/** MODULE NEWSLETTER — đăng ký / huỷ đăng ký. */
const express = require('express');
const svc = require('./newsletter.service');
const { newsletterLimiter } = require('../../middleware/limiters');
const { redirectWithFlash, safeNext } = require('../../lib/flash');
const { qstr } = require('../../lib/text');

const router = express.Router();

router.post('/newsletter/subscribe', newsletterLimiter, async (req, res) => {
  const b = req.body || {};
  const next = safeNext(b.next, '/');
  if (b.website) return redirectWithFlash(res, next, 'sub_ok'); // honeypot
  const email = qstr(b.email, 254).toLowerCase();
  if (!svc.isEmail(email)) return redirectWithFlash(res, next, 'sub_invalid');
  await svc.subscribe(email);
  redirectWithFlash(res, next, 'sub_ok');
});

// Trang xác nhận (GET không tự huỷ để tránh trình quét link huỷ nhầm)
router.get('/newsletter/unsubscribe', async (req, res) => {
  const token = qstr(req.query.token, 60);
  const sub = await svc.findByToken(token);
  res.render('unsubscribe', { meta: { title: 'Huỷ đăng ký', robots: 'noindex' }, sub, token });
});

router.post('/newsletter/unsubscribe', async (req, res) => {
  const token = qstr(req.body.token, 60);
  if (await svc.findByToken(token)) await svc.unsubscribe(token);
  redirectWithFlash(res, '/', 'unsub_ok');
});

module.exports = router;
