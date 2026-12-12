'use strict';
/**
 * Sinh thẻ <img> responsive cho ảnh trong /uploads.
 * Quy ước tên file (do modules/media tạo ra):
 *   chính : <id>-<rộng>x<cao>.webp   (tối đa 1600px)
 *   biến thể: <id>-480.webp, <id>-800.webp (chỉ có khi ảnh gốc rộng hơn)
 * Có width/height → trình duyệt giữ chỗ trước, không bị nhảy layout (CLS).
 */
const fs = require('fs');
const path = require('path');
const env = require('../config/env');
const { escapeHtml } = require('./text');

const MAIN_RE = /^\/uploads\/([a-f0-9]{16})-(\d+)x(\d+)\.webp$/;
const VARIANTS = [480, 800];

function parseUpload(src) {
  const m = MAIN_RE.exec(String(src || ''));
  if (!m) return null;
  return { id: m[1], width: +m[2], height: +m[3] };
}

function responsiveImg(src, { alt = '', sizes = '100vw', eager = false, cls = '' } = {}) {
  const info = parseUpload(src);
  const attrs = [`src="${escapeHtml(src)}"`, `alt="${escapeHtml(alt)}"`];
  if (info) {
    const set = [];
    for (const w of VARIANTS) {
      if (w < info.width && fs.existsSync(path.join(env.uploadDir, `${info.id}-${w}.webp`))) {
        set.push(`/uploads/${info.id}-${w}.webp ${w}w`);
      }
    }
    set.push(`${src} ${info.width}w`);
    if (set.length > 1) attrs.push(`srcset="${set.join(', ')}"`, `sizes="${escapeHtml(sizes)}"`);
    attrs.push(`width="${info.width}"`, `height="${info.height}"`);
  }
  attrs.push(`decoding="async"`, eager ? `loading="eager" fetchpriority="high"` : `loading="lazy"`);
  if (cls) attrs.push(`class="${escapeHtml(cls)}"`);
  return `<img ${attrs.join(' ')}>`;
}

/** Xoá toàn bộ file của một ảnh (chính + biến thể). */
function removeUploadFiles(id, fileName) {
  const files = [fileName, ...VARIANTS.map((w) => `${id}-${w}.webp`)];
  for (const f of files) {
    try {
      fs.unlinkSync(path.join(env.uploadDir, f));
    } catch (_) {
      /* file không tồn tại thì bỏ qua */
    }
  }
}

module.exports = { responsiveImg, parseUpload, removeUploadFiles, VARIANTS };
