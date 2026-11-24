const User = require('../models/User');
const Department = require('../models/Department');
const Conversation = require('../models/Conversation');
const chatOrderService = require('../services/chatOrderService');
const uploadService = require('../services/uploadService');
const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');

/**
 * ============================================================
 * USER CONTROLLER
 * ------------------------------------------------------------
 * - CRUD user (admin)
 * - Xem profile (self + others)
 * - Tìm kiếm user
 * - Đổi department -> hook chatOrderService.handleDepartmentChange
 * - Khóa/mở khóa tài khoản
 * - Quản lý department (admin)
 * ============================================================
 */

// ============================================================
// 1. ADMIN — QUẢN LÝ USER
// ============================================================

/**
 * GET /api/admin/users
 * Lấy danh sách tất cả user (admin)
 * Query: ?department=&role=&status=&search=
 */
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

/**
 * GET /api/admin/users/:id
 * Lấy chi tiết 1 user (admin)
 */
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

/**
 * POST /api/admin/users
 * Tạo user mới (admin cấp tài khoản — không có đăng ký tự do)
 */
exports.createUser = async (req, res) => {
  try {
    const {
      employeeId,
      password,
      fullName,
      email,
      role = 'employee',
      department,
      level,
      phone,
      dob,
      gender,
      address,
      bio,
      skills,
    } = req.body;

    // Validate bắt buộc
    if (!employeeId || !password || !fullName || !email || !department) {
      return res.status(400).json({
        message: 'employeeId, password, fullName, email, department are required',
      });
    }

    // Check trùng
    const existing = await User.findOne({
      $or: [{ employeeId }, { email: email.toLowerCase() }],
    });
    if (existing) {
      return res.status(400).json({
        message: existing.employeeId === employeeId
          ? 'Employee ID already exists'
          : 'Email already exists',
      });
    }

    // Check department tồn tại
    const dept = await Department.findById(department);
    if (!dept) return res.status(400).json({ message: 'Department not found' });

    // Hash password
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    const user = await User.create({
      employeeId,
      password: hashedPassword,
      fullName,
      email: email.toLowerCase(),
      role,
      department,
      level: level || '',
      phone: phone || '',
      dob: dob || null,
      gender: gender || '',
      address: address || '',
      bio: bio || '',
      skills: skills || [],
    });

    // Tạo conversation mặc định cho user mới
    await chatOrderService.ensureDefaultConversations(user);

    // Trả về không kèm password
    const created = await User.findById(user._id)
      .select('-password -socketIds')
      .populate('department', 'name');

    res.status(201).json(created);
  } catch (err) {
    console.error('createUser error:', err);
    res.status(500).json({ message: err.message || 'Failed to create user' });
  }
};

/**
 * PUT /api/admin/users/:id
 * Cập nhật user (admin)
 * Body: có thể chứa department -> trigger handleDepartmentChange
 */
exports.updateUser = async (req, res) => {
  try {
    const { id } = req.params;
    const user = await User.findById(id);
    if (!user) return res.status(404).json({ message: 'User not found' });

    // Lưu department cũ để so sánh
    const oldDepartmentId = user.department ? user.department.toString() : null;

    const {
      fullName,
      email,
      role,
      department,
      level,
      phone,
      dob,
      gender,
      address,
      bio,
      skills,
      status,
      password,
    } = req.body;

    // Cập nhật các trường cơ bản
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

    // Nếu đổi password -> hash lại
    if (password && password.trim()) {
      const salt = await bcrypt.genSalt(10);
      user.password = await bcrypt.hash(password, salt);
    }

    // Xử lý đổi department
    let departmentChanged = false;
    if (department !== undefined && department !== oldDepartmentId) {
      const dept = await Department.findById(department);
      if (!dept) return res.status(400).json({ message: 'Department not found' });
      user.department = department;
      departmentChanged = true;
    }

    await user.save();

    // Nếu đổi department -> xử lý chat order
    if (departmentChanged) {
      await chatOrderService.handleDepartmentChange(
        user._id,
        oldDepartmentId,
        department
      );

      // Emit socket để frontend user đó refresh list chat + conversation
      if (req.io) {
        req.io.to(`user:${user._id}`).emit('chat:list:refresh');
        req.io.to(`user:${user._id}`).emit('user:department-changed', {
          newDepartment: department,
        });
      }
    }

    const updated = await User.findById(user._id)
      .select('-password -socketIds')
      .populate('department', 'name');

    res.json(updated);
  } catch (err) {
    console.error('updateUser error:', err);
    res.status(500).json({ message: err.message || 'Failed to update user' });
  }
};

/**
 * DELETE /api/admin/users/:id
 * Xóa user (soft delete: set status = 'locked')
 * Hoặc xóa cứng nếu ?hard=true
 */
exports.deleteUser = async (req, res) => {
  try {
    const { id } = req.params;
    const { hard } = req.query;

    const user = await User.findById(id);
    if (!user) return res.status(404).json({ message: 'User not found' });

    if (hard === 'true') {
      // Xóa cứng: xóa user + xóa khỏi tất cả conversation
      await Conversation.updateMany(
        { 'members.user': id },
        { $pull: { members: { user: id } } }
      );
      await User.findByIdAndDelete(id);
    } else {
      // Soft delete: khóa tài khoản
      user.status = 'locked';
      user.isOnline = false;
      user.socketIds = [];
      await user.save();
    }

    // Emit socket
    if (req.io) {
      req.io.to(`user:${id}`).emit('user:locked');
    }

    res.json({ success: true });
  } catch (err) {
    console.error('deleteUser error:', err);
    res.status(500).json({ message: err.message });
  }
};

/**
 * PUT /api/admin/users/:id/lock
 * Khóa / mở khóa tài khoản
 * Body: { locked: boolean }
 */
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

    if (req.io && locked) {
      // Kick user ra khỏi socket
      req.io.to(`user:${user._id}`).emit('user:locked');
    }

    res.json({ success: true, status: user.status });
  } catch (err) {
    console.error('toggleLockUser error:', err);
    res.status(500).json({ message: err.message });
  }
};

// ============================================================
// 2. PROFILE — XEM/SỬA THÔNG TIN CÁ NHÂN
// ============================================================

/**
 * GET /api/users/me
 * Lấy profile của chính mình
 */
exports.getMyProfile = async (req, res) => {
  try {
    const user = await User.findById(req.user._id)
      .select('-password -socketIds')
      .populate('department', 'name');

    if (!user) return res.status(404).json({ message: 'User not found' });
    res.json(user);
  } catch (err) {
    console.error('getMyProfile error:', err);
    res.status(500).json({ message: err.message });
  }
};

/**
 * GET /api/users/:id/profile
 * Xem profile của người khác (read-only)
 * Dùng khi click avatar trong chat
 */
exports.getUserProfile = async (req, res) => {
  try {
    const { id } = req.params;

    const user = await User.findById(id)
      .select(
        'fullName avatar coverImage employeeId email phone dob gender address level role department skills bio status isOnline lastActiveAt createdAt'
      )
      .populate('department', 'name');

    if (!user) return res.status(404).json({ message: 'User not found' });

    // Nếu là chính mình -> trả về đầy đủ hơn (có thể thêm sau)
    const isSelf = req.user._id.toString() === id;

    res.json({
      ...user.toObject(),
      isSelf,
    });
  } catch (err) {
    console.error('getUserProfile error:', err);
    res.status(500).json({ message: err.message });
  }
};

/**
 * PUT /api/users/me
 * Cập nhật profile của chính mình (multipart: avatar, coverImage)
 */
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
    if (skills !== undefined) {
      user.skills = typeof skills === 'string' ? JSON.parse(skills) : skills;
    }

    // Avatar
    if (req.files?.avatar?.[0]) {
      const file = req.files.avatar[0];
      const fileInfo = uploadService.buildFileInfo(file, 'avatars');
      // Xóa avatar cũ
      if (user.avatar && user.avatar !== 'none') {
        uploadService.deleteFile(user.avatar);
      }
      user.avatar = fileInfo.url;
    }

    // Cover (Sửa lại thư mục upload từ 'covers' thành 'avatars' để khớp với cấu hình)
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
      .populate('department', 'name');

    res.json({ user: updated });
  } catch (err) {
    console.error('updateMyProfile error:', err);
    res.status(500).json({ message: err.message });
  }
};

/**
 * PUT /api/users/me/theme
 * Lưu theme sáng/tối (theo yêu cầu: logout/login vẫn giữ)
 * Body: { theme: 'light' | 'dark' }
 */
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

/**
 * GET /api/users/search?q=keyword
 * Tìm user theo tên (Dùng cho Global Search và Create Group)
 */
exports.searchUsers = async (req, res) => {
  try {
    const { q } = req.query;
    // Nếu không có từ khóa (q rỗng), vẫn trả về danh sách để load vào Modal Tạo Nhóm
    const query = {
      status: 'active',
      _id: { $ne: req.user._id },
    };
    
    if (q && q.trim()) {
      query.fullName = { $regex: q.trim(), $options: 'i' };
    }

    const users = await User.find(query)
      .select('fullName avatar role department isOnline lastActiveAt level')
      .populate('department', 'name')
      .limit(50) // Giới hạn 50 để tránh lag nếu công ty quá đông
      .lean();

    res.json(users);
  } catch (err) {
    console.error('searchUsers error:', err);
    res.status(500).json({ message: err.message });
  }
};

/**
 * GET /api/users/admins
 * Lấy danh sách các Admin (Phục vụ tính năng "Chọn Admin để chat")
 */
exports.getAdmins = async (req, res) => {
  try {
    const admins = await User.find({ 
      role: 'admin', 
      status: 'active',
      _id: { $ne: req.user._id } // Không lấy chính mình
    })
      .select('fullName avatar isOnline lastActiveAt')
      .lean();

    res.json(admins);
  } catch (err) {
    console.error('getAdmins error:', err);
    res.status(500).json({ message: err.message });
  }
};

/**
 * GET /api/users/department/:departmentId
 * Lấy danh sách user cùng department
 */
exports.getUsersByDepartment = async (req, res) => {
  try {
    const { departmentId } = req.params;
    const users = await User.find({
      department: departmentId,
      status: 'active',
      _id: { $ne: req.user._id },
    })
      .select('fullName avatar role department isOnline lastActiveAt level')
      .populate('department', 'name')
      .sort({ role: 1, fullName: 1 }) // Sort theo role (manager trước) và tên A-Z
      .lean();

    res.json(users);
  } catch (err) {
    console.error('getUsersByDepartment error:', err);
    res.status(500).json({ message: err.message });
  }
};

/**
 * GET /api/users/online
 * Lấy danh sách user đang online (cho hiển thị chấm xanh)
 */
exports.getOnlineUsers = async (req, res) => {
  try {
    const users = await User.find({
      isOnline: true,
      status: 'active',
      _id: { $ne: req.user._id },
    })
      .select('fullName avatar role department isOnline lastActiveAt')
      .lean();

    res.json(users);
  } catch (err) {
    console.error('getOnlineUsers error:', err);
    res.status(500).json({ message: err.message });
  }
};

// ============================================================
// 4. ADMIN — QUẢN LÝ DEPARTMENT
// ============================================================

/**
 * GET /api/admin/departments
 * Lấy danh sách department
 */
exports.getAllDepartments = async (req, res) => {
  try {
    const departments = await Department.find().sort({ name: 1 }).lean();

    // Đếm số user mỗi department
    const counts = await User.aggregate([
      { $match: { status: 'active' } },
      { $group: { _id: '$department', count: { $sum: 1 } } },
    ]);
    const countMap = new Map(counts.map((c) => [c._id.toString(), c.count]));

    res.json(
      departments.map((d) => ({
        ...d,
        userCount: countMap.get(d._id.toString()) || 0,
      }))
    );
  } catch (err) {
    console.error('getAllDepartments error:', err);
    res.status(500).json({ message: err.message });
  }
};

/**
 * POST /api/admin/departments
 * Tạo department mới
 */
exports.createDepartment = async (req, res) => {
  try {
    const { name, description } = req.body;
    if (!name || !name.trim()) {
      return res.status(400).json({ message: 'Department name is required' });
    }

    const existing = await Department.findOne({ name: name.trim() });
    if (existing) {
      return res.status(400).json({ message: 'Department name already exists' });
    }

    const dept = await Department.create({
      name: name.trim(),
      description: description || '',
    });

    res.status(201).json(dept);
  } catch (err) {
    console.error('createDepartment error:', err);
    res.status(500).json({ message: err.message });
  }
};

/**
 * PUT /api/admin/departments/:id
 * Cập nhật department
 */
exports.updateDepartment = async (req, res) => {
  try {
    const { name, description } = req.body;
    const dept = await Department.findById(req.params.id);
    if (!dept) return res.status(404).json({ message: 'Department not found' });

    if (name !== undefined) dept.name = name.trim();
    if (description !== undefined) dept.description = description;
    await dept.save();

    // Cập nhật tên department conversation tương ứng
    if (name !== undefined) {
      await Conversation.updateOne(
        { type: 'company', department: dept._id },
        { name: name.trim() }
      );
    }

    res.json(dept);
  } catch (err) {
    console.error('updateDepartment error:', err);
    res.status(500).json({ message: err.message });
  }
};

/**
 * DELETE /api/admin/departments/:id
 * Xóa department (chỉ khi không còn user)
 */
exports.deleteDepartment = async (req, res) => {
  try {
    const userCount = await User.countDocuments({
      department: req.params.id,
      status: 'active',
    });
    if (userCount > 0) {
      return res.status(400).json({
        message: `Cannot delete: ${userCount} users still in this department`,
      });
    }

    await Department.findByIdAndDelete(req.params.id);
    // Archive department conversation
    await Conversation.updateOne(
      { type: 'company', department: req.params.id },
      { isArchived: true }
    );

    res.json({ success: true });
  } catch (err) {
    console.error('deleteDepartment error:', err);
    res.status(500).json({ message: err.message });
  }
};
// ============================================================
// 5. LẤY DANH SÁCH NHÂN VIÊN CƠ BẢN (Dành cho mọi user)
// ============================================================
/**
 * GET /api/users/basic-list
 * Lấy danh sách nhân viên cơ bản để chọn (Calendar, Task, Share)
 */
exports.getBasicUsersList = async (req, res) => {
  try {
    // Chỉ lấy các trường cần thiết, bảo mật thông tin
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