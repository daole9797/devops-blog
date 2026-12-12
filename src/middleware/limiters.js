'use strict';
/** Giới hạn tần suất (in-memory, đủ cho 1 instance web). */
const { rateLimit } = require('express-rate-limit');

function limiter({ windowMs, limit, message = 'Bạn thao tác quá nhanh, vui lòng thử lại sau ít phút.' }) {
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (req, res) => {
      if (req.accepts(['html', 'json']) === 'json') return res.status(429).json({ error: message });
      res.status(429).render('error', { meta: { title: 'Quá nhiều yêu cầu' }, status: 429, message });
    },
  });
}

const MIN = 60 * 1000;
module.exports = {
  limiter,
  loginLimiter: limiter({ windowMs: 15 * MIN, limit: 10, message: 'Đăng nhập sai quá nhiều lần. Thử lại sau 15 phút.' }),
  commentLimiter: limiter({ windowMs: 10 * MIN, limit: 5 }),
  contactLimiter: limiter({ windowMs: 10 * MIN, limit: 3 }),
  newsletterLimiter: limiter({ windowMs: 10 * MIN, limit: 5 }),
  analyticsLimiter: rateLimit({ windowMs: MIN, limit: 120, standardHeaders: false, legacyHeaders: false, handler: (req, res) => res.sendStatus(429) }),
};
