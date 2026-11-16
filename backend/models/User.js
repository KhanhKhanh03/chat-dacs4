const mongoose = require('mongoose');

const userSchema = new mongoose.Schema(
  {
    employeeId: {
      type: String,
      required: [true, 'Employee ID is required'],
      unique: true,
      trim: true,
    },
    password: {
      type: String,
      required: [true, 'Password is required'],
    },
    fullName: {
      type: String,
      required: [true, 'Full name is required'],
      trim: true,
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
    },
    avatar: {
      type: String,
      default: 'none', // Mặc định là 'none' nếu không truyền
    },
    coverImage: {
      type: String,
      default: 'none', // Mặc định là 'none' nếu không truyền
    },
    phone: {
      type: String,
      trim: true,
      default: '',
    },
    dob: {
      type: Date,
      default: null,
    },
    gender: {
      type: String,
      enum: ['Male', 'Female', 'Other', ''],
      default: '',
    },
    address: {
      type: String,
      default: '',
    },
    level: {
      type: String,
      default: '', // Chức danh (VD: "Senior Developer")
    },
    role: {
      type: String,
      enum: ['admin', 'manager', 'employee'],
      default: 'employee',
    },
    department: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Department',
      required: [true, 'Department is required'],
    },
    skills: {
      type: [String],
      default: [],
    },
    bio: {
      type: String,
      default: '', // Có thể bỏ trống
    },
    status: {
      type: String,
      enum: ['active', 'locked'],
      default: 'active',
    },
    lastLogin: {
      type: Date,
      default: null,
    },
    
    // ==========================================
    // CÁC TRƯỜNG XỬ LÝ ĐĂNG NHẬP (LOGIN)
    // ==========================================
    loginAttempts: { 
      type: Number, 
      default: 0 
    },
    lockUntil: { 
      type: Date, 
      default: null 
    },
  },
  {
    timestamps: true, // Tự động tạo createdAt và updatedAt
  }
);

// Tạo Model từ Schema
const User = mongoose.model('User', userSchema);

module.exports = User;