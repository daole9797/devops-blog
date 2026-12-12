'use strict';
/** MODULE CONTACT — quản trị: /admin/messages */
const express = require('express');
const svc = require('./contact.service');
const { redirectWithFlash } = require('../../lib/flash');

const router = express.Router();

router.get('/', async (req, res) => {
  res.render('admin/messages', { meta: { title: 'Tin nhắn' }, section: 'messages', items: await svc.adminList() });
});

router.get('/:id', async (req, res, next) => {
  const msg = await svc.getAndMarkRead(parseInt(req.params.id, 10));
  if (!msg) return next();
  res.render('admin/message', { meta: { title: msg.subject || 'Tin nhắn' }, section: 'messages', msg });
});

router.post('/:id/delete', async (req, res) => {
  await svc.remove(parseInt(req.params.id, 10));
  redirectWithFlash(res, '/admin/messages', 'deleted');
});

module.exports = router;
