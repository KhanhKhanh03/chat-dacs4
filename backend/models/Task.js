const mongoose = require('mongoose');

const taskSchema = new mongoose.Schema(
  {
    // ==========================================
    // THÔNG TIN CƠ BẢN
    // ==========================================
    title: {
      type: String,
      required: [true, 'Task title is required'],
      trim: true,
    },
    description: {
      type: String,
      default: '',
    },

    // ==========================================
    // ĐỐI TƯỢNG ĐƯỢC GIAO
    // ==========================================
    // 'user'       → giao cho 1 cá nhân
    // 'group'      → giao cho 1 group project (Conversation type = 'group')
    // 'department' → giao cho phòng ban (Conversation type = 'company')
    assigneeType: {
      type: String,
      enum: ['user', 'group', 'department'],
      default: 'user',
      required: true,
    },
    // assignee lưu _id của User hoặc Conversation tuỳ theo assigneeType
    // refPath cho phép populate động dựa vào assigneeModel
    assignee: {
      type: mongoose.Schema.Types.ObjectId,
      refPath: 'assigneeModel',
      default: null,
    },
    assigneeModel: {
      type: String,
      enum: ['User', 'Conversation'],
      default: 'User',
    },

    // ==========================================
    // PHÒNG BAN PHỤ TRÁCH
    // ==========================================
    department: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Department',
      default: null,
    },

    // ==========================================
    // TRẠNG THÁI & MỨC ĐỘ ƯU TIÊN
    // ==========================================
    status: {
      type: String,
      enum: ['todo', 'in_progress', 'review', 'done'],
      default: 'todo',
      required: true,
    },
    priority: {
      type: String,
      enum: ['high', 'medium', 'low', 'late'],
      default: 'low',
    },

    // ==========================================
    // DEADLINE
    // ==========================================
    deadline: {
      type: Date,
      required: [true, 'Deadline is required'],
    },

    // ==========================================
    // FILE ĐÍNH KÈM
    // ==========================================
    // Mảng _id của Document
    attachments: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Document',
      },
    ],
    filesCount: {
      type: Number,
      default: 0,
    },

    // ==========================================
    // NGƯỜI TẠO
    // ==========================================
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Task must have a creator'],
    },

    // ==========================================
    // MỐC THỜI GIAN WORKFLOW
    // ==========================================
    // Thời điểm assignee xác nhận nhận task (todo → in_progress)
    acceptedAt: {
      type: Date,
      default: null,
    },
    // Thời điểm creator phê duyệt done (review → done)
    approvedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true, // Tự động tạo createdAt và updatedAt
  }
);

// ==========================================
// INDEXES — tăng tốc truy vấn
// ==========================================
taskSchema.index({ assignee: 1, status: 1 });
taskSchema.index({ createdBy: 1, status: 1 });
taskSchema.index({ status: 1, updatedAt: 1 }); // dùng cho cleanup task done > 2 tháng
taskSchema.index({ deadline: 1 });

// ==========================================
// TẠO MODEL
// ==========================================
const Task = mongoose.model('Task', taskSchema);

module.exports = Task;