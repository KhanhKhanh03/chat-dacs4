const express = require('express');
const router = express.Router();
const multer = require('multer');

const userController = require('../controllers/userController');
const { authenticate } = require('../middlewares/auth');

// ============================================================
// CẤU HÌNH UPLOAD FILE VÀO RAM (MEMORY STORAGE)
// ============================================================
// Dùng memoryStorage để file không bị lưu xuống ổ cứng.
// Controller sẽ đọc req.file.buffer, mã hóa, rồi lưu Base64 vào DB.
const memoryStorage = multer.memoryStorage();
const memoryUpload = multer({
  storage: memoryStorage,
  limits: { fileSize: 5 * 1024 * 1024 }, // Giới hạn 5MB
});

/**
 * ============================================================
 * USER ROUTES
 * ------------------------------------------------------------
 * Base: /api/users
 * ============================================================
 */

// ============================================================
// 0. ROUTE KHÔNG YÊU CẦU XÁC THỰC (PHẢI ĐẶT TRƯỚC authenticate)
// ============================================================

/**
 * GET /api/users/:id/image/:type
 * API giải mã và trả về ảnh (Avatar/Cover)
 * Đặt trước authenticate để thẻ <img> có thể tải ảnh mà không cần token.
 */
router.get('/:id/image/:type', userController.getUserImage);

// ============================================================
// TẤT CẢ CÁC ROUTE BÊN DƯỚI ĐỀU YÊU CẦU ĐĂNG NHẬP
// ============================================================
router.use(authenticate);

// ============================================================
// 1. PROFILE CỦA CHÍNH MÌNH
// ============================================================

router.get('/basic-list', userController.getBasicUsersList);

router.get('/me', userController.getMyProfile);

// Sử dụng memoryUpload thay vì uploadService.avatarUploader
router.put(
  '/me',
  memoryUpload.fields([
    { name: 'avatar', maxCount: 1 },
    { name: 'coverImage', maxCount: 1 },
  ]),
  userController.updateMyProfile
);

router.put('/me/theme', userController.updateTheme);

// ============================================================
// 2. SEARCH & LOOKUP
// ============================================================

router.get('/search', userController.searchUsers);
router.get('/online', userController.getOnlineUsers);
router.get('/department/:departmentId', userController.getUsersByDepartment);

// Route lấy danh sách Admin (dùng cho ChatSidebar)
router.get('/admins', userController.getAdmins);

// ============================================================
// 3. XEM PROFILE NGƯỜI KHÁC
// ============================================================

/**
 * GET /api/users/:id/profile
 * Xem profile của người khác (read-only)
 */
router.get('/:id/profile', userController.getUserProfile);

module.exports = router;