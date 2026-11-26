const chatService = require('../services/chatService');
const chatOrderService = require('../services/chatOrderService');
const uploadService = require('../services/uploadService');
const cryptoService = require('../services/cryptoService');
const aiService = require('../services/aiService'); // AI Service
const Conversation = require('../models/Conversation');
const Message = require('../models/Message');
const User = require('../models/User');
const Department = require('../models/Department');
const Document = require('../models/Document');
const fs = require('fs');
const path = require('path');

/**
 * ============================================================
 * CHAT CONTROLLER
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
    if (!Array.isArray(memberIds) || memberIds.length < 2) {
      return res.status(400).json({ message: 'Cần ít nhất 2 thành viên khác (tổng 3 người)' });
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
// 3. MESSAGES (REPLY, PIN, ENCRYPT)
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
    let { type = 'text', content, linkPreview, replyTo } = req.body; 
    if (!content || !content.trim()) {
      return res.status(400).json({ message: 'Message content is required' });
    }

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
      type, content, linkPreview, replyTo, 
    });

    const populatedMessage = await Message.findById(message._id)
      .populate('senderId', 'fullName avatar role')
      .populate({ path: 'replyTo', populate: { path: 'senderId', select: 'fullName' } }) 
      .lean();

    if (populatedMessage.type === 'text' || populatedMessage.type === 'link') {
      populatedMessage.content = cryptoService.decryptText(populatedMessage.content);
    }
    
    if (populatedMessage.replyTo && populatedMessage.replyTo.content) {
      populatedMessage.replyTo.content = cryptoService.decryptText(populatedMessage.replyTo.content);
    }

    if (req.io) {
      req.io.to(req.params.id.toString()).emit('message:new', populatedMessage);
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
    if (!req.file) return res.status(400).json({ message: 'No file uploaded' });

    let fileBuffer;
    if (req.file.buffer) {
      fileBuffer = req.file.buffer;
    } else if (req.file.path && fs.existsSync(req.file.path)) {
      fileBuffer = fs.readFileSync(req.file.path);
    } else {
      return res.status(400).json({ message: 'File data not found' });
    }

    let encryptedBuffer = fileBuffer;
    if (cryptoService && cryptoService.encryptFile) {
      encryptedBuffer = cryptoService.encryptFile(fileBuffer);
    }

    const base64Data = encryptedBuffer.toString('base64');
    const mime = req.file.mimetype || 'application/octet-stream';
    const isImage = mime.startsWith('image/');
    
    let originalName = req.file.originalname;
    try {
      const decodedName = Buffer.from(req.file.originalname, 'latin1').toString('utf8');
      if (decodedName) originalName = decodedName;
    } catch (e) {
      console.error('Lỗi decode tên file:', e);
    }

    let docType = 'other';
    if (isImage) docType = 'img';
    else if (mime === 'application/pdf') docType = 'pdf';
    else if (mime.includes('word') || mime.includes('officedocument.wordprocessing')) docType = 'doc';
    else if (mime.includes('excel') || mime.includes('spreadsheet')) docType = 'excel';

    const doc = await Document.create({
      name: originalName,
      type: docType,
      size: req.file.size,
      url: '',
      data: `data:${mime};base64,${base64Data}`,
      folder: 'chat',
      scope: 'department',
      uploader: req.user._id,
      task: null,
      messageId: null,
    });

    const messageType = isImage ? 'image' : 'file';
    const message = await Message.create({
      conversationId: req.params.id,
      senderId: req.user._id,
      type: messageType,
      content: '',
      fileId: doc._id,
      fileName: originalName,
      fileSize: req.file.size,
      mimeType: mime,
    });

    doc.messageId = message._id;
    await doc.save();

    const conv = await Conversation.findById(req.params.id);
    if (conv) {
      conv.lastMessage = message._id;
      conv.lastMessageAt = new Date();
      conv.markRead(req.user._id);
      await conv.save();
    }

    if (req.file.path && fs.existsSync(req.file.path)) {
      try { fs.unlinkSync(req.file.path); } catch (e) { /* ignore */ }
    }

    const populatedMessage = await Message.findById(message._id)
      .populate('senderId', 'fullName avatar role')
      .lean();

    if (req.io) {
      req.io.to(req.params.id.toString()).emit('message:new', populatedMessage);
    }

    res.status(201).json(populatedMessage);
  } catch (err) {
    console.error('sendFileMessage error:', err);
    if (req.file?.path && fs.existsSync(req.file.path)) {
      try { fs.unlinkSync(req.file.path); } catch (e) { /* ignore */ }
    }
    const status = err.message.includes('not a member') ? 403 : 400;
    res.status(status).json({ message: err.message });
  }
};

