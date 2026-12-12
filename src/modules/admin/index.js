'use strict';
/**
 * MODULE ADMIN — ghép các router quản trị của từng tính năng dưới /admin.
 * Mọi route (trừ /login) đều yêu cầu đăng nhập.
 */
const express = require('express');
const db = require('../../config/db');
const { requireAdmin } = require('../../middleware/auth');
const authRoutes = require('../auth/auth.routes');
const postsAdmin = require('../posts/posts.admin.routes');
const commentsAdmin = require('../comments/comments.admin.routes');
const newsletterAdmin = require('../newsletter/newsletter.admin.routes');
const contactAdmin = require('../contact/contact.admin.routes');
const analyticsAdmin = require('../analytics/analytics.admin.routes');
const mediaAdmin = require('../media/media.admin.routes');
const analytics = require('../analytics/analytics.service');
const comments = require('../comments/comments.service');
const newsletter = require('../newsletter/newsletter.service');
const contact = require('../contact/contact.service');

const router = express.Router();

router.use((req, res, next) => {
  res.set({ 'X-Robots-Tag': 'noindex, nofollow', 'Cache-Control': 'no-store' });
  next();
});

router.use(authRoutes); // /admin/login, /admin/logout
router.use(requireAdmin);

router.get('/', async (req, res) => {
  const [counts, views, pending, unread, subs, recentComments, topPosts] = await Promise.all([
    db.query(`SELECT count(*) FILTER (WHERE type='post' AND status='published') AS published,
                     count(*) FILTER (WHERE type='post' AND status='draft') AS drafts FROM posts`),
    analytics.todayAndWeek(),
    comments.countPending(),
    contact.countUnread(),
    newsletter.countActive(),
    comments.adminList('pending').then((r) => r.slice(0, 5)),
    analytics.report(7).then((r) => r.topPages.slice(0, 5)),
  ]);
  res.render('admin/dashboard', {
    meta: { title: 'Tổng quan' }, section: 'dashboard',
    stats: { ...counts.rows[0], views, pending, unread, subs }, recentComments, topPosts,
  });
});

router.use('/posts', postsAdmin.makeRouter('post'));
router.use('/pages', postsAdmin.makeRouter('page'));
router.use('/preview', postsAdmin.previewRouter);
router.use('/comments', commentsAdmin);
router.use('/subscribers', newsletterAdmin);
router.use('/messages', contactAdmin);
router.use('/analytics', analyticsAdmin);
router.use('/media', mediaAdmin);

module.exports = router;
