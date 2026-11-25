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
 * Logic sắp xếp list chat:
 * 1. Department conversation (phòng ban hiện tại) — ĐẦU TIÊN
 * 2. Manager (chat 1-1 với quản lý) — chưa có tin nhắn
 * 3. Các đoạn chat ĐÃ CÓ TIN NHẮN (private, group, admin) — Sort lastMessageAt DESC
 * 4. Group conversations chưa có tin nhắn — Sort theo tên A-Z
 * 5. User mặc định (cùng department chưa chat, admin chưa chat) — Sort theo tên A-Z
 * ============================================================
 */

class ChatOrderService {
  async getChatListForUser(userId) {
    const user = await User.findById(userId).populate('department', 'name');
    if (!user) throw new Error('User not found');

    // 2. Đảm bảo các conversation mặc định đã tồn tại
    await this.ensureDefaultConversations(user);

    // 3. Lấy tất cả conversation mà user tham gia (BỎ ĐIỀU KIỆN isArchived để tránh bị ẩn nhầm)
    const allConversations = await Conversation.find({
      'members.user': userId,
    })
      .populate('lastMessage')
      .populate('members.user', 'fullName avatar role isOnline lastActiveAt department')
      .populate('department', 'name')
      .lean();

    // 4. Phân loại conversation
    const departmentConv = [];
    const managerConvs = [];
    const chattedConvs = []; 
    const groupDefault = [];
    const defaultConvs = [];

    // Lấy danh sách admin IDs
    const adminUsers = await User.find({ role: 'admin', status: 'active' })
      .select('_id')
      .lean();
    const adminIds = adminUsers.map((a) => a._id.toString());

    // Lấy danh sách user cùng department
    const deptMembers = await User.find({
      department: user.department?._id,
      status: 'active',
      _id: { $ne: userId },
    })
      .select('_id role fullName')
      .lean();
    const deptMemberIds = new Set(deptMembers.map((m) => m._id.toString()));

    for (const conv of allConversations) {
      // Bỏ qua nếu cuộc trò chuyện đã bị archive bởi chính user này
      const myMember = conv.members.find((m) => (m.user?._id || m.user)?.toString() === userId.toString());
      if (myMember?.isArchived) continue;

      // Giải mã tin nhắn cuối
      if (conv.lastMessage && conv.lastMessage.content) {
        conv.lastMessage.content = cryptoService.decryptText(conv.lastMessage.content);
      }

      if (conv.type === 'company') {
        // Department conversation — chỉ lấy conversation của department HIỆN TẠI
        if (conv.department?._id?.toString() === user.department?._id?.toString()) {
          departmentConv.push(conv);
        }
      } else if (conv.type === 'group') {
        if (conv.lastMessage) {
          chattedConvs.push(conv); // Group đã có tin nhắn
        } else {
          groupDefault.push(conv); // Group chưa có tin nhắn
        }
      } else if (conv.type === 'private') {
        const otherMember = conv.members.find(
          (m) => (m.user?._id || m.user)?.toString() !== userId.toString()
        );
        if (!otherMember) continue;

        const otherUser = otherMember.user;
        const otherId = (otherUser?._id || otherUser)?.toString();
        const isAdminConv = adminIds.includes(otherId);
        const hasMessages = !!conv.lastMessage;

        if (hasMessages) {
          // Bất kể là Manager, Admin, Employee, đã chat là gom chung 1 nhóm
          chattedConvs.push(conv); 
        } else if (otherUser?.role === 'manager') {
          // Chưa chat và đối phương là Manager -> Nhóm 2
          managerConvs.push(conv);
        } else if (deptMemberIds.has(otherId) || isAdminConv) {
          // User cùng phòng hoặc Admin chưa chat -> Nhóm 5
          defaultConvs.push(conv);
        }
      }
    }

    // 5. Sắp xếp từng nhóm

    // Nhóm 1: Department
    departmentConv.sort((a, b) => {
      const aTime = a.lastMessageAt ? new Date(a.lastMessageAt).getTime() : 0;
      const bTime = b.lastMessageAt ? new Date(b.lastMessageAt).getTime() : 0;
      return bTime - aTime;
    });

    // Nhóm 2: Manager chưa chat — Sort theo tên A-Z
    const deptMemberMap = new Map(deptMembers.map((m) => [m._id.toString(), m]));
    managerConvs.sort((a, b) => {
      const aOther = a.members.find((m) => (m.user?._id || m.user)?.toString() !== userId.toString());
      const bOther = b.members.find((m) => (m.user?._id || m.user)?.toString() !== userId.toString());
      if (!aOther || !bOther) return 0;
      const aName = (aOther.user?.fullName || '').toLowerCase();
      const bName = (bOther.user?.fullName || '').toLowerCase();
      return aName.localeCompare(bName);
    });

    // Nhóm 3: Đã có tin nhắn (Gộp chung mọi thể loại) - Sort mới nhất lên đầu
    chattedConvs.sort((a, b) => {
      const aTime = a.lastMessageAt ? new Date(a.lastMessageAt).getTime() : 0;
      const bTime = b.lastMessageAt ? new Date(b.lastMessageAt).getTime() : 0;
      return bTime - aTime;
    });

    // Nhóm 4: Group chưa chat - Sort theo tên A-Z
    groupDefault.sort((a, b) => (a.name || '').localeCompare(b.name || ''));

    // Nhóm 5: User mặc định chưa chat - Sort theo tên A-Z
    defaultConvs.sort((a, b) => {
      const aOther = a.members.find((m) => (m.user?._id || m.user)?.toString() !== userId.toString());
      const bOther = b.members.find((m) => (m.user?._id || m.user)?.toString() !== userId.toString());
      if (!aOther || !bOther) return 0;
      
      const roleOrder = { manager: 0, employee: 1, admin: 2 };
      const aRole = roleOrder[aOther.user?.role] ?? 3;
      const bRole = roleOrder[bOther.user?.role] ?? 3;
      if (aRole !== bRole) return aRole - bRole;

      const aName = (aOther.user?.fullName || '').toLowerCase();
      const bName = (bOther.user?.fullName || '').toLowerCase();
      return aName.localeCompare(bName);
    });

    // 6. Gộp lại theo đúng thứ tự
    const ordered = [
      ...departmentConv,
      ...managerConvs,
      ...chattedConvs,
      ...groupDefault,
      ...defaultConvs,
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
   * Đảm bảo các conversation mặc định đã tồn tại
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

    // 2. Direct conversation với admin
    const admins = await User.find({ role: 'admin', status: 'active' })
      .select('_id')
      .lean();
    for (const admin of admins) {
      if (admin._id.toString() === user._id.toString()) continue;
      await Conversation.findOrCreatePrivate(user._id, admin._id);
    }

    // ⭐ 3. Direct conversation với TẤT CẢ Manager (không phân biệt phòng ban)
    // Sửa lại: Bỏ điều kiện department để tìm được manager ở phòng khác (nếu có)
    const managers = await User.find({
      role: 'manager',
      status: 'active',
      _id: { $ne: user._id },
    }).select('_id').lean();

    for (const manager of managers) {
      const conv = await Conversation.findOrCreatePrivate(user._id, manager._id);
      // Nếu trước đó cuộc trò chuyện này bị archive (do đổi phòng), ta bỏ archive đi
      const myMember = conv.getMember(user._id);
      if (myMember && myMember.isArchived) {
        myMember.isArchived = false;
        await conv.save();
      }
    }

    // 4. Direct conversation với member cùng department (mặc định)
    const deptMembers = await User.find({
      department: user.department._id,
      status: 'active',
      _id: { $ne: user._id },
    })
      .select('_id')
      .lean();

    for (const m of deptMembers) {
      const conv = await Conversation.findOrCreatePrivate(user._id, m._id);
      const myMember = conv.getMember(user._id);
      if (myMember && myMember.isArchived) {
        myMember.isArchived = false;
        await conv.save();
      }
    }
  }

  /**
   * Xử lý khi admin đổi department của user
   */
  async handleDepartmentChange(userId, oldDepartmentId, newDepartmentId) {
    const user = await User.findById(userId).populate('department', 'name');
    if (!user) throw new Error('User not found');

    // 1. Archive department conversation cũ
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
    }

    await Promise.all(directConvs.map((c) => c.save()));

    return { success: true };
  }

  /**
   * Đảm bảo department conversation tồn tại và user là member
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