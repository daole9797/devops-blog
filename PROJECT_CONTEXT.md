# PROJECT_CONTEXT — DevOps Blog

> File này để đưa cho AI/đồng đội khác đọc và làm tiếp **phần hạ tầng** (Docker, CI/CD, giám sát, backup). Cập nhật lần cuối: 2026-12-12.

## 1. Mục tiêu dự án
Blog cá nhân dùng lâu dài để xây dựng thương hiệu cá nhân và làm **portfolio xin việc DevOps**. Chủ dự án là DevOps (không phải dev) và muốn **tự tay deploy** lên server Ubuntu thật, sau đó đóng gói Docker + làm CI/CD.

Tính năng đã có: giao diện responsive + sáng/tối, tìm kiếm tức thì (tiêu đề/tag/nội dung, không phân biệt dấu), bình luận (có duyệt), nút chia sẻ, thu thập email (newsletter), form nhắn tin trực tiếp, analytics tự host (không cookie), ảnh tự tối ưu WebP + srcset, chèn YouTube (facade), thanh tiến trình + thời gian đọc, mục lục, RSS/sitemap/SEO, khu quản trị viết/sửa bài.

**Nguyên tắc kiến trúc:** mỗi tính năng là một module riêng trong `src/modules/<tên>/` (service + routes + admin.routes) để sửa lỗi cô lập; các module giao tiếp qua `src/lib/errors.js` (event bus) thay vì import chéo. Thêm tính năng mới = thêm thư mục module + 1 dòng `app.use(...)` trong `src/app.js`.

## 2. Tech stack
| Lớp | Công nghệ |
|---|---|
| Runtime | Node.js ≥ 20 (khuyên dùng 22 LTS) |
| Web | Express 5, server-side render bằng EJS (không framework SPA → nhanh, SEO tốt, ít thứ để vận hành) |
| DB | PostgreSQL (Ubuntu 22.04 mặc định bản 14; code tương thích 14–16) qua thư viện `pg` |
| Session | `express-session` + `connect-pg-simple` (lưu trong chính PostgreSQL) |
| Ảnh | `sharp` (WebP, resize 480/800/1600, xoá EXIF) — **native module**, cần `npm ci` trên đúng kiến trúc/OS |
| Markdown | `marked` + `highlight.js` (render phía server) + `sanitize-html` (chống XSS) |
| Bảo mật | `helmet` (CSP chặt, không inline script/style), CSRF double-submit có ký HMAC, `express-rate-limit`, bcrypt |
| Front-end | CSS/JS thuần (không build step, không bundler), mỗi tính năng một file trong `public/` |
| Reverse proxy | Nginx (cấu hình mẫu trong `deploy/nginx/`) |
| Tiến trình | systemd (unit mẫu trong `deploy/systemd/`) |

## 3. Kiến trúc triển khai (2 server Ubuntu 22.04)
```
Internet ──80/443──► [SERVER WEB]                          [SERVER DB]
                     Nginx ─► Node :3000 (127.0.0.1) ──5432──► PostgreSQL
                     /opt/devops-blog (+ uploads/)            (chỉ nhận từ IP server web)
```
- **Server DB:** PostgreSQL, `pg_hba.conf` + `ufw` chỉ cho IP server web vào cổng 5432. Script: `deploy/db-server/setup-postgres.sh`.
- **Server Web:** Nginx + Node (user hệ thống `blog`, systemd). Script: `deploy/web-server/setup-web.sh`.
- Ưu tiên kết nối DB qua **IP private/VPN**; nếu phải đi qua Internet thì bật `DB_SSL=true` và cấu hình SSL cho PostgreSQL.

## 4. Port
| Port | Dịch vụ | Phạm vi |
|---|---|---|
| 80 / 443 | Nginx | Public (server web) |
| 3000 | Node app (`PORT`) | **Chỉ 127.0.0.1** (`HOST=127.0.0.1`); trong Docker đặt `HOST=0.0.0.0` |
| 5432 | PostgreSQL | Chỉ từ IP server web |
| 22 | SSH | Quản trị |

