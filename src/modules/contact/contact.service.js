'use strict';
/** MODULE CONTACT — hộp thư liên hệ / nhắn tin trực tiếp. */
const db = require('../../config/db');

async function create({ name, email, subject, message, ipHash }) {
  await db.query(
    `INSERT INTO contact_messages (name, email, subject, message, ip_hash) VALUES ($1, $2, $3, $4, $5)`,
    [name, email, subject, message, ipHash]);
}

async function adminList() {
  const { rows } = await db.query(
    `SELECT id, name, email, subject, left(message, 140) AS preview, is_read, created_at
     FROM contact_messages ORDER BY created_at DESC LIMIT 200`);
  return rows;
}

async function getAndMarkRead(id) {
  const { rows } = await db.query(
    'UPDATE contact_messages SET is_read = TRUE WHERE id = $1 RETURNING id, name, email, subject, message, created_at', [id]);
  return rows[0] || null;
}

const remove = (id) => db.query('DELETE FROM contact_messages WHERE id = $1', [id]);
const countUnread = async () => (await db.query('SELECT count(*) AS n FROM contact_messages WHERE NOT is_read')).rows[0].n;

module.exports = { create, adminList, getAndMarkRead, remove, countUnread };
