'use strict';
/** MODULE CONTACT — GET/POST /contact */
const express = require('express');
const svc = require('./contact.service');
const { contactLimiter } = require('../../middleware/limiters');
const { redirectWithFlash } = require('../../lib/flash');
const { qstr } = require('../../lib/text');
const { ipHash } = require('../../lib/visitor');

const router = express.Router();
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

router.get('/contact', (req, res) => {
  res.render('contact', {
    meta: { title: 'Liên hệ', description: 'Gửi tin nhắn trực tiếp cho mình.', css: [] },
    formTs: Date.now(),
  });
});

router.post('/contact', contactLimiter, async (req, res) => {
  const b = req.body || {};
  if (b.website) return redirectWithFlash(res, '/contact', 'contact_ok'); // honeypot
  const elapsed = Date.now() - Number(b._ts);
  if (!(elapsed >= 3000 && elapsed < 24 * 3600 * 1000)) return redirectWithFlash(res, '/contact', 'form_too_fast');

  const name = qstr(b.name, 80);
  const email = qstr(b.email, 254);
  const subject = qstr(b.subject, 150);
  const message = qstr(b.message, 3000);
  if (!name || !EMAIL_RE.test(email) || message.length < 5) return redirectWithFlash(res, '/contact', 'contact_invalid');

  await svc.create({ name, email, subject, message, ipHash: ipHash(req) });
  redirectWithFlash(res, '/contact', 'contact_ok');
});

module.exports = router;