## 5. Cấu trúc thư mục
```
devops-blog/
├── PROJECT_CONTEXT.md        # file này
├── README.md                 # hướng dẫn cài đặt/triển khai từng bước
├── package.json              # scripts: start, dev, migrate, create-admin, seed
├── .env.example              # mẫu cấu hình (copy → .env, KHÔNG commit .env)
├── db/migrations/*.sql       # migration theo thứ tự tên file (001_init.sql…)
├── scripts/                  # migrate.js · create-admin.js · seed.js
├── deploy/
│   ├── db-server/            # setup-postgres.sh · backup-db.sh
│   ├── web-server/           # setup-web.sh · deploy.sh
│   ├── nginx/devops-blog.conf
│   └── systemd/devops-blog.service
├── public/                   # file tĩnh: css/ js/ (mỗi tính năng 1 file)
├── uploads/                  # ảnh upload (cần volume/backup riêng; KHÔNG nằm trong Git)
└── src/
    ├── server.js             # khởi động + tắt êm (SIGTERM)
    ├── app.js                # lắp ráp middleware + module
    ├── config/               # env.js (đọc .env) · db.js (pool PostgreSQL)
    ├── middleware/           # csrf · limiters · auth · locals
    ├── lib/                  # markdown · images · text · flash · visitor · icons · errors
    ├── views/                # EJS: trang công khai + partials + admin/
    └── modules/
        ├── health/           # GET /health
        ├── posts/            # bài viết + trang tĩnh + mục lục + thời gian đọc
        ├── search/           # chỉ mục /search-index.json + /search
        ├── comments/         # bình luận + duyệt
        ├── newsletter/       # thu thập email + huỷ đăng ký + xuất CSV
        ├── contact/          # nhắn tin trực tiếp
        ├── analytics/        # lượt xem, nguồn, thiết bị, chia sẻ, độ sâu cuộn
        ├── media/            # upload + tối ưu ảnh
        ├── auth/             # đăng nhập admin
        ├── admin/            # ghép các router quản trị dưới /admin
        └── seo/              # robots.txt · sitemap.xml · rss.xml
```

## 6. Biến môi trường (`.env`)
Toàn bộ cấu hình (kể cả DB) đọc từ `.env` ở thư mục gốc qua `src/config/env.js`. Thiếu biến **bắt buộc** → app in lỗi rõ ràng và thoát. Ở `NODE_ENV=production`, `SESSION_SECRET` phải ≥ 32 ký tự.

| Nhóm | Biến | Bắt buộc | Mặc định / ghi chú |
|---|---|---|---|
| App | `NODE_ENV` | | `development`; production ẩn stack trace |
| | `PORT` | | `3000` |
| | `HOST` | | `0.0.0.0` (khuyên `127.0.0.1` sau Nginx) |
| | `TRUST_PROXY` | | `1` (số proxy đứng trước app; Nginx = 1) |
| | `COOKIE_SECURE` | | `false`; đặt `true` khi chạy HTTPS (bật cookie secure + HSTS) |
| | `TZ_NAME` | | `Asia/Ho_Chi_Minh` (múi giờ thống kê/hiển thị) |
| DB | `DB_HOST` | ✅ | IP/host server DB |
| | `DB_PORT` | | `5432` |
| | `DB_NAME` | ✅ | ví dụ `devops_blog` |
| | `DB_USER` | ✅ | ví dụ `blog_app` |
| | `DB_PASSWORD` | ✅ | |
| | `DB_SSL` | | `false` |
| | `DB_SSL_REJECT_UNAUTHORIZED` | | `true` (đặt `false` chỉ khi chứng chỉ tự ký) |
| | `DB_POOL_MAX` | | `10` |
| Bảo mật | `SESSION_SECRET` | ✅ | chuỗi ngẫu nhiên ≥ 32 ký tự (`openssl rand -hex 32`); cũng dùng để băm ẩn danh IP |
| | `ADMIN_USERNAME`, `ADMIN_PASSWORD` | | chỉ dùng cho `npm run create-admin` (mật khẩu ≥ 10 ký tự) |
| Site | `SITE_URL` | | URL công khai (canonical, sitemap, RSS) — nhớ đổi khi lên domain |
| | `SITE_NAME`, `SITE_TAGLINE`, `SITE_AUTHOR`, `SITE_DESCRIPTION` | | thông tin hiển thị |
| | `GITHUB_URL`, `LINKEDIN_URL`, `PUBLIC_EMAIL` | | liên kết ở footer/trang liên hệ |
| Tính năng | `UPLOAD_DIR` | | `uploads` (tương đối thư mục gốc hoặc đường dẫn tuyệt đối) |
| | `MAX_UPLOAD_MB` | | `8` (mỗi ảnh) |
| | `POSTS_PER_PAGE` | | `10` |
| | `COMMENTS_AUTO_APPROVE` | | `false` (bình luận chờ duyệt) |
| | `ANALYTICS_ENABLED` | | `true` |

## 7. Endpoint quan trọng cho hạ tầng
- **`GET /health`** — kiểm tra kết nối DB (`SELECT 1`, timeout 3s). `200 {"status":"ok","db":{"status":"up","latency_ms":…}}` hoặc `503 {"status":"error","db":{"status":"down","error":"ECONNREFUSED"}}`. Không cần đăng nhập, không tạo session/cookie, không bị rate limit, `Cache-Control: no-store`. Dùng cho Docker `HEALTHCHECK`, load balancer, uptime monitor.
- Mất DB **không làm app chết**: `/health` trả 503, các trang cần DB trả 500, và tự phục hồi khi DB sống lại (đã kiểm chứng).
- `POST /api/analytics/*` — beacon thống kê (miễn CSRF, có rate limit).
- `/robots.txt`, `/sitemap.xml`, `/rss.xml`.

