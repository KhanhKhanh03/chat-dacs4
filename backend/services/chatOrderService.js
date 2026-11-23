const Conversation = require('../models/Conversation');
const Message = require('../models/Message');
const User = require('../models/User');
const Department = require('../models/Department');
const mongoose = require('mongoose');
const cryptoService = require('./cryptoService'); // Import CryptoService để giải mã

/**
 * ============================================================
 * CHAT ORDER SERVICE
 * ------------------------------------------------------------
 * Chịu trách nhiệm:
 * 1. Sắp xếp list chat của user theo đúng thứ tự yêu cầu:
 *    - Department conversation (phòng ban hiện tại) — ĐẦU TIÊN
 *    - Direct conversations đã có tin nhắn — sort lastMessageAt DESC
 *    - Direct conversations mặc định (cùng department, chưa chat) — manager trước, tên A-Z
 *    - Group conversations — sort lastMessageAt DESC
 *    - Admin conversation — GHIM CỐ ĐỊNH Ở CUỐI
 * 2. Xử lý khi admin đổi department của user:
 *    - Department mới lên đầu
 *    - Chat cũ (có tin nhắn) xuống dưới
 *    - Tin nhắn KHÔNG mất
 * 3. Tự tạo conversation mặc định khi user login lần đầu
 * ============================================================
 */

class ChatOrderService {
  /**
   * Lấy danh sách chat đã sắp xếp cho 1 user
   * @param {String} userId - ID của user
   * @returns {Array} Danh sách conversation đã sort + metadata
   */
  async getChatListForUser(userId) {
    // 1. Lấy thông tin user hiện tại
    const user = await User.findById(userId).populate('department', 'name');
    if (!user) throw new Error('User not found');

    // 2. Đảm bảo các conversation mặc định đã tồn tại
    await this.ensureDefaultConversations(user);

    // 3. Lấy tất cả conversation mà user tham gia (chưa archive)
    const allConversations = await Conversation.find({
      'members.user': userId,
      'members.isArchived': { $ne: true },
    })
      .populate('lastMessage')
      .populate('members.user', 'fullName avatar role isOnline lastActiveAt department')
      .populate('department', 'name')
      .lean();

    // 4. Phân loại conversation
    const departmentConv = [];
    const directChatted = [];
    const directDefault = [];
    const groupConvs = [];
    const adminConv = [];

    // Lấy danh sách admin IDs để nhận diện admin conversation
    const adminUsers = await User.find({ role: 'admin', status: 'active' })
      .select('_id')
      .lean();
    const adminIds = adminUsers.map((a) => a._id.toString());

    // Lấy danh sách user cùng department (để nhận diện direct mặc định)
    const deptMembers = await User.find({
      department: user.department?._id,
      status: 'active',
      _id: { $ne: userId },
    })
      .select('_id role fullName')
      .lean();
    const deptMemberIds = new Set(deptMembers.map((m) => m._id.toString()));

    for (const conv of allConversations) {
      // GIẢI MÃ TIN NHẮN CUỐI CÙNG (Nếu có)
      if (conv.lastMessage && conv.lastMessage.content) {
        conv.lastMessage.content = cryptoService.decryptText(conv.lastMessage.content);
      }

      if (conv.type === 'company') {
        // Department conversation — chỉ lấy conversation của department HIỆN TẠI
        if (conv.department?._id?.toString() === user.department?._id?.toString()) {
          departmentConv.push(conv);
        }
      } else if (conv.type === 'group') {
        groupConvs.push(conv);
      } else if (conv.type === 'private') {
        // Xác định "người kia" trong conversation
        const otherMember = conv.members.find(
          (m) => (m.user?._id || m.user)?.toString() !== userId.toString()
        );
        if (!otherMember) continue;

        const otherId = (otherMember.user?._id || otherMember.user)?.toString();
        const isAdminConv = adminIds.includes(otherId);
        const hasMessages = !!conv.lastMessage;

        if (isAdminConv) {
          // Conversation với admin -> ghim cuối (dù có tin nhắn hay chưa)
          adminConv.push(conv);
        } else if (hasMessages) {
          // Direct đã có tin nhắn -> nhóm 2
          directChatted.push(conv);
        } else if (deptMemberIds.has(otherId)) {
          // Direct mặc định cùng department, chưa chat -> nhóm 3
          directDefault.push(conv);
        }
      }
    }

    // 5. Sắp xếp từng nhóm

    // Nhóm 1: Department — chỉ có 1, không cần sort
    departmentConv.sort((a, b) => {
      const aTime = a.lastMessageAt ? new Date(a.lastMessageAt).getTime() : 0;
      const bTime = b.lastMessageAt ? new Date(b.lastMessageAt).getTime() : 0;
      return bTime - aTime;
    });

    // Nhóm 2: Direct đã chat — sort lastMessageAt DESC
    directChatted.sort((a, b) => {
      const aTime = a.lastMessageAt ? new Date(a.lastMessageAt).getTime() : 0;
      const bTime = b.lastMessageAt ? new Date(b.lastMessageAt).getTime() : 0;
      return bTime - aTime;
    });

    // Nhóm 3: Direct mặc định — manager trước, employee sau, tên A-Z
    const deptMemberMap = new Map(deptMembers.map((m) => [m._id.toString(), m]));
    directDefault.sort((a, b) => {
      const aOther = a.members.find(
        (m) => (m.user?._id || m.user)?.toString() !== userId.toString()
      );
      const bOther = b.members.find(
        (m) => (m.user?._id || m.user)?.toString() !== userId.toString()
      );
      if (!aOther || !bOther) return 0;

      const aOtherId = (aOther.user?._id || aOther.user)?.toString();
      const bOtherId = (bOther.user?._id || bOther.user)?.toString();

      const aInfo = deptMemberMap.get(aOtherId);
      const bInfo = deptMemberMap.get(bOtherId);

      const roleOrder = { manager: 0, employee: 1, admin: 2 };
      const aRole = roleOrder[aInfo?.role] ?? 3;
      const bRole = roleOrder[bInfo?.role] ?? 3;
      if (aRole !== bRole) return aRole - bRole;

      const aName = (aInfo?.fullName || aOther.user?.fullName || '').toLowerCase();
      const bName = (bInfo?.fullName || bOther.user?.fullName || '').toLowerCase();
      return aName.localeCompare(bName);
    });

    // Nhóm 4: Group — sort lastMessageAt DESC
    groupConvs.sort((a, b) => {
      const aTime = a.lastMessageAt ? new Date(a.lastMessageAt).getTime() : 0;
      const bTime = b.lastMessageAt ? new Date(b.lastMessageAt).getTime() : 0;
      return bTime - aTime;
    });

    // Nhóm 5: Admin — ghim cuối, sort lastMessageAt DESC (nếu có nhiều admin)
    adminConv.sort((a, b) => {
      const aTime = a.lastMessageAt ? new Date(a.lastMessageAt).getTime() : 0;
      const bTime = b.lastMessageAt ? new Date(b.lastMessageAt).getTime() : 0;
      return bTime - aTime;
    });

    // 6. Gộp lại theo đúng thứ tự
    const ordered = [
      ...departmentConv,
      ...directChatted,
      ...directDefault,
      ...groupConvs,
      ...adminConv,
    ];

    // 7. Bổ sung metadata cho từng conversation
    const enriched = await Promise.all(
      ordered.map((conv) => this._enrichConversation(conv, userId))
    );

    return enriched;
  }

  /**
   * Bổ sung metadata cho conversation: unreadCount, otherUser, displayName, ...
   */
  async _enrichConversation(conv, userId) {
    const member = conv.members.find(
      (m) => (m.user?._id || m.user)?.toString() === userId.toString()
    );
    const lastReadAt = member?.lastReadAt ? new Date(member.lastReadAt) : null;

    // Đếm tin chưa đọc
    const unreadCount = await Message.countDocuments({
      conversationId: conv._id,
      senderId: { $ne: userId },
      deleted: false,
      ...(lastReadAt ? { createdAt: { $gt: lastReadAt } } : {}),
    });

    // Xác định displayName + avatar hiển thị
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

    // Trạng thái online (chỉ áp dụng cho private)
    const isOnline = otherUser?.isOnline || false;
    const lastActiveAt = otherUser?.lastActiveAt || null;

    // Vai trò của user trong conversation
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

  /**
   * Đảm bảo các conversation mặc định đã tồn tại:
   * - Department conversation của department hiện tại
   * - Direct conversation với tất cả admin
   * - Direct conversation với tất cả member cùng department
   */
  async ensureDefaultConversations(user) {
    if (!user.department) return;

    // 1. Department conversation
    const deptConv = await Conversation.findOrCreateDepartment(
      user.department._id,
      user.department.name
    );
    if (!deptConv.hasMember(user._id)) {
      deptConv.addMember(user._id, 'member');
      const newMember = deptConv.getMember(user._id);
      if (newMember) newMember.lastReadAt = new Date();
      await deptConv.save();
    }

    // 2. Direct conversation với admin (cố định)
    const admins = await User.find({ role: 'admin', status: 'active' })
      .select('_id')
      .lean();
    for (const admin of admins) {
      if (admin._id.toString() === user._id.toString()) continue;
      await Conversation.findOrCreatePrivate(user._id, admin._id);
    }

    // 3. Direct conversation với member cùng department (mặc định)
    const deptMembers = await User.find({
      department: user.department._id,
      status: 'active',
      _id: { $ne: user._id },
    })
      .select('_id')
      .lean();

    for (const m of deptMembers) {
      await Conversation.findOrCreatePrivate(user._id, m._id);
    }
  }

  /**
   * Xử lý khi admin đổi department của user:
   * - Department cũ -> archive (ẩn khỏi list)
   * - Department mới -> tạo/join conversation mới
   * - Direct conversation với người KHÔNG còn cùng department + chưa có tin nhắn -> archive
   * - Direct conversation ĐÃ CÓ tin nhắn -> giữ nguyên (không archive)
   * - Tin nhắn KHÔNG mất
   */
  async handleDepartmentChange(userId, oldDepartmentId, newDepartmentId) {
    const user = await User.findById(userId).populate('department', 'name');
    if (!user) throw new Error('User not found');

    // 1. Archive department conversation cũ (nếu có)
    if (oldDepartmentId) {
      const oldDeptConv = await Conversation.findOne({
        type: 'company',
        department: oldDepartmentId,
      });
      if (oldDeptConv) {
        const member = oldDeptConv.getMember(userId);
        if (member) {
          member.isArchived = true;
          await oldDeptConv.save();
        }
      }
    }

    // 2. Tạo/join department conversation mới
    if (newDepartmentId) {
      const newDeptConv = await Conversation.findOrCreateDepartment(
        newDepartmentId,
        user.department?.name
      );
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

    // 3. Xử lý các direct conversation
    const directConvs = await Conversation.find({
      type: 'private',
      'members.user': userId,
    }).populate('lastMessage');

    // Lấy danh sách member của department mới
    const newDeptMembers = await User.find({
      department: newDepartmentId,
      status: 'active',
      _id: { $ne: userId },
    })
      .select('_id')
      .lean();
    const newDeptMemberIds = new Set(newDeptMembers.map((m) => m._id.toString()));

    for (const conv of directConvs) {
      const otherMember = conv.members.find(
        (m) => (m.user?._id || m.user)?.toString() !== userId.toString()
      );
      if (!otherMember) continue;

      const otherId = (otherMember.user?._id || otherMember.user)?.toString();
      const isInNewDept = newDeptMemberIds.has(otherId);
      const hasMessages = !!conv.lastMessage;

      const myMember = conv.getMember(userId);
      if (!myMember) continue;

      if (isInNewDept) {
        myMember.isArchived = false;
      } else if (!hasMessages) {
        myMember.isArchived = true;
      }
      // Khác department + ĐÃ CÓ tin nhắn -> giữ nguyên (không archive)
    }

    await Promise.all(directConvs.map((c) => c.save()));

    return { success: true };
  }

  /**
   * Đảm bảo department conversation tồn tại và user là member
   * (dùng khi user login, gọi riêng nếu cần)
   */
  async ensureDepartmentConversation(userId) {
    const user = await User.findById(userId).populate('department', 'name');
    if (!user || !user.department) return null;

    const deptConv = await Conversation.findOrCreateDepartment(
      user.department._id,
      user.department.name
    );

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