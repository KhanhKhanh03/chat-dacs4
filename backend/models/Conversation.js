const mongoose = require('mongoose');

const conversationSchema = new mongoose.Schema(
  {
    type: {
      type: String,
      enum: ['private', 'group'], // Phân biệt chat 1-1 và chat nhóm
      required: true,
    },
    name: {
      type: String,
      required: function () {
        // Bắt buộc phải có tên nếu là nhóm (group)
        return this.type === 'group';
      },
      trim: true,
    },
    avatar: {
      type: String,
      default: 'none', // Ảnh đại diện nhóm
    },
    members: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User', // Mảng chứa ID thành viên trong nhóm
        required: true,
      },
    ],
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User', // Người tạo nhóm (Trưởng nhóm)
      required: true,
    },
    lastMessage: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Message', // Trỏ đến tin nhắn mới nhất
      default: null, // Cho phép null nếu nhóm mới tạo chưa có tin nhắn
    },
  },
  {
    timestamps: true, // Tự động tạo createdAt và updatedAt
  }
);

// Tạo Model từ Schema
const Conversation = mongoose.model('Conversation', conversationSchema);

module.exports = Conversation;