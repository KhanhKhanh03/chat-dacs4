const mongoose = require('mongoose');

const messageSchema = new mongoose.Schema(
  {
    // ==================== LIÊN KẾT ====================
    conversationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Conversation',
      required: [true, 'Tin nhắn phải thuộc về một cuộc trò chuyện'],
      index: true,
    },
    senderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Tin nhắn phải có người gửi'],
      index: true,
    },

    // ==================== LOẠI TIN NHẮN ====================
    type: {
      type: String,
      enum: ['text', 'file', 'image', 'link', 'system'],
      default: 'text',
      index: true,
    },

    // ==================== NỘI DUNG (ĐÃ MÃ HÓA) ====================
    content: {
      type: String,
      // Không dùng trim ở đây vì có thể làm hỏng chuỗi mã hóa
      default: '',
    },

    // ==================== CHỮ KÝ BẢO MẬT ====================
    // Lưu mã SHA-256 của nội dung gốc (hoặc thông tin file) để kiểm tra toàn vẹn
    signature: {
      type: String,
      default: null,
    },

    // ==================== FILE / ẢNH (ĐÃ MÃ HÓA VẬT LÝ) ====================
    fileId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Document',
      default: null,
    },
    fileUrl: {
      type: String,
      default: null,
    },
    fileName: {
      type: String,
      default: null,
    },
    fileSize: {
      type: Number,
      default: null,
    },
    mimeType: {
      type: String,
      default: null,
    },

    // ==================== LINK PREVIEW ====================
    linkPreview: {
      url: { type: String, default: null },
      title: { type: String, default: null },
      description: { type: String, default: null },
      image: { type: String, default: null },
    },

    // ==================== TRẠNG THÁI ĐỌC ====================
    readBy: [
      {
        user: {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'User',
          required: true,
        },
        readAt: {
          type: Date,
          default: Date.now,
        },
      },
    ],

    // ==================== XÓA MỀM / THU HỒI ====================
    deleted: {
      type: Boolean,
      default: false,
    },

    // ==================== REPLY (TÙY CHỌN) ====================
    replyTo: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Message',
      default: null,
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// ==================== INDEX ====================
// Load tin nhắn theo conversation, sort mới nhất trước
messageSchema.index({ conversationId: 1, createdAt: -1 });
// Đếm tin chưa đọc (theo sender + thời gian)
messageSchema.index({ conversationId: 1, senderId: 1, createdAt: -1 });
// Tìm kiếm theo nội dung (dành cho tin nhắn cũ chưa mã hóa)
messageSchema.index({ content: 'text' });

// ==================== VIRTUALS ====================
messageSchema.virtual('readByIds').get(function () {
  return this.readBy.map((r) => r.user);
});

// ==================== HELPER METHODS ====================
messageSchema.methods.isReadBy = function (userId) {
  return this.readBy.some((r) => r.user.equals(userId));
};

messageSchema.methods.markReadBy = function (userId) {
  if (this.isReadBy(userId)) return this;
  this.readBy.push({ user: userId, readAt: new Date() });
  return this;
};

// ==================== STATIC METHODS ====================
messageSchema.statics.searchInConversation = async function (conversationId, keyword, limit = 30) {
  if (!keyword || !keyword.trim()) return [];
  return this.find({
    conversationId,
    deleted: false,
    content: { $regex: keyword.trim(), $options: 'i' },
  })
    .sort({ createdAt: -1 })
    .limit(limit)
    .populate('senderId', 'fullName avatar')
    .lean();
};

messageSchema.statics.getUnreadForUser = async function (conversationId, userId, lastReadAt) {
  return this.countDocuments({
    conversationId,
    senderId: { $ne: userId },
    deleted: false,
    ...(lastReadAt ? { createdAt: { $gt: lastReadAt } } : {}),
  });
};

messageSchema.statics.getMediaByType = async function (conversationId, type) {
  return this.find({
    conversationId,
    type,
    deleted: false,
  })
    .sort({ createdAt: -1 })
    .populate('senderId', 'fullName avatar')
    .lean();
};

// ==================== MIDDLEWARE ====================
messageSchema.pre('save', function () {
  if (this.deleted) {
    // Nếu tin nhắn bị xóa/thu hồi, có thể xóa nội dung nhạy cảm (tùy chọn)
    // Ở đây giữ nguyên content để hiển thị thông báo "đã thu hồi" hoặc để lại vết
  }
});

// ==================== MODEL ====================
const Message = mongoose.model('Message', messageSchema);

module.exports = Message;