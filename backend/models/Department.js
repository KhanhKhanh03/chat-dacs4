const mongoose = require('mongoose');

const departmentSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Department name is required'],
      unique: true,
      trim: true,
    },
    code: {
      type: String,
      required: [true, 'Department code is required'],
      unique: true,
      uppercase: true,
      trim: true,
    },
    description: {
      type: String,
      default: '', // Mô tả phòng ban (có thể bỏ trống)
    },
    manager: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User', // Liên kết đến bảng User để lấy Trưởng phòng
      required: false, // KHÔNG bắt buộc - phòng ban có thể chưa có trưởng phòng
      default: null, // Ban đầu chưa có trưởng phòng
    },
  },
  {
    timestamps: true, // Tự động tạo createdAt và updatedAt
  }
);

// Tạo Model từ Schema
const Department = mongoose.model('Department', departmentSchema);

module.exports = Department;