const express = require('express');
const router = express.Router();

const chatController = require('../controllers/chatController');
const uploadService = require('../services/uploadService');
const { authenticate } = require('../middlewares/auth'); // middleware JWT

/**
 * ============================================================
 * CHAT ROUTES
 * ============================================================
 */

// Áp dụng middleware auth cho toàn bộ route chat
router.use(authenticate);

// ============================================================
// 1. CONVERSATIONS
// ============================================================
router.get('/conversations', chatController.getConversations);
router.post('/direct/:userId', chatController.openDirectConversation);
router.get('/conversations/:id', chatController.getConversationDetail);

// ============================================================
// 2. GROUP MANAGEMENT
// ============================================================
router.post('/groups', chatController.createGroup);
router.put(
  '/groups/:id/avatar',
  uploadService.avatarUploader.single('avatar'),
  chatController.updateGroupAvatar
);
router.put('/groups/:id/info', chatController.updateGroupInfo);
router.put('/groups/:id/manager', chatController.transferManager);
router.delete('/groups/:id/members/:memberId', chatController.kickMember);
router.post('/groups/:id/leave', chatController.leaveGroup);
router.post('/groups/:id/members', chatController.addMembers);
router.get('/groups/:id/members', chatController.getGroupMembers);

// ============================================================
// 3. MESSAGES
// ============================================================
router.get('/conversations/:id/messages', chatController.getMessages);
router.post('/conversations/:id/messages', chatController.sendMessage);
router.post(
  '/conversations/:id/messages/file',
  uploadService.chatUploader.single('file'),
  chatController.sendFileMessage
);
router.delete('/messages/:messageId', chatController.revokeMessage);
router.post('/conversations/:id/read', chatController.markAsRead);
router.get('/conversations/:id/unread-first', chatController.getFirstUnread);

// ============================================================
// 4. SEARCH & MEDIA
// ============================================================
router.get('/conversations/:id/search', chatController.searchMessages);
router.get('/conversations/:id/files', chatController.getFiles);
router.get('/conversations/:id/images', chatController.getImages);
router.get('/conversations/:id/links', chatController.getLinks);
router.get('/images/:messageId', chatController.getImageFile);
router.get('/files/:messageId/download', chatController.downloadFile);

// ============================================================
// 5. GLOBAL
// ============================================================
router.get('/unread', chatController.getTotalUnread);
router.get('/search', chatController.globalSearch);

// Ghim tin nhắn
router.patch('/messages/:messageId/pin', chatController.pinMessage);
router.patch('/messages/:messageId/unpin', chatController.unpinMessage);
router.get('/conversations/:id/pinned', chatController.getPinnedMessages);

// ============================================================
// 6. AI FEATURES (BỔ SUNG)
// ============================================================
router.post('/conversations/:id/summarize', chatController.summarizeUnread);
router.get('/conversations/:id/smart-search', chatController.smartSearch);

module.exports = router;