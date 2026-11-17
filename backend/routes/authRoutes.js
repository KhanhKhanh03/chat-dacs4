const express = require('express');
const router = express.Router();
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const multer = require('multer');

// Import Controller và Model
const { login, getMe } = require('../controllers/authController');
const User = require('../models/User');

// ==========================================
// CẤU HÌNH UPLOAD FILE (LƯU VÀO RAM -> BASE64)
// ==========================================
const storage = multer.memoryStorage();
const upload = multer({ storage });

const convertToBase64 = (file) => {
  return `data:${file.mimetype};base64,${file.buffer.toString('base64')}`;
};

// ==========================================
// MIDDLEWARE XÁC THỰC TOKEN
// ==========================================
const verifyToken = (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (authHeader) {
    const token = authHeader.split(' ')[1];
    jwt.verify(token, process.env.JWT_SECRET || 'koqo_secret_key_sieu_bao_mat', (err, user) => {
      if (err) return res.status(403).json({ message: 'Token không hợp lệ hoặc đã hết hạn!' });
      req.user = user;
      next();
    });
  } else {
    res.status(401).json({ message: 'Bạn chưa đăng nhập!' });
  }
};

// ==========================================
// CÁC ROUTES
// ==========================================

// @route POST /api/auth/login
// @desc Đăng nhập
router.post('/login', login);

// @route GET /api/auth/me
// @desc Lấy thông tin user hiện tại
router.get('/me', verifyToken, getMe);

// @route POST /api/auth/check-password
// @desc Kiểm tra mật khẩu hiện tại có đúng không (dùng để validate real-time)
router.post('/check-password', verifyToken, async (req, res) => {
  try {
    const { password } = req.body;
    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ message: 'User not found' });

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(400).json({ message: 'Current password is incorrect!' });
    }

    res.json({ message: 'Password is correct' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// @route PUT /api/auth/profile
// @desc Cập nhật thông tin cá nhân (hỗ trợ upload ảnh Base64 và đổi email)
router.put('/profile', verifyToken, upload.fields([{ name: 'avatar', maxCount: 1 }, { name: 'coverImage', maxCount: 1 }]), async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ message: 'User not found' });

    const { fullName, email, phone, address, bio, skills, avatar, coverImage } = req.body;

    if (fullName) user.fullName = fullName;
    if (phone) user.phone = phone;
    if (address) user.address = address;
    if (bio) user.bio = bio;
    
    // XỬ LÝ CẬP NHẬT EMAIL (Kiểm tra trùng lặp)
    if (email && email !== user.email) {
      const existingEmail = await User.findOne({ email });
      if (existingEmail) {
        return res.status(400).json({ message: 'This email is already in use by another account!' });
      }
      user.email = email;
    }
    
    // Xử lý skills
    if (skills) {
      try {
        user.skills = JSON.parse(skills);
      } catch (e) {
        user.skills = skills.split(',').map(s => s.trim());
      }
    }

    // Xử lý file ảnh mới
    const avatarFile = req.files && req.files['avatar'] ? req.files['avatar'][0] : null;
    const coverFile = req.files && req.files['coverImage'] ? req.files['coverImage'][0] : null;

    if (avatarFile) {
      user.avatar = convertToBase64(avatarFile);
    } else if (avatar === 'none') {
      user.avatar = 'none';
    }

    if (coverFile) {
      user.coverImage = convertToBase64(coverFile);
    } else if (coverImage === 'none') {
      user.coverImage = 'none';
    }

    await user.save();
    
    // Trả về user mới (ẩn password) và populate department
    const updatedUser = await User.findById(user._id).select('-password').populate('department', 'name code');
    
    res.json({ message: 'Profile updated successfully!', user: updatedUser });
  } catch (error) {
    console.error("LỖI UPDATE PROFILE:", error);
    res.status(500).json({ message: error.message });
  }
});

// @route PUT /api/auth/password
// @desc Đổi mật khẩu (Chỉ mã hóa và lưu, không có logic khóa 30s)
router.put('/password', verifyToken, async (req, res) => {
  try {
    const { oldPassword, newPassword } = req.body;
    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ message: 'User not found' });

    // 1. Validate độ mạnh của mật khẩu mới
    const passwordRegex = /^(?=.*[A-Za-z])(?=.*\d)[A-Za-z\d@$!%*#?&]{8,}$/;
    if (!passwordRegex.test(newPassword)) {
      return res.status(400).json({ message: 'New password must be at least 8 characters long and contain both letters and numbers.' });
    }

    // 2. Kiểm tra mật khẩu cũ
    const isMatch = await bcrypt.compare(oldPassword, user.password);
    if (!isMatch) {
      return res.status(400).json({ message: 'Current password is incorrect!' });
    }

    // 3. Mã hóa mật khẩu mới và lưu vào DB
    const salt = await bcrypt.genSalt(10);
    user.password = await bcrypt.hash(newPassword, salt);
    await user.save();

    res.json({ message: 'Password updated successfully!' });
  } catch (error) {
    console.error("LỖI ĐỔI MẬT KHẨU:", error);
    res.status(500).json({ message: error.message });
  }
});

module.exports = router;
module.exports.verifyToken = verifyToken;
