const express = require('express');
const router = express.Router();

const userController = require('../controllers/userController');
const { authenticate } = require('../middlewares/auth');
const uploadService = require('../services/uploadService');
router.get('/admins', authenticate, userController.getAdmins);

/**
 * ============================================================
 * USER ROUTES
 * ------------------------------------------------------------
 * Base: /api/users
 * Tất cả route yêu cầu đăng nhập (authenticate)
 *
 * Bao gồm:
 * - Profile của chính mình (GET /me, PUT /me)
 * - Theme (PUT /me/theme)
 * - Xem profile người khác (GET /:id/profile)
 * - Search user (GET /search)
 * - User cùng department (GET /department/:departmentId)
 * - User đang online (GET /online)
 * ============================================================
 */

router.use(authenticate);
// Thêm dòng này để lấy danh sách nhân viên cơ bản cho mọi user
router.get('/basic-list', userController.getBasicUsersList);
// ============================================================
// 1. PROFILE CỦA CHÍNH MÌNH
// ============================================================

/**
 * GET /api/users/me
 * Lấy profile của chính mình
 */
router.get('/me', userController.getMyProfile);

/**
 * PUT /api/users/me
 * Cập nhật profile (multipart: avatar, coverImage)
 * Body: { fullName?, email?, phone?, address?, bio?, skills? }
 */
router.put(
  '/me',
  uploadService.avatarUploader.fields([
    { name: 'avatar', maxCount: 1 },
    { name: 'coverImage', maxCount: 1 },
  ]),
  userController.updateMyProfile
);

/**
 * PUT /api/users/me/theme
 * Lưu theme sáng/tối
 * Body: { theme: 'light' | 'dark' }
 */
router.put('/me/theme', userController.updateTheme);

// ============================================================
// 2. SEARCH & LOOKUP (đặt TRƯỚC /:id để tránh xung đột)
// ============================================================

/**
 * GET /api/users/search?q=keyword
 * Tìm user theo tên
 */
router.get('/search', userController.searchUsers);

/**
 * GET /api/users/online
 * Danh sách user đang online
 */
router.get('/online', userController.getOnlineUsers);

/**
 * GET /api/users/department/:departmentId
 * Danh sách user cùng department
 */
router.get('/department/:departmentId', userController.getUsersByDepartment);

// ============================================================
// 3. XEM PROFILE NGƯỜI KHÁC (đặt SAU các route cụ thể)
// ============================================================

/**
 * GET /api/users/:id/profile
 * Xem profile của người khác (read-only)
 * Dùng khi click avatar trong chat
 */
router.get('/:id/profile', userController.getUserProfile);

module.exports = router;