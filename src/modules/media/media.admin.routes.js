'use strict';
/** MODULE MEDIA — quản trị: /admin/media (thư viện), /admin/media/upload, /admin/media/list.json */
const express = require('express');
const multer = require('multer');
const env = require('../../config/env');
const svc = require('./media.service');
const { UserError } = require('../../lib/errors');
const { redirectWithFlash } = require('../../lib/flash');

const router = express.Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: env.maxUploadBytes, files: 10 },
  fileFilter: (req, file, cb) => cb(null, svc.ALLOWED_MIME.has(file.mimetype)),
});

router.get('/', async (req, res) => {
  res.render('admin/media', { meta: { title: 'Thư viện ảnh', js: ['admin-media.js'] }, section: 'media', items: await svc.list(), maxMb: env.maxUploadBytes / 1048576 });
});

router.get('/list.json', async (req, res) => {
  res.json(await svc.list(40));
});

// Gọi bằng fetch (kèm header x-csrf-token) từ trang Thư viện và trình soạn bài
router.post('/upload', upload.array('files', 10), async (req, res) => {
  const files = req.files || [];
  if (!files.length) return res.status(400).json({ error: 'Không có ảnh hợp lệ (JPG, PNG, WebP, GIF, AVIF).' });
  const results = [];
  const errors = [];
  for (const f of files) {
    try {
      results.push(await svc.processUpload(f));
    } catch (err) {
      if (err instanceof UserError) errors.push(err.message);
      else throw err;
    }
  }
  res.status(results.length ? 200 : 400).json({ files: results, errors });
});

router.post('/:id/delete', async (req, res) => {
  if (/^[a-f0-9]{16}$/.test(req.params.id)) await svc.remove(req.params.id);
  redirectWithFlash(res, '/admin/media', 'deleted');
});

// Lỗi của multer (file quá lớn…) → JSON dễ đọc
router.use((err, req, res, next) => {
  if (err instanceof multer.MulterError) {
    const msg = err.code === 'LIMIT_FILE_SIZE' ? `Ảnh vượt quá ${env.maxUploadBytes / 1048576}MB.` : `Lỗi tải lên: ${err.code}`;
    return res.status(400).json({ error: msg });
  }
  next(err);
});

module.exports = router;
