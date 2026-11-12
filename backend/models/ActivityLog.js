const mongoose = require('mongoose');

const activityLogSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User', // Ai là người thực hiện hành động
      required: [true, 'Actions must have someone to carry them out.'],
    },
    action: {
      type: String,
      required: [true, 'Action cannot be empty.'],
      trim: true,
      // Ví dụ: "LOGIN", "CREATE_USER", "DELETE_TASK", "UPDATE_PROFILE"
    },
    target: {
      type: String,
      default: null, // Đối tượng bị tác động (VD: "user_id_123" hoặc "task_id_456")
    },
    ipAddress: {
      type: String,
      default: null, // Địa chỉ IP của người thực hiện (hữu ích cho việc bảo mật)
    },
    details: {
      type: mongoose.Schema.Types.Mixed, // Lưu trữ linh hoạt các thông tin bổ sung (Object/JSON)
      default: {},
    },
  },
  {
    timestamps: true, // Tự động tạo createdAt (thời gian thực hiện hành động)
  }
);

// Tạo Model từ Schema
const ActivityLog = mongoose.model('ActivityLog', activityLogSchema);

module.exports = ActivityLog;