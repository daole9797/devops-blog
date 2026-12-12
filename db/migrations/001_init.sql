-- 001_init.sql — Khởi tạo schema (tương thích PostgreSQL 14+, Ubuntu 22.04)

-- ===== Auth =====
CREATE TABLE admins (
  id            BIGSERIAL PRIMARY KEY,
  username      VARCHAR(50) NOT NULL UNIQUE,
  password_hash TEXT        NOT NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Bảng session cho connect-pg-simple
CREATE TABLE session (
  sid    VARCHAR      NOT NULL PRIMARY KEY,
  sess   JSON         NOT NULL,
  expire TIMESTAMP(6) NOT NULL
);
CREATE INDEX idx_session_expire ON session (expire);

-- ===== Posts (bài viết + trang tĩnh như About) =====
CREATE TABLE posts (
  id              BIGSERIAL PRIMARY KEY,
  type            VARCHAR(10)  NOT NULL DEFAULT 'post' CHECK (type IN ('post', 'page')),
  slug            VARCHAR(160) NOT NULL,
  title           VARCHAR(200) NOT NULL,
  excerpt         TEXT         NOT NULL DEFAULT '',
  content_md      TEXT         NOT NULL DEFAULT '',
  content_html    TEXT         NOT NULL DEFAULT '',   -- đã render + sanitize, cache sẵn
  content_text    TEXT         NOT NULL DEFAULT '',   -- text thuần cho tìm kiếm
  toc             JSONB        NOT NULL DEFAULT '[]',
  cover_image     VARCHAR(255),
  status          VARCHAR(10)  NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published')),
  reading_minutes INT          NOT NULL DEFAULT 1,
  word_count      INT          NOT NULL DEFAULT 0,
  published_at    TIMESTAMPTZ,
  created_at      TIMESTAMPTZ  NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ  NOT NULL DEFAULT now(),
  UNIQUE (type, slug)
);
CREATE INDEX idx_posts_list ON posts (type, status, published_at DESC);

CREATE TABLE tags (
  id   BIGSERIAL PRIMARY KEY,
  name VARCHAR(50) NOT NULL,
  slug VARCHAR(60) NOT NULL UNIQUE
);

CREATE TABLE post_tags (
  post_id BIGINT NOT NULL REFERENCES posts (id) ON DELETE CASCADE,
  tag_id  BIGINT NOT NULL REFERENCES tags (id)  ON DELETE CASCADE,
  PRIMARY KEY (post_id, tag_id)
);
CREATE INDEX idx_post_tags_tag ON post_tags (tag_id);

-- ===== Media (ảnh đã tối ưu) =====
CREATE TABLE media (
  id            VARCHAR(16) PRIMARY KEY,        -- 16 ký tự hex, dùng trong tên file
  original_name VARCHAR(255) NOT NULL,
  file_name     VARCHAR(255) NOT NULL,          -- <id>-<w>x<h>.webp
  width         INT NOT NULL,
  height        INT NOT NULL,
  bytes         INT NOT NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ===== Comments =====
CREATE TABLE comments (
  id           BIGSERIAL PRIMARY KEY,
  post_id      BIGINT       NOT NULL REFERENCES posts (id) ON DELETE CASCADE,
  author_name  VARCHAR(60)  NOT NULL,
  author_email VARCHAR(254),
  body         TEXT         NOT NULL,
  status       VARCHAR(10)  NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved')),
  ip_hash      VARCHAR(64),
  created_at   TIMESTAMPTZ  NOT NULL DEFAULT now()
);
CREATE INDEX idx_comments_post ON comments (post_id, status, created_at);

-- ===== Newsletter =====
CREATE TABLE subscribers (
  id              BIGSERIAL PRIMARY KEY,
  email           VARCHAR(254) NOT NULL UNIQUE,
  status          VARCHAR(15)  NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'unsubscribed')),
  token           VARCHAR(48)  NOT NULL UNIQUE,
  created_at      TIMESTAMPTZ  NOT NULL DEFAULT now(),
  unsubscribed_at TIMESTAMPTZ
);

-- ===== Contact =====
CREATE TABLE contact_messages (
  id         BIGSERIAL PRIMARY KEY,
  name       VARCHAR(80)  NOT NULL,
  email      VARCHAR(254) NOT NULL,
  subject    VARCHAR(150) NOT NULL DEFAULT '',
  message    TEXT         NOT NULL,
  is_read    BOOLEAN      NOT NULL DEFAULT FALSE,
  ip_hash    VARCHAR(64),
  created_at TIMESTAMPTZ  NOT NULL DEFAULT now()
);
CREATE INDEX idx_contact_created ON contact_messages (created_at DESC);

-- ===== Analytics (tự host, không cookie, không lưu IP thô) =====
CREATE TABLE page_views (
  id            BIGSERIAL PRIMARY KEY,
  path          VARCHAR(200) NOT NULL,
  post_id       BIGINT REFERENCES posts (id) ON DELETE SET NULL,
  referrer_host VARCHAR(120),
  device        VARCHAR(10),          -- desktop | mobile | tablet
  browser       VARCHAR(20),
  visitor_hash  VARCHAR(32) NOT NULL, -- hash(ip + ua + muối theo ngày)
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_pv_created ON page_views (created_at);
CREATE INDEX idx_pv_path    ON page_views (path, created_at);

CREATE TABLE events (
  id           BIGSERIAL PRIMARY KEY,
  name         VARCHAR(30)  NOT NULL,     -- share | scroll | search
  label        VARCHAR(100),
  value        INT,
  path         VARCHAR(200),
  visitor_hash VARCHAR(32) NOT NULL,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_events_name ON events (name, created_at);
