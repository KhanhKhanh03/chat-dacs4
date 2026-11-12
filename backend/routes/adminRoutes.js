const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');

// Import Models
const User = require('../models/User');
const Department = require('../models/Department');
const Conversation = require('../models/Conversation');
const Message = require('../models/Message');
const ActivityLog = require('../models/ActivityLog');

// ==========================================
// TAB 1: QUẢN LÝ USER
// ==========================================

// @route   GET /api/admin/users
// @desc    Lấy danh sách toàn bộ User (kèm thông tin phòng ban)
router.get('/users', async (req, res) => {
  try {
    const users = await User.find()
      .select('-password -lastLogin -createdAt -updatedAt')
      .populate('department', 'name code')
      .sort({ createdAt: -1 });
    res.json(users);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// @route   POST /api/admin/users
// @desc    Tạo user mới
router.post('/users', async (req, res) => {
  try {
    const { employeeId, email, fullName, password, departmentId, role, ...rest } = req.body;
    const adminId = req.headers['x-user-id']; // Lấy ID người thực hiện từ Header

    // 1. Kiểm tra trùng lặp
    const existingUser = await User.findOne({ $or: [{ employeeId }, { email }] });
    if (existingUser) {
      return res.status(400).json({ message: 'Mã nhân viên hoặc Email đã tồn tại!' });
    }

    // 2. Logic Manager
    if (role === 'manager') {
      const existingManager = await User.findOne({ department: departmentId, role: 'manager' });
      if (existingManager) {
        return res.status(400).json({ message: 'Phòng ban này đã có Manager. Vui lòng chọn role khác.' });
      }
    }

    // 3. Mã hóa mật khẩu
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    // 4. Tạo User mới
    const newUser = new User({
      ...rest,
      employeeId,
      email,
      fullName,
      password: hashedPassword,
      department: departmentId,
      role,
      avatar: rest.avatar || 'none',
      coverImage: rest.coverImage || 'none',
    });

    const savedUser = await newUser.save();

    // 5. Cập nhật trưởng phòng nếu role là manager
    if (role === 'manager') {
      await Department.findByIdAndUpdate(departmentId, { manager: savedUser._id });
    }

    // 6. Ghi log
    if (adminId) {
      await ActivityLog.create({
        userId: adminId,
        action: 'CREATE_USER',
        target: savedUser._id.toString(),
        details: { fullName, employeeId, role },
      });
    }

    res.status(201).json(savedUser);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// @route   PUT /api/admin/users/:id
// @desc    Cập nhật thông tin user
router.put('/users/:id', async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ message: 'Không tìm thấy user' });

    const adminId = req.headers['x-user-id'];
    const newRole = req.body.role;
    const newDeptId = req.body.departmentId || user.department;

    // 1. Logic Manager
    if (newRole === 'manager') {
      const existingManager = await User.findOne({
        department: newDeptId,
        role: 'manager',
        _id: { $ne: user._id }
      });
      if (existingManager) {
        return res.status(400).json({ message: 'Phòng ban này đã có Manager.' });
      }
    }

    // 2. Tách password ra để tránh ghi đè rỗng
    const { password, departmentId, ...updateData } = req.body;

    // Cập nhật thông tin
    Object.assign(user, updateData);
    if (departmentId) user.department = departmentId;

    // 3. Chỉ cập nhật mật khẩu nếu có nhập mới
    if (password && password.trim() !== '') {
      const salt = await bcrypt.genSalt(10);
      user.password = await bcrypt.hash(password, salt);
    }

    await user.save();

    // 4. Cập nhật trưởng phòng cho Department
    if (newRole === 'manager') {
      await Department.findByIdAndUpdate(newDeptId, { manager: user._id });
    }

    // 5. Ghi log
    if (adminId) {
      await ActivityLog.create({
        userId: adminId,
        action: 'UPDATE_USER',
        target: user._id.toString(),
        details: { updatedFields: Object.keys(req.body) },
      });
    }

    res.json(user);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// @route   PATCH /api/admin/users/:id/lock
// @desc    Khóa / Mở khóa tài khoản
router.patch('/users/:id/lock', async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ message: 'Không tìm thấy user' });

    const adminId = req.headers['x-user-id'];

    user.status = user.status === 'active' ? 'locked' : 'active';
    await user.save();

    if (adminId) {
      await ActivityLog.create({
        userId: adminId,
        action: user.status === 'active' ? 'UNLOCK_USER' : 'LOCK_USER',
        target: user._id.toString(),
      });
    }

    res.json({ message: `Đã ${user.status === 'active' ? 'mở khóa' : 'khóa'} tài khoản`, status: user.status });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// @route   DELETE /api/admin/users/:id
// @desc    Xóa user khỏi hệ thống
router.delete('/users/:id', async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ message: 'Không tìm thấy user' });

    const adminId = req.headers['x-user-id'];

    // Nếu user là manager, gỡ chức vụ trưởng phòng ở Department
    if (user.role === 'manager') {
      await Department.updateMany({ manager: user._id }, { manager: null });
    }

    await user.deleteOne();

    if (adminId) {
      await ActivityLog.create({
        userId: adminId,
        action: 'DELETE_USER',
        target: user._id.toString(),
        details: { fullName: user.fullName, employeeId: user.employeeId },
      });
    }

    res.json({ message: 'Đã xóa người dùng thành công!' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// ==========================================
// TAB 2: QUẢN LÝ DEPARTMENT
// ==========================================

// @route   GET /api/admin/departments
router.get('/departments', async (req, res) => {
  try {
    const depts = await Department.find()
      .populate('manager', 'fullName employeeId')
      .sort({ name: 1 });
    res.json(depts);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// @route   POST /api/admin/departments
router.post('/departments', async (req, res) => {
  try {
    const { name, code, description, managerId } = req.body;
    const adminId = req.headers['x-user-id'];

    const newDept = new Department({ name, code, description, manager: managerId || null });
    await newDept.save();

    if (managerId) {
      await User.findByIdAndUpdate(managerId, { role: 'manager', department: newDept._id });
    }

    if (adminId) {
      await ActivityLog.create({ 
        userId: adminId, 
        action: 'CREATE_DEPARTMENT', 
        target: newDept._id.toString() 
      });
    }
    
    res.status(201).json(newDept);
  } catch (error) {
    if (error.code === 11000) return res.status(400).json({ message: 'Tên hoặc mã phòng ban đã tồn tại!' });
    res.status(500).json({ message: error.message });
  }
});

// @route   PUT /api/admin/departments/:id
router.put('/departments/:id', async (req, res) => {
  try {
    const { managerId, ...rest } = req.body;
    const adminId = req.headers['x-user-id'];
    
    const updatedDept = await Department.findByIdAndUpdate(
      req.params.id,
      { ...rest, manager: managerId || null },
      { new: true }
    );

    if (managerId) {
      if (updatedDept.manager && updatedDept.manager.toString() !== managerId) {
        await User.findByIdAndUpdate(updatedDept.manager, { role: 'employee' });
      }
      await User.findByIdAndUpdate(managerId, { role: 'manager', department: req.params.id });
    }

    if (adminId) {
      await ActivityLog.create({ 
        userId: adminId, 
        action: 'UPDATE_DEPARTMENT', 
        target: req.params.id 
      });
    }
    
    res.json(updatedDept);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// @route   DELETE /api/admin/departments/:id
// @desc    Xóa phòng ban
router.delete('/departments/:id', async (req, res) => {
  try {
    const dept = await Department.findById(req.params.id);
    if (!dept) return res.status(404).json({ message: 'Không tìm thấy phòng ban' });

    const adminId = req.headers['x-user-id'];

    // Gỡ chức vụ manager của user thuộc phòng ban này (nếu có) và đưa department về null
    await User.updateMany({ department: dept._id }, { department: null, role: 'employee' });

    await dept.deleteOne();
    
    if (adminId) {
      await ActivityLog.create({ 
        userId: adminId, 
        action: 'DELETE_DEPARTMENT', 
        target: dept._id.toString() 
      });
    }
    
    res.json({ message: 'Đã xóa phòng ban thành công!' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// ==========================================
// TAB 3: QUẢN LÝ NHÓM CHAT (CONVERSATIONS)
// ==========================================

// @route   GET /api/admin/conversations
router.get('/conversations', async (req, res) => {
  try {
    const convs = await Conversation.find({ type: 'group' })
      .populate('members', 'fullName employeeId avatar')
      .populate('createdBy', 'fullName')
      .sort({ updatedAt: -1 });
    res.json(convs);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// @route   PUT /api/admin/conversations/:id
router.put('/conversations/:id', async (req, res) => {
  try {
    const { name, members, createdBy } = req.body;
    const adminId = req.headers['x-user-id'];
    
    const conv = await Conversation.findByIdAndUpdate(
      req.params.id,
      { name, members, createdBy },
      { new: true }
    )
      .populate('members', 'fullName employeeId avatar')
      .populate('createdBy', 'fullName');

    if (adminId) {
      await ActivityLog.create({ 
        userId: adminId, 
        action: 'UPDATE_GROUP', 
        target: req.params.id 
      });
    }
    
    res.json(conv);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// @route   DELETE /api/admin/conversations/:id
// @desc    Xóa nhóm chat
router.delete('/conversations/:id', async (req, res) => {
  try {
    const conv = await Conversation.findById(req.params.id);
    if (!conv) return res.status(404).json({ message: 'Không tìm thấy nhóm chat' });

    const adminId = req.headers['x-user-id'];

    // Xóa toàn bộ tin nhắn thuộc nhóm này trước khi xóa nhóm
    await Message.deleteMany({ conversationId: conv._id });
    
    await conv.deleteOne();
    
    if (adminId) {
      await ActivityLog.create({ 
        userId: adminId, 
        action: 'DELETE_GROUP', 
        target: conv._id.toString() 
      });
    }
    
    res.json({ message: 'Đã xóa nhóm chat thành công!' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// ==========================================
// TAB 4 & 5: GIÁM SÁT TIN NHẮN & LỊCH SỬ
// ==========================================

// @route   GET /api/admin/messages
router.get('/messages', async (req, res) => {
  try {
    const messages = await Message.find()
      .populate('senderId', 'fullName employeeId')
      .populate('conversationId', 'name type')
      .sort({ createdAt: -1 });
    res.json(messages);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// @route   GET /api/admin/logs
router.get('/logs', async (req, res) => {
  try {
    const logs = await ActivityLog.find()
      .populate('userId', 'fullName employeeId role avatar')
      .sort({ createdAt: -1 });
    res.json(logs);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

module.exports = router;