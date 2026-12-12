#!/usr/bin/env bash
# ============================================================
#  Chạy trên SERVER WEB (Ubuntu 22.04) với quyền root, từ thư mục dự án.
#  Cài Node.js 22 + Nginx, tạo user chạy app, cài systemd unit + site Nginx.
#
#    sudo SERVER_NAME=blog.example.com ./deploy/web-server/setup-web.sh
#  (chưa có tên miền thì bỏ SERVER_NAME → Nginx nhận mọi tên/IP)
# ============================================================
set -euo pipefail

APP_DIR="${APP_DIR:-/opt/devops-blog}"
APP_USER="${APP_USER:-blog}"
SERVER_NAME="${SERVER_NAME:-_}"
SRC_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"

[ "$(id -u)" -eq 0 ] || { echo "Hãy chạy bằng root (sudo)."; exit 1; }

echo "==> Cài gói nền, Nginx, ufw"
export DEBIAN_FRONTEND=noninteractive
apt-get update -y
apt-get install -y curl ca-certificates gnupg nginx ufw rsync postgresql-client

if ! command -v node >/dev/null || [ "$(node -p 'process.versions.node.split(".")[0]')" -lt 20 ]; then
  echo "==> Cài Node.js 22 (NodeSource)"
  curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
  apt-get install -y nodejs
fi
echo "    node $(node -v), npm $(npm -v)"

echo "==> Tạo user hệ thống '${APP_USER}' (không đăng nhập được) và thư mục ${APP_DIR}"
id "$APP_USER" >/dev/null 2>&1 || useradd --system --home "$APP_DIR" --shell /usr/sbin/nologin "$APP_USER"
mkdir -p "$APP_DIR"
if [ "$SRC_DIR" != "$APP_DIR" ]; then
  rsync -a --delete --exclude node_modules --exclude .env --exclude uploads --exclude .git "$SRC_DIR"/ "$APP_DIR"/
fi
mkdir -p "$APP_DIR/uploads"
chown -R "$APP_USER":"$APP_USER" "$APP_DIR"

if [ ! -f "$APP_DIR/.env" ]; then
  cp "$APP_DIR/.env.example" "$APP_DIR/.env"
  chown "$APP_USER":"$APP_USER" "$APP_DIR/.env"
fi
chmod 600 "$APP_DIR/.env"

echo "==> Cài systemd unit"
sed "s#/opt/devops-blog#${APP_DIR}#g; s#^User=.*#User=${APP_USER}#; s#^Group=.*#Group=${APP_USER}#" \
  "$APP_DIR/deploy/systemd/devops-blog.service" > /etc/systemd/system/devops-blog.service
systemctl daemon-reload
systemctl enable devops-blog

echo "==> Cài site Nginx (server_name = ${SERVER_NAME})"
sed "s#__SERVER_NAME__#${SERVER_NAME}#g; s#/opt/devops-blog#${APP_DIR}#g" \
  "$APP_DIR/deploy/nginx/devops-blog.conf" > /etc/nginx/sites-available/devops-blog
ln -sf /etc/nginx/sites-available/devops-blog /etc/nginx/sites-enabled/devops-blog
rm -f /etc/nginx/sites-enabled/default
nginx -t
systemctl enable nginx
systemctl reload nginx || systemctl restart nginx

echo "==> Tường lửa: SSH + HTTP/HTTPS"
ufw allow OpenSSH
ufw allow 'Nginx Full'
ufw --force enable

cat <<MSG

==> Cài đặt nền xong. Các bước còn lại:
  1) Sửa file cấu hình:      nano ${APP_DIR}/.env        (DB_HOST, DB_PASSWORD, SESSION_SECRET, SITE_URL…)
  2) Cài thư viện + tạo DB:  sudo -u ${APP_USER} bash -c 'cd ${APP_DIR} && npm ci --omit=dev && npm run migrate && npm run create-admin && npm run seed'
  3) Chạy dịch vụ:           systemctl start devops-blog
  4) Kiểm tra:               curl -s http://127.0.0.1:3000/health
  5) HTTPS (có tên miền):    certbot --nginx -d ${SERVER_NAME}   rồi đặt COOKIE_SECURE=true và SITE_URL=https://… trong .env
MSG
