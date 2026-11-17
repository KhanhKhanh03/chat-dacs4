const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const multer = require('multer');
const mongoose = require('mongoose');

// ==========================================
// CẤU HÌNH UPLOAD FILE (LƯU VÀO RAM -> BASE64)
// ==========================================
const storage = multer.memoryStorage();
const upload = multer({ storage });

// Hàm chuyển file sang chuỗi Base64
const convertToBase64 = (file) => {
  return `data:${file.mimetype};base64,${file.buffer.toString('base64')}`;
};

// ==========================================
// HÀM PHỤ TRỢ: ĐỒNG BỘ THÀNH VIÊN CHO NHÓM COMPANY
// ==========================================
const syncCompanyGroupMembers = async (departmentId) => {
  try {
    if (!departmentId) return;

    // 1. Tìm nhóm chat company của phòng ban
    const companyGroup = await Conversation.findOne({ 
      department: new mongoose.Types.ObjectId(departmentId), 
      type: 'company' 
    });

    if (companyGroup) {
      // 2. Lấy danh sách tất cả user hiện tại thuộc phòng ban này
      const deptUsers = await User.find({ department: departmentId }).select('_id');
      const userIds = deptUsers.map(u => u._id);

      // 3. Cập nhật lại mảng members (đảm bảo không trùng lặp)
      companyGroup.members = userIds;
      await companyGroup.save();
      
      console.log(`✅ Đã đồng bộ thành viên cho nhóm chat Company của phòng ban ${departmentId}. Tổng số: ${userIds.length}`);
    }
  } catch (error) {
    console.error('Lỗi đồng bộ thành viên nhóm company:', error);
  }
};

// ==========================================
// IMPORT MODELS
// ==========================================
const User = require('../models/User');
const Department = require('../models/Department');
const Conversation = require('../models/Conversation');
const Message = require('../models/Message');
const ActivityLog = require('../models/ActivityLog');

// ==========================================
// TAB 1: QUẢN LÝ USER
// ==========================================

router.get('/users', async (req, res) => {
  try {
    const users = await User.find()
      .select('-password -lastLogin -createdAt -updatedAt')
      .populate('department', 'name code')
      .sort({ createdAt: -1 });
    res.json(users);
  } catch (error) { res.status(500).json({ message: error.message }); }
});

router.post('/users', upload.fields([{ name: 'avatar', maxCount: 1 }, { name: 'coverImage', maxCount: 1 }]), async (req, res) => {
  try {
    const { employeeId, email, fullName, password, departmentId, role, ...rest } = req.body;
    const adminId = req.headers['x-user-id'];
    
    const avatarFile = req.files && req.files['avatar'] ? req.files['avatar'][0] : null;
    const coverFile = req.files && req.files['coverImage'] ? req.files['coverImage'][0] : null;
    
    const avatarUrl = avatarFile ? convertToBase64(avatarFile) : 'none';
    const coverUrl = coverFile ? convertToBase64(coverFile) : 'none';

    const existingUser = await User.findOne({ $or: [{ employeeId }, { email }] });
    if (existingUser) return res.status(400).json({ message: 'Employee ID or Email already exists!' });

    if (role === 'manager') {
      const existingManager = await User.findOne({ department: departmentId, role: 'manager' });
      if (existingManager) return res.status(400).json({ message: 'This department already has a Manager.' });
    }

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    const newUser = new User({
      ...rest, employeeId, email, fullName, password: hashedPassword,
      department: departmentId, role, avatar: avatarUrl, coverImage: coverUrl,
    });
    const savedUser = await newUser.save();

    // ĐỒNG BỘ: Nếu tạo user mới thuộc phòng ban, thêm vào nhóm company
    if (departmentId) {
      await syncCompanyGroupMembers(departmentId);
    }

    if (role === 'manager') {
      await Department.findByIdAndUpdate(departmentId, { manager: savedUser._id });
      await Conversation.updateMany(
        { department: new mongoose.Types.ObjectId(departmentId), type: 'company' },
        { createdBy: savedUser._id }
      );
    }
    
    if (adminId) {
      await ActivityLog.create({ userId: adminId, action: 'CREATE_USER', target: savedUser._id.toString(), details: { fullName, employeeId, role } });
    }
    res.status(201).json(savedUser);
  } catch (error) { res.status(500).json({ message: error.message }); }
});

router.put('/users/:id', upload.fields([{ name: 'avatar', maxCount: 1 }, { name: 'coverImage', maxCount: 1 }]), async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ message: 'User not found' });

    const adminId = req.headers['x-user-id'];
    const oldRole = user.role;
    const oldDeptId = user.department;
    
    const newRole = req.body.role;
    const newDeptId = req.body.departmentId || user.department;

    if (newRole === 'manager') {
      const existingManager = await User.findOne({ department: newDeptId, role: 'manager', _id: { $ne: user._id } });
      if (existingManager) return res.status(400).json({ message: 'This department already has a Manager.' });
    }

    if (req.body.employeeId && req.body.employeeId !== user.employeeId) {
      const checkId = await User.findOne({ employeeId: req.body.employeeId });
      if (checkId) return res.status(400).json({ message: 'Employee ID already exists!' });
    }
    if (req.body.email && req.body.email !== user.email) {
      const checkEmail = await User.findOne({ email: req.body.email });
      if (checkEmail) return res.status(400).json({ message: 'Email already exists!' });
    }

    const avatarFile = req.files && req.files['avatar'] ? req.files['avatar'][0] : null;
    const coverFile = req.files && req.files['coverImage'] ? req.files['coverImage'][0] : null;
    
    const { password, departmentId, avatar, coverImage, ...updateData } = req.body;
    Object.assign(user, updateData);
    if (departmentId) user.department = departmentId;

    if (avatarFile) user.avatar = convertToBase64(avatarFile);
    else if (avatar === 'none') user.avatar = 'none';

    if (coverFile) user.coverImage = convertToBase64(coverFile);
    else if (coverImage === 'none') user.coverImage = 'none';

    if (password && password.trim() !== '') {
      const salt = await bcrypt.genSalt(10);
      user.password = await bcrypt.hash(password, salt);
    }
    await user.save();

    // ĐỒNG BỘ: Xử lý khi thay đổi phòng ban
    if (oldDeptId && oldDeptId.toString() !== newDeptId.toString()) {
      await syncCompanyGroupMembers(oldDeptId);
      await syncCompanyGroupMembers(newDeptId);
    } else {
      await syncCompanyGroupMembers(newDeptId);
    }

    if (newRole === 'manager') {
      await Department.findByIdAndUpdate(newDeptId, { manager: user._id });
      await Conversation.updateMany(
        { department: new mongoose.Types.ObjectId(newDeptId), type: 'company' },
        { createdBy: user._id }
      );
    } else if (oldRole === 'manager' && newRole !== 'manager') {
      await Department.updateMany({ manager: user._id }, { manager: null });
      await Conversation.updateMany(
        { department: new mongoose.Types.ObjectId(oldDeptId), type: 'company', createdBy: user._id },
        { createdBy: 'none' }
      );
    }

    if (adminId) {
      await ActivityLog.create({ userId: adminId, action: 'UPDATE_USER', target: user._id.toString(), details: { updatedFields: Object.keys(req.body) } });
    }
    res.json(user);
  } catch (error) { res.status(500).json({ message: error.message }); }
});

router.patch('/users/:id/lock', async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ message: 'User not found' });

    const adminId = req.headers['x-user-id'];
    user.status = user.status === 'active' ? 'locked' : 'active';
    await user.save();

    if (adminId) {
      await ActivityLog.create({ userId: adminId, action: user.status === 'active' ? 'UNLOCK_USER' : 'LOCK_USER', target: user._id.toString() });
    }
    res.json({ message: `Account has been ${user.status === 'active' ? 'unlocked' : 'locked'}`, status: user.status });
  } catch (error) { res.status(500).json({ message: error.message }); }
});

router.delete('/users/:id', async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ message: 'User not found' });

    const adminId = req.headers['x-user-id'];
    const oldDeptId = user.department;

    if (user.role === 'manager') {
      await Department.updateMany({ manager: user._id }, { manager: null });
      await Conversation.updateMany(
        { department: user.department, type: 'company', createdBy: user._id },
        { createdBy: 'none' }
      );
    }

    await user.deleteOne();

    // ĐỒNG BỘ: Xóa user khỏi nhóm company
    if (oldDeptId) {
      await syncCompanyGroupMembers(oldDeptId);
    }

    if (adminId) {
      await ActivityLog.create({ userId: adminId, action: 'DELETE_USER', target: user._id.toString(), details: { fullName: user.fullName, employeeId: user.employeeId } });
    }
    res.json({ message: 'User deleted successfully!' });
  } catch (error) { res.status(500).json({ message: error.message }); }
});

// ==========================================
// TAB 2: QUẢN LÝ DEPARTMENT
// ==========================================

router.get('/departments', async (req, res) => {
  try {
    const depts = await Department.find().populate('manager', 'fullName employeeId').sort({ name: 1 });
    res.json(depts);
  } catch (error) { res.status(500).json({ message: error.message }); }
});

router.post('/departments', async (req, res) => {
  try {
    const { name, code, description, managerId } = req.body;
    const adminId = req.headers['x-user-id'];

    // Manager là OPTIONAL - không bắt buộc
    const newDept = new Department({
      name,
      code,
      description,
      manager: managerId || null,
    });
    await newDept.save();

    // Chỉ cập nhật role/department cho manager nếu có chọn
    if (managerId) {
      await User.findByIdAndUpdate(managerId, {
        role: 'manager',
        department: newDept._id,
      });
    }

    if (adminId) {
      await ActivityLog.create({
        userId: adminId,
        action: 'CREATE_DEPARTMENT',
        target: newDept._id.toString(),
      });
    }

    // Populate manager để trả về đúng format cho frontend
    const populated = await Department.findById(newDept._id)
      .populate('manager', 'fullName employeeId');

    res.status(201).json(populated);
  } catch (error) {
    if (error.code === 11000) {
      return res.status(400).json({ message: 'Department name or code already exists!' });
    }
    res.status(500).json({ message: error.message });
  }
});

router.put('/departments/:id', async (req, res) => {
  try {
    const { managerId, ...rest } = req.body;
    const adminId = req.headers['x-user-id'];

    const deptId = req.params.id;
    const oldDept = await Department.findById(deptId);
    if (!oldDept) return res.status(404).json({ message: 'Department not found' });

    const oldManagerId = oldDept.manager ? oldDept.manager.toString() : null;
    const newManagerId = managerId || null;

    // Cập nhật department (manager có thể null)
    const updatedDept = await Department.findByIdAndUpdate(
      deptId,
      { ...rest, manager: newManagerId },
      { new: true }
    ).populate('manager', 'fullName employeeId');

    // Xử lý thay đổi manager
    if (oldManagerId && oldManagerId !== newManagerId) {
      // Manager cũ bị gỡ -> hạ role về employee (giữ department cũ)
      await User.findByIdAndUpdate(oldManagerId, { role: 'employee' });
    }

    if (newManagerId && newManagerId !== oldManagerId) {
      // Manager mới -> set role manager + department
      await User.findByIdAndUpdate(newManagerId, {
        role: 'manager',
        department: deptId,
      });

      // Cập nhật createdBy cho nhóm company
      await Conversation.updateMany(
        { department: new mongoose.Types.ObjectId(deptId), type: 'company' },
        { createdBy: newManagerId }
      );
    }

    // Nếu bỏ manager (newManagerId = null) -> reset createdBy về 'none'
    if (!newManagerId) {
      await Conversation.updateMany(
        { department: new mongoose.Types.ObjectId(deptId), type: 'company' },
        { createdBy: 'none' }
      );
    }

    // Đồng bộ lại members nhóm company
    await syncCompanyGroupMembers(deptId);

    if (adminId) {
      await ActivityLog.create({
        userId: adminId,
        action: 'UPDATE_DEPARTMENT',
        target: deptId,
      });
    }

    res.json(updatedDept);
  } catch (error) {
    if (error.code === 11000) {
      return res.status(400).json({ message: 'Department name or code already exists!' });
    }
    res.status(500).json({ message: error.message });
  }
});

router.delete('/departments/:id', async (req, res) => {
  try {
    const dept = await Department.findById(req.params.id);
    if (!dept) return res.status(404).json({ message: 'Department not found' });

    const adminId = req.headers['x-user-id'];

    await User.updateMany({ department: dept._id }, { department: null, role: 'employee' });
    await dept.deleteOne();
    
    if (adminId) {
      await ActivityLog.create({ userId: adminId, action: 'DELETE_DEPARTMENT', target: dept._id.toString() });
    }
    res.json({ message: 'Department deleted successfully!' });
  } catch (error) { res.status(500).json({ message: error.message }); }
});

// ==========================================
// TAB 3: QUẢN LÝ NHÓM CHAT (CONVERSATIONS)
// ==========================================

router.get('/conversations', async (req, res) => {
  try {
    const convs = await Conversation.find({ type: { $in: ['group', 'company'] } })
      .populate('members', 'fullName employeeId avatar')
      .populate('createdBy', 'fullName')
      .populate({
        path: 'department',
        select: 'name manager',
        populate: { path: 'manager', select: 'fullName' }
      })
      .sort({ updatedAt: -1 });
    res.json(convs);
  } catch (error) { res.status(500).json({ message: error.message }); }
});

router.post('/conversations', upload.single('avatar'), async (req, res) => {
  try {
    const { name, members, createdBy, type, departmentId } = req.body;
    const adminId = req.headers['x-user-id'];
    const avatarFile = req.file;
    const avatarUrl = avatarFile ? convertToBase64(avatarFile) : 'none';
    
    let finalMembers = [];
    let finalOwner = createdBy;
    let finalName = name;

    if (type === 'company') {
      if (!departmentId) return res.status(400).json({ message: 'Please select a department!' });
      
      const dept = await Department.findById(departmentId);
      if (!dept) return res.status(404).json({ message: 'Department not found!' });
      
      const existingCompany = await Conversation.findOne({ type: 'company', name: dept.name });
      if (existingCompany) {
        return res.status(400).json({ message: 'A company group for this department already exists!' });
      }

      const deptUsers = await User.find({ department: departmentId });
      if (deptUsers.length === 0) return res.status(400).json({ message: 'This department has no employees!' });
      if (!dept.manager) return res.status(400).json({ message: 'This department has no manager!' });

      finalOwner = dept.manager;
      finalMembers = deptUsers.map(u => u._id);
      finalName = dept.name;
      if (!finalMembers.includes(finalOwner.toString())) finalMembers.push(finalOwner);
    } else {
      const existingCompany = await Conversation.findOne({ type: 'company', name: name });
      if (existingCompany) {
        return res.status(400).json({ message: 'This name is already used by a Company group. Please choose another name!' });
      }

      finalMembers = typeof members === 'string' ? JSON.parse(members) : members;
    }

    const newConv = new Conversation({
      name: finalName, type: type || 'company', members: finalMembers, createdBy: finalOwner, avatar: avatarUrl,
      department: type === 'company' ? departmentId : null,
    });
    await newConv.save();

    if (adminId) {
      await ActivityLog.create({ userId: adminId, action: 'CREATE_GROUP', target: newConv._id.toString(), details: { name: finalName, type } });
    }
    res.status(201).json(newConv);
  } catch (error) { res.status(500).json({ message: error.message }); }
});

router.put('/conversations/:id', upload.single('avatar'), async (req, res) => {
  try {
    const { name, members, createdBy, avatar } = req.body;
    const adminId = req.headers['x-user-id'];

    const conv = await Conversation.findById(req.params.id);
    if (!conv) return res.status(404).json({ message: 'Group not found' });

    if (name) conv.name = name;
    if (members && members !== 'undefined') {
      conv.members = typeof members === 'string' ? JSON.parse(members) : members;
    }
    if (createdBy) conv.createdBy = createdBy;

    if (req.file) conv.avatar = convertToBase64(req.file);
    else if (avatar === 'none') conv.avatar = 'none';

    await conv.save();
    const populatedConv = await Conversation.findById(conv._id)
      .populate('members', 'fullName employeeId avatar')
      .populate('createdBy', 'fullName')
      .populate({
        path: 'department',
        select: 'name manager',
        populate: { path: 'manager', select: 'fullName' }
      });

    if (adminId) {
      await ActivityLog.create({ userId: adminId, action: 'UPDATE_GROUP', target: req.params.id });
    }
    res.json(populatedConv);
  } catch (error) { res.status(500).json({ message: error.message }); }
});

router.delete('/conversations/:id', async (req, res) => {
  try {
    const conv = await Conversation.findById(req.params.id);
    if (!conv) return res.status(404).json({ message: 'Group not found' });

    const adminId = req.headers['x-user-id'];
    await Message.deleteMany({ conversationId: conv._id });
    await conv.deleteOne();
    
    if (adminId) {
      await ActivityLog.create({ userId: adminId, action: 'DELETE_GROUP', target: conv._id.toString() });
    }
    res.json({ message: 'Group chat deleted successfully!' });
  } catch (error) { res.status(500).json({ message: error.message }); }
});

// ==========================================
// TAB 4 & 5: GIÁM SÁT TIN NHẮN & LỊCH SỬ
// ==========================================

router.get('/messages', async (req, res) => {
  try {
    const messages = await Message.find()
      .populate('senderId', 'fullName employeeId department')
      .populate({ path: 'conversationId', select: 'name type members', populate: { path: 'members', select: 'fullName department' } })
      .sort({ createdAt: -1 });
    res.json(messages);
  } catch (error) { res.status(500).json({ message: error.message }); }
});

router.get('/logs', async (req, res) => {
  try {
    const logs = await ActivityLog.find().populate('userId', 'fullName employeeId role avatar department').sort({ createdAt: -1 });
    res.json(logs);
  } catch (error) { res.status(500).json({ message: error.message }); }
});

module.exports = router;