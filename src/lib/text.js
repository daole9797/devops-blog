'use strict';
/** Tiện ích xử lý chuỗi tiếng Việt dùng chung. */

const MARKS = /[̀-ͯ]/g;

/** "Triển khai Docker!" → "trien-khai-docker" */
function slugify(str, max = 120) {
  return String(str || '')
    .normalize('NFD')
    .replace(MARKS, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, max)
    .replace(/-+$/g, '');
}

/** Bỏ dấu + hạ chữ thường (để tìm kiếm không phân biệt dấu). Giữ nguyên độ dài cho từng ký tự gốc. */
function foldChar(ch) {
  if (ch === 'đ' || ch === 'Đ') return 'd';
  return ch.normalize('NFD').replace(MARKS, '').toLowerCase();
}
function fold(str) {
  let out = '';
  for (const ch of String(str || '')) out += foldChar(ch);
  return out;
}

const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const escapeHtml = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ESC[c]);

const ENT = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'", '&#x27;': "'", '&nbsp;': ' ' };
const decodeEntities = (s) => String(s).replace(/&(amp|lt|gt|quot|nbsp|#39|#x27);/g, (m) => ENT[m] || m);

function truncate(str, n) {
  const s = String(str || '').trim();
  if (s.length <= n) return s;
  return s.slice(0, n).replace(/\s+\S*$/, '') + '…';
}

/** Lấy string từ req.query/req.body (tránh trường hợp mảng/object). */
const qstr = (v, max = 200) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

module.exports = { slugify, fold, escapeHtml, decodeEntities, truncate, qstr };
