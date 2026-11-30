const User = require('../models/User');
const Department = require('../models/Department');
const Conversation = require('../models/Conversation');
const chatOrderService = require('../services/chatOrderService');
const cryptoService = require('../services/cryptoService');
const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const fs = require('fs');
const path = require('path');

/**
 * ============================================================
 * USER CONTROLLER
 * ============================================================
 */

// ============================================================
// 1. ADMIN — QUẢN LÝ USER
// ============================================================

exports.getAllUsers = async (req, res) => {
  try {
    const { department, role, status, search } = req.query;
    const query = {};

    if (department) query.department = department;
    if (role) query.role = role;
    if (status) query.status = status;
    if (search) {
      query.$or = [
        { fullName: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } },
        { employeeId: { $regex: search, $options: 'i' } },
      ];
    }

    const users = await User.find(query)
      .select('-password -socketIds')
      .populate('department', 'name')
      .sort({ createdAt: -1 })
      .lean();

    res.json(users);
  } catch (err) {
    console.error('getAllUsers error:', err);
    res.status(500).json({ message: err.message || 'Failed to load users' });
  }
};

exports.getUserById = async (req, res) => {
  try {
    const user = await User.findById(req.params.id)
      .select('-password -socketIds')
      .populate('department', 'name');

    if (!user) return res.status(404).json({ message: 'User not found' });
    res.json(user);
  } catch (err) {
    console.error('getUserById error:', err);
    res.status(500).json({ message: err.message });
  }
};

exports.createUser = async (req, res) => {
  try {
    const {
      employeeId, password, fullName, email, role = 'employee',
      department, level, phone, dob, gender, address, bio, skills,
    } = req.body;

    if (!employeeId || !password || !fullName || !email || !department) {
      return res.status(400).json({ message: 'employeeId, password, fullName, email, department are required' });
    }

    const existing = await User.findOne({
      $or: [{ employeeId }, { email: email.toLowerCase() }],
    });
    if (existing) {
      return res.status(400).json({ message: existing.employeeId === employeeId ? 'Employee ID already exists' : 'Email already exists' });
    }

    const dept = await Department.findById(department);
    if (!dept) return res.status(400).json({ message: 'Department not found' });

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    let avatarData = 'none';
    if (req.files?.avatar?.[0]) {
      const file = req.files.avatar[0];
      const buffer = file.buffer;
      const encrypted = cryptoService.encryptFile(buffer);
      avatarData = `data:${file.mimetype};base64,${encrypted.toString('base64')}`;
    } else if (req.body.avatar === 'none') {
      avatarData = 'none';
    }

    let coverData = 'none';
    if (req.files?.coverImage?.[0]) {
      const file = req.files.coverImage[0];
      const buffer = file.buffer;
      const encrypted = cryptoService.encryptFile(buffer);
      coverData = `data:${file.mimetype};base64,${encrypted.toString('base64')}`;
    } else if (req.body.coverImage === 'none') {
      coverData = 'none';
    }

    const user = await User.create({
      employeeId, password: hashedPassword, fullName, email: email.toLowerCase(),
      role, department, level: level || '', phone: phone || '', dob: dob || null,
      gender: gender || '', address: address || '', bio: bio || '', skills: skills || [],
      avatar: avatarData, coverImage: coverData,
    });

    await chatOrderService.ensureDefaultConversations(user);

    const created = await User.findById(user._id).select('-password -socketIds').populate('department', 'name');
    res.status(201).json(created);
  } catch (err) {
    console.error('createUser error:', err);
    res.status(500).json({ message: err.message || 'Failed to create user' });
  }
};

exports.updateUser = async (req, res) => {
  try {
    const { id } = req.params;
    const user = await User.findById(id);
    if (!user) return res.status(404).json({ message: 'User not found' });

    const oldDepartmentId = user.department ? user.department.toString() : null;
    const { fullName, email, role, department, level, phone, dob, gender, address, bio, skills, status, password } = req.body;

    if (fullName !== undefined) user.fullName = fullName;
    if (email !== undefined) user.email = email.toLowerCase();
    if (role !== undefined) user.role = role;
    if (level !== undefined) user.level = level;
    if (phone !== undefined) user.phone = phone;
    if (dob !== undefined) user.dob = dob;
    if (gender !== undefined) user.gender = gender;
    if (address !== undefined) user.address = address;
    if (bio !== undefined) user.bio = bio;
    if (skills !== undefined) user.skills = skills;
    if (status !== undefined) user.status = status;

    if (password && password.trim()) {
      const salt = await bcrypt.genSalt(10);
      user.password = await bcrypt.hash(password, salt);
    }

    if (req.files?.avatar?.[0]) {
      const file = req.files.avatar[0];
      const encrypted = cryptoService.encryptFile(file.buffer);
      user.avatar = `data:${file.mimetype};base64,${encrypted.toString('base64')}`;
    } else if (req.body.avatar === 'none') {
      user.avatar = 'none';
    }

    if (req.files?.coverImage?.[0]) {
      const file = req.files.coverImage[0];
      const encrypted = cryptoService.encryptFile(file.buffer);
      user.coverImage = `data:${file.mimetype};base64,${encrypted.toString('base64')}`;
    } else if (req.body.coverImage === 'none') {
      user.coverImage = 'none';
    }

    let departmentChanged = false;
    if (department !== undefined && department !== oldDepartmentId) {
      const dept = await Department.findById(department);
      if (!dept) return res.status(400).json({ message: 'Department not found' });
      user.department = department;
      departmentChanged = true;
    }

    await user.save();

    if (departmentChanged) {
      await chatOrderService.handleDepartmentChange(user._id, oldDepartmentId, department);
      if (req.io) {
        req.io.to(`user:${user._id}`).emit('chat:list:refresh');
        req.io.to(`user:${user._id}`).emit('user:department-changed', { newDepartment: department });
      }
    }

    const updated = await User.findById(user._id).select('-password -socketIds').populate('department', 'name');
    res.json(updated);
  } catch (err) {
    console.error('updateUser error:', err);
    res.status(500).json({ message: err.message || 'Failed to update user' });
  }
};

exports.deleteUser = async (req, res) => {
  try {
    const { id } = req.params;
    const { hard } = req.query;
    const user = await User.findById(id);
    if (!user) return res.status(404).json({ message: 'User not found' });

    if (hard === 'true') {
      await Conversation.updateMany({ 'members.user': id }, { $pull: { members: { user: id } } });
      await User.findByIdAndDelete(id);
    } else {
      user.status = 'locked';
      user.isOnline = false;
      user.socketIds = [];
      await user.save();
    }

    if (req.io) req.io.to(`user:${id}`).emit('user:locked');
    res.json({ success: true });
  } catch (err) {
    console.error('deleteUser error:', err);
    res.status(500).json({ message: err.message });
  }
};

exports.toggleLockUser = async (req, res) => {
  try {
    const { locked } = req.body;
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ message: 'User not found' });

    user.status = locked ? 'locked' : 'active';
    if (locked) {
      user.isOnline = false;
      user.socketIds = [];
    }
    await user.save();

    if (req.io && locked) req.io.to(`user:${user._id}`).emit('user:locked');
    res.json({ success: true, status: user.status });
  } catch (err) {
    console.error('toggleLockUser error:', err);
    res.status(500).json({ message: err.message });
  }
};

// ============================================================
// 2. PROFILE — XEM/SỬA THÔNG TIN CÁ NHÂN
// ============================================================

exports.getMyProfile = async (req, res) => {
  try {
    const user = await User.findById(req.user._id).select('-password -socketIds').populate('department', 'name');
    if (!user) return res.status(404).json({ message: 'User not found' });
    res.json(user);
  } catch (err) {
    console.error('getMyProfile error:', err);
    res.status(500).json({ message: err.message });
  }
};

exports.getUserProfile = async (req, res) => {
  try {
    const { id } = req.params;
    const user = await User.findById(id)
      .select('fullName avatar coverImage employeeId email phone dob gender address level role department skills bio status isOnline lastActiveAt createdAt')
      .populate('department', 'name');

    if (!user) return res.status(404).json({ message: 'User not found' });
    const isSelf = req.user._id.toString() === id;
    res.json({ ...user.toObject(), isSelf });
  } catch (err) {
    console.error('getUserProfile error:', err);
    res.status(500).json({ message: err.message });
  }
};

