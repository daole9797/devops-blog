#!/usr/bin/env bash
# ============================================================
#  Chạy trên SERVER DB (Ubuntu 22.04) với quyền root.
#  Cài PostgreSQL, tạo user + database cho blog, chỉ cho phép
#  đúng IP của SERVER WEB kết nối vào cổng 5432.
#
#  Ví dụ:
#    sudo WEB_SERVER_IP=10.0.0.1 DB_PASSWORD='MatKhauManh' ./setup-postgres.sh
#
#  Biến (đặt trước lệnh):
#    WEB_SERVER_IP  (bắt buộc)  IP của server web, ưu tiên IP nội bộ/private
#    DB_PASSWORD    (bắt buộc)  mật khẩu cho user ứng dụng
#    DB_NAME        mặc định devops_blog
#    DB_USER        mặc định blog_app
# ============================================================
set -euo pipefail

: "${WEB_SERVER_IP:?Thiếu WEB_SERVER_IP (IP server web)}"
: "${DB_PASSWORD:?Thiếu DB_PASSWORD}"
DB_NAME="${DB_NAME:-devops_blog}"
DB_USER="${DB_USER:-blog_app}"

[ "$(id -u)" -eq 0 ] || { echo "Hãy chạy bằng root (sudo)."; exit 1; }
[[ "$WEB_SERVER_IP" =~ ^[0-9]{1,3}(\.[0-9]{1,3}){3}$ ]] || { echo "WEB_SERVER_IP phải là IPv4, ví dụ 10.0.0.1"; exit 1; }

echo "==> Cài PostgreSQL và ufw"
export DEBIAN_FRONTEND=noninteractive
apt-get update -y
apt-get install -y postgresql postgresql-contrib ufw

PGVER="$(ls /etc/postgresql | sort -V | tail -1)"
PGCONF="/etc/postgresql/${PGVER}/main"
echo "==> PostgreSQL ${PGVER}"

echo "==> Tạo user và database (chạy lại nhiều lần vẫn an toàn)"
sudo -u postgres psql -v ON_ERROR_STOP=1 -v db="$DB_NAME" -v usr="$DB_USER" -v pw="$DB_PASSWORD" <<'SQL'
SELECT format('CREATE ROLE %I LOGIN PASSWORD %L', :'usr', :'pw')
 WHERE NOT EXISTS (SELECT FROM pg_roles WHERE rolname = :'usr') \gexec
SELECT format('ALTER ROLE %I PASSWORD %L', :'usr', :'pw') \gexec
SELECT format('CREATE DATABASE %I OWNER %I ENCODING ''UTF8''', :'db', :'usr')
 WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = :'db') \gexec
SQL

echo "==> Cho phép kết nối từ mạng ngoài (lọc bằng pg_hba + ufw)"
mkdir -p "${PGCONF}/conf.d"
cat > "${PGCONF}/conf.d/blog.conf" <<CONF
listen_addresses = '*'
password_encryption = scram-sha-256
max_connections = 50
CONF

HBA_LINE="host    ${DB_NAME}    ${DB_USER}    ${WEB_SERVER_IP}/32    scram-sha-256"
grep -qxF "$HBA_LINE" "${PGCONF}/pg_hba.conf" || echo "$HBA_LINE" >> "${PGCONF}/pg_hba.conf"

echo "==> Tường lửa: SSH + 5432 chỉ từ ${WEB_SERVER_IP}"
ufw allow OpenSSH
ufw allow from "$WEB_SERVER_IP" to any port 5432 proto tcp
ufw --force enable

systemctl restart postgresql
systemctl enable postgresql

echo
echo "==> Xong. Kiểm tra:"
ss -ltnp | grep 5432 || true
echo
echo "Từ SERVER WEB hãy thử:  psql -h <IP_DB> -U ${DB_USER} -d ${DB_NAME} -c 'SELECT 1'"
