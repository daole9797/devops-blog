'use strict';
/** MODULE NEWSLETTER — quản trị: /admin/subscribers (+ xuất CSV) */
const express = require('express');
const svc = require('./newsletter.service');
const { redirectWithFlash } = require('../../lib/flash');

const router = express.Router();

router.get('/', async (req, res) => {
  const items = await svc.adminList();
  res.render('admin/subscribers', {
    meta: { title: 'Người theo dõi' },
    section: 'subscribers',
    items,
    activeCount: items.filter((s) => s.status === 'active').length,
  });
});

// Chống "CSV injection": ô bắt đầu bằng = + - @ sẽ bị thêm dấu ' phía trước
const csvCell = (v) => {
  let s = String(v ?? '');
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
};

router.get('/export.csv', async (req, res) => {
  const items = await svc.adminList();
  const lines = ['email,status,created_at'].concat(
    items.map((s) => [s.email, s.status, new Date(s.created_at).toISOString()].map(csvCell).join(',')));
  res.set({
    'Content-Type': 'text/csv; charset=utf-8',
    'Content-Disposition': 'attachment; filename="subscribers.csv"',
  });
  res.send('﻿' + lines.join('\r\n'));
});

router.post('/:id/delete', async (req, res) => {
  await svc.remove(parseInt(req.params.id, 10));
  redirectWithFlash(res, '/admin/subscribers', 'deleted');
});

module.exports = router;
