'use strict';
const path = require('path');
const express = require('express');
const helmet = require('helmet');
const compression = require('compression');
const session = require('express-session');
const PgSession = require('connect-pg-simple')(session);

const env = require('./config/env');
const { pool } = require('./config/db');
const locals = require('./middleware/locals');
const csrf = require('./middleware/csrf');

const app = express();
app.set('trust proxy', env.trustProxy);
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.disable('x-powered-by');

// /health đặt TRƯỚC mọi middleware khác: nhẹ, không tạo session/cookie, không bị rate limit
app.use(require('./modules/health/health.routes'));

// Bảo mật header (CSP chặt: chỉ cho phép tài nguyên cùng origin + thumbnail/iframe YouTube)
const https = env.cookieSecure;
app.use(
  helmet({
    contentSecurityPolicy: {
      useDefaults: false,
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'"],
        imgSrc: ["'self'", 'data:', 'https://i.ytimg.com'],
        frameSrc: ['https://www.youtube-nocookie.com'],
        connectSrc: ["'self'"],
        fontSrc: ["'self'"],
        objectSrc: ["'none'"],
        baseUri: ["'self'"],
        formAction: ["'self'"],
        frameAncestors: ["'self'"],
        ...(https ? { upgradeInsecureRequests: [] } : {}),
      },
    },
    strictTransportSecurity: https ? undefined : false,
    crossOriginEmbedderPolicy: false,
    crossOriginResourcePolicy: { policy: 'cross-origin' },
    referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
  })
);
app.use(compression());

// Static: ảnh upload có tên duy nhất → cache 1 năm; css/js có ?v=<mtime> → cache 30 ngày
app.use('/uploads', express.static(env.uploadDir, { maxAge: '365d', immutable: true, index: false, dotfiles: 'ignore' }));
app.use(express.static(path.join(env.ROOT, 'public'), { maxAge: '30d', index: false, dotfiles: 'ignore' }));

app.use(express.urlencoded({ extended: false, limit: '1mb' }));
app.use(express.json({ limit: '1mb' }));

// Session chỉ được tạo khi admin đăng nhập (saveUninitialized=false) → khách thường không tốn DB
app.use(
  session({
    store: new PgSession({ pool, tableName: 'session', pruneSessionInterval: 900 }),
    name: 'blog.sid',
    secret: env.sessionSecret,
    resave: false,
    saveUninitialized: false,
    cookie: { httpOnly: true, sameSite: 'lax', secure: env.cookieSecure, maxAge: 7 * 24 * 3600 * 1000 },
  })
);

app.use(locals);
app.use(csrf);

// ---- Các module tính năng (mỗi module độc lập, xem src/modules/*) ----
app.use(require('./modules/seo/seo.routes'));
app.use(require('./modules/analytics/analytics.routes'));
app.use(require('./modules/search/search.routes'));
app.use(require('./modules/newsletter/newsletter.routes'));
app.use(require('./modules/contact/contact.routes'));
app.use(require('./modules/comments/comments.routes'));
app.use(require('./modules/posts/posts.routes'));
app.use('/admin', require('./modules/admin'));

// ---- 404 & xử lý lỗi ----
app.use((req, res) => {
  res.status(404).render('error', { meta: { title: 'Không tìm thấy', robots: 'noindex' }, status: 404, message: 'Không tìm thấy trang bạn cần.' });
});

// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  if (res.headersSent) return next(err);
  const status = Number.isInteger(err.status) && err.status >= 400 && err.status < 600 ? err.status : 500;
  if (status >= 500) console.error(`[error] ${req.method} ${req.originalUrl}:`, err);
  const message = status >= 500 ? 'Máy chủ gặp sự cố. Vui lòng thử lại sau.' : 'Yêu cầu không hợp lệ.';
  if (req.accepts(['html', 'json']) === 'json') return res.status(status).json({ error: message });
  res.status(status).render('error', {
    meta: { title: 'Có lỗi xảy ra', robots: 'noindex' },
    status,
    message,
    detail: env.isProd ? null : err.stack || String(err),
  });
});

module.exports = app;
