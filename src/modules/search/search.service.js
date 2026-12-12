'use strict';
/**
 * MODULE SEARCH — tìm kiếm tức thì.
 *  - /search-index.json: chỉ mục gọn (tiêu đề, tag, mô tả, đoạn đầu nội dung) → trình duyệt tải 1 lần rồi lọc ngay trên máy (public/js/search.js)
 *  - /search?q=...: trang kết quả phía server (dùng khi tắt JS / SEO) — cùng thuật toán chấm điểm
 * Không phân biệt dấu tiếng Việt ("trien khai" tìm được "triển khai").
 */
const db = require('../../config/db');
const crypto = require('crypto');
const { fold } = require('../../lib/text');
const { bus } = require('../../lib/errors');

const CONTENT_CHARS = 6000; // số ký tự nội dung mỗi bài đưa vào chỉ mục

let cache = null;
bus.on('posts:changed', () => {
  cache = null;
});

async function getIndex() {
  if (cache) return cache;
  const { rows } = await db.query(
    `SELECT p.title, p.slug, p.excerpt, left(p.content_text, ${CONTENT_CHARS}) AS content,
       COALESCE((SELECT json_agg(t.name ORDER BY t.name) FROM post_tags pt JOIN tags t ON t.id = pt.tag_id
                 WHERE pt.post_id = p.id), '[]'::json) AS tags
     FROM posts p WHERE p.type = 'post' AND p.status = 'published' ORDER BY p.published_at DESC`);
  const items = rows.map((r) => ({ t: r.title, u: `/blog/${r.slug}`, g: r.tags, e: r.excerpt, c: r.content }));
  const json = JSON.stringify(items);
  const folded = items.map((i) => ({ t: fold(i.t), g: fold(i.g.join(' ')), e: fold(i.e), c: fold(i.c) }));
  cache = { items, json, folded, etag: crypto.createHash('sha1').update(json).digest('hex') };
  return cache;
}

/** Cùng công thức với public/js/search.js */
async function search(q, limit = 30) {
  const tokens = fold(q).split(/\s+/).filter(Boolean).slice(0, 6);
  if (!tokens.length) return [];
  const { items, folded } = await getIndex();
  const out = [];
  items.forEach((item, i) => {
    const f = folded[i];
    let score = 0;
    for (const tk of tokens) {
      let s = 0;
      if (f.t.includes(tk)) s += f.t.startsWith(tk) ? 15 : 10;
      if (f.g.includes(tk)) s += 6;
      if (f.e.includes(tk)) s += 3;
      if (f.c.includes(tk)) s += 1;
      if (!s) return; // mọi từ khoá đều phải xuất hiện (AND)
      score += s;
    }
    out.push({ item, score });
  });
  return out.sort((a, b) => b.score - a.score).slice(0, limit).map((r) => r.item);
}

module.exports = { getIndex, search };
