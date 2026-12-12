'use strict';
/** MODULE POSTS — các trang công khai: /, /blog, /blog/:slug, /tag/:slug, /about, /p/:slug */
const express = require('express');
const env = require('../../config/env');
const posts = require('./posts.service');
const comments = require('../comments/comments.service');
const { qstr } = require('../../lib/text');

const router = express.Router();
const pageNum = (v) => Math.max(1, parseInt(qstr(v, 6), 10) || 1);

router.get('/', async (req, res) => {
  const [latest, tags] = await Promise.all([posts.listPublished({ page: 1, perPage: 6 }), posts.allTags(14)]);
  res.render('home', {
    meta: { title: null, description: env.site.description, js: [] },
    posts: latest.posts,
    tags,
  });
});

router.get('/blog', async (req, res) => {
  const page = pageNum(req.query.page);
  const [list, tags] = await Promise.all([posts.listPublished({ page }), posts.allTags()]);
  res.render('blog', {
    meta: {
      title: 'Blog',
      description: `Tất cả bài viết của ${env.site.name}.`,
      canonical: list.page > 1 ? `/blog?page=${list.page}` : '/blog',
    },
    heading: 'Tất cả bài viết',
    activeTag: null,
    basePath: '/blog',
    ...list,
    tags,
  });
});

router.get('/tag/:slug', async (req, res, next) => {
  const tag = await posts.getTag(req.params.slug);
  if (!tag) return next();
  const page = pageNum(req.query.page);
  const [list, tags] = await Promise.all([posts.listPublished({ page, tagSlug: tag.slug }), posts.allTags()]);
  res.render('blog', {
    meta: {
      title: `Chủ đề: ${tag.name}`,
      description: `Các bài viết về ${tag.name} trên ${env.site.name}.`,
      canonical: list.page > 1 ? `/tag/${tag.slug}?page=${list.page}` : `/tag/${tag.slug}`,
    },
    heading: `Chủ đề: ${tag.name}`,
    activeTag: tag.slug,
    basePath: `/tag/${tag.slug}`,
    ...list,
    tags,
  });
});

router.get('/blog/:slug', async (req, res, next) => {
  const post = await posts.getPublishedBySlug(req.params.slug);
  if (!post) return next();
  const [related, commentList] = await Promise.all([posts.getRelated(post.id, 3), comments.listApproved(post.id)]);
  const url = `${env.site.url}/blog/${post.slug}`;
  res.render('post', {
    meta: {
      title: post.title,
      description: post.excerpt,
      image: post.cover_image,
      ogType: 'article',
      css: ['post.css', 'comments.css'],
      js: ['progress.js', 'share.js', 'yt.js', 'code-copy.js'],
      jsonLd: {
        '@context': 'https://schema.org',
        '@type': 'BlogPosting',
        headline: post.title,
        description: post.excerpt,
        datePublished: post.published_at,
        dateModified: post.updated_at,
        author: { '@type': 'Person', name: env.site.author },
        mainEntityOfPage: url,
        image: post.cover_image ? env.site.url + post.cover_image : undefined,
      },
    },
    post,
    related,
    comments: commentList,
    shareUrl: url,
  });
});

async function renderPage(req, res, next, slug) {
  const page = await posts.getPageBySlug(slug);
  if (!page) return next();
  res.render('page', {
    meta: {
      title: page.title,
      description: page.excerpt,
      css: ['post.css'],
      js: ['yt.js', 'code-copy.js'],
      canonical: slug === 'about' ? '/about' : `/p/${slug}`,
    },
    page,
  });
}
router.get('/about', (req, res, next) => renderPage(req, res, next, 'about'));
router.get('/p/:slug', (req, res, next) => renderPage(req, res, next, req.params.slug));

module.exports = router;
