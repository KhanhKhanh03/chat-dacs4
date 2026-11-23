const express = require('express');
const router = express.Router();

const departmentController = require('../controllers/departmentController');
const { authenticate } = require('../middlewares/auth');

/**
 * ============================================================
 * DEPARTMENT ROUTES
 * ------------------------------------------------------------
 * Base: /api/departments
 * Tất cả route yêu cầu đăng nhập
 *
 * Lưu ý: Các route admin (create/update/delete) đã nằm trong
 * adminRoutes.js (/api/admin/departments).
 * File này chỉ chứa các route public cho user đã login.
 * ============================================================
 */

router.use(authenticate);

// ============================================================
// 1. PUBLIC ROUTES (cho user đã login)
// ============================================================

/**
 * GET /api/departments
 * Lấy danh sách department (hỗ trợ ?q=keyword để tìm theo tên)
 */
router.get('/', departmentController.getAllDepartments);

/**
 * GET /api/departments/search?q=keyword
 * Tìm kiếm department theo tên
 */
router.get('/search', departmentController.searchDepartments);

/**
 * GET /api/departments/:id
 * Lấy chi tiết 1 department
 */
router.get('/:id', departmentController.getDepartmentById);

/**
 * GET /api/departments/:id/members
 * Lấy danh sách member của department
 * Sort: manager trước, employee sau, tên A-Z
 */
router.get('/:id/members', departmentController.getDepartmentMembers);

module.exports = router;