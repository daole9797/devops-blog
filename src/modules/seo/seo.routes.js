'use strict';
/** MODULE SEO — /robots.txt, /sitemap.xml, /rss.xml */
const express = require('express');
const env = require('../../config/env');
const posts = require('../posts/posts.service');
const { escapeHtml } = require('../../lib/text');

const router = express.Router();
const x = escapeHtml;
const day = (d) => (d ? new Date(d).toISOString().slice(0, 10) : undefined);

router.get('/robots.txt', (req, res) => {
  res.type('text/plain').send(
    ['User-agent: *', 'Disallow: /admin', 'Disallow: /api/', 'Disallow: /search', '', `Sitemap: ${env.site.url}/sitemap.xml`, ''].join('\n'));
});

router.get('/sitemap.xml', async (req, res) => {
  const { posts: ps, pages, tags } = await posts.sitemapEntries();
  const u = (loc, lastmod) => `<url><loc>${x(env.site.url + loc)}</loc>${lastmod ? `<lastmod>${day(lastmod)}</lastmod>` : ''}</url>`;
  const urls = [u('/'), u('/blog'), u('/contact')]
    .concat(pages.map((p) => u(p.slug === 'about' ? '/about' : `/p/${p.slug}`, p.lastmod)))
    .concat(ps.map((p) => u(`/blog/${p.slug}`, p.lastmod)))
    .concat(tags.map((t) => u(`/tag/${t.slug}`)));
  res.type('application/xml').send(
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>`);
});

router.get('/rss.xml', async (req, res) => {
  const { posts: latest } = await posts.listPublished({ page: 1, perPage: 20 });
  const items = latest.map((p) => {
    const link = `${env.site.url}/blog/${p.slug}`;
    return `<item><title>${x(p.title)}</title><link>${x(link)}</link><guid isPermaLink="true">${x(link)}</guid>` +
      `<pubDate>${new Date(p.published_at).toUTCString()}</pubDate><description>${x(p.excerpt)}</description></item>`;
  });
  res.type('application/rss+xml').send(
    `<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0"><channel><title>${x(env.site.name)}</title>` +
    `<link>${x(env.site.url)}</link><description>${x(env.site.description)}</description><language>vi</language>\n${items.join('\n')}\n</channel></rss>`);
});

module.exports = router;
