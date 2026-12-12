'use strict';
const express = require('express');
const svc = require('./search.service');
const { qstr } = require('../../lib/text');

const router = express.Router();

router.get('/search-index.json', async (req, res) => {
  const { json, etag } = await svc.getIndex();
  res.set({ 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'public, max-age=300', ETag: `"${etag}"` });
  if (req.get('if-none-match') === `"${etag}"`) return res.status(304).end();
  res.send(json);
});

router.get('/search', async (req, res) => {
  const q = qstr(req.query.q, 100);
  const results = q ? await svc.search(q) : [];
  res.render('search', { meta: { title: q ? `Tìm: ${q}` : 'Tìm kiếm', robots: 'noindex,follow' }, q, results });
});

module.exports = router;
