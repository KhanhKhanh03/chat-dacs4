const User = require('../models/User');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const login = async (req, res) => {
  const { employeeId, password } = req.body;

  try {
    const user = await User.findOne({ employeeId });
    if (!user) {
      return res.status(401).json({ message: 'Mã nhân viên hoặc mật khẩu không đúng.' });
    }

    // 1. Kiểm tra tài khoản có bị khóa vĩnh viễn (do admin khóa) không
    if (user.status === 'locked') {
      return res.status(403).json({ message: 'Tài khoản của bạn đã bị vô hiệu hóa. Liên hệ Admin.' });
    }

    // 2. Kiểm tra thời gian khóa 30s (nếu có)
    // Do schema User.js của bạn chưa có lockUntil, tôi sẽ lưu tạm vào lastLogin hoặc bạn cần thêm vào schema.
    // Tốt nhất bạn hãy thêm 2 trường này vào User.js: 
    // loginAttempts: { type: Number, default: 0 },
    // lockUntil: { type: Date, default: null }
    
    // Tạm thời tôi sẽ xử lý logic đếm sai ở đây (nếu bạn chưa thêm vào DB, hãy thêm ngay nhé)
    if (user.lockUntil && user.lockUntil > Date.now()) {
      const remainingTime = Math.ceil((user.lockUntil - Date.now()) / 1000);
      return res.status(429).json({ 
        message: `Bạn đã nhập sai quá 3 lần. Vui lòng thử lại sau ${remainingTime} giây!`,
        lockoutTime: remainingTime
      });
    }

    // 3. Kiểm tra mật khẩu bằng bcrypt
    const isMatch = await bcrypt.compare(password, user.password);
    
    if (!isMatch) {
      // Tăng số lần sai
      user.loginAttempts = (user.loginAttempts || 0) + 1;
      
      // Nếu sai từ 3 lần trở lên
      if (user.loginAttempts >= 3) {
        user.lockUntil = new Date(Date.now() + 30 * 1000); // Khóa 30 giây
        user.loginAttempts = 0; // Reset lại đếm
        await user.save();
        return res.status(429).json({ 
          message: 'Bạn đã nhập sai 3 lần. Tài khoản bị khóa 30 giây!',
          lockoutTime: 30
        });
      }

      await user.save();
      return res.status(401).json({ 
        message: `Mã nhân viên hoặc mật khẩu không đúng. Bạn còn ${3 - user.loginAttempts} lần thử.` 
      });
    }

    // 4. Đăng nhập thành công -> Reset số lần sai, cập nhật lastLogin
    user.loginAttempts = 0;
    user.lockUntil = null;
    user.lastLogin = Date.now();
    await user.save();

    // 5. Tạo JWT Token (Sống 7 ngày)
    const token = jwt.sign(
      { id: user._id, role: user.role, employeeId: user.employeeId },
      process.env.JWT_SECRET || 'koqo_secret_key_sieu_bao_mat',
      { expiresIn: '7d' }
    );

    // 6. Trả về thông tin (ẩn password)
    const { password: _, ...userInfo } = user._doc;
    res.status(200).json({ 
      message: 'Đăng nhập thành công!',
      token,
      user: userInfo
    });

  } catch (error) {
    res.status(500).json({ message: 'Lỗi Server', error: error.message });
  }
};

const getMe = async (req, res) => {
  try {
    const user = await User.findById(req.user.id).select('-password').populate('department');
    res.status(200).json(user);
  } catch (error) {
    res.status(500).json({ message: 'Lỗi Server', error: error.message });
  }
};

module.exports = { login, getMe };