const express = require('express');
const router = express.Router();

// Controller
const authController = require('../controllers/authController');

// Middleware xác thực
const { authenticate } = require('../middlewares/auth');

// Upload service (lưu file vào ổ đĩa, trả URL)
const uploadService = require('../services/uploadService');

/**
 * ============================================================
 * AUTH ROUTES
 * ------------------------------------------------------------
 * Base: /api/auth
 * - Public: login, refresh
 * - Protected: me, logout, check-password, password, profile,
 *              avatar, theme
 * ============================================================
 */

// ============================================================
// 1. PUBLIC ROUTES
// ============================================================

/**
 * POST /api/auth/login
 * Đăng nhập — trả về accessToken + refreshToken + user
 */
router.post('/login', authController.login);

/**
 * POST /api/auth/refresh
 * Cấp lại access token từ refresh token
 * Body: { refreshToken }
 */
router.post('/refresh', authController.refresh);

// ============================================================
// 2. PROTECTED ROUTES (yêu cầu đăng nhập)
// ============================================================

/**
 * POST /api/auth/logout
 * Đăng xuất (client tự xóa token, server trả success)
 */
router.post('/logout', authenticate, authController.logout);

/**
 * GET /api/auth/me
 * Lấy thông tin user hiện tại (dùng để verify phiên khi F5)
 */
router.get('/me', authenticate, authController.getMe);

/**
 * POST /api/auth/check-password
 * Kiểm tra mật khẩu hiện tại (dùng real-time trong ProfilePage)
 * Body: { password }
 */
router.post(
  '/check-password',
  authenticate,
  authController.checkPassword
);

/**
 * PUT /api/auth/password
 * Đổi mật khẩu
 * Body: { oldPassword, newPassword }
 */
router.put('/password', authenticate, authController.changePassword);

/**
 * PUT /api/auth/profile
 * Cập nhật profile (multipart: avatar, coverImage)
 * Body: { fullName?, email?, phone?, address?, bio?, skills? }
 */
router.put(
  '/profile',
  authenticate,
  uploadService.avatarUploader.fields([
    { name: 'avatar', maxCount: 1 },
    { name: 'coverImage', maxCount: 1 },
  ]),
  authController.updateProfile
);

/**
 * POST /api/auth/avatar
 * Đổi avatar riêng (multipart: field "avatar")
 */
router.post(
  '/avatar',
  authenticate,
  uploadService.avatarUploader.single('avatar'),
  authController.updateAvatar
);

/**
 * PUT /api/auth/theme
 * Lưu theme sáng/tối
 * Body: { theme: 'light' | 'dark' }
 */
router.put('/theme', authenticate, authController.updateTheme);

module.exports = router;