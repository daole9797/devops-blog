'use strict';
/**
 * Tạo hoặc đặt lại mật khẩu tài khoản admin.
 *   npm run create-admin                       (dùng ADMIN_USERNAME / ADMIN_PASSWORD trong .env)
 *   npm run create-admin -- <user> <password>  (truyền trực tiếp)
 */
const bcrypt = require('bcryptjs');
const env = require('../src/config/env');
const { pool } = require('../src/config/db');

async function main() {
  const username = process.argv[2] || env.admin.username;
  const password = process.argv[3] || env.admin.password;
  if (!username || !password) {
    throw new Error('Thiếu tài khoản/mật khẩu: đặt ADMIN_USERNAME + ADMIN_PASSWORD trong .env hoặc truyền qua tham số.');
  }
  if (!/^[A-Za-z0-9_.-]{3,50}$/.test(username)) throw new Error('Username 3-50 ký tự: chữ, số, _ . -');
  if (password.length < 10) throw new Error('Mật khẩu tối thiểu 10 ký tự.');

  const hash = await bcrypt.hash(password, 12);
  await pool.query(
    `INSERT INTO admins (username, password_hash) VALUES ($1, $2)
     ON CONFLICT (username) DO UPDATE SET password_hash = EXCLUDED.password_hash`,
    [username, hash]
  );
  console.log(`[admin] đã tạo/cập nhật tài khoản: ${username}`);
}

main()
  .catch((err) => {
    console.error('[admin] LỖI:', err.message);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
