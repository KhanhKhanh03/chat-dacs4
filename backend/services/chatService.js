const Conversation = require('../models/Conversation');
const Message = require('../models/Message');
const User = require('../models/User');
const Document = require('../models/Document');
const cryptoService = require('./cryptoService');

/**
 * ============================================================
 * CHAT SERVICE
 * ============================================================
 */

class ChatService {
  // ============================================================
  // 1. CONVERSATION
  // ============================================================

  async getOrCreatePrivateConversation(userId1, userId2) {
    if (userId1.toString() === userId2.toString()) {
      throw new Error('Cannot create conversation with yourself');
    }
    return Conversation.findOrCreatePrivate(userId1, userId2);
  }

  async getOrCreateDepartmentConversation(departmentId, departmentName) {
    if (!departmentId) throw new Error('Department ID is required');
    return Conversation.findOrCreateDepartment(departmentId, departmentName);
  }

  async getConversationById(conversationId, userId) {
    const conv = await Conversation.findById(conversationId)
      .populate('members.user', 'fullName avatar role isOnline lastActiveAt department')
      .populate('lastMessage')
      .populate('department', 'name');

    if (!conv) throw new Error('Conversation not found');
    if (!conv.hasMember(userId)) {
      throw new Error('You are not a member of this conversation');
    }
    return conv;
  }

  async createGroupConversation(creatorId, data) {
    const { name, description = '', memberIds = [], avatar = 'none' } = data;

    if (!name || !name.trim()) {
      throw new Error('Group name is required');
    }
    if (!Array.isArray(memberIds) || memberIds.length < 2) {
      throw new Error('Nhóm phải có ít nhất 3 thành viên (bao gồm cả người tạo)');
    }

    const uniqueMemberIds = [
      ...new Set(
        memberIds.map((id) => id.toString()).filter((id) => id !== creatorId.toString())
      ),
    ];

    const members = await User.find({
      _id: { $in: uniqueMemberIds },
      status: 'active',
    }).select('_id');

    if (members.length !== uniqueMemberIds.length) {
      throw new Error('Some members are invalid or inactive');
    }

    const conv = await Conversation.create({
      type: 'group',
      name: name.trim(),
      description: description.trim(),
      avatar,
      createdBy: creatorId,
      members: [
        { user: creatorId, role: 'manager', joinedAt: new Date(), lastReadAt: new Date() },
        ...uniqueMemberIds.map((id) => ({
          user: id,
          role: 'member',
          joinedAt: new Date(),
          lastReadAt: new Date(),
        })),
      ],
      lastMessageAt: new Date(),
    });

    const creator = await User.findById(creatorId).select('fullName');
    await this._createSystemMessage(
      conv._id,
      creatorId,
      `${creator.fullName} đã tạo nhóm "${name.trim()}"`
    );

    return conv;
  }

  async updateGroupAvatar(conversationId, userId, avatarUrl) {
    const conv = await this.getConversationById(conversationId, userId);
    
    if (conv.type !== 'group' && conv.type !== 'company') {
      throw new Error('Chỉ có thể đổi avatar cho nhóm hoặc phòng ban');
    }

    conv.avatar = avatarUrl;
    await conv.save();

    const user = await User.findById(userId).select('fullName');
    await this._createSystemMessage(
      conversationId,
      userId,
      `${user.fullName} đã thay đổi ảnh đại diện của nhóm`
    );

    return conv;
  }

  async updateGroupInfo(conversationId, userId, { name, description }) {
    const conv = await this.getConversationById(conversationId, userId);
    if (conv.type !== 'group') throw new Error('Not a group conversation');
    if (!conv.isManager(userId)) throw new Error('Only manager can update group info');

    if (name && name.trim()) conv.name = name.trim();
    if (description !== undefined) conv.description = description.trim();
    await conv.save();
    return conv;
  }

  async transferManager(conversationId, currentManagerId, newManagerId) {
    const conv = await this.getConversationById(conversationId, currentManagerId);
    if (conv.type !== 'group') throw new Error('Not a group conversation');
    if (!conv.isManager(currentManagerId)) throw new Error('Only current manager can transfer');
    if (!conv.hasMember(newManagerId)) throw new Error('New manager must be a member');
    if (currentManagerId.toString() === newManagerId.toString()) {
      throw new Error('You are already the manager');
    }

    conv.transferManager(newManagerId);
    await conv.save();

    const [oldM, newM] = await Promise.all([
      User.findById(currentManagerId).select('fullName'),
      User.findById(newManagerId).select('fullName'),
    ]);
    await this._createSystemMessage(
      conversationId,
      currentManagerId,
      `${oldM.fullName} đã chuyển quyền quản lý nhóm cho ${newM.fullName}`
    );

    return conv;
  }

  async kickMember(conversationId, managerId, memberId) {
    const conv = await this.getConversationById(conversationId, managerId);
    if (conv.type !== 'group') throw new Error('Not a group conversation');
    if (!conv.isManager(managerId)) throw new Error('Only manager can kick members');
    if (managerId.toString() === memberId.toString()) {
      throw new Error('You cannot kick yourself. Use "Leave group" instead');
    }
    if (!conv.hasMember(memberId)) throw new Error('User is not a member of this group');

    conv.removeMember(memberId);
    await conv.save();

    const [m, kicked] = await Promise.all([
      User.findById(managerId).select('fullName'),
      User.findById(memberId).select('fullName'),
    ]);
    await this._createSystemMessage(
      conversationId,
      managerId,
      `${m.fullName} đã mời ${kicked.fullName} ra khỏi nhóm`
    );

    return conv;
  }

  async leaveGroup(conversationId, userId) {
    const conv = await this.getConversationById(conversationId, userId);
    if (conv.type !== 'group') throw new Error('Not a group conversation');
    if (!conv.hasMember(userId)) throw new Error('You are not a member');

    const member = conv.getMember(userId);
    const wasManager = member.role === 'manager';

    if (wasManager) {
      const otherMembers = conv.members
        .filter((m) => (m.user?._id || m.user).toString() !== userId.toString())
        .sort((a, b) => new Date(a.joinedAt) - new Date(b.joinedAt));

      if (otherMembers.length > 0) {
        conv.transferManager(otherMembers[0].user?._id || otherMembers[0].user);
      }
    }

    conv.removeMember(userId);

    if (conv.members.length === 0) {
      conv.isArchived = true;
    }
    await conv.save();

    const u = await User.findById(userId).select('fullName');
    await this._createSystemMessage(
      conversationId,
      userId,
      `${u.fullName} đã rời khỏi nhóm`
    );

    return conv;
  }

  // ============================================================
  // 2. MESSAGES (CÓ MÃ HÓA & REPLY)
  // ============================================================

  async sendMessage(conversationId, senderId, data) {
    // ⭐ Đã thêm replyTo vào destructuring
    const { type = 'text', content, linkPreview = null, replyTo = null } = data;

    if (!['text', 'link'].includes(type)) {
      throw new Error('Invalid message type for this method');
    }
    if (!content || !content.trim()) {
      throw new Error('Message content is required');
    }

    const conv = await this.getConversationById(conversationId, senderId);

    // 1. Tạo chữ ký (Hash)
    const signature = cryptoService.generateSignature(content.trim());
    // 2. Mã hóa nội dung
    const encryptedContent = cryptoService.encryptText(content.trim());

    const message = await Message.create({
      conversationId,
      senderId,
      type,
      content: encryptedContent,
      signature,
      replyTo: replyTo, // ⭐ Lưu ID tin nhắn được reply vào DB
      ...(type === 'link' && linkPreview ? { linkPreview } : {}),
    });

    conv.lastMessage = message._id;
    conv.lastMessageAt = new Date();
    conv.markRead(senderId);
    await conv.save();

    // Trả về kèm thông tin replyTo để Controller có thể populate
    const populated = await Message.findById(message._id).populate('senderId', 'fullName avatar').lean();
    return {
      ...populated,
      content: content.trim(), // Trả về nội dung gốc (chưa mã hóa) cho Controller
    };
  }

