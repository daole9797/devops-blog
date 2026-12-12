'use strict';
const fs = require('fs');
const env = require('./config/env');
const { pool, checkConnection } = require('./config/db');
const app = require('./app');

fs.mkdirSync(env.uploadDir, { recursive: true });

const server = app.listen(env.port, env.host, async () => {
  console.log(`[server] ${env.site.name} chạy tại http://${env.host}:${env.port} (${env.nodeEnv})`);
  console.log(`[server] DB: ${env.db.user}@${env.db.host}:${env.db.port}/${env.db.database}`);
  try {
    const { latencyMs } = await checkConnection();
    console.log(`[server] kết nối DB OK (${latencyMs.toFixed(1)} ms)`);
  } catch (err) {
    // Không thoát: để /health trả 503 và tự phục hồi khi DB sống lại
    console.error(`[server] CẢNH BÁO: chưa kết nối được DB (${err.code || err.message})`);
  }
});

function shutdown(signal) {
  console.log(`[server] nhận ${signal}, đang tắt…`);
  server.close(() => pool.end().finally(() => process.exit(0)));
  setTimeout(() => process.exit(1), 10000).unref();
}
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('unhandledRejection', (err) => console.error('[server] unhandledRejection:', err));
