const mongoose = require('mongoose');

const documentSchema = new mongoose.Schema(
  {
    // ==========================================
    // THÔNG TIN FILE
    // ==========================================
    name: {
      type: String,
      required: [true, 'Document name is required'],
      trim: true,
    },
    type: {
      type: String,
      enum: ['pdf', 'doc', 'img', 'excel', 'other'],
      default: 'other',
    },
    size: {
      type: Number,
      default: 0, // Dung lượng file (bytes)
    },

    // ==========================================
    // NỘI DUNG FILE (MÃ HÓA BASE64)
    // ==========================================
    // url: giữ lại để tương thích với các module cũ (chat, documents page)
    // Có thể là đường dẫn file HOẶC base64 data URI
    url: {
      type: String,
      default: '',
    },
    // data: nội dung file đã mã hóa base64 dạng "data:mime;base64,..."
    // Dùng cho file upload từ Task (giải mã khi download)
    data: {
      type: String,
      default: null,
    },
    encoding: {
      type: String,
      enum: ['base64', 'binary'],
      default: 'base64',
    },

    // ==========================================
    // PHÂN LOẠI / LƯU TRỮ
    // ==========================================
    folder: {
      type: String,
      default: 'root', // Thư mục chứa file (VD: "task", "chat", "root")
    },
    scope: {
      type: String,
      enum: ['my', 'shared', 'department'],
      default: 'my',
    },

    // ==========================================
    // LIÊN KẾT
    // ==========================================
    uploader: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Document must have an uploader'],
    },
    // Liên kết tới Task (nếu file được upload từ Task workflow)
    // null nếu file không thuộc task nào (VD: upload từ Documents page)
    task: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Task',
      default: null,
    },
  },
  {
    timestamps: true, // Tự động tạo createdAt và updatedAt
  }
);

// ==========================================
// INDEXES
// ==========================================
documentSchema.index({ uploader: 1, createdAt: -1 });
documentSchema.index({ task: 1 });
documentSchema.index({ scope: 1, folder: 1 });

// ==========================================
// TẠO MODEL
// ==========================================
const Document = mongoose.model('Document', documentSchema);

module.exports = Document;
