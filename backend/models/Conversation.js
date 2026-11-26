const mongoose = require('mongoose');

const conversationSchema = new mongoose.Schema(
  {
    // ==================== LOẠI HỘI THOẠI ====================
    type: {
      type: String,
      enum: ['private', 'group', 'company'],
      // 'private'  : chat 1-1 giữa 2 user
      // 'group'    : nhóm dự án do user tạo
      // 'company'  : nhóm phòng ban (department) — dùng chung cho cả phòng
      required: true,
      index: true,
    },

    // ==================== THÔNG TIN NHÓM ====================
    name: {
      type: String,
      required: function () {
        return this.type === 'group' || this.type === 'company';
      },
      trim: true,
    },
    description: {
      type: String,
      default: '',
      trim: true,
    },
    avatar: {
      type: String,
      default: 'none',
    },

    // ==================== THÀNH VIÊN (SUBDOcUMENT) ====================
    // Đã đổi từ [ObjectId] -> mảng subdocument để lưu role, joinedAt, lastReadAt
    members: [
      {
        user: {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'User',
          required: true,
        },
        role: {
          type: String,
          enum: ['manager', 'member'],
          default: 'member',
        },
        joinedAt: {
          type: Date,
          default: Date.now,
        },
        // Mốc thời gian đọc cuối cùng — dùng để đếm tin chưa đọc & divider "Unread"
        lastReadAt: {
          type: Date,
          default: null,
        },
        // Cho phép ẩn conversation khỏi list của riêng user này (VD: khi đổi department)
        isArchived: {
          type: Boolean,
          default: false,
        },
      },
    ],

    // ==================== NGƯỜI TẠO ====================
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      // Chỉ bắt buộc với group. Với 'company' (department) thì hệ thống tự tạo,
      // có thể null hoặc gán admin đầu tiên.
      required: function () {
        return this.type === 'group';
      },
    },

    // ==================== LIÊN KẾT PHÒNG BAN ====================
    // Chỉ có giá trị khi type === 'company'
    department: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Department',
      default: null,
    },

    // ==================== TIN NHẮN CUỐI ====================
    lastMessage: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Message',
      default: null,
    },
    // QUAN TRỌNG: dùng để sort list chat. Không dùng updatedAt vì nó thay đổi
    // cả khi sửa tên/avatar -> sort sai.
    lastMessageAt: {
      type: Date,
      default: null,
    },

    // ==================== TRẠNG THÁI ====================
    isArchived: {
      type: Boolean,
      default: false,
      // true khi: department conversation cũ bị thay thế, hoặc direct conversation
      // bị ẩn do đổi department. KHÔNG xóa dữ liệu — chỉ ẩn khỏi list mặc định.
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// ==================== INDEX ====================
// Query list chat của 1 user, sort theo lastMessageAt
conversationSchema.index({ 'members.user': 1, lastMessageAt: -1 });
// Query department conversation
conversationSchema.index({ type: 1, department: 1 });
// Query group của 1 user
conversationSchema.index({ type: 1, 'members.user': 1 });

// ⭐ MỚI: Đảm bảo mỗi department chỉ có duy nhất 1 conversation (Chống trùng lặp)
conversationSchema.index(
  { department: 1 }, 
  { unique: true, partialFilterExpression: { type: 'company' } }
);

// ==================== VIRTUALS ====================
// Trả về mảng ObjectId thành viên (tương thích code cũ dùng conversation.members)
conversationSchema.virtual('memberIds').get(function () {
  return this.members.map((m) => m.user);
});

// ==================== HELPER METHODS ====================
// Kiểm tra 1 user có trong conversation không
conversationSchema.methods.hasMember = function (userId) {
  if (!userId) return false;
  return this.members.some((m) => {
    // Tương thích cả data cũ (chỉ có ObjectId) và mới (subdocument)
    const memberId = m.user ? m.user : m;
    return memberId && (memberId._id || memberId).toString() === userId.toString();
  });
};

// Lấy thông tin member của 1 user
conversationSchema.methods.getMember = function (userId) {
  if (!userId) return null;
  return this.members.find((m) => {
    const memberId = m.user ? m.user : m;
    return memberId && (memberId._id || memberId).toString() === userId.toString();
  });
};

// Kiểm tra 1 user có phải manager không
conversationSchema.methods.isManager = function (userId) {
  const member = this.getMember(userId);
  if (!member) return false;
  if (!member.user) {
    return this.createdBy && this.createdBy.toString() === userId.toString();
  }
  return member.role === 'manager';
};

// Thêm member mới (tự động set joinedAt, role mặc định 'member')
conversationSchema.methods.addMember = function (userId, role = 'member') {
  if (this.hasMember(userId)) return this;
  this.members.push({
    user: userId,
    role,
    joinedAt: new Date(),
    lastReadAt: null,
    isArchived: false,
  });
  return this;
};

// Xóa member
conversationSchema.methods.removeMember = function (userId) {
  this.members = this.members.filter((m) => {
    const memberId = m.user ? m.user : m;
    return memberId && (memberId._id || memberId).toString() !== userId.toString();
  });
  return this;
};

// Cập nhật lastReadAt cho 1 user
conversationSchema.methods.markRead = function (userId, at = new Date()) {
  const member = this.getMember(userId);
  if (member && member.user) {
    member.lastReadAt = at;
  }
  return this;
};

// Chuyển quyền manager
conversationSchema.methods.transferManager = function (newManagerId) {
  this.members.forEach((m) => {
    const memberId = m.user ? m.user : m;
    if (memberId && (memberId._id || memberId).toString() === newManagerId.toString()) {
      m.role = 'manager';
    } else if (m.role === 'manager') {
      m.role = 'member';
    }
  });
  return this;
};

// ==================== STATIC METHODS ====================

// Tìm hoặc tạo conversation private giữa 2 user
conversationSchema.statics.findOrCreatePrivate = async function (userId1, userId2) {
  // Tìm conversation private có chứa cả 2 user
  let conversation = await this.findOne({
    type: 'private',
    'members.user': { $all: [userId1, userId2] },
  });

  // Kiểm tra kỹ xem có đúng 2 người không (tránh trường hợp lẫn vào group chat)
  if (conversation && conversation.members.length === 2) {
    return conversation;
  }

  // Nếu chưa có -> Tạo mới
  conversation = await this.create({
    type: 'private',
    members: [
      { user: userId1, role: 'member', joinedAt: new Date() },
      { user: userId2, role: 'member', joinedAt: new Date() },
    ],
    createdBy: userId1,
  });

  return conversation;
};

// ⭐ SỬA LẠI: Tìm hoặc tạo conversation department (Chống trùng lặp bằng findOneAndUpdate + upsert)
conversationSchema.statics.findOrCreateDepartment = async function (departmentId, departmentName) {
  return await this.findOneAndUpdate(
    { type: 'company', department: departmentId },
    {
      $setOnInsert: {
        type: 'company',
        name: departmentName || 'Department',
        department: departmentId,
        members: [], // members sẽ được thêm động khi user login
        createdBy: null,
      }
    },
    { 
      upsert: true, // Nếu chưa có thì tự tạo
      new: true     // Trả về bản ghi mới nhất sau khi tạo/cập nhật
    }
  );
};

// ==================== MIDDLEWARE ====================
// Đảm bảo lastMessageAt được cập nhật khi lastMessage thay đổi
conversationSchema.pre('save', function () {
  if (this.isModified('lastMessage') && this.lastMessage) {
    this.lastMessageAt = new Date();
  }
  // Không cần gọi next() vì đây là hàm đồng bộ (không có callback)
});

// ==================== MODEL ====================
const Conversation = mongoose.model('Conversation', conversationSchema);

module.exports = Conversation;