const express = require('express');
const multer = require('multer');
const path = require('path');
const router = express.Router();

const {
  getAnnouncements,
  createAnnouncement,
  markAsRead,
  deleteAnnouncement,
  getReadReceipts,
} = require('../controllers/announcementController');

// Middleware xác thực thống nhất
const { authenticate } = require('../middlewares/auth');

// ==========================================
// CẤU HÌNH UPLOAD FILE ĐÍNH KÈM
// ==========================================
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, 'uploads/'),
  filename: (req, file, cb) =>
    cb(null, Date.now() + path.extname(file.originalname)),
});

const upload = multer({
  storage,
  limits: { fileSize: 20 * 1024 * 1024 }, // 20MB
});

// ==========================================
// ROUTES
// ==========================================

// Lấy danh sách thông báo
router.get('/', authenticate, getAnnouncements);

// Tạo thông báo (kèm tối đa 5 file đính kèm)
router.post(
  '/',
  authenticate,
  upload.array('attachments', 5),
  createAnnouncement
);

// Đánh dấu đã đọc
router.put('/:id/read', authenticate, markAsRead);

// Xóa thông báo
router.delete('/:id', authenticate, deleteAnnouncement);

// Xem danh sách người đã đọc
router.get('/:id/receipts', authenticate, getReadReceipts);

module.exports = router;