exports.getImageFile = async (req, res) => {
  try {
    const { messageId } = req.params;
    const message = await Message.findById(messageId).populate('fileId');

    if (!message) {
      return res.status(404).json({ message: 'Message not found' });
    }

    const conv = await Conversation.findById(message.conversationId);
    if (!conv || !conv.hasMember(req.user._id)) {
      return res.status(403).json({ message: 'Bạn không có quyền xem ảnh này' });
    }

    let finalBuffer = null;
    let mimeType = message.mimeType || 'image/jpeg';

    if (message.fileId && message.fileId.data) {
      const doc = message.fileId;
      const match = /^data:(.+);base64,(.+)$/.exec(doc.data);
      
      if (match) {
        const [, mime, b64] = match;
        mimeType = mime || mimeType;
        let rawBuffer = Buffer.from(b64, 'base64');

        if (cryptoService && cryptoService.decryptFile) {
          try { rawBuffer = cryptoService.decryptFile(rawBuffer); } catch (e) { console.error('Lỗi giải mã:', e); }
        }
        finalBuffer = rawBuffer;
      }
    }

    if (finalBuffer) {
      res.setHeader('Content-Type', mimeType);
      res.setHeader('Cache-Control', 'private, max-age=3600');
      return res.send(finalBuffer);
    }

    return res.status(404).json({ message: 'Không tìm thấy file ảnh trên hệ thống' });
  } catch (err) {
    console.error('getImageFile error:', err);
    res.status(500).json({ message: 'Lỗi khi tải ảnh' });
  }
};

