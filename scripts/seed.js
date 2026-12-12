'use strict';
/**
 * Tạo nội dung mẫu (trang Giới thiệu + 2 bài viết) nếu chưa có. Chạy nhiều lần vẫn an toàn.
 *   npm run seed
 */
const { pool } = require('../src/config/db');
const posts = require('../src/modules/posts/posts.service');

const ABOUT = `## Mình là ai?

Mình đang trên hành trình trở thành **DevOps Engineer**: tự tay dựng server Ubuntu, đóng gói Docker và xây pipeline CI/CD.

Blog này là nơi mình ghi lại những gì đã học — vừa để nhớ lâu, vừa để chia sẻ với những ai đi sau.

## Kỹ năng đang luyện

- Linux (Ubuntu), Bash, systemd, Nginx
- Docker, Docker Compose
- CI/CD (GitHub Actions)
- PostgreSQL, giám sát & sao lưu

## Liên hệ

Bạn có thể nhắn trực tiếp qua trang **Liên hệ** hoặc tìm mình trên GitHub / LinkedIn ở chân trang.
`;

const POST1 = `Đây là bài viết mẫu để bạn xem blog hiển thị thế nào. Hãy **xoá hoặc sửa** nó trong trang quản trị.

## Vì sao mình bắt đầu blog này

Viết lại những gì đã làm giúp mình hiểu sâu hơn và có sản phẩm thật để cho nhà tuyển dụng xem.

## Triển khai Node.js bằng systemd

Một unit file tối giản:

\`\`\`ini
[Unit]
Description=DevOps Blog
After=network.target

[Service]
User=blog
WorkingDirectory=/opt/devops-blog
ExecStart=/usr/bin/node src/server.js
Restart=always

[Install]
WantedBy=multi-user.target
\`\`\`

Kiểm tra sức khoẻ dịch vụ:

\`\`\`bash
curl -s http://127.0.0.1:3000/health
\`\`\`

## Chèn video YouTube

Dán link YouTube trên một dòng riêng, hoặc dùng cú pháp \`::youtube[ID]\`. Video chỉ tải khi người đọc bấm play nên trang vẫn nhanh.

> Mẹo: kéo thả hoặc dán ảnh thẳng vào ô soạn thảo, hệ thống tự nén sang WebP.

## Kết luận

Cảm ơn bạn đã đọc! Để lại bình luận hoặc đăng ký email ở cuối trang nhé.
`;

const POST2 = `Checklist ngắn khi đưa một ứng dụng web lên server thật.

## Trước khi deploy

1. Cập nhật hệ thống: \`apt update && apt upgrade\`
2. Tạo user không phải root để chạy ứng dụng
3. Bật tường lửa \`ufw\` và chỉ mở cổng cần thiết

## Sau khi deploy

- Có endpoint \`/health\` để giám sát
- Có sao lưu DB định kỳ
- Có log và cảnh báo khi dịch vụ chết
`;

async function main() {
  const existing = new Set((await pool.query('SELECT type || \':\' || slug AS k FROM posts')).rows.map((r) => r.k));
  const items = [
    { type: 'page', slug: 'about', title: 'Giới thiệu', excerpt: 'Mình là ai và blog này nói về điều gì.', contentMd: ABOUT, status: 'published' },
    { type: 'post', slug: 'bat-dau-hanh-trinh-devops', title: 'Bắt đầu hành trình DevOps', tags: 'devops, linux, systemd', contentMd: POST1, status: 'published' },
    { type: 'post', slug: 'checklist-deploy-ubuntu', title: 'Checklist deploy ứng dụng lên Ubuntu', tags: 'linux, devops, checklist', contentMd: POST2, status: 'published' },
  ];
  for (const it of items) {
    if (existing.has(`${it.type}:${it.slug}`)) {
      console.log(`[seed] bỏ qua (đã có): ${it.type}/${it.slug}`);
      continue;
    }
    await posts.save(it);
    console.log(`[seed] đã tạo: ${it.type}/${it.slug}`);
  }
}

main()
  .catch((err) => {
    console.error('[seed] LỖI:', err.message);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
