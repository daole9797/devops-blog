'use strict';
/**
 * Thông báo sau khi gửi form — không cần session:
 * redirect kèm ?msg=<mã>, mã được tra trong bảng dưới (whitelist, không in thẳng input người dùng).
 */
const MESSAGES = {
  // Công khai
  comment_pending: ['ok', 'Cảm ơn bạn! Bình luận đã được gửi và sẽ hiển thị sau khi được duyệt.'],
  comment_posted: ['ok', 'Bình luận của bạn đã được đăng.'],
  comment_invalid: ['err', 'Bình luận chưa hợp lệ: cần tên (≤ 60 ký tự) và nội dung 2–2000 ký tự.'],
  form_too_fast: ['err', 'Bạn gửi quá nhanh, vui lòng thử lại.'],
  sub_ok: ['ok', 'Đã đăng ký nhận bài mới. Cảm ơn bạn!'],
  sub_invalid: ['err', 'Email chưa hợp lệ, vui lòng kiểm tra lại.'],
  unsub_ok: ['ok', 'Bạn đã huỷ đăng ký thành công.'],
  contact_ok: ['ok', 'Đã gửi tin nhắn! Mình sẽ phản hồi sớm nhất có thể.'],
  contact_invalid: ['err', 'Tin nhắn chưa hợp lệ: cần tên, email đúng định dạng và nội dung 5–3000 ký tự.'],
  // Admin
  saved: ['ok', 'Đã lưu.'],
  deleted: ['ok', 'Đã xoá.'],
  approved: ['ok', 'Đã duyệt bình luận.'],
  uploaded: ['ok', 'Đã tải ảnh lên.'],
  login_failed: ['err', 'Sai tên đăng nhập hoặc mật khẩu.'],
  bad_request: ['err', 'Yêu cầu không hợp lệ.'],
};

function resolveFlash(code) {
  if (typeof code !== 'string') return null;
  const m = MESSAGES[code];
  return m ? { type: m[0], text: m[1] } : null;
}

/** Chỉ cho phép redirect về đường dẫn nội bộ (chống open redirect). */
function safeNext(next, fallback = '/') {
  if (typeof next === 'string' && /^\/(?!\/)[^\s\\]*$/.test(next) && next.length <= 300) return next;
  return fallback;
}

/** Redirect về trang `next` kèm ?msg=code (giữ nguyên query khác, bỏ msg cũ). */
function redirectWithFlash(res, next, code, hash = '') {
  const url = new URL(safeNext(next), 'http://local');
  url.searchParams.set('msg', code);
  res.redirect(303, url.pathname + url.search + hash);
}

module.exports = { resolveFlash, safeNext, redirectWithFlash };
