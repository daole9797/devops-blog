'use strict';
/**
 * MODULE POSTS — truy vấn + lưu bài viết/trang tĩnh.
 * Markdown được render & sanitize MỘT LẦN khi lưu, HTML cache trong DB → trang bài viết tải rất nhanh.
 */
const db = require('../../config/db');
const env = require('../../config/env');
const { renderMarkdown } = require('../../lib/markdown');
const { slugify, truncate } = require('../../lib/text');
const { UserError, bus } = require('../../lib/errors');

const TAGS_SQL = `COALESCE((SELECT json_agg(json_build_object('name', t.name, 'slug', t.slug) ORDER BY t.name)
  FROM post_tags pt JOIN tags t ON t.id = pt.tag_id WHERE pt.post_id = p.id), '[]'::json) AS tags`;
const CARD_COLS = 'p.id, p.slug, p.title, p.excerpt, p.cover_image, p.published_at, p.reading_minutes';
const PUBLISHED = `p.type = 'post' AND p.status = 'published'`;

// ---------------- Công khai ----------------

async function listPublished({ page = 1, perPage = env.postsPerPage, tagSlug = null } = {}) {
  const params = [];
  let where = PUBLISHED;
  if (tagSlug) {
    params.push(tagSlug);
    where += ` AND EXISTS (SELECT 1 FROM post_tags pt JOIN tags t ON t.id = pt.tag_id WHERE pt.post_id = p.id AND t.slug = $1)`;
  }
  const total = (await db.query(`SELECT count(*) AS n FROM posts p WHERE ${where}`, params)).rows[0].n;
  const pages = Math.max(1, Math.ceil(total / perPage));
  const current = Math.min(Math.max(1, page), pages);
  const { rows } = await db.query(
    `SELECT ${CARD_COLS}, ${TAGS_SQL} FROM posts p WHERE ${where}
     ORDER BY p.published_at DESC, p.id DESC LIMIT ${Number(perPage)} OFFSET ${(current - 1) * Number(perPage)}`,
    params
  );
  return { posts: rows, total, pages, page: current };
}

const FULL_COLS = `p.id, p.type, p.slug, p.title, p.excerpt, p.cover_image, p.content_html, p.toc,
  p.reading_minutes, p.word_count, p.published_at, p.updated_at`;

async function getPublishedBySlug(slug) {
  const { rows } = await db.query(
    `SELECT ${FULL_COLS}, ${TAGS_SQL} FROM posts p WHERE ${PUBLISHED} AND p.slug = $1`, [slug]);
  return rows[0] || null;
}

async function getPageBySlug(slug) {
  const { rows } = await db.query(
    `SELECT ${FULL_COLS}, ${TAGS_SQL} FROM posts p WHERE p.type = 'page' AND p.status = 'published' AND p.slug = $1`, [slug]);
  return rows[0] || null;
}

async function getRelated(postId, limit = 3) {
  const { rows } = await db.query(
    `SELECT ${CARD_COLS}, ${TAGS_SQL},
       (SELECT count(*) FROM post_tags a JOIN post_tags b ON a.tag_id = b.tag_id
         WHERE a.post_id = p.id AND b.post_id = $1) AS shared
     FROM posts p WHERE ${PUBLISHED} AND p.id <> $1
     ORDER BY shared DESC, p.published_at DESC LIMIT $2`,
    [postId, limit]
  );
  return rows;
}

async function allTags(limit = 50) {
  const { rows } = await db.query(
    `SELECT t.name, t.slug, count(*) AS n FROM tags t
       JOIN post_tags pt ON pt.tag_id = t.id
       JOIN posts p ON p.id = pt.post_id AND ${PUBLISHED}
     GROUP BY t.id ORDER BY n DESC, t.name LIMIT $1`, [limit]);
  return rows;
}

async function getTag(slug) {
  const { rows } = await db.query('SELECT name, slug FROM tags WHERE slug = $1', [slug]);
  return rows[0] || null;
}

async function sitemapEntries() {
  const posts = (await db.query(
    `SELECT slug, COALESCE(updated_at, published_at) AS lastmod FROM posts p WHERE ${PUBLISHED} ORDER BY published_at DESC`)).rows;
  const pages = (await db.query(
    `SELECT slug, updated_at AS lastmod FROM posts WHERE type = 'page' AND status = 'published'`)).rows;
  const tags = (await db.query(
    `SELECT DISTINCT t.slug FROM tags t JOIN post_tags pt ON pt.tag_id = t.id JOIN posts p ON p.id = pt.post_id AND ${PUBLISHED}`)).rows;
  return { posts, pages, tags };
}

// ---------------- Admin ----------------

async function adminList({ type = 'post', q = '' } = {}) {
  const params = [type === 'page' ? 'page' : 'post'];
  let where = 'p.type = $1';
  if (q) {
    params.push(`%${q}%`);
    where += ` AND p.title ILIKE $2`;
  }
  const { rows } = await db.query(
    `SELECT p.id, p.type, p.slug, p.title, p.status, p.published_at, p.updated_at, p.reading_minutes,
       (SELECT count(*) FROM comments c WHERE c.post_id = p.id) AS comment_count
     FROM posts p WHERE ${where} ORDER BY p.updated_at DESC LIMIT 200`, params);
  return rows;
}

async function getForEdit(id) {
  const { rows } = await db.query(
    `SELECT p.*, COALESCE((SELECT string_agg(t.name, ', ' ORDER BY t.name)
       FROM post_tags pt JOIN tags t ON t.id = pt.tag_id WHERE pt.post_id = p.id), '') AS tag_list
     FROM posts p WHERE p.id = $1`, [id]);
  return rows[0] || null;
}

const COVER_RE = /^\/uploads\/[a-f0-9]{16}-\d+x\d+\.webp$/;

function parseTags(raw) {
  const seen = new Map();
  for (const part of String(raw || '').split(',')) {
    const name = part.trim().slice(0, 50);
    const slug = slugify(name, 60);
    if (name && slug && !seen.has(slug)) seen.set(slug, name);
    if (seen.size >= 8) break;
  }
  return [...seen].map(([slug, name]) => ({ slug, name }));
}

async function uniqueSlug(client, type, base, excludeId) {
  let candidate = base;
  for (let n = 2; ; n++) {
    const { rowCount } = await client.query(
      'SELECT 1 FROM posts WHERE type = $1 AND slug = $2 AND id <> $3', [type, candidate, excludeId || 0]);
    if (!rowCount) return candidate;
    candidate = `${base}-${n}`;
  }
}

/** Tạo mới (id = null) hoặc cập nhật bài viết. Trả về id. */
async function save({ id = null, type = 'post', title, slug, excerpt, contentMd, coverImage, status, tags }) {
  title = String(title || '').trim().slice(0, 200);
  if (!title) throw new UserError('Tiêu đề không được để trống.');
  status = status === 'published' ? 'published' : 'draft';
  const cover = COVER_RE.test(coverImage || '') ? coverImage : null;
  const r = renderMarkdown(contentMd || '');
  const summary = String(excerpt || '').trim() ? truncate(excerpt, 300) : truncate(r.text, 160);
  const baseSlug = slugify(slug || title) || 'bai-viet';
  const tagList = parseTags(tags);

  const savedId = await db.tx(async (c) => {
    let postId = id;
    let postType = type === 'page' ? 'page' : 'post';
    if (postId) {
      const cur = await c.query('SELECT type FROM posts WHERE id = $1 FOR UPDATE', [postId]);
      if (!cur.rowCount) throw new UserError('Bài viết không tồn tại.');
      postType = cur.rows[0].type; // không cho đổi loại
    }
    const finalSlug = await uniqueSlug(c, postType, baseSlug, postId);
    const values = [postType, finalSlug, title, summary, contentMd || '', r.html, r.text, JSON.stringify(r.toc),
      cover, status, r.readingMinutes, r.wordCount];

    if (postId) {
      await c.query(
        `UPDATE posts SET slug=$2, title=$3, excerpt=$4, content_md=$5, content_html=$6, content_text=$7, toc=$8,
           cover_image=$9, status=$10::text, reading_minutes=$11, word_count=$12, updated_at=now(),
           published_at = CASE WHEN $10::text = 'published' AND published_at IS NULL THEN now() ELSE published_at END
         WHERE id=$1`,
        [postId, ...values.slice(1)]
      );
    } else {
      const ins = await c.query(
        `INSERT INTO posts (type, slug, title, excerpt, content_md, content_html, content_text, toc,
           cover_image, status, reading_minutes, word_count, published_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10::text,$11,$12, CASE WHEN $10::text = 'published' THEN now() END) RETURNING id`,
        values
      );
      postId = ins.rows[0].id;
    }

    await c.query('DELETE FROM post_tags WHERE post_id = $1', [postId]);
    if (postType === 'post') {
      for (const t of tagList) {
        const tr = await c.query(
          `INSERT INTO tags (name, slug) VALUES ($1, $2) ON CONFLICT (slug) DO UPDATE SET name = tags.name RETURNING id`,
          [t.name, t.slug]);
        await c.query('INSERT INTO post_tags (post_id, tag_id) VALUES ($1, $2) ON CONFLICT DO NOTHING', [postId, tr.rows[0].id]);
      }
    }
    await c.query('DELETE FROM tags WHERE id NOT IN (SELECT tag_id FROM post_tags)');
    return postId;
  });

  bus.emit('posts:changed');
  return savedId;
}

async function remove(id) {
  await db.query('DELETE FROM posts WHERE id = $1', [id]);
  await db.query('DELETE FROM tags WHERE id NOT IN (SELECT tag_id FROM post_tags)');
  bus.emit('posts:changed');
}

module.exports = {
  listPublished, getPublishedBySlug, getPageBySlug, getRelated, allTags, getTag, sitemapEntries,
  adminList, getForEdit, save, remove, parseTags,
};
