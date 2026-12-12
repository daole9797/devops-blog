'use strict';
/**
 * MODULE POSTS — quản trị bài viết & trang tĩnh.
 *   makeRouter('post') gắn tại /admin/posts ,  makeRouter('page') gắn tại /admin/pages
 *   previewRouter gắn tại /admin/preview (xem trước Markdown ngay trong trình soạn thảo)
 */
const express = require('express');
const posts = require('./posts.service');
const { renderMarkdown } = require('../../lib/markdown');
const { UserError } = require('../../lib/errors');
const { redirectWithFlash } = require('../../lib/flash');
const { qstr } = require('../../lib/text');

const blank = (type) => ({
  id: null, type, title: '', slug: '', excerpt: '', content_md: '', cover_image: '', status: 'draft', tag_list: '',
});

function makeRouter(type) {
  const router = express.Router();
  const base = type === 'page' ? '/admin/pages' : '/admin/posts';
  const section = type === 'page' ? 'pages' : 'posts';
  const label = type === 'page' ? 'Trang' : 'Bài viết';

  router.get('/', async (req, res) => {
    const q = qstr(req.query.q, 80);
    res.render('admin/posts', {
      meta: { title: type === 'page' ? 'Trang tĩnh' : 'Bài viết' }, section, type, base, label, q,
      items: await posts.adminList({ type, q }),
    });
  });

  const editor = (res, post, error, status = 200) =>
    res.status(status).render('admin/editor', {
      meta: { title: post.id ? `Sửa: ${post.title}` : `${label} mới`, js: ['admin-editor.js'], robots: 'noindex' },
      section, type, base, label, post, error,
    });

  router.get('/new', (req, res) => editor(res, blank(type)));

  router.get('/:id/edit', async (req, res, next) => {
    const post = await posts.getForEdit(parseInt(req.params.id, 10));
    if (!post || post.type !== type) return next();
    editor(res, post);
  });

  async function save(req, res, id) {
    const b = req.body || {};
    const input = { id, type, title: b.title, slug: b.slug, excerpt: b.excerpt, contentMd: b.content_md,
      coverImage: b.cover_image, status: b.status, tags: b.tags };
    try {
      const savedId = await posts.save(input);
      redirectWithFlash(res, `${base}/${savedId}/edit`, 'saved');
    } catch (err) {
      if (!(err instanceof UserError)) throw err;
      editor(res, { ...blank(type), id, title: input.title, slug: input.slug, excerpt: input.excerpt,
        content_md: input.contentMd, cover_image: input.coverImage, status: input.status, tag_list: input.tags }, err.message, 400);
    }
  }

  router.post('/', (req, res) => save(req, res, null));
  router.post('/:id', (req, res) => save(req, res, parseInt(req.params.id, 10)));

  router.post('/:id/delete', async (req, res) => {
    await posts.remove(parseInt(req.params.id, 10));
    redirectWithFlash(res, base, 'deleted');
  });

  return router;
}

const previewRouter = express.Router();
previewRouter.post('/', (req, res) => {
  const md = typeof req.body.md === 'string' ? req.body.md.slice(0, 1_000_000) : '';
  const r = renderMarkdown(md);
  res.json({ html: r.html, readingMinutes: r.readingMinutes, wordCount: r.wordCount });
});

module.exports = { makeRouter, previewRouter };
