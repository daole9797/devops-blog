'use strict';
/**
 * Chạy các file db/migrations/*.sql theo thứ tự tên, mỗi file 1 transaction.
 * Đã chạy rồi thì bỏ qua (bảng schema_migrations). An toàn khi chạy lại nhiều lần — dùng được trong CI/CD.
 *   npm run migrate
 */
const fs = require('fs');
const path = require('path');
const { pool, tx } = require('../src/config/db');

const DIR = path.join(__dirname, '..', 'db', 'migrations');

async function main() {
  await pool.query(`CREATE TABLE IF NOT EXISTS schema_migrations (
    name TEXT PRIMARY KEY, applied_at TIMESTAMPTZ NOT NULL DEFAULT now())`);
  const done = new Set((await pool.query('SELECT name FROM schema_migrations')).rows.map((r) => r.name));
  const files = fs.readdirSync(DIR).filter((f) => f.endsWith('.sql')).sort();

  let applied = 0;
  for (const file of files) {
    if (done.has(file)) continue;
    const sql = fs.readFileSync(path.join(DIR, file), 'utf8');
    await tx(async (c) => {
      await c.query(sql);
      await c.query('INSERT INTO schema_migrations (name) VALUES ($1)', [file]);
    });
    console.log(`[migrate] đã áp dụng: ${file}`);
    applied++;
  }
  console.log(applied ? `[migrate] xong (${applied} file).` : '[migrate] DB đã ở phiên bản mới nhất.');
}

main()
  .catch((err) => {
    console.error('[migrate] LỖI:', err.message);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