  async sendFileMessage(conversationId, senderId, fileInfo) {
    const { url, name, size, mimeType } = fileInfo;
    if (!url || !name) throw new Error('File info is required');

    const type = mimeType && mimeType.startsWith('image/') ? 'image' : 'file';
    const conv = await this.getConversationById(conversationId, senderId);

    const message = await Message.create({
      conversationId,
      senderId,
      type,
      content: '',
      fileUrl: url,
      fileName: name,
      fileSize: size || null,
      mimeType: mimeType || null,
      signature: cryptoService.generateSignature(url),
    });

    conv.lastMessage = message._id;
    conv.lastMessageAt = new Date();
    conv.markRead(senderId);
    await conv.save();

    const populated = await Message.findById(message._id).populate('senderId', 'fullName avatar').lean();
    return populated;
  }

  /**
   * Thu hồi tin nhắn (Hard Delete)
   */
  async revokeMessage(messageId, userId) {
    try {
      const message = await Message.findById(messageId);
      if (!message) throw new Error('Không tìm thấy tin nhắn hoặc tin nhắn đã bị thu hồi');

      if (message.senderId.toString() !== userId.toString()) {
        throw new Error('Bạn không có quyền thu hồi tin nhắn này');
      }

      const conversationId = message.conversationId;

      // 1. Nếu là tin nhắn file/ảnh -> Xóa Document tương ứng
      if ((message.type === 'file' || message.type === 'image') && message.fileId) {
        await Document.findByIdAndDelete(message.fileId);
      }

      // 2. Xóa vĩnh viễn tin nhắn khỏi Database (Hard Delete)
      await Message.findByIdAndDelete(messageId);

      // 3. Trả về thông tin để Controller cập nhật Socket
      return { _id: messageId, conversationId };

    } catch (error) {
      throw error;
    }
  }

  async _createSystemMessage(conversationId, senderId, content) {
    const encryptedContent = cryptoService.encryptText(content);
    const signature = cryptoService.generateSignature(content);

    const message = await Message.create({
      conversationId,
      senderId,
      type: 'system',
      content: encryptedContent,
      signature,
    });

    await Conversation.findByIdAndUpdate(conversationId, {
      lastMessage: message._id,
      lastMessageAt: new Date(),
    });

    return { ...message.toObject(), content };
  }

  async getMessages(conversationId, userId, { before = null, limit = 30 } = {}) {
    await this.getConversationById(conversationId, userId);

    const query = { conversationId, deleted: false };
    if (before) {
      const anchor = await Message.findById(before).select('createdAt').lean();
      if (anchor) query.createdAt = { $lt: anchor.createdAt };
    }

    // Đã populate replyTo để lấy nội dung tin nhắn gốc
    const messages = await Message.find(query)
      .sort({ createdAt: -1 })
      .limit(Math.min(limit, 100))
      .populate('senderId', 'fullName avatar role')
      .populate({ path: 'replyTo', populate: { path: 'senderId', select: 'fullName' } })
      .lean();

    const decryptedMessages = messages.map((msg) => ({
      ...msg,
      content: msg.content ? cryptoService.decryptText(msg.content) : '',
      // Giải mã luôn nội dung tin nhắn được reply (nếu có)
      ...(msg.replyTo && msg.replyTo.content ? { replyTo: { ...msg.replyTo, content: cryptoService.decryptText(msg.replyTo.content) } } : {})
    }));

    return decryptedMessages.reverse();
  }

  async markAsRead(conversationId, userId, messageId = null) {
    const conv = await Conversation.findById(conversationId);
    if (!conv) throw new Error('Conversation not found');
    if (!conv.hasMember(userId)) throw new Error('Not a member');

    let readAt = new Date();
    if (messageId) {
      const msg = await Message.findById(messageId).select('createdAt').lean();
      if (msg) readAt = msg.createdAt;
    }

    conv.markRead(userId, readAt);
    await conv.save();

    await Message.updateMany(
      {
        conversationId,
        senderId: { $ne: userId },
        'readBy.user': { $ne: userId },
        createdAt: { $lte: readAt },
      },
      { $push: { readBy: { user: userId, readAt: new Date() } } }
    );

    return { success: true, readAt };
  }

  async getTotalUnread(userId) {
    const conversations = await Conversation.find({
      'members.user': userId,
      'members.isArchived': { $ne: true },
    }).lean();

    let total = 0;
    for (const conv of conversations) {
      const member = conv.members.find(
        (m) => (m.user?._id || m.user).toString() === userId.toString()
      );
      if (!member) continue;
      const lastReadAt = member.lastReadAt || null;

      const count = await Message.countDocuments({
        conversationId: conv._id,
        senderId: { $ne: userId },
        deleted: false,
        ...(lastReadAt ? { createdAt: { $gt: lastReadAt } } : {}),
      });
      total += count;
    }
    return total;
  }

