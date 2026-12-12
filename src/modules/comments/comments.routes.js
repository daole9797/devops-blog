'use strict';
/** MODULE COMMENTS — POST /comments (form hoạt động cả khi tắt JS). */
const express = require('express');
const env = require('../../config/env');
const svc = require('./comments.service');
const { commentLimiter } = require('../../middleware/limiters');
const { redirectWithFlash, safeNext } = require('../../lib/flash');
const { qstr } = require('../../lib/text');
const { ipHash } = require('../../lib/visitor');

const router = express.Router();
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

router.post('/comments', commentLimiter, async (req, res) => {
  const b = req.body || {};
  const next = safeNext(b.next, '/');

  // Chống bot: ô bẫy (honeypot) bị điền → giả vờ thành công, không lưu
  if (b.website) return redirectWithFlash(res, next, 'comment_pending', '#comments');
  // Chống bot: gửi nhanh bất thường
  const elapsed = Date.now() - Number(b._ts);
  if (!(elapsed >= 3000 && elapsed < 24 * 3600 * 1000)) return redirectWithFlash(res, next, 'form_too_fast', '#comment-form');

  const postId = parseInt(b.post_id, 10);
  const name = qstr(b.name, 60);
  const email = qstr(b.email, 254);
  const body = qstr(b.body, 2000);
  const valid = postId > 0 && name && body.length >= 2 && (!email || EMAIL_RE.test(email));
  if (!valid || !(await svc.postIsPublished(postId))) {
    return redirectWithFlash(res, next, 'comment_invalid', '#comment-form');
  }

  const manyLinks = (body.match(/https?:\/\//gi) || []).length > 2;
  const approved = env.commentsAutoApprove && !manyLinks;
  await svc.create({ postId, name, email, body, status: approved ? 'approved' : 'pending', ipHash: ipHash(req) });
  redirectWithFlash(res, next, approved ? 'comment_posted' : 'comment_pending', '#comments');
});

module.exports = router;
