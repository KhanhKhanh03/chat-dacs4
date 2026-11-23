const express = require('express');
const multer = require('multer');
const path = require('path');
const router = express.Router();

// Middleware xác thực thống nhất
const { authenticate } = require('../middlewares/auth');

// Controller
const {
  uploadDocument,
  getDocuments,
  toggleStar,
  renameDocument,
  toggleTrash,
  permanentDelete,
  shareDocument,
} = require('../controllers/documentController');

// ==========================================
// CẤU HÌNH UPLOAD FILE
// ==========================================
const storage = multer.memoryStorage(); // Chỉ cần gọi hàm, không truyền tham số

const upload = multer({
  storage,
  limits: { fileSize: 50 * 1024 * 1024 }, // 50MB
});

// ==========================================
// ROUTES
// ==========================================

// Lấy danh sách tài liệu
router.get('/', authenticate, getDocuments);

// Upload tài liệu mới
router.post(
  '/upload',
  authenticate,
  upload.single('file'),
  uploadDocument
);

// Đánh dấu / bỏ đánh dấu sao
router.put('/:id/star', authenticate, toggleStar);

// Đổi tên tài liệu
router.put('/:id/rename', authenticate, renameDocument);

// Chuyển vào / khôi phục từ thùng rác
router.put('/:id/trash', authenticate, toggleTrash);

// Chia sẻ tài liệu
router.put('/:id/share', authenticate, shareDocument);

// Xóa vĩnh viễn
router.delete('/:id', authenticate, permanentDelete);

module.exports = router;