#!/usr/bin/env bash
# Cập nhật phiên bản mới trên SERVER WEB (chạy từ thư mục APP_DIR bằng root/sudo).
# Dùng được thủ công hoặc gọi từ CI/CD sau bước git pull / rsync.
set -euo pipefail
APP_DIR="${APP_DIR:-/opt/devops-blog}"
APP_USER="${APP_USER:-blog}"
PORT="$(grep -E '^PORT=' "$APP_DIR/.env" 2>/dev/null | cut -d= -f2 || true)"; PORT="${PORT:-3000}"

cd "$APP_DIR"
echo "==> Cài thư viện"
sudo -u "$APP_USER" npm ci --omit=dev
echo "==> Chạy migration DB (idempotent)"
sudo -u "$APP_USER" npm run migrate
echo "==> Khởi động lại dịch vụ"
systemctl restart devops-blog

echo "==> Chờ /health..."
for i in $(seq 1 20); do
  if curl -fsS "http://127.0.0.1:${PORT}/health" >/dev/null 2>&1; then
    echo "OK: ứng dụng khoẻ, DB kết nối được."
    exit 0
  fi
  sleep 1
done
echo "LỖI: /health không phản hồi 200 sau 20s. Xem log: journalctl -u devops-blog -n 50 --no-pager" >&2
exit 1
