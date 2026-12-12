'use strict';
/** MODULE NEWSLETTER — thu thập email người theo dõi. */
const crypto = require('crypto');
const db = require('../../config/db');

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const isEmail = (s) => typeof s === 'string' && s.length <= 254 && EMAIL_RE.test(s);

async function subscribe(email) {
  await db.query(
    `INSERT INTO subscribers (email, token) VALUES ($1, $2)
     ON CONFLICT (email) DO UPDATE SET status = 'active', unsubscribed_at = NULL`,
    [email.toLowerCase(), crypto.randomBytes(24).toString('hex')]);
}

async function findByToken(token) {
  if (!/^[a-f0-9]{48}$/.test(token || '')) return null;
  const { rows } = await db.query('SELECT id, email, status FROM subscribers WHERE token = $1', [token]);
  return rows[0] || null;
}

const unsubscribe = (token) =>
  db.query(`UPDATE subscribers SET status = 'unsubscribed', unsubscribed_at = now() WHERE token = $1`, [token]);

async function adminList() {
  const { rows } = await db.query(
    'SELECT id, email, status, created_at, unsubscribed_at FROM subscribers ORDER BY created_at DESC LIMIT 1000');
  return rows;
}
const remove = (id) => db.query('DELETE FROM subscribers WHERE id = $1', [id]);
const countActive = async () => (await db.query(`SELECT count(*) AS n FROM subscribers WHERE status = 'active'`)).rows[0].n;

module.exports = { isEmail, subscribe, findByToken, unsubscribe, adminList, remove, countActive };
