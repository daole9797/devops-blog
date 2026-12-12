# DevOps Blog

Blog cá nhân / portfolio: Node.js + Express + EJS + PostgreSQL. Xem `PROJECT_CONTEXT.md` để nắm kiến trúc, port và biến `.env`.

## 1. Chạy thử trên máy cá nhân

```bash
npm install
cp .env.example .env          # rồi sửa DB_*, SESSION_SECRET, ADMIN_*
npm run migrate               # tạo bảng
npm run create-admin          # tạo tài khoản admin
npm run seed                  # (tuỳ chọn) bài viết mẫu
npm run dev                   # http://localhost:3000   ·   admin: /admin
```
Cần một PostgreSQL đang chạy và đã có sẵn database + user theo `.env`.

## 2. Triển khai lên 2 server Ubuntu 22.04

Giả sử server web có IP `10.0.0.1`, server DB có IP `10.0.0.2` (dùng IP private nếu có).

### Bước A — Server DB
```bash
# trên server DB, copy thư mục dự án (hoặc chỉ deploy/db-server/) lên rồi:
sudo WEB_SERVER_IP=10.0.0.1 DB_PASSWORD='MatKhauManh_DoiDi' ./deploy/db-server/setup-postgres.sh
```
Script cài PostgreSQL, tạo user `blog_app` + database `devops_blog`, chỉ cho `10.0.0.1` vào cổng 5432 (pg_hba + ufw).

### Bước B — Server Web
```bash
# trên server web, tại thư mục dự án:
sudo SERVER_NAME=blog.example.com ./deploy/web-server/setup-web.sh   # bỏ SERVER_NAME nếu chưa có domain
sudo nano /opt/devops-blog/.env      # DB_HOST=10.0.0.2, DB_PASSWORD, SESSION_SECRET=$(openssl rand -hex 32), SITE_URL…
sudo -u blog bash -c 'cd /opt/devops-blog && npm ci --omit=dev && npm run migrate && npm run create-admin && npm run seed'
sudo systemctl start devops-blog
curl -s http://127.0.0.1:3000/health
```
Kết quả mong đợi: `{"status":"ok","db":{"status":"up",...}}`. Nếu `503` → kiểm tra mạng/pg_hba/mật khẩu DB.

Đặt `NODE_ENV=production` trong `.env`, `HOST=127.0.0.1` (đã là mặc định trong `.env.example`).

### Bước C — HTTPS (khi đã trỏ domain về server web)
```bash
sudo apt install -y certbot python3-certbot-nginx
sudo certbot --nginx -d blog.example.com
# rồi trong .env:  COOKIE_SECURE=true  và  SITE_URL=https://blog.example.com
sudo systemctl restart devops-blog
```

### Cập nhật phiên bản mới
```bash
sudo ./deploy/web-server/deploy.sh     # npm ci → migrate → restart → chờ /health
```

## 3. Vận hành

| Việc | Lệnh |
|---|---|
| Xem log | `journalctl -u devops-blog -f` |
| Trạng thái | `systemctl status devops-blog` |
| Sao lưu DB (trên server DB) | `sudo ./deploy/db-server/backup-db.sh` (cron: `30 2 * * * root /opt/backup/backup-db.sh`) |
| Khôi phục DB | `pg_restore -U blog_app -h 127.0.0.1 -d devops_blog --clean --if-exists file.dump` |
| Sao lưu ảnh (trên server web) | `tar czf uploads-$(date +%F).tgz -C /opt/devops-blog uploads` |
| Đặt lại mật khẩu admin | `npm run create-admin -- <user> <mật_khẩu_mới>` |

## 4. Thêm tính năng mới
Tạo `src/modules/<ten>/` gồm `<ten>.service.js` (truy vấn DB), `<ten>.routes.js` (trang công khai), `<ten>.admin.routes.js` (quản trị, tuỳ chọn), rồi gắn vào `src/app.js` và `src/modules/admin/index.js`. Cần bảng mới → thêm file `db/migrations/00N_*.sql`. JS/CSS của tính năng đặt riêng trong `public/` (CSP không cho inline).
