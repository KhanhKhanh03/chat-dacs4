const express = require('express');
const router = express.Router();

const chatController = require('../controllers/chatController');
const uploadService = require('../services/uploadService');
const { authenticate } = require('../middlewares/auth'); // middleware JWT

/**
 * ============================================================
 * CHAT ROUTES
 * ------------------------------------------------------------
 * Base: /api/chat
 * Tất cả route đều yêu cầu đăng nhập (authenticate)
 *
 * Lưu ý thứ tự route:
 * - Các route cụ thể (/unread, /search, /messages/:messageId, /files/:messageId) 
 *   phải đặt TRƯỚC các route có param động (/:id) để tránh bị match nhầm.
 * ============================================================
 */

// Áp dụng middleware auth cho toàn bộ route chat
router.use(authenticate);

// ============================================================
// 1. CONVERSATIONS
// ============================================================

// Lấy danh sách chat đã sắp xếp
router.get('/conversations', chatController.getConversations);

// Mở/tạo chat 1-1 với 1 user
router.post('/direct/:userId', chatController.openDirectConversation);

// Chi tiết 1 conversation
router.get('/conversations/:id', chatController.getConversationDetail);

// ============================================================
// 2. GROUP MANAGEMENT
// ============================================================

// Tạo group mới
router.post('/groups', chatController.createGroup);

// Đổi avatar group (multipart: field "avatar")
router.put(
  '/groups/:id/avatar',
  uploadService.avatarUploader.single('avatar'),
  chatController.updateGroupAvatar
);

// Đổi tên/mô tả group
router.put('/groups/:id/info', chatController.updateGroupInfo);

// Chuyển quyền manager
router.put('/groups/:id/manager', chatController.transferManager);

// Kick member
router.delete('/groups/:id/members/:memberId', chatController.kickMember);

// Rời group
router.post('/groups/:id/leave', chatController.leaveGroup);

// Thêm member vào group
router.post('/groups/:id/members', chatController.addMembers);

// Danh sách member của group
router.get('/groups/:id/members', chatController.getGroupMembers);

// ============================================================
// 3. MESSAGES
// ============================================================

// Load tin nhắn (phân trang: ?before=xxx&limit=30)
router.get('/conversations/:id/messages', chatController.getMessages);

// Gửi tin nhắn text/link
router.post('/conversations/:id/messages', chatController.sendMessage);

// Gửi file/ảnh (multipart: field "file")
router.post(
  '/conversations/:id/messages/file',
  uploadService.chatUploader.single('file'),
  chatController.sendFileMessage
);

// Thu hồi tin nhắn
router.delete('/messages/:messageId', chatController.revokeMessage);

// Đánh dấu đã đọc
router.post('/conversations/:id/read', chatController.markAsRead);

// Tin chưa đọc đầu tiên (cho divider "Unread messages")
router.get('/conversations/:id/unread-first', chatController.getFirstUnread);

// ============================================================
// 4. SEARCH & MEDIA
// ============================================================

// Tìm tin nhắn trong conversation: ?q=keyword
router.get('/conversations/:id/search', chatController.searchMessages);

// File đã gửi
router.get('/conversations/:id/files', chatController.getFiles);

// Ảnh đã gửi
router.get('/conversations/:id/images', chatController.getImages);

// Link đã gửi
router.get('/conversations/:id/links', chatController.getLinks);

// Tải ảnh (Giải mã, trả về blob) - Dùng cho MessageItem
router.get('/images/:messageId', chatController.getImageFile);

// Tải file (Giải mã, trả về blob) - Dùng cho MessageItem
router.get('/files/:messageId/download', chatController.downloadFile);

// ============================================================
// 5. GLOBAL (đặt sau các route cụ thể để tránh xung đột)
// ============================================================

// Tổng tin chưa đọc (cho badge sidebar)
router.get('/unread', chatController.getTotalUnread);

// Tìm kiếm toàn cục: ?q=keyword&type=user|department|group
router.get('/search', chatController.globalSearch);

module.exports = router;