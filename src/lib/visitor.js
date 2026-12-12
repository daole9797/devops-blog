'use strict';
/** Băm ẩn danh: không lưu IP thô. */
const crypto = require('crypto');
const env = require('../config/env');

const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');

/** Khách duy nhất theo NGÀY (muối đổi mỗi ngày → không thể theo dõi chéo ngày). */
function visitorHash(req) {
  const day = new Date().toISOString().slice(0, 10);
  return sha(`${req.ip}|${req.get('user-agent') || ''}|${day}|${env.sessionSecret}`).slice(0, 32);
}

/** Băm IP ổn định — dùng để chống spam bình luận/liên hệ. */
function ipHash(req) {
  return sha(`${req.ip}|${env.sessionSecret}`).slice(0, 32);
}

module.exports = { visitorHash, ipHash };
