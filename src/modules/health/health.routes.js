'use strict';
/**
 * MODULE HEALTH — GET /health
 *   200 {"status":"ok","db":{"status":"up","latency_ms":1.2}}      → kết nối DB bình thường
 *   503 {"status":"error","db":{"status":"down","error":"ECONNREFUSED"}} → không kết nối được DB
 * Dùng cho load balancer / Docker HEALTHCHECK / monitoring. Không cần đăng nhập, không ghi analytics.
 */
const express = require('express');
const env = require('../../config/env');
const { checkConnection } = require('../../config/db');

const router = express.Router();

router.get('/health', async (req, res) => {
  res.set('Cache-Control', 'no-store');
  const base = { uptime_s: Math.round(process.uptime()), time: new Date().toISOString() };
  try {
    const { latencyMs } = await checkConnection();
    res.json({ status: 'ok', db: { status: 'up', latency_ms: Math.round(latencyMs * 10) / 10 }, ...base });
  } catch (err) {
    console.error('[health] DB lỗi:', err.code || '', err.message);
    const db = { status: 'down', error: err.code || 'DB_ERROR' };
    if (!env.isProd) db.detail = err.message; // chi tiết chỉ hiện ngoài production
    res.status(503).json({ status: 'error', db, ...base });
  }
});

module.exports = router;
