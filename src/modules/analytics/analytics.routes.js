'use strict';
/** MODULE ANALYTICS — nhận beacon từ public/js/analytics.js (miễn CSRF, có rate limit). */
const express = require('express');
const env = require('../../config/env');
const svc = require('./analytics.service');
const { analyticsLimiter } = require('../../middleware/limiters');
const { visitorHash } = require('../../lib/visitor');
const { qstr } = require('../../lib/text');

const router = express.Router();

function allowed(req) {
  const ua = req.get('user-agent') || '';
  return env.analyticsEnabled && !(req.session && req.session.adminId) && !svc.isBot(ua) && req.get('dnt') !== '1';
}

function cleanPath(p) {
  let path = qstr(p, 200);
  if (!/^\/[A-Za-z0-9\-_/.%]*$/.test(path) || path.startsWith('/admin') || path.startsWith('/api')) return null;
  if (path.length > 1) path = path.replace(/\/+$/, '');
  return path || '/';
}

router.post('/api/analytics/pageview', analyticsLimiter, async (req, res) => {
  try {
    const path = cleanPath(req.body && req.body.path);
    if (allowed(req) && path) {
      await svc.recordPageView({
        path,
        ref: qstr(req.body.ref, 300),
        ua: req.get('user-agent') || '',
        visitor: visitorHash(req),
      });
    }
  } catch (err) {
    console.error('[analytics] pageview:', err.message);
  }
  res.sendStatus(204);
});

router.post('/api/analytics/event', analyticsLimiter, async (req, res) => {
  try {
    const b = req.body || {};
    const path = cleanPath(b.path);
    if (allowed(req) && path) {
      await svc.recordEvent({
        name: qstr(b.name, 30),
        label: qstr(b.label, 100),
        value: Number.isInteger(b.value) ? b.value : null,
        path,
        visitor: visitorHash(req),
      });
    }
  } catch (err) {
    console.error('[analytics] event:', err.message);
  }
  res.sendStatus(204);
});

module.exports = router;
