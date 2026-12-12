'use strict';
/** MODULE COMMENTS — quản trị: /admin/comments */
const express = require('express');
const svc = require('./comments.service');
const { redirectWithFlash } = require('../../lib/flash');
const { qstr } = require('../../lib/text');

const router = express.Router();

router.get('/', async (req, res) => {
  const status = ['pending', 'approved'].includes(req.query.status) ? req.query.status : 'all';
  res.render('admin/comments', { meta: { title: 'Bình luận' }, section: 'comments', status, items: await svc.adminList(status) });
});

router.post('/:id/approve', async (req, res) => {
  await svc.approve(parseInt(req.params.id, 10));
  redirectWithFlash(res, `/admin/comments?status=${qstr(req.body.back, 10) === 'pending' ? 'pending' : 'all'}`, 'approved');
});

router.post('/:id/delete', async (req, res) => {
  await svc.remove(parseInt(req.params.id, 10));
  redirectWithFlash(res, `/admin/comments?status=${qstr(req.body.back, 10) === 'pending' ? 'pending' : 'all'}`, 'deleted');
});

module.exports = router;
