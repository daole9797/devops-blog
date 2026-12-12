'use strict';
/**
 * MODULE ANALYTICS — thống kê tự host, thân thiện quyền riêng tư:
 * không cookie, không lưu IP thô, tôn trọng Do-Not-Track, bỏ qua bot và chính admin.
 * "Visitors" = khách duy nhất THEO NGÀY (tổng nhiều ngày = cộng dồn từng ngày).
 */
const db = require('../../config/db');
const env = require('../../config/env');

const BOT_RE = /bot|crawl|spider|slurp|curl|wget|headless|phantom|lighthouse|monitor|uptime|python-requests|go-http|axios|node-fetch|preview|facebookexternalhit/i;

function detectDevice(ua) {
  if (/ipad|tablet|kindle|silk/i.test(ua)) return 'tablet';
  if (/mobi|android|iphone|ipod/i.test(ua)) return 'mobile';
  return 'desktop';
}
function detectBrowser(ua) {
  if (/edg\//i.test(ua)) return 'Edge';
  if (/opr\/|opera/i.test(ua)) return 'Opera';
  if (/firefox|fxios/i.test(ua)) return 'Firefox';
  if (/chrome|crios/i.test(ua)) return 'Chrome';
  if (/safari/i.test(ua)) return 'Safari';
  return 'Khác';
}
const isBot = (ua) => !ua || BOT_RE.test(ua);

function referrerHost(ref) {
  try {
    const host = new URL(ref).hostname.replace(/^www\./, '').slice(0, 120);
    const own = new URL(env.site.url).hostname.replace(/^www\./, '');
    return host && host !== own ? host : null;
  } catch (_) {
    return null;
  }
}

async function recordPageView({ path, ref, ua, visitor }) {
  const m = /^\/blog\/([^/]+)$/.exec(path);
  await db.query(
    `INSERT INTO page_views (path, post_id, referrer_host, device, browser, visitor_hash)
     VALUES ($1, (SELECT id FROM posts WHERE type = 'post' AND slug = $2), $3, $4, $5, $6)`,
    [path, m ? m[1] : null, referrerHost(ref), detectDevice(ua), detectBrowser(ua), visitor]);
}

const EVENT_NAMES = new Set(['share', 'scroll', 'search']);
async function recordEvent({ name, label, value, path, visitor }) {
  if (!EVENT_NAMES.has(name)) return;
  const v = Number.isInteger(value) && value >= 0 && value <= 100000 ? value : null;
  await db.query(
    'INSERT INTO events (name, label, value, path, visitor_hash) VALUES ($1, $2, $3, $4, $5)',
    [name, label ? String(label).slice(0, 100) : null, v, path, visitor]);
}

// ---------- Báo cáo (admin) ----------
// Mốc bắt đầu = 00:00 của (hôm nay - (days-1)) theo múi giờ TZ_NAME. $1 = tz, $2 = số ngày
const SINCE = `(((now() AT TIME ZONE $1)::date - ($2::int - 1))::timestamp AT TIME ZONE $1)`;

async function report(days) {
  const args = [env.tz, days];
  const q = (sql) => db.query(sql, args).then((r) => r.rows);
  const [series, totals, topPages, referrers, devices, browsers, shares, scroll, searches] = await Promise.all([
    q(`WITH d AS (SELECT generate_series(
            ((now() AT TIME ZONE $1)::date - ($2::int - 1))::timestamp,
            (now() AT TIME ZONE $1)::date::timestamp, interval '1 day')::date AS day)
       SELECT to_char(d.day, 'YYYY-MM-DD') AS day, COALESCE(v.views, 0) AS views, COALESCE(v.visitors, 0) AS visitors
       FROM d LEFT JOIN (
         SELECT (created_at AT TIME ZONE $1)::date AS day, count(*) AS views, count(DISTINCT visitor_hash) AS visitors
         FROM page_views WHERE created_at >= ${SINCE} GROUP BY 1) v ON v.day = d.day
       ORDER BY d.day`),
    q(`SELECT count(*) AS views,
         COALESCE((SELECT sum(c) FROM (SELECT count(DISTINCT visitor_hash) AS c FROM page_views
           WHERE created_at >= ${SINCE} GROUP BY (created_at AT TIME ZONE $1)::date) x), 0)::int AS visitors
       FROM page_views WHERE created_at >= ${SINCE}`),
    q(`SELECT pv.path, count(*) AS views, max(p.title) AS title
       FROM page_views pv LEFT JOIN posts p ON p.id = pv.post_id
       WHERE pv.created_at >= ${SINCE} GROUP BY pv.path ORDER BY views DESC LIMIT 10`),
    q(`SELECT COALESCE(referrer_host, '(truy cập trực tiếp)') AS name, count(*) AS n FROM page_views
       WHERE created_at >= ${SINCE} GROUP BY 1 ORDER BY n DESC LIMIT 8`),
    q(`SELECT COALESCE(device, 'khác') AS name, count(*) AS n FROM page_views WHERE created_at >= ${SINCE} GROUP BY 1 ORDER BY n DESC`),
    q(`SELECT COALESCE(browser, 'Khác') AS name, count(*) AS n FROM page_views WHERE created_at >= ${SINCE} GROUP BY 1 ORDER BY n DESC`),
    q(`SELECT COALESCE(label, '?') AS name, count(*) AS n FROM events WHERE name = 'share' AND created_at >= ${SINCE} GROUP BY 1 ORDER BY n DESC`),
    q(`SELECT value, count(*) AS n FROM events WHERE name = 'scroll' AND created_at >= ${SINCE} GROUP BY value ORDER BY value`),
    q(`SELECT label AS name, count(*) AS n FROM events WHERE name = 'search' AND label IS NOT NULL AND created_at >= ${SINCE}
       GROUP BY label ORDER BY n DESC LIMIT 10`),
  ]);
  return { days, series, totals: totals[0], topPages, referrers, devices, browsers, shares, scroll, searches };
}

async function todayAndWeek() {
  const { rows } = await db.query(
    `SELECT
       count(*) FILTER (WHERE created_at >= date_trunc('day', now() AT TIME ZONE $1) AT TIME ZONE $1) AS today,
       count(*) FILTER (WHERE created_at >= now() - interval '7 days') AS week
     FROM page_views`, [env.tz]);
  return rows[0];
}

module.exports = { isBot, recordPageView, recordEvent, report, todayAndWeek };