## 8. Lệnh vận hành
```bash
npm ci --omit=dev          # cài thư viện (production)
npm run migrate            # áp dụng db/migrations/*.sql — idempotent, an toàn chạy mỗi lần deploy
npm run create-admin       # tạo/đặt lại mật khẩu admin từ ADMIN_USERNAME/ADMIN_PASSWORD
npm run seed               # nội dung mẫu (About + 2 bài) — bỏ qua nếu đã có
npm start                  # chạy app (production dùng systemd)
./deploy/web-server/deploy.sh   # cập nhật: npm ci → migrate → restart → chờ /health
```
Khu quản trị: `/admin` (đăng nhập tại `/admin/login`).

## 9. Trạng thái hiện tại (2026-12-12)
**Đã làm & đã kiểm thử** (trên PostgreSQL 16 cục bộ, Chromium/Playwright): 
- Toàn bộ tính năng ở mục 1 hoạt động. 52 kiểm thử end-to-end HTTP + 26 kiểm thử trình duyệt (CSP không vi phạm, tìm kiếm tức thì, thanh tiến trình, dark mode, mobile 390px không tràn ngang, editor, upload ảnh) đều đạt.
- `/health` đã kiểm chứng cả khi DB tắt (503) lẫn khi DB sống lại (200).
- `deploy/db-server/setup-postgres.sh` — phần tạo user/DB đã chạy thật trên PostgreSQL, idempotent, mật khẩu có ký tự đặc biệt OK; `backup-db.sh` đã chạy thật.

**CHƯA kiểm thử (cần làm trên server thật):**
- `setup-web.sh`, `setup-postgres.sh` (phần apt/ufw/pg_hba/systemd/Nginx) mới qua kiểm tra cú pháp `bash -n`, **chưa chạy trên Ubuntu 22.04 thật** (môi trường dựng code không có apt/nginx/systemd).
- Cấu hình Nginx chưa chạy `nginx -t`; HTTPS/certbot chưa làm.
- Kết nối DB qua mạng giữa 2 server (pg_hba/ufw) chưa thử.

**Chưa có / việc hạ tầng tiếp theo (gợi ý thứ tự):**
1. Chạy 2 script setup trên 2 server, xác nhận `curl http://127.0.0.1:3000/health` = 200.
2. Tên miền + HTTPS (certbot), đặt `COOKIE_SECURE=true`, `SITE_URL=https://…`.
3. **Dockerfile** (Node 22-slim; `HOST=0.0.0.0`; `HEALTHCHECK` gọi `/health`; chạy non-root; **volume cho `uploads/`**) + docker-compose cho web (DB giữ ở server riêng).
4. **CI/CD** (GitHub Actions): lint/test → build image → deploy → chạy `npm run migrate` → kiểm tra `/health`.
5. Backup: cron `backup-db.sh` (DB) + sao lưu `uploads/` (rsync/tar) đưa ra ngoài máy.
6. Giám sát: uptime check vào `/health`, log (`journalctl -u devops-blog`), cảnh báo.

## 10. Lưu ý quan trọng khi làm hạ tầng
- **Ứng dụng stateful ở 2 chỗ:** DB (PostgreSQL) và thư mục `uploads/` (ảnh). Chạy nhiều bản web song song cần chia sẻ `uploads/` (NFS/S3) — hiện thiết kế cho **1 instance web**. Rate-limit lưu trong RAM (mỗi instance riêng).
- App tự nạp `.env` từ thư mục gốc; trong Docker/CI có thể truyền cùng tên biến bằng biến môi trường thật (biến môi trường thật **thắng** `.env`).
- CSP chặt: **không** thêm script/style inline; JS/CSS phải là file trong `public/`. Chỉ cho phép ảnh từ `self`, `data:`, `i.ytimg.com`; iframe từ `youtube-nocookie.com`.
- Sau Nginx phải giữ `TRUST_PROXY=1` để lấy đúng IP khách (dùng cho rate-limit và thống kê); sau thêm Cloudflare/LB thì tăng số này và sửa `X-Forwarded-For` trong Nginx.
- Mật khẩu admin chỉ nằm trong `.env` lúc tạo tài khoản; sau đó có thể xoá `ADMIN_PASSWORD` khỏi `.env`.
- Thống kê "khách" tính theo ngày (băm IP+UA+muối theo ngày) — không lưu IP thô, không cookie.
