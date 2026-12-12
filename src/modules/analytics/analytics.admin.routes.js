'use strict';
/** MODULE ANALYTICS — quản trị: /admin/analytics?days=7|30|90 */
const express = require('express');
const svc = require('./analytics.service');

const router = express.Router();

router.get('/', async (req, res) => {
  const days = [7, 30, 90].includes(parseInt(req.query.days, 10)) ? parseInt(req.query.days, 10) : 30;
  const data = await svc.report(days);
  const maxViews = Math.max(1, ...data.series.map((d) => d.views));
  const scrollTotal = data.scroll.reduce((a, r) => a + r.n, 0);
  res.render('admin/analytics', { meta: { title: 'Thống kê' }, section: 'analytics', data, maxViews, scrollTotal });
});

module.exports = router;