  async getFirstUnread(conversationId, userId) {
    const conv = await Conversation.findById(conversationId);
    if (!conv) throw new Error('Conversation not found');
    const member = conv.getMember(userId);
    if (!member || !member.lastReadAt) return null;

    const msg = await Message.findOne({
      conversationId,
      senderId: { $ne: userId },
      deleted: false,
      createdAt: { $gt: member.lastReadAt },
    })
      .sort({ createdAt: 1 })
      .select('_id content createdAt senderId')
      .lean();

    if (msg) msg.content = cryptoService.decryptText(msg.content);
    return msg;
  }

  // ============================================================
  // 3. SEARCH & MEDIA
  // ============================================================

  async searchMessages(conversationId, userId, keyword, limit = 30) {
    await this.getConversationById(conversationId, userId);
    if (!keyword || !keyword.trim()) return [];

    const messages = await Message.find({ conversationId, deleted: false })
      .sort({ createdAt: -1 })
      .limit(200)
      .populate('senderId', 'fullName avatar')
      .lean();

    const lowerKeyword = keyword.trim().toLowerCase();
    
    const results = messages
      .map((msg) => ({
        ...msg,
        content: msg.content ? cryptoService.decryptText(msg.content) : '',
      }))
      .filter((msg) => msg.content && msg.content.toLowerCase().includes(lowerKeyword))
      .slice(0, limit);

    return results;
  }

  async getFiles(conversationId, userId) {
    await this.getConversationById(conversationId, userId);
    return Message.find({ conversationId, type: 'file', deleted: false })
      .sort({ createdAt: -1 })
      .populate('senderId', 'fullName avatar')
      .lean();
  }

  async getImages(conversationId, userId) {
    await this.getConversationById(conversationId, userId);
    return Message.find({ conversationId, type: 'image', deleted: false })
      .sort({ createdAt: -1 })
      .populate('senderId', 'fullName avatar')
      .lean();
  }

  async getLinks(conversationId, userId) {
    await this.getConversationById(conversationId, userId);
    
    const messages = await Message.find({ 
      conversationId, 
      deleted: false,
      $or: [
        { type: 'link' },
        { type: 'text', content: { $regex: 'https?://', $options: 'i' } }
      ]
    })
      .sort({ createdAt: -1 })
      .populate('senderId', 'fullName avatar')
      .lean();

    return messages.map((msg) => ({
      ...msg,
      content: msg.content ? cryptoService.decryptText(msg.content) : '',
    }));
  }

  // ============================================================
  // 4. GROUP MEMBERS
  // ============================================================

  async getGroupMembers(conversationId, userId) {
    const conv = await this.getConversationById(conversationId, userId);
    if (conv.type !== 'group') throw new Error('Not a group conversation');
    await conv.populate('members.user', 'fullName avatar role department isOnline lastActiveAt');

    return conv.members.map((m) => ({
      user: m.user,
      role: m.role,
      joinedAt: m.joinedAt,
    }));
  }

  async addMember(conversationId, managerId, newMemberIds) {
    const conv = await this.getConversationById(conversationId, managerId);
    if (conv.type !== 'group') throw new Error('Not a group conversation');
    if (!conv.isManager(managerId)) throw new Error('Only manager can add members');

    const ids = Array.isArray(newMemberIds) ? newMemberIds : [newMemberIds];
    const validUsers = await User.find({
      _id: { $in: ids },
      status: 'active',
    }).select('_id fullName');

    const addedNames = [];
    for (const u of validUsers) {
      if (!conv.hasMember(u._id)) {
        conv.addMember(u._id, 'member');
        addedNames.push(u.fullName);
      }
    }

    if (addedNames.length === 0) throw new Error('No new members to add');
    await conv.save();

    const m = await User.findById(managerId).select('fullName');
    await this._createSystemMessage(
      conversationId,
      managerId,
      `${m.fullName} đã thêm ${addedNames.join(', ')} vào nhóm`
    );

    return conv;
  }
}

module.exports = new ChatService();