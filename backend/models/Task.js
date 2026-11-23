const mongoose = require('mongoose');

const taskSchema = new mongoose.Schema(
  {
    // ===== THÔNG TIN CƠ BẢN =====
    title: { type: String, required: [true, 'Task title is required'], trim: true },
    description: { type: String, default: '' },

    // ===== ĐỐI TƯỢNG ĐƯỢC GIAO =====
    assigneeType: {
      type: String,
      enum: ['user', 'group', 'department'],
      default: 'user',
      required: true,
    },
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

    // ===== PHÒNG BAN =====
    department: { type: mongoose.Schema.Types.ObjectId, ref: 'Department', default: null },

    // ===== TRẠNG THÁI & PRIORITY =====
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

    // ===== DEADLINE =====
    deadline: { type: Date, required: [true, 'Deadline is required'] },
    originalDeadline: { type: Date, default: null }, // deadline gốc
    deadlineExtendedAt: { type: Date, default: null }, // lần gia hạn gần nhất

    // ===== FILE ĐÍNH KÈM =====
    attachments: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Document' }],
    filesCount: { type: Number, default: 0 },

    // ===== NGƯỜI TẠO =====
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Task must have a creator'],
    },

    // ===== MỐC THỜI GIAN WORKFLOW =====
    acceptedAt: { type: Date, default: null },
    approvedAt: { type: Date, default: null },
    submittedAt: { type: Date, default: null },
    reviewStartedAt: { type: Date, default: null },
    rejectedAt: { type: Date, default: null },
    rejectedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    rejectionCount: { type: Number, default: 0 },

    // ===== CỜ LATE KHI Ở REVIEW =====
    assigneeLateAtSubmission: { type: Boolean, default: false }, // nộp trễ
    creatorLateApproval: { type: Boolean, default: false }, // creator duyệt/reject trễ

    // ===== CỜ LATE KHI DONE (lưu riêng để hiển thị cả hai) =====
    assigneeLateAtCompletion: { type: Boolean, default: false },
    creatorLateAtCompletion: { type: Boolean, default: false },
    doneStatus: {
      type: String,
      enum: ['on_time', 'assignee_late', 'creator_late', 'both_late', null],
      default: null,
    },
    completedAt: { type: Date, default: null },
    approvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);

// ===== INDEXES =====
taskSchema.index({ assignee: 1, status: 1 });
taskSchema.index({ createdBy: 1, status: 1 });
taskSchema.index({ status: 1, updatedAt: 1 });
taskSchema.index({ deadline: 1 });

const Task = mongoose.model('Task', taskSchema);

module.exports = Task;