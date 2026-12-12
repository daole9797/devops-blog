'use strict';
/** Lỗi do người dùng nhập sai (hiển thị được cho người dùng, không phải lỗi hệ thống). */
class UserError extends Error {}

/** Bus sự kiện nhỏ để các module không phụ thuộc trực tiếp nhau (vd: bài đổi → xoá cache tìm kiếm). */
const { EventEmitter } = require('events');
const bus = new EventEmitter();

module.exports = { UserError, bus };
