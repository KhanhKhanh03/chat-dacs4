const Conversation = require('../models/Conversation');
const Message = require('../models/Message');
const User = require('../models/User');
const Department = require('../models/Department');
const mongoose = require('mongoose');
const cryptoService = require('./cryptoService'); 

/**
 * ============================================================
 * CHAT ORDER SERVICE
 * ------------------------------------------------------------
 * Logic hiển thị:
 * 1. Phòng ban (Company): Chỉ lấy phòng ban của user hiện tại.
 * 2. Manager & Employee: 
 *    - Mặc định: Chỉ hiện người CÙNG phòng ban.
 *    - Ngoại lệ: Nếu đã có tin nhắn -> Vẫn hiện.
 * 3. Admin: Luôn hiển thị mặc định (bất kể phòng ban).
 * 4. Group Project: Chỉ hiện nếu user đã tham gia.
 * 5. Thứ tự: Mặc định (Phòng ban -> Manager -> Employee/Admin A-Z) -> Đã chat (Mới nhất lên đầu).
 * ============================================================
 */

class ChatOrderService {
  async getChatListForUser(userId) {
    const user = await User.findById(userId).populate('department', 'name');
    if (!user) throw new Error('User not found');

    // 1. Đảm bảo các conversation mặc định đã tồn tại
    await this.ensureDefaultConversations(user);

    // 2. Lấy tất cả conversation mà user tham gia
    const allConversations = await Conversation.find({
      'members.user': userId,
    })
      .populate('lastMessage')
      .populate('members.user', 'fullName avatar role isOnline lastActiveAt department')
      .populate('department', 'name')
      .lean();

    // Lấy danh sách user CÙNG phòng ban
    const deptMembers = await User.find({
      department: user.department?._id,
      status: 'active',
      _id: { $ne: userId },
    }).select('_id role fullName').lean();
    
    // Lấy danh sách Admin
    const admins = await User.find({ role: 'admin', status: 'active' }).select('_id').lean();
    const adminIds = new Set(admins.map((a) => a._id.toString()));
    
    // Tạo Set chứa ID những người cùng phòng ban
    const deptMemberIds = new Set(deptMembers.map((m) => m._id.toString()));

    const validConvs = [];

    for (const conv of allConversations) {
      // Bỏ qua nếu user đã archive (ẩn)
      const myMember = conv.members.find((m) => (m.user?._id || m.user)?.toString() === userId.toString());
      if (myMember?.isArchived) continue;

      // Giải mã tin nhắn cuối
      if (conv.lastMessage && conv.lastMessage.content) {
        conv.lastMessage.content = cryptoService.decryptText(conv.lastMessage.content);
      }

      if (conv.type === 'company') {
        // 1. Phòng ban: Chỉ lấy đúng phòng ban của user
        if (conv.department?._id?.toString() === user.department?._id?.toString()) {
          validConvs.push(conv);
        }
      } else if (conv.type === 'group') {
        // 2. Group Project: Đã tham gia là hiện
        validConvs.push(conv);
      } else if (conv.type === 'private') {
        const otherMember = conv.members.find(
          (m) => (m.user?._id || m.user)?.toString() !== userId.toString()
        );
        if (!otherMember) continue;

        const otherId = (otherMember.user?._id || otherMember.user)?.toString();
        
        // 3. Private Chat:
        // - Cùng phòng ban -> Hiện
        // - Là Admin -> Hiện
        // - Đã có tin nhắn -> Hiện
        if (deptMemberIds.has(otherId) || adminIds.has(otherId) || !!conv.lastMessage) {
          validConvs.push(conv);
        }
      }
    }

    // ⭐ CHỐNG TRÙNG LẶP
    const uniqueMap = new Map();
    validConvs.forEach(c => uniqueMap.set(c._id.toString(), c));
    const uniqueConvs = Array.from(uniqueMap.values());

    // Sắp xếp thời gian
    const getTime = (item) => {
      if (item.lastMessageAt) return new Date(item.lastMessageAt).getTime();
      return 0;
    };

    uniqueConvs.sort((a, b) => {
      const timeA = getTime(a);
      const timeB = getTime(b);
      
      // 1. Đoạn chat có tin nhắn mới hơn thì nhảy lên đầu
      if (timeA !== timeB) return timeB - timeA;

      // 2. Nếu chưa chat, ưu tiên Phòng ban lên đầu
      if (a.type === 'company' && b.type !== 'company') return -1;
      if (a.type !== 'company' && b.type === 'company') return 1;

      // 3. Nếu cùng là private chưa chat, ưu tiên Manager
      if (a.type === 'private' && b.type === 'private') {
        const aRole = a.members.find((m) => (m.user?._id || m.user)?.toString() !== userId.toString())?.user?.role;
        const bRole = b.members.find((m) => (m.user?._id || m.user)?.toString() !== userId.toString())?.user?.role;
        const roleOrder = { manager: 0, employee: 1 };
        const aRoleVal = roleOrder[aRole] ?? 2;
        const bRoleVal = roleOrder[bRole] ?? 2;
        if (aRoleVal !== bRoleVal) return aRoleVal - bRoleVal;
      }
      
      // 4. Cuối cùng xếp theo tên A-Z
      const aName = a.name || '';
      const bName = b.name || '';
      return aName.localeCompare(bName);
    });

    return await Promise.all(
      uniqueConvs.map((conv) => this._enrichConversation(conv, userId))
    );
  }

  async _enrichConversation(conv, userId) {
    const member = conv.members.find(
      (m) => (m.user?._id || m.user)?.toString() === userId.toString()
    );
    const lastReadAt = member?.lastReadAt ? new Date(member.lastReadAt) : null;

    const unreadCount = await Message.countDocuments({
      conversationId: conv._id,
      senderId: { $ne: userId },
      deleted: false,
      ...(lastReadAt ? { createdAt: { $gt: lastReadAt } } : {}),
    });

    let displayName = conv.name;
    let displayAvatar = conv.avatar;
    let otherUser = null;

    if (conv.type === 'private') {
      otherUser = conv.members.find(
        (m) => (m.user?._id || m.user)?.toString() !== userId.toString()
      )?.user;
      displayName = otherUser?.fullName || 'Unknown';
      displayAvatar = otherUser?.avatar || 'none';
    } else if (conv.type === 'company') {
      displayName = conv.name || conv.department?.name || 'Department';
      displayAvatar = conv.avatar || 'none';
    }

    const isOnline = otherUser?.isOnline || false;
    const lastActiveAt = otherUser?.lastActiveAt || null;
    const myRole = member?.role || 'member';
    const isManager = myRole === 'manager';

    return {
      ...conv,
      displayName,
      displayAvatar,
      otherUser: otherUser
        ? {
            _id: otherUser._id,
            fullName: otherUser.fullName,
            avatar: otherUser.avatar,
            role: otherUser.role,
            department: otherUser.department,
            isOnline: otherUser.isOnline,
            lastActiveAt: otherUser.lastActiveAt,
          }
        : null,
      unreadCount,
      myRole,
      isManager,
      isOnline,
      lastActiveAt,
      lastReadAt,
    };
  }

  async ensureDefaultConversations(user) {
    if (!user.department) return;

    // 1. Tạo phòng ban
    const deptConv = await Conversation.findOrCreateDepartment(user.department._id, user.department.name);
    if (!deptConv.hasMember(user._id)) {
      deptConv.addMember(user._id, 'member');
      const newMember = deptConv.getMember(user._id);
      if (newMember) newMember.lastReadAt = new Date();
      await deptConv.save();
    }

    // 2. Tạo chat với thành viên CÙNG PHÒNG BAN (bao gồm cả Manager)
    const deptMembers = await User.find({
      department: user.department._id,
      status: 'active',
      _id: { $ne: user._id },
    }).select('_id').lean();

    for (const m of deptMembers) {
      const conv = await Conversation.findOrCreatePrivate(user._id, m._id);
      const myMember = conv.getMember(user._id);
      if (myMember && myMember.isArchived) {
        myMember.isArchived = false;
        await conv.save();
      }
    }

    // ⭐ 3. Tạo chat với TẤT CẢ ADMIN
    const admins = await User.find({ role: 'admin', status: 'active' })
      .select('_id')
      .lean();
    for (const admin of admins) {
      if (admin._id.toString() === user._id.toString()) continue;
      const conv = await Conversation.findOrCreatePrivate(user._id, admin._id);
      const myMember = conv.getMember(user._id);
      if (myMember && myMember.isArchived) {
        myMember.isArchived = false;
        await conv.save();
      }
    }
  }

  async handleDepartmentChange(userId, oldDepartmentId, newDepartmentId) {
    const user = await User.findById(userId).populate('department', 'name');
    if (!user) throw new Error('User not found');

    if (oldDepartmentId) {
      const oldDeptConv = await Conversation.findOne({ type: 'company', department: oldDepartmentId });
      if (oldDeptConv) {
        const member = oldDeptConv.getMember(userId);
        if (member) {
          member.isArchived = true;
          await oldDeptConv.save();
        }
      }
    }

    if (newDepartmentId) {
      const newDeptConv = await Conversation.findOrCreateDepartment(newDepartmentId, user.department?.name);
      if (!newDeptConv.hasMember(userId)) {
        newDeptConv.addMember(userId, 'member');
        const newMember = newDeptConv.getMember(userId);
        if (newMember) newMember.lastReadAt = new Date();
        await newDeptConv.save();
      } else {
        const member = newDeptConv.getMember(userId);
        if (member) {
          member.isArchived = false;
          await newDeptConv.save();
        }
      }
    }

    const directConvs = await Conversation.find({ type: 'private', 'members.user': userId }).populate('lastMessage');
    const newDeptMembers = await User.find({ department: newDepartmentId, status: 'active', _id: { $ne: userId } }).select('_id').lean();
    const newDeptMemberIds = new Set(newDeptMembers.map((m) => m._id.toString()));

    for (const conv of directConvs) {
      const otherMember = conv.members.find((m) => (m.user?._id || m.user)?.toString() !== userId.toString());
      if (!otherMember) continue;
      const otherId = (otherMember.user?._id || otherMember.user)?.toString();
      const isInNewDept = newDeptMemberIds.has(otherId);
      const hasMessages = !!conv.lastMessage;
      const myMember = conv.getMember(userId);
      if (!myMember) continue;

      // Đối với Admin, không archive (vẫn giữ hiển thị)
      const isAdmin = otherMember.user?.role === 'admin';
      
      if (isInNewDept || isAdmin) {
        myMember.isArchived = false;
      } else if (!hasMessages) {
        myMember.isArchived = true;
      }
    }

    await Promise.all(directConvs.map((c) => c.save()));
    return { success: true };
  }

  async ensureDepartmentConversation(userId) {
    const user = await User.findById(userId).populate('department', 'name');
    if (!user || !user.department) return null;

    const deptConv = await Conversation.findOrCreateDepartment(user.department._id, user.department.name);
    if (!deptConv.hasMember(userId)) {
      deptConv.addMember(userId, 'member');
      const newMember = deptConv.getMember(userId);
      if (newMember) newMember.lastReadAt = new Date();
      await deptConv.save();
    }

    return deptConv;
  }
}

module.exports = new ChatOrderService();