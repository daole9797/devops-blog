'use strict';
/**
 * Đọc TOÀN BỘ cấu hình từ file .env (thư mục gốc dự án).
 * Thiếu biến bắt buộc → báo lỗi rõ ràng rồi thoát (fail fast).
 */
const path = require('path');
const dotenv = require('dotenv');

const ROOT = path.resolve(__dirname, '..', '..');
dotenv.config({ path: path.join(ROOT, '.env'), quiet: true });

const bool = (v, d = false) =>
  v === undefined || v === '' ? d : ['1', 'true', 'yes', 'on'].includes(String(v).toLowerCase());
const int = (v, d) => {
  const n = parseInt(v, 10);
  return Number.isFinite(n) ? n : d;
};
const str = (v, d = '') => (v === undefined || v === '' ? d : String(v));

const REQUIRED = ['DB_HOST', 'DB_NAME', 'DB_USER', 'DB_PASSWORD', 'SESSION_SECRET'];
const missing = REQUIRED.filter((k) => !process.env[k]);
if (missing.length) {
  console.error(`[config] Thiếu biến bắt buộc trong .env: ${missing.join(', ')}`);
  console.error('[config] Hãy copy .env.example thành .env rồi điền giá trị.');
  process.exit(1);
}

const nodeEnv = str(process.env.NODE_ENV, 'development');
const isProd = nodeEnv === 'production';

if (isProd && process.env.SESSION_SECRET.length < 32) {
  console.error('[config] SESSION_SECRET phải dài tối thiểu 32 ký tự ở môi trường production.');
  console.error('[config] Gợi ý: openssl rand -hex 32');
  process.exit(1);
}

const parseTrustProxy = (v) => {
  if (v === undefined || v === '') return 1;
  if (/^\d+$/.test(v)) return parseInt(v, 10);
  if (v === 'true') return true;
  if (v === 'false') return false;
  return v; // ví dụ: loopback, 10.0.0.0/8
};

module.exports = {
  ROOT,
  nodeEnv,
  isProd,
  port: int(process.env.PORT, 3000),
  host: str(process.env.HOST, '0.0.0.0'),
  trustProxy: parseTrustProxy(process.env.TRUST_PROXY),
  cookieSecure: bool(process.env.COOKIE_SECURE, false),
  tz: str(process.env.TZ_NAME, 'Asia/Ho_Chi_Minh'),

  site: {
    url: str(process.env.SITE_URL, `http://localhost:${int(process.env.PORT, 3000)}`).replace(/\/+$/, ''),
    name: str(process.env.SITE_NAME, 'DevOps Notes'),
    tagline: str(process.env.SITE_TAGLINE, 'Ghi chép hành trình DevOps'),
    author: str(process.env.SITE_AUTHOR, 'Tác giả'),
    description: str(
      process.env.SITE_DESCRIPTION,
      'Blog cá nhân chia sẻ kiến thức và kinh nghiệm về DevOps, Linux, Docker, CI/CD.'
    ),
    github: str(process.env.GITHUB_URL),
    linkedin: str(process.env.LINKEDIN_URL),
    email: str(process.env.PUBLIC_EMAIL),
  },

  db: {
    host: process.env.DB_HOST,
    port: int(process.env.DB_PORT, 5432),
    database: process.env.DB_NAME,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    ssl: bool(process.env.DB_SSL, false),
    sslRejectUnauthorized: bool(process.env.DB_SSL_REJECT_UNAUTHORIZED, true),
    max: int(process.env.DB_POOL_MAX, 10),
  },

  sessionSecret: process.env.SESSION_SECRET,
  admin: {
    username: str(process.env.ADMIN_USERNAME),
    password: str(process.env.ADMIN_PASSWORD),
  },

  uploadDir: path.resolve(ROOT, str(process.env.UPLOAD_DIR, 'uploads')),
  maxUploadBytes: int(process.env.MAX_UPLOAD_MB, 8) * 1024 * 1024,
  commentsAutoApprove: bool(process.env.COMMENTS_AUTO_APPROVE, false),
  postsPerPage: int(process.env.POSTS_PER_PAGE, 10),
  analyticsEnabled: bool(process.env.ANALYTICS_ENABLED, true),
};
