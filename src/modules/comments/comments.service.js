'use strict';
/** MODULE COMMENTS — bình luận tự host, có kiểm duyệt. */
const db = require('../../config/db');

async function listApproved(postId) {
  const { rows } = await db.query(
    `SELECT id, author_name, body, created_at FROM comments
     WHERE post_id = $1 AND status = 'approved' ORDER BY created_at ASC LIMIT 300`, [postId]);
  return rows;
}

async function postIsPublished(postId) {
  const { rowCount } = await db.query(
    `SELECT 1 FROM posts WHERE id = $1 AND type = 'post' AND status = 'published'`, [postId]);
  return rowCount > 0;
}

async function create({ postId, name, email, body, status, ipHash }) {
  await db.query(
    `INSERT INTO comments (post_id, author_name, author_email, body, status, ip_hash)
     VALUES ($1, $2, $3, $4, $5, $6)`, [postId, name, email || null, body, status, ipHash]);
}

async function adminList(status) {
  const where = status === 'approved' || status === 'pending' ? 'WHERE c.status = $1' : '';
  const params = where ? [status] : [];
  const { rows } = await db.query(
    `SELECT c.id, c.author_name, c.author_email, c.body, c.status, c.created_at, p.title AS post_title, p.slug AS post_slug
     FROM comments c JOIN posts p ON p.id = c.post_id ${where} ORDER BY c.created_at DESC LIMIT 200`, params);
  return rows;
}

const approve = (id) => db.query(`UPDATE comments SET status = 'approved' WHERE id = $1`, [id]);
const remove = (id) => db.query('DELETE FROM comments WHERE id = $1', [id]);
const countPending = async () => (await db.query(`SELECT count(*) AS n FROM comments WHERE status = 'pending'`)).rows[0].n;

module.exports = { listApproved, postIsPublished, create, adminList, approve, remove, countPending };