exports.downloadFile = async (req, res) => {
  try {
    const { messageId } = req.params;
    const message = await Message.findById(messageId).populate('fileId');

    if (!message) {
      return res.status(404).json({ message: 'Message not found' });
    }

    const conv = await Conversation.findById(message.conversationId);
    if (!conv || !conv.hasMember(req.user._id)) {
      return res.status(403).json({ message: 'Bạn không có quyền tải file này' });
    }

    if (message.fileId && message.fileId.data) {
      const doc = message.fileId;
      const match = /^data:(.+);base64,(.+)$/.exec(doc.data);
      if (!match) return res.status(400).json({ message: 'Invalid file data format' });

      const [, mime, b64] = match;
      let finalBuffer = Buffer.from(b64, 'base64');

      if (cryptoService && cryptoService.decryptFile) {
        finalBuffer = cryptoService.decryptFile(finalBuffer);
      }

      res.setHeader('Content-Type', mime || message.mimeType || 'application/octet-stream');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="${encodeURIComponent(doc.name)}"`
      );
      res.setHeader('Content-Length', finalBuffer.length);
      return res.send(finalBuffer);
    }

    return res.status(404).json({ message: 'File not found' });
  } catch (err) {
    console.error('downloadFile error:', err);
    res.status(500).json({ message: 'Lỗi khi tải file' });
  }
};

exports.revokeMessage = async (req, res) => {
  try {
    const { messageId } = req.params;
    
    const { conversationId } = await chatService.revokeMessage(messageId, req.user._id);

    if (req.io) {
      req.io.to(conversationId.toString()).emit('message:revoked', {
        messageId: messageId,
        conversationId: conversationId,
      });

      const conv = await Conversation.findById(conversationId).select('members').lean();
      const latestMessage = await Message.findOne({ conversationId })
        .sort({ createdAt: -1 })
        .populate('senderId', 'fullName avatar')
        .lean();

      if (latestMessage && (latestMessage.type === 'text' || latestMessage.type === 'link') && latestMessage.content) {
        latestMessage.content = cryptoService.decryptText(latestMessage.content);
      }

      conv?.members?.forEach((m) => {
        const uid = (m.user?._id || m.user).toString();
        req.io.to(`user:${uid}`).emit('chat:update-last-message', {
          conversationId: conversationId,
          lastMessage: latestMessage ? latestMessage : null,
          lastMessageAt: latestMessage ? latestMessage.createdAt : null,
        });
      });
    }
    
    res.json({ success: true, message: 'Đã thu hồi và xóa tin nhắn' });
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

// ============================================================
// 6. GHIM TIN NHẮN
// ============================================================

exports.pinMessage = async (req, res) => {
  try {
    const { messageId } = req.params;
    const message = await Message.findById(messageId);
    if (!message) return res.status(404).json({ message: 'Message not found' });
    
    const conv = await Conversation.findById(message.conversationId);
    if (!conv || !conv.hasMember(req.user._id)) {
      return res.status(403).json({ message: 'Bạn không có quyền' });
    }
    
    message.isPinned = true;
    message.pinnedBy = req.user._id;
    message.pinnedAt = new Date();
    await message.save();
    
    if (req.io) {
      req.io.to(message.conversationId.toString()).emit('message:pinned', {
        messageId: message._id,
        conversationId: message.conversationId,
        isPinned: true,
      });
    }
    res.json({ success: true, message });
  } catch (err) {
    console.error('pinMessage error:', err);
    res.status(400).json({ message: err.message });
  }
};

exports.unpinMessage = async (req, res) => {
  try {
    const { messageId } = req.params;
    const message = await Message.findById(messageId);
    if (!message) return res.status(404).json({ message: 'Message not found' });
    
    message.isPinned = false;
    message.pinnedBy = null;
    message.pinnedAt = null;
    await message.save();
    
    if (req.io) {
      req.io.to(message.conversationId.toString()).emit('message:pinned', {
        messageId: message._id,
        conversationId: message.conversationId,
        isPinned: false,
      });
    }
    res.json({ success: true });
  } catch (err) {
    console.error('unpinMessage error:', err);
    res.status(400).json({ message: err.message });
  }
};

exports.getPinnedMessages = async (req, res) => {
  try {
    const { id: conversationId } = req.params;
    const messages = await Message.find({ conversationId, isPinned: true, deleted: false })
      .populate('senderId', 'fullName avatar')
      .sort({ pinnedAt: -1 })
      .lean();
      
    const decrypted = messages.map(m => ({
      ...m,
      content: m.content ? cryptoService.decryptText(m.content) : ''
    }));
      
    res.json(decrypted);
  } catch (err) {
    console.error('getPinnedMessages error:', err);
    res.status(400).json({ message: err.message });
  }
};

// ============================================================
// 7. AI TÓM TẮT & TÌM KIẾM THÔNG MINH
// ============================================================

exports.summarizeUnread = async (req, res) => {
  try {
    const { id: conversationId } = req.params;
    const conv = await Conversation.findById(conversationId);
    if (!conv) return res.status(404).json({ message: 'Not found' });

    const member = conv.getMember(req.user._id);
    const lastReadAt = member?.lastReadAt || new Date(0);

    // Lấy 50 tin nhắn chưa đọc gần nhất
    const unread = await Message.find({
      conversationId,
      senderId: { $ne: req.user._id },
      createdAt: { $gt: lastReadAt },
      deleted: false,
    })
      .sort({ createdAt: -1 })
      .limit(50)
      .populate('senderId', 'fullName')
      .lean();

    if (unread.length === 0) {
      return res.json({ summary: 'Bạn đã đọc hết tin nhắn rồi, không có gì để tóm tắt!' });
    }

    const decrypted = unread.map(m => ({
      ...m,
      content: m.content ? cryptoService.decryptText(m.content) : ''
    }));

    const summary = await aiService.summarizeMessages(decrypted);
    res.json({ summary, count: unread.length });
  } catch (err) {
    console.error('summarizeUnread error:', err);
    res.status(500).json({ message: err.message || 'Lỗi khi tóm tắt tin nhắn' });
  }
};

exports.smartSearch = async (req, res) => {
  try {
    const { q } = req.query;
    if (!q || !q.trim()) return res.json({ answer: 'Vui lòng nhập câu hỏi' });

    // Lấy 100 tin nhắn gần nhất để AI đọc
    const messages = await Message.find({ conversationId: req.params.id, deleted: false })
      .sort({ createdAt: -1 })
      .limit(100)
      .populate('senderId', 'fullName')
      .lean();

    const decrypted = messages.map(m => ({
      ...m,
      content: m.content ? cryptoService.decryptText(m.content) : ''
    }));

    const answer = await aiService.searchWithAI(decrypted, q);
    res.json({ answer });
  } catch (err) {
    console.error('smartSearch error:', err);
    res.status(500).json({ message: err.message });
  }
};