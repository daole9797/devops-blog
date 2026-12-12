'use strict';
/**
 * Kết nối PostgreSQL — toàn bộ thông số lấy từ .env qua config/env.js
 */
const { Pool, types } = require('pg');
const env = require('./env');

// int8 (bigint / count(*)) → Number thay vì string
types.setTypeParser(20, (v) => parseInt(v, 10));

const pool = new Pool({
  host: env.db.host,
  port: env.db.port,
  database: env.db.database,
  user: env.db.user,
  password: env.db.password,
  ssl: env.db.ssl ? { rejectUnauthorized: env.db.sslRejectUnauthorized } : false,
  max: env.db.max,
  connectionTimeoutMillis: 5000,
  idleTimeoutMillis: 30000,
});

pool.on('error', (err) => console.error('[db] lỗi kết nối nhàn rỗi:', err.message));

const query = (text, params) => pool.query(text, params);

/** Chạy nhiều câu lệnh trong 1 transaction. fn nhận client. */
async function tx(fn) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

/** Dùng cho GET /health: SELECT 1 có timeout. */
async function checkConnection(timeoutMs = 3000) {
  const started = process.hrtime.bigint();
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(Object.assign(new Error('DB check timeout'), { code: 'DB_TIMEOUT' })), timeoutMs);
  });
  try {
    await Promise.race([pool.query('SELECT 1'), timeout]);
    return { latencyMs: Number(process.hrtime.bigint() - started) / 1e6 };
  } finally {
    clearTimeout(timer);
  }
}

module.exports = { pool, query, tx, checkConnection };