exports.updateMyProfile = async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user) return res.status(404).json({ message: 'User not found' });

    const { fullName, phone, address, bio, skills, email } = req.body;

    if (fullName !== undefined) user.fullName = fullName;
    if (phone !== undefined) user.phone = phone;
    if (address !== undefined) user.address = address;
    if (bio !== undefined) user.bio = bio;
    if (email !== undefined) user.email = email.toLowerCase();
    if (skills !== undefined) user.skills = typeof skills === 'string' ? JSON.parse(skills) : skills;

    if (req.files?.avatar?.[0]) {
      const file = req.files.avatar[0];
      const encrypted = cryptoService.encryptFile(file.buffer);
      user.avatar = `data:${file.mimetype};base64,${encrypted.toString('base64')}`;
    } else if (req.body.avatar === 'none') {
      user.avatar = 'none';
    }

    if (req.files?.coverImage?.[0]) {
      const file = req.files.coverImage[0];
      const encrypted = cryptoService.encryptFile(file.buffer);
      user.coverImage = `data:${file.mimetype};base64,${encrypted.toString('base64')}`;
    } else if (req.body.coverImage === 'none') {
      user.coverImage = 'none';
    }

    await user.save();
    const updated = await User.findById(user._id).select('-password -socketIds').populate('department', 'name');
    res.json({ user: updated });
  } catch (err) {
    console.error('updateMyProfile error:', err);
    res.status(500).json({ message: err.message });
  }
};

/**
 * GET /api/users/:id/image/:type
 * API Giải mã và trả về ảnh (Avatar/Cover)
 */
exports.getUserImage = async (req, res) => {
  try {
    const { id, type } = req.params;
    const user = await User.findById(id);
    if (!user) return res.status(404).json({ message: 'User not found' });

    const imageData = type === 'avatar' ? user.avatar : user.coverImage;
    if (!imageData || imageData === 'none') {
      // Nếu không có ảnh, trả về avatar mặc định
      return res.redirect('https://ui-avatars.com/api/?name=' + encodeURIComponent(user.fullName || 'User') + '&background=90EE90&color=000&size=200');
    }

    // 1. Xử lý ảnh cũ lưu dạng URL (chưa mã hóa)
    if (!imageData.startsWith('data:')) {
      const relativePath = imageData.replace('/uploads/', '');
      const filePath = path.join(__dirname, '../uploads', relativePath);
      if (fs.existsSync(filePath)) {
        return res.sendFile(filePath);
      }
      return res.status(404).json({ message: 'Image file not found on server' });
    }

    // 2. Xử lý ảnh mới lưu dạng Base64
    const match = /^data:(.+);base64,(.+)$/.exec(imageData);
    if (!match) return res.status(400).json({ message: 'Invalid image format' });

    const [, mime, b64] = match;
    let rawBuffer = Buffer.from(b64, 'base64');

    // 3. KIỂM TRA ĐỊNH DẠNG TRƯỚC KHI GIẢI MÃ
    try {
      if (cryptoService && cryptoService.decryptFile) {
        rawBuffer = cryptoService.decryptFile(rawBuffer);
      }
    } catch (decryptErr) {
      console.warn(`⚠️ Không thể giải mã ảnh của user ${id} (có thể là ảnh cũ hoặc lỗi key):`, decryptErr.message);
      // Trả về avatar mặc định nếu giải mã thất bại
      return res.redirect('https://ui-avatars.com/api/?name=' + encodeURIComponent(user.fullName || 'User') + '&background=90EE90&color=000&size=200');
    }

    res.setHeader('Content-Type', mime || 'image/jpeg');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    return res.send(rawBuffer);
  } catch (err) {
    console.error('getUserImage error:', err);
    res.status(500).json({ message: 'Error loading image' });
  }
};

exports.updateTheme = async (req, res) => {
  try {
    const { theme } = req.body;
    if (!['light', 'dark'].includes(theme)) {
      return res.status(400).json({ message: 'Invalid theme' });
    }
    await User.findByIdAndUpdate(req.user._id, { theme });
    res.json({ theme });
  } catch (err) {
    console.error('updateTheme error:', err);
    res.status(500).json({ message: err.message });
  }
};

// ============================================================
// 3. SEARCH
// ============================================================

exports.searchUsers = async (req, res) => {
  try {
    const { q } = req.query;
    const query = { status: 'active', _id: { $ne: req.user._id } };
    if (q && q.trim()) query.fullName = { $regex: q.trim(), $options: 'i' };

    const users = await User.find(query)
      .select('fullName avatar role department isOnline lastActiveAt level')
      .populate('department', 'name')
      .limit(50).lean();

    res.json(users);
  } catch (err) {
    console.error('searchUsers error:', err);
    res.status(500).json({ message: err.message });
  }
};

exports.getAdmins = async (req, res) => {
  try {
    const admins = await User.find({ role: 'admin', status: 'active', _id: { $ne: req.user._id } })
      .select('fullName avatar isOnline lastActiveAt').lean();
    res.json(admins);
  } catch (err) {
    console.error('getAdmins error:', err);
    res.status(500).json({ message: err.message });
  }
};

exports.getUsersByDepartment = async (req, res) => {
  try {
    const { departmentId } = req.params;
    const users = await User.find({ department: departmentId, status: 'active', _id: { $ne: req.user._id } })
      .select('fullName avatar role department isOnline lastActiveAt level')
      .populate('department', 'name')
      .sort({ role: 1, fullName: 1 }).lean();
    res.json(users);
  } catch (err) {
    console.error('getUsersByDepartment error:', err);
    res.status(500).json({ message: err.message });
  }
};

exports.getOnlineUsers = async (req, res) => {
  try {
    const users = await User.find({ isOnline: true, status: 'active', _id: { $ne: req.user._id } })
      .select('fullName avatar role department isOnline lastActiveAt').lean();
    res.json(users);
  } catch (err) {
    console.error('getOnlineUsers error:', err);
    res.status(500).json({ message: err.message });
  }
};

// ============================================================
// 4. ADMIN — QUẢN LÝ DEPARTMENT
// ============================================================

exports.getAllDepartments = async (req, res) => {
  try {
    const departments = await Department.find().sort({ name: 1 }).lean();
    const counts = await User.aggregate([
      { $match: { status: 'active' } },
      { $group: { _id: '$department', count: { $sum: 1 } } },
    ]);
    const countMap = new Map(counts.map((c) => [c._id.toString(), c.count]));
    res.json(departments.map((d) => ({ ...d, userCount: countMap.get(d._id.toString()) || 0 })));
  } catch (err) {
    console.error('getAllDepartments error:', err);
    res.status(500).json({ message: err.message });
  }
};

exports.createDepartment = async (req, res) => {
  try {
    const { name, description } = req.body;
    if (!name || !name.trim()) return res.status(400).json({ message: 'Department name is required' });

    const existing = await Department.findOne({ name: name.trim() });
    if (existing) return res.status(400).json({ message: 'Department name already exists' });

    const dept = await Department.create({ name: name.trim(), description: description || '' });
    res.status(201).json(dept);
  } catch (err) {
    console.error('createDepartment error:', err);
    res.status(500).json({ message: err.message });
  }
};

exports.updateDepartment = async (req, res) => {
  try {
    const { name, description } = req.body;
    const dept = await Department.findById(req.params.id);
    if (!dept) return res.status(404).json({ message: 'Department not found' });

    if (name !== undefined) dept.name = name.trim();
    if (description !== undefined) dept.description = description;
    await dept.save();

    if (name !== undefined) {
      await Conversation.updateOne({ type: 'company', department: dept._id }, { name: name.trim() });
    }
    res.json(dept);
  } catch (err) {
    console.error('updateDepartment error:', err);
    res.status(500).json({ message: err.message });
  }
};

exports.deleteDepartment = async (req, res) => {
  try {
    const userCount = await User.countDocuments({ department: req.params.id, status: 'active' });
    if (userCount > 0) {
      return res.status(400).json({ message: `Cannot delete: ${userCount} users still in this department` });
    }

    await Department.findByIdAndDelete(req.params.id);
    await Conversation.updateOne({ type: 'company', department: req.params.id }, { isArchived: true });
    res.json({ success: true });
  } catch (err) {
    console.error('deleteDepartment error:', err);
    res.status(500).json({ message: err.message });
  }
};

// ============================================================
// 5. LẤY DANH SÁCH NHÂN VIÊN CƠ BẢN (Dành cho mọi user)
// ============================================================
exports.getBasicUsersList = async (req, res) => {
  try {
    const users = await User.find({ status: 'active' })
      .select('_id fullName avatar employeeId role department level')
      .populate('department', 'name')
      .sort({ fullName: 1 })
      .lean();
    res.json(users);
  } catch (err) {
    console.error('getBasicUsersList error:', err);
    res.status(500).json({ message: err.message });
  }
};