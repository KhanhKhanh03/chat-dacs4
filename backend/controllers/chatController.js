const chatService = require('../services/chatService');
const chatOrderService = require('../services/chatOrderService');
const uploadService = require('../services/uploadService');
const cryptoService = require('../services/cryptoService');
const Conversation = require('../models/Conversation');
const Message = require('../models/Message');
const User = require('../models/User');
const Department = require('../models/Department');
const fs = require('fs');
const path = require('path');

/**
 * ============================================================
 * CHAT CONTROLLER
 * ------------------------------------------------------------
 * Xử lý HTTP request/response cho module Chat.
 * Tích hợp mã hóa AES-256 cho Tin nhắn và File.
 * ============================================================
 */

// ============================================================
// 1. CONVERSATIONS
// ============================================================

exports.getConversations = async (req, res) => {
  try {
    const conversations = await chatOrderService.getChatListForUser(req.user._id);
    res.json(conversations);
  } catch (err) {
    console.error('getConversations error:', err);
    res.status(500).json({ message: err.message || 'Failed to load conversations' });
  }
};

exports.openDirectConversation = async (req, res) => {
  try {
    const { userId } = req.params;
    if (userId === req.user._id.toString()) {
      return res.status(400).json({ message: 'Cannot chat with yourself' });
    }

    const target = await User.findById(userId).select('_id status');
    if (!target || target.status !== 'active') {
      return res.status(404).json({ message: 'User not found or inactive' });
    }

    const conv = await chatService.getOrCreatePrivateConversation(req.user._id, userId);

    const populated = await Conversation.findById(conv._id)
      .populate('members.user', 'fullName avatar role isOnline lastActiveAt department')
      .populate('lastMessage')
      .lean();

    if (req.io) {
      // Báo cho user kia biết để refresh list chat (nếu họ chưa có conversation này)
      req.io.to(`user:${userId}`).emit('chat:list:refresh');
    }

    res.json(populated);
  } catch (err) {
    console.error('openDirectConversation error:', err);
    res.status(500).json({ message: err.message || 'Failed to open conversation' });
  }
};

exports.getConversationDetail = async (req, res) => {
  try {
    const conv = await chatService.getConversationById(req.params.id, req.user._id);
    res.json(conv);
  } catch (err) {
    const status = err.message.includes('not found') ? 404
      : err.message.includes('not a member') ? 403 : 500;
    res.status(status).json({ message: err.message });
  }
};

// ============================================================
// 2. GROUP MANAGEMENT
// ============================================================

exports.createGroup = async (req, res) => {
  try {
    const { name, description, memberIds, avatar } = req.body;

    if (!name || !name.trim()) {
      return res.status(400).json({ message: 'Group name is required' });
    }
    if (!Array.isArray(memberIds) || memberIds.length === 0) {
      return res.status(400).json({ message: 'At least 1 member is required' });
    }

    const conv = await chatService.createGroupConversation(req.user._id, {
      name, description, memberIds, avatar,
    });

    const populated = await Conversation.findById(conv._id)
      .populate('members.user', 'fullName avatar role isOnline department')
      .populate('lastMessage')
      .lean();

    if (req.io) {
      populated.members.forEach((m) => {
        const uid = (m.user?._id || m.user).toString();
        req.io.to(`user:${uid}`).emit('chat:list:refresh');
        req.io.to(`user:${uid}`).emit('conversation:new', populated);
      });
    }

    res.status(201).json(populated);
  } catch (err) {
    console.error('createGroup error:', err);
    res.status(400).json({ message: err.message || 'Failed to create group' });
  }
};

exports.updateGroupAvatar = async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ message: 'No file uploaded' });

    const fileInfo = uploadService.buildFileInfo(req.file, 'avatars');

    const oldConv = await Conversation.findById(req.params.id).select('avatar').lean();
    if (oldConv?.avatar && oldConv.avatar !== 'none') {
      uploadService.deleteFile(oldConv.avatar);
    }

    const conv = await chatService.updateGroupAvatar(req.params.id, req.user._id, fileInfo.url);

    if (req.io) {
      req.io.to(req.params.id).emit('conversation:updated', {
        conversationId: req.params.id, avatar: conv.avatar,
      });
      const fullConv = await Conversation.findById(req.params.id).select('members').lean();
      fullConv?.members?.forEach((m) => {
        req.io.to(`user:${m.user?._id || m.user}`).emit('chat:list:refresh');
      });
    }

    res.json({ avatar: conv.avatar });
  } catch (err) {
    console.error('updateGroupAvatar error:', err);
    const status = err.message.includes('manager') ? 403 : 400;
    res.status(status).json({ message: err.message });
  }
};

exports.updateGroupInfo = async (req, res) => {
  try {
    const { name, description } = req.body;
    const conv = await chatService.updateGroupInfo(req.params.id, req.user._id, { name, description });

    if (req.io) {
      req.io.to(req.params.id).emit('conversation:updated', {
        conversationId: req.params.id, name: conv.name, description: conv.description,
      });
      const fullConv = await Conversation.findById(req.params.id).select('members').lean();
      fullConv?.members?.forEach((m) => {
        req.io.to(`user:${m.user?._id || m.user}`).emit('chat:list:refresh');
      });
    }
    res.json(conv);
  } catch (err) {
    console.error('updateGroupInfo error:', err);
    const status = err.message.includes('manager') ? 403 : 400;
    res.status(status).json({ message: err.message });
  }
};

exports.transferManager = async (req, res) => {
  try {
    const { newManagerId } = req.body;
    if (!newManagerId) return res.status(400).json({ message: 'newManagerId is required' });

    const conv = await chatService.transferManager(req.params.id, req.user._id, newManagerId);

    if (req.io) {
      req.io.to(req.params.id).emit('conversation:updated', {
        conversationId: req.params.id, members: conv.members,
      });
      req.io.to(req.params.id).emit('chat:list:refresh');
    }
    res.json({ success: true });
  } catch (err) {
    console.error('transferManager error:', err);
    const status = err.message.includes('manager') ? 403 : 400;
    res.status(status).json({ message: err.message });
  }
};

exports.kickMember = async (req, res) => {
  try {
    const { id, memberId } = req.params;
    const conv = await chatService.kickMember(id, req.user._id, memberId);

    if (req.io) {
      req.io.to(`user:${memberId}`).emit('chat:kicked', { conversationId: id });
      req.io.to(`user:${memberId}`).emit('chat:list:refresh');
      req.io.to(id).emit('conversation:updated', { conversationId: id, members: conv.members });
    }
    res.json({ success: true });
  } catch (err) {
    console.error('kickMember error:', err);
    const status = err.message.includes('manager') ? 403 : 400;
    res.status(status).json({ message: err.message });
  }
};

exports.leaveGroup = async (req, res) => {
  try {
    const conv = await chatService.leaveGroup(req.params.id, req.user._id);

    if (req.io) {
      req.io.to(`user:${req.user._id}`).emit('chat:left', { conversationId: req.params.id });
      req.io.to(`user:${req.user._id}`).emit('chat:list:refresh');
      req.io.to(req.params.id).emit('conversation:updated', { conversationId: req.params.id, members: conv.members });
    }
    res.json({ success: true });
  } catch (err) {
    console.error('leaveGroup error:', err);
    res.status(400).json({ message: err.message });
  }
};

exports.addMembers = async (req, res) => {
  try {
    const { memberIds } = req.body;
    if (!Array.isArray(memberIds) || memberIds.length === 0) {
      return res.status(400).json({ message: 'memberIds is required' });
    }

    const conv = await chatService.addMember(req.params.id, req.user._id, memberIds);

    if (req.io) {
      memberIds.forEach((mid) => req.io.to(`user:${mid}`).emit('chat:list:refresh'));
      req.io.to(req.params.id).emit('conversation:updated', { conversationId: req.params.id, members: conv.members });
    }
    res.json({ success: true });
  } catch (err) {
    console.error('addMembers error:', err);
    const status = err.message.includes('manager') ? 403 : 400;
    res.status(status).json({ message: err.message });
  }
};

exports.getGroupMembers = async (req, res) => {
  try {
    const members = await chatService.getGroupMembers(req.params.id, req.user._id);
    res.json(members);
  } catch (err) {
    console.error('getGroupMembers error:', err);
    res.status(400).json({ message: err.message });
  }
};

// ============================================================
// 3. MESSAGES (CÓ XỬ LÝ FILE MÃ HÓA)
// ============================================================

exports.getMessages = async (req, res) => {
  try {
    const { before, limit } = req.query;
    const messages = await chatService.getMessages(req.params.id, req.user._id, {
      before: before || null,
      limit: limit ? parseInt(limit, 10) : 30,
    });
    res.json(messages);
  } catch (err) {
    console.error('getMessages error:', err);
    const status = err.message.includes('not a member') ? 403 : 400;
    res.status(status).json({ message: err.message });
  }
};

exports.sendMessage = async (req, res) => {
  try {
    let { type = 'text', content, linkPreview } = req.body;
    if (!content || !content.trim()) {
      return res.status(400).json({ message: 'Message content is required' });
    }

    // Tự động nhận diện link
    const urlRegex = /^(https?:\/\/[^\s]+)$/i;
    if (type === 'text' && urlRegex.test(content.trim())) {
      type = 'link';
      if (!linkPreview) {
        try {
          const urlObj = new URL(content.trim());
          linkPreview = { url: content.trim(), title: urlObj.hostname, description: 'Nhấn để mở liên kết' };
        } catch {
          linkPreview = { url: content.trim(), title: content.trim() };
        }
      }
    }

    const message = await chatService.sendMessage(req.params.id, req.user._id, {
      type, content, linkPreview,
    });

    // Lấy lại thông tin đầy đủ của Message (bao gồm senderId) để gửi qua Socket
    const populatedMessage = await Message.findById(message._id)
      .populate('senderId', 'fullName avatar role')
      .lean();

    if (populatedMessage.type === 'text' || populatedMessage.type === 'link') {
      populatedMessage.content = cryptoService.decryptText(populatedMessage.content);
    }

    if (req.io) {
      // 1. Bắn tin nhắn mới tới tất cả mọi người trong phòng chat (bao gồm cả người gửi)
      req.io.to(req.params.id.toString()).emit('message:new', populatedMessage);

      // 2. Báo cho tất cả member trong conversation cập nhật lại Sidebar (tin nhắn cuối)
      const conv = await Conversation.findById(req.params.id).select('members').lean();
      conv?.members?.forEach((m) => {
        const uid = (m.user?._id || m.user).toString();
        req.io.to(`user:${uid}`).emit('chat:list:refresh');
      });
    }

    res.status(201).json(populatedMessage);
  } catch (err) {
    console.error('sendMessage error:', err);
    const status = err.message.includes('not a member') ? 403 : 400;
    res.status(status).json({ message: err.message });
  }
};

exports.sendFileMessage = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: 'No file uploaded' });
    }

    const filePath = req.file.path;
    const fileBuffer = fs.readFileSync(filePath);

    if (cryptoService && cryptoService.encryptFile) {
      const encryptedBuffer = cryptoService.encryptFile(fileBuffer);
      fs.writeFileSync(filePath, encryptedBuffer);
    }

    const fileInfo = uploadService.buildFileInfo(req.file, 'chat');

    const message = await chatService.sendFileMessage(req.params.id, req.user._id, fileInfo);

    const populatedMessage = await Message.findById(message._id)
      .populate('senderId', 'fullName avatar role')
      .lean();

    if (req.io) {
      req.io.to(req.params.id.toString()).emit('message:new', populatedMessage);
      const conv = await Conversation.findById(req.params.id).select('members').lean();
      conv?.members?.forEach((m) => {
        const uid = (m.user?._id || m.user).toString();
        req.io.to(`user:${uid}`).emit('chat:list:refresh');
      });
    }

    res.status(201).json(populatedMessage);
  } catch (err) {
    console.error('sendFileMessage error:', err);
    if (req.file) {
      const fileInfo = uploadService.buildFileInfo(req.file, 'chat');
      uploadService.deleteFile(fileInfo.url);
    }
    const status = err.message.includes('not a member') ? 403 : 400;
    res.status(status).json({ message: err.message });
  }
};

exports.downloadFile = async (req, res) => {
  try {
    const { messageId } = req.params;
    const message = await Message.findById(messageId);
    
    if (!message || !message.fileUrl) {
      return res.status(404).json({ message: 'File not found' });
    }

    const conv = await Conversation.findById(message.conversationId);
    if (!conv || !conv.hasMember(req.user._id)) {
      return res.status(403).json({ message: 'Bạn không có quyền tải file này' });
    }

    const relativePath = message.fileUrl.replace('/uploads/', '');
    const filePath = path.join(__dirname, '../uploads', relativePath);

    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ message: 'File not found on server' });
    }

    const encryptedBuffer = fs.readFileSync(filePath);
    let finalBuffer = encryptedBuffer;
    
    if (cryptoService && cryptoService.decryptFile) {
      finalBuffer = cryptoService.decryptFile(encryptedBuffer);
    }

    res.setHeader('Content-Type', message.mimeType || 'application/octet-stream');
    res.setHeader('Content-Disposition', `attachment; filename="${encodeURIComponent(message.fileName)}"`);
    res.send(finalBuffer);
  } catch (err) {
    console.error('downloadFile error:', err);
    res.status(500).json({ message: 'Lỗi khi tải file' });
  }
};

exports.revokeMessage = async (req, res) => {
  try {
    const { messageId } = req.params;
    const message = await chatService.revokeMessage(messageId, req.user._id);

    if (req.io) {
      req.io.to(message.conversationId.toString()).emit('message:revoked', {
        messageId: message._id, conversationId: message.conversationId,
      });
      const conv = await Conversation.findById(message.conversationId).select('members').lean();
      conv?.members?.forEach((m) => {
        const uid = (m.user?._id || m.user).toString();
        req.io.to(`user:${uid}`).emit('chat:list:refresh');
      });
    }
    res.json({ success: true, message });
  } catch (err) {
    console.error('revokeMessage error:', err);
    res.status(400).json({ message: err.message });
  }
};

exports.markAsRead = async (req, res) => {
  try {
    const { messageId } = req.body;
    const result = await chatService.markAsRead(req.params.id, req.user._id, messageId || null);

    if (req.io) {
      req.io.to(req.params.id.toString()).emit('message:read', {
        conversationId: req.params.id, 
        userId: req.user._id, 
        readAt: result.readAt,
      });
    }
    res.json(result);
  } catch (err) {
    console.error('markAsRead error:', err);
    res.status(400).json({ message: err.message });
  }
};

exports.getTotalUnread = async (req, res) => {
  try {
    const total = await chatService.getTotalUnread(req.user._id);
    res.json({ total });
  } catch (err) {
    console.error('getTotalUnread error:', err);
    res.status(500).json({ message: err.message });
  }
};

exports.getFirstUnread = async (req, res) => {
  try {
    const message = await chatService.getFirstUnread(req.params.id, req.user._id);
    res.json(message || null);
  } catch (err) {
    console.error('getFirstUnread error:', err);
    res.status(400).json({ message: err.message });
  }
};

// ============================================================
// 4. SEARCH & MEDIA
// ============================================================

exports.searchMessages = async (req, res) => {
  try {
    const { q } = req.query;
    if (!q || !q.trim()) return res.json([]);
    const results = await chatService.searchMessages(req.params.id, req.user._id, q);
    res.json(results);
  } catch (err) {
    console.error('searchMessages error:', err);
    res.status(400).json({ message: err.message });
  }
};

exports.getFiles = async (req, res) => {
  try {
    const files = await chatService.getFiles(req.params.id, req.user._id);
    res.json(files);
  } catch (err) {
    console.error('getFiles error:', err);
    res.status(400).json({ message: err.message });
  }
};

exports.getImages = async (req, res) => {
  try {
    const images = await chatService.getImages(req.params.id, req.user._id);
    res.json(images);
  } catch (err) {
    console.error('getImages error:', err);
    res.status(400).json({ message: err.message });
  }
};

exports.getLinks = async (req, res) => {
  try {
    const links = await chatService.getLinks(req.params.id, req.user._id);
    res.json(links);
  } catch (err) {
    console.error('getLinks error:', err);
    res.status(400).json({ message: err.message });
  }
};

// ============================================================
// 5. SEARCH USERS / DEPARTMENTS / GROUPS
// ============================================================

exports.globalSearch = async (req, res) => {
  try {
    const { q, type } = req.query;
    if (!q || !q.trim()) {
      return res.json({ users: [], departments: [], groups: [] });
    }

    const keyword = q.trim();
    const regex = { $regex: keyword, $options: 'i' };
    const result = { users: [], departments: [], groups: [] };

    if (!type || type === 'user') {
      result.users = await User.find({
        status: 'active',
        fullName: regex,
        _id: { $ne: req.user._id },
      }).select('fullName avatar role department isOnline').populate('department', 'name').limit(20).lean();
    }

    if (!type || type === 'department') {
      result.departments = await Department.find({ name: regex }).select('name').limit(20).lean();
    }

    if (!type || type === 'group') {
      result.groups = await Conversation.find({
        type: 'group',
        'members.user': req.user._id,
        name: regex,
        isArchived: { $ne: true },
      }).select('name avatar members').limit(20).lean();
    }

    res.json(result);
  } catch (err) {
    console.error('globalSearch error:', err);
    res.status(500).json({ message: err.message });
  }
};