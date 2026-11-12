const mongoose = require('mongoose');

const messageSchema = new mongoose.Schema(
  {
    conversationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Conversation', // Thuộc cuộc trò chuyện nào
      required: [true, 'Tin nhắn phải thuộc về một cuộc trò chuyện'],
    },
    senderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User', // Ai là người gửi
      required: [true, 'Tin nhắn phải có người gửi'],
    },
    content: {
      type: String,
      required: function () {
        // Nếu là tin nhắn văn bản thì bắt buộc phải có nội dung
        // Nếu là tin nhắn file/ảnh thì có thể bỏ trống nội dung text
        return this.type === 'text';
      },
      trim: true,
    },
    type: {
      type: String,
      enum: ['text', 'file', 'image'],
      default: 'text',
    },
    fileUrl: {
      type: String,
      default: null, // Đường dẫn tải file (nếu có)
    },
    fileName: {
      type: String,
      default: null, // Tên file gốc (VD: "Bao_cao_tuan_1.pdf")
    },
    fileSize: {
      type: Number,
      default: null, // Dung lượng file (tính bằng bytes)
    },
    readBy: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User', // Mảng chứa ID những người đã xem tin nhắn này
      },
    ],
  },
  {
    timestamps: true, // Tự động tạo createdAt và updatedAt
  }
);

// Tạo Model từ Schema
const Message = mongoose.model('Message', messageSchema);

module.exports = Message;