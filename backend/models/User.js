const mongoose = require('mongoose');

const userSchema = new mongoose.Schema(
  {
    // ==================== THÔNG TIN CƠ BẢN ====================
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
      default: 'none',
    },
    coverImage: {
      type: String,
      default: 'none',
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
      default: '',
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
      default: '',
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

    // ==================== XỬ LÝ ĐĂNG NHẬP ====================
    loginAttempts: {
      type: Number,
      default: 0,
    },
    lockUntil: {
      type: Date,
      default: null,
    },

    // ==================== TRẠNG THÁI ONLINE/OFFLINE ====================
    // Cập nhật qua Socket.IO (connect -> true, disconnect -> false)
    isOnline: {
      type: Boolean,
      default: false,
      index: true,
    },
    // Cập nhật mỗi khi connect/disconnect — dùng để hiển thị "Online 5 phút trước"
    lastActiveAt: {
      type: Date,
      default: null,
    },
    // Mảng socket.id đang hoạt động (1 user có thể mở nhiều tab)
    // Chỉ set isOnline = false khi mảng này rỗng
    socketIds: {
      type: [String],
      default: [],
    },

    // ==================== CÀI ĐẶT CÁ NHÂN ====================
    // Lưu theme sáng/tối user đã chọn (theo yêu cầu: logout/login vẫn giữ nguyên)
    theme: {
      type: String,
      enum: ['light', 'dark'],
      default: 'light',
    },
    // Ngôn ngữ (nếu muốn mở rộng sau này)
    language: {
      type: String,
      default: 'vi',
    },
    // Cài đặt thông báo
    notificationSettings: {
      soundEnabled: { type: Boolean, default: true },
      desktopEnabled: { type: Boolean, default: true },
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// ==================== INDEX ====================
// Tìm user theo department (cho list chat mặc định)
userSchema.index({ department: 1, fullName: 1 });
// Tìm user theo role (cho sort manager trước)
userSchema.index({ department: 1, role: 1, fullName: 1 });

// ==================== VIRTUALS ====================
// Kiểm tra tài khoản có đang bị khóa tạm thời (rate limit login) không
userSchema.virtual('isLocked').get(function () {
  return !!(this.lockUntil && this.lockUntil > Date.now());
});

// ==================== HELPER METHODS ====================
// Tăng số lần đăng nhập sai, khóa 30s nếu đạt 3 lần
userSchema.methods.incLoginAttempts = async function () {
  // Nếu đang bị khóa và đã hết hạn khóa -> reset
  if (this.lockUntil && this.lockUntil < Date.now()) {
    return this.updateOne({
      $set: { loginAttempts: 1 },
      $unset: { lockUntil: 1 },
    });
  }

  const updates = { $inc: { loginAttempts: 1 } };
  // Nếu đạt 3 lần sai -> khóa 30 giây
  if (this.loginAttempts + 1 >= 3 && !this.isLocked) {
    updates.$set = { lockUntil: Date.now() + 30 * 1000 };
  }
  return this.updateOne(updates);
};

// Reset số lần sai khi đăng nhập thành công
userSchema.methods.resetLoginAttempts = function () {
  return this.updateOne({
    $set: { loginAttempts: 0, lastLogin: new Date() },
    $unset: { lockUntil: 1 },
  });
};

// Đánh dấu online (thêm socketId)
userSchema.methods.setOnline = function (socketId) {
  return this.updateOne({
    $set: { isOnline: true, lastActiveAt: new Date() },
    $addToSet: { socketIds: socketId },
  });
};

// Đánh dấu offline (xóa socketId, chỉ set offline khi không còn socket nào)
userSchema.methods.setOffline = async function (socketId) {
  await this.updateOne({
    $pull: { socketIds: socketId },
    $set: { lastActiveAt: new Date() },
  });
  // Đếm lại số socket còn lại
  const fresh = await this.constructor.findById(this._id).select('socketIds');
  if (!fresh || fresh.socketIds.length === 0) {
    await this.updateOne({ $set: { isOnline: false } });
  }
};

// ==================== STATIC METHODS ====================
// Lấy danh sách user cùng department, sort manager trước rồi tên A-Z
userSchema.statics.getDepartmentMembers = function (departmentId, excludeUserId = null) {
  const query = { department: departmentId, status: 'active' };
  if (excludeUserId) query._id = { $ne: excludeUserId };
  return this.find(query)
    .select('fullName avatar role department isOnline lastActiveAt level')
    .populate('department', 'name')
    .sort({ role: 1, fullName: 1 }) // 'admin' < 'employee' < 'manager' theo alphabet? Không!
    // Sort theo role ưu tiên: manager -> employee
    .lean();
};

// Lấy danh sách admin (cho conversation Admin cố định)
userSchema.statics.getAdmins = function () {
  return this.find({ role: 'admin', status: 'active' })
    .select('fullName avatar role isOnline lastActiveAt')
    .lean();
};

// Tìm user theo tên (cho search)
userSchema.statics.searchByName = function (keyword, departmentId = null) {
  const query = {
    status: 'active',
    fullName: { $regex: keyword, $options: 'i' },
  };
  if (departmentId) query.department = departmentId;
  return this.find(query)
    .select('fullName avatar role department isOnline')
    .populate('department', 'name')
    .limit(20)
    .lean();
};

// ==================== MODEL ====================
const User = mongoose.model('User', userSchema);

module.exports = User;