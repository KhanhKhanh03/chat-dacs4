const User = require('../models/User');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const uploadService = require('../services/uploadService');

const JWT_SECRET = process.env.JWT_SECRET;

if (!JWT_SECRET) {
  throw new Error('JWT_SECRET is not configured in .env');
}
const ACCESS_TOKEN_EXPIRES = '1h';
const REFRESH_TOKEN_EXPIRES = '7d';

// ==================== HELPER ====================
/**
 * Tạo cặp access + refresh token
 */
const generateTokens = (user) => {
  const payload = {
    id: user._id,
    userId: user._id,
    role: user.role,
    employeeId: user.employeeId,
  };
  const accessToken = jwt.sign(payload, JWT_SECRET, {
    expiresIn: ACCESS_TOKEN_EXPIRES,
  });
  const refreshToken = jwt.sign(
    { id: user._id, type: 'refresh' },
    JWT_SECRET,
    { expiresIn: REFRESH_TOKEN_EXPIRES }
  );
  return { accessToken, refreshToken };
};

/**
 * Ẩn password khỏi object user
 */
const sanitizeUser = (user) => {
  const obj = user.toObject ? user.toObject() : { ...user };
  delete obj.password;
  delete obj.socketIds;
  return obj;
};

// ==================== LOGIN ====================
const login = async (req, res) => {
  const { employeeId, password } = req.body;

  try {
    // Populate department để trả về tên phòng ban cho Frontend
    const user = await User.findOne({ employeeId }).populate(
      'department',
      'name code'
    );

    if (!user) {
      return res
        .status(401)
        .json({ message: 'Employee ID or password is incorrect.' });
    }

    // 1. Kiểm tra tài khoản có bị khóa vĩnh viễn (do admin khóa) không
    if (user.status === 'locked') {
      return res
        .status(403)
        .json({ message: 'Your account has been disabled. Please contact Admin.' });
    }

    // 2. Kiểm tra thời gian khóa 30s (nếu có)
    if (user.lockUntil && user.lockUntil > Date.now()) {
      const remainingTime = Math.ceil((user.lockUntil - Date.now()) / 1000);
      return res.status(429).json({
        message: `You have entered the wrong password 3 times. Please try again after ${remainingTime} seconds!`,
        lockoutTime: remainingTime,
      });
    }

    // 3. Kiểm tra mật khẩu bằng bcrypt
    const isMatch = await bcrypt.compare(password, user.password);

    if (!isMatch) {
      user.loginAttempts = (user.loginAttempts || 0) + 1;

      if (user.loginAttempts >= 3) {
        user.lockUntil = new Date(Date.now() + 30 * 1000);
        user.loginAttempts = 0;
        await user.save();

        return res.status(429).json({
          message:
            'You have entered the wrong password 3 times. Your account is locked for 30 seconds!',
          lockoutTime: 30,
        });
      }

      await user.save();

      return res.status(401).json({
        message: `Employee ID or password is incorrect. You have ${
          3 - user.loginAttempts
        } attempts remaining.`,
        attemptsRemaining: 3 - user.loginAttempts,
      });
    }

    // 4. Đăng nhập thành công -> Reset số lần sai, cập nhật lastLogin
    user.loginAttempts = 0;
    user.lockUntil = null;
    user.lastLogin = Date.now();
    await user.save();

    // 5. Tạo cặp token
    const { accessToken, refreshToken } = generateTokens(user);

    // 6. Trả về thông tin (ẩn password)
    const userInfo = sanitizeUser(user);

    res.status(200).json({
      message: 'Login successful!',
      accessToken,
      refreshToken,
      // Giữ alias 'token' để tương thích code cũ nếu có
      token: accessToken,
      user: userInfo,
    });
  } catch (error) {
    console.error('LỖI ĐĂNG NHẬP:', error);
    res.status(500).json({ message: 'Server Error', error: error.message });
  }
};

// ==================== REFRESH TOKEN ====================
const refresh = async (req, res) => {
  try {
    const { refreshToken } = req.body;
    if (!refreshToken) {
      return res.status(400).json({ message: 'Refresh token is required' });
    }

    let decoded;
    try {
      decoded = jwt.verify(refreshToken, JWT_SECRET);
    } catch (err) {
      return res
        .status(401)
        .json({ message: 'Invalid or expired refresh token' });
    }

    if (decoded.type !== 'refresh') {
      return res.status(401).json({ message: 'Invalid token type' });
    }

    const user = await User.findById(decoded.id);
    if (!user || user.status === 'locked') {
      return res.status(401).json({ message: 'User not found or locked' });
    }

    const tokens = generateTokens(user);

    res.json({
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
    });
  } catch (error) {
    console.error('LỖI REFRESH TOKEN:', error);
    res.status(500).json({ message: 'Server Error', error: error.message });
  }
};

// ==================== LOGOUT ====================
const logout = async (req, res) => {
  try {
    // Nếu có lưu refresh token trong DB (blacklist), xử lý ở đây.
    // Hiện tại chỉ trả success — client tự xóa token.
    res.json({ success: true, message: 'Logged out' });
  } catch (error) {
    console.error('LỖI LOGOUT:', error);
    res.status(500).json({ message: 'Server Error', error: error.message });
  }
};

// ==================== GET ME ====================
const getMe = async (req, res) => {
  try {
    const userId = req.user?._id || req.user?.id;
    const user = await User.findById(userId)
      .select('-password -socketIds')
      .populate('department', 'name code');
    if (!user) return res.status(404).json({ message: 'User not found' });
    res.status(200).json(user);
  } catch (error) {
    console.error('LỖI LẤY THÔNG TIN:', error);
    res.status(500).json({ message: 'Server Error', error: error.message });
  }
};

// ==================== CHECK PASSWORD ====================
const checkPassword = async (req, res) => {
  try {
    const { password } = req.body;
    if (!password) {
      return res.status(400).json({ message: 'Password is required' });
    }
    const userId = req.user?._id || req.user?.id;
    const user = await User.findById(userId);
    if (!user) return res.status(404).json({ message: 'User not found' });

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(400).json({ message: 'Password is incorrect' });
    }
    res.json({ valid: true });
  } catch (error) {
    console.error('LỖI CHECK PASSWORD:', error);
    res.status(500).json({ message: 'Server Error', error: error.message });
  }
};

// ==================== CHANGE PASSWORD ====================
const changePassword = async (req, res) => {
  try {
    const { oldPassword, newPassword } = req.body;
    if (!oldPassword || !newPassword) {
      return res
        .status(400)
        .json({ message: 'oldPassword and newPassword are required' });
    }
    if (newPassword.length < 8) {
      return res
        .status(400)
        .json({ message: 'New password must be at least 8 characters' });
    }

    const userId = req.user?._id || req.user?.id;
    const user = await User.findById(userId);
    if (!user) return res.status(404).json({ message: 'User not found' });

    const isMatch = await bcrypt.compare(oldPassword, user.password);
    if (!isMatch) {
      return res.status(400).json({ message: 'Current password is incorrect' });
    }

    const salt = await bcrypt.genSalt(10);
    user.password = await bcrypt.hash(newPassword, salt);
    await user.save();

    res.json({ success: true, message: 'Password changed successfully' });
  } catch (error) {
    console.error('LỖI ĐỔI MẬT KHẨU:', error);
    res.status(500).json({ message: 'Server Error', error: error.message });
  }
};

// ==================== UPDATE PROFILE ====================
const updateProfile = async (req, res) => {
  try {
    const userId = req.user?._id || req.user?.id;
    const user = await User.findById(userId);
    if (!user) return res.status(404).json({ message: 'User not found' });

    const { fullName, email, phone, address, bio, skills } = req.body;

    if (fullName !== undefined) user.fullName = fullName;
    if (email !== undefined) user.email = email.toLowerCase();
    if (phone !== undefined) user.phone = phone;
    if (address !== undefined) user.address = address;
    if (bio !== undefined) user.bio = bio;
    if (skills !== undefined) {
      user.skills = typeof skills === 'string' ? JSON.parse(skills) : skills;
    }

    // Avatar
    if (req.files?.avatar?.[0]) {
      const file = req.files.avatar[0];
      const fileInfo = uploadService.buildFileInfo(file, 'avatars');
      if (user.avatar && user.avatar !== 'none') {
        uploadService.deleteFile(user.avatar);
      }
      user.avatar = fileInfo.url;
    }

    // Cover image
    if (req.files?.coverImage?.[0]) {
      const file = req.files.coverImage[0];
      const fileInfo = uploadService.buildFileInfo(file, 'avatars');
      if (user.coverImage && user.coverImage !== 'none') {
        uploadService.deleteFile(user.coverImage);
      }
      user.coverImage = fileInfo.url;
    }

    await user.save();

    const updated = await User.findById(user._id)
      .select('-password -socketIds')
      .populate('department', 'name code');

    res.json({ user: updated });
  } catch (error) {
    console.error('LỖI CẬP NHẬT PROFILE:', error);
    res.status(500).json({ message: 'Server Error', error: error.message });
  }
};

// ==================== UPDATE AVATAR (riêng) ====================
const updateAvatar = async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ message: 'No file uploaded' });

    const userId = req.user?._id || req.user?.id;
    const user = await User.findById(userId);
    if (!user) return res.status(404).json({ message: 'User not found' });

    const fileInfo = uploadService.buildFileInfo(req.file, 'avatars');
    if (user.avatar && user.avatar !== 'none') {
      uploadService.deleteFile(user.avatar);
    }
    user.avatar = fileInfo.url;
    await user.save();

    res.json({ avatar: user.avatar });
  } catch (error) {
    console.error('LỖI CẬP NHẬT AVATAR:', error);
    res.status(500).json({ message: 'Server Error', error: error.message });
  }
};

// ==================== UPDATE THEME ====================
const updateTheme = async (req, res) => {
  try {
    const { theme } = req.body;
    if (!['light', 'dark'].includes(theme)) {
      return res.status(400).json({ message: 'Invalid theme' });
    }
    const userId = req.user?._id || req.user?.id;
    await User.findByIdAndUpdate(userId, { theme });
    res.json({ theme });
  } catch (error) {
    console.error('LỖI CẬP NHẬT THEME:', error);
    res.status(500).json({ message: 'Server Error', error: error.message });
  }
};

module.exports = {
  login,
  refresh,
  logout,
  getMe,
  checkPassword,
  changePassword,
  updateProfile,
  updateAvatar,
  updateTheme,
};