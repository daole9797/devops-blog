'use strict';
/**
 * MODULE MEDIA — tải ảnh lên và tự tối ưu:
 *  - xoay đúng chiều theo EXIF, bỏ metadata (EXIF/GPS), chuyển sang WebP
 *  - bản chính tối đa 1600px: <id>-<rộng>x<cao>.webp ; thêm bản 480px & 800px (chỉ khi ảnh gốc rộng hơn) để dùng srcset
 *  - không phóng to ảnh nhỏ
 */
const crypto = require('crypto');
const fs = require('fs/promises');
const path = require('path');
const sharp = require('sharp');
const db = require('../../config/db');
const env = require('../../config/env');
const { UserError } = require('../../lib/errors');
const { removeUploadFiles, VARIANTS } = require('../../lib/images');

const MAX_WIDTH = 1600;
const ALLOWED_MIME = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif']);
const MAX_PIXELS = 50_000_000;

async function ensureDir() {
  await fs.mkdir(env.uploadDir, { recursive: true });
}

async function processUpload(file) {
  if (!ALLOWED_MIME.has(file.mimetype)) throw new UserError(`"${file.originalname}": chỉ nhận JPG, PNG, WebP, GIF, AVIF.`);
  await ensureDir();
  const id = crypto.randomBytes(8).toString('hex');
  const open = () => sharp(file.buffer, { limitInputPixels: MAX_PIXELS }).rotate();

  let main;
  try {
    main = await open().resize({ width: MAX_WIDTH, withoutEnlargement: true }).webp({ quality: 80 }).toBuffer({ resolveWithObject: true });
  } catch (_) {
    throw new UserError(`"${file.originalname}" không phải ảnh hợp lệ hoặc quá lớn.`);
  }
  const { width, height } = main.info;
  const fileName = `${id}-${width}x${height}.webp`;
  await fs.writeFile(path.join(env.uploadDir, fileName), main.data);

  for (const w of VARIANTS) {
    if (w < width) {
      const buf = await open().resize({ width: w }).webp({ quality: 78 }).toBuffer();
      await fs.writeFile(path.join(env.uploadDir, `${id}-${w}.webp`), buf);
    }
  }

  const originalName = path.basename(file.originalname || 'image').slice(0, 255);
  await db.query(
    `INSERT INTO media (id, original_name, file_name, width, height, bytes) VALUES ($1, $2, $3, $4, $5, $6)`,
    [id, originalName, fileName, width, height, main.data.length]);
  return { id, url: `/uploads/${fileName}`, width, height, bytes: main.data.length, alt: originalName.replace(/\.[^.]+$/, '') };
}

async function list(limit = 60) {
  const { rows } = await db.query(
    'SELECT id, original_name, file_name, width, height, bytes, created_at FROM media ORDER BY created_at DESC LIMIT $1', [limit]);
  return rows.map((m) => ({ ...m, url: `/uploads/${m.file_name}`, thumb: thumbFor(m) }));
}

function thumbFor(m) {
  return m.width > 480 ? `/uploads/${m.id}-480.webp` : `/uploads/${m.file_name}`;
}

async function remove(id) {
  const { rows } = await db.query('DELETE FROM media WHERE id = $1 RETURNING id, file_name', [id]);
  if (rows[0]) removeUploadFiles(rows[0].id, rows[0].file_name);
}

module.exports = { processUpload, list, remove, ALLOWED_MIME };
