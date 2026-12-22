const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');

// Middleware xác thực + phân quyền admin
const { authenticate, requireAdmin } = require('../middlewares/auth');

// Upload service
const uploadService = require('../services/uploadService');
const cryptoService = require('../services/cryptoService'); // Thêm để giải mã tin nhắn

// Services
const chatOrderService = require('../services/chatOrderService');

// Models
const User = require('../models/User');
const Department = require('../models/Department');
const Conversation = require('../models/Conversation');
const Message = require('../models/Message');
const ActivityLog = require('../models/ActivityLog');

/**
 * ============================================================
 * ADMIN ROUTES
 * ------------------------------------------------------------
 * Base: /api/admin
 * Tất cả route yêu cầu đăng nhập + role = 'admin'
 * ============================================================
 */

router.use(authenticate);
router.use(requireAdmin);

// ==========================================
// HELPER: ĐỒNG BỘ THÀNH VIÊN CHO NHÓM COMPANY
// ==========================================
const syncCompanyGroupMembers = async (departmentId) => {
  try {
    if (!departmentId) return;

    const deptId = new mongoose.Types.ObjectId(departmentId);
    const companyGroup = await Conversation.findOne({
      department: deptId,
      type: 'company',
    });
    if (!companyGroup) return;

    const deptUsers = await User.find({
      department: departmentId,
      status: 'active',
    }).select('_id role');

    const deptUserIds = new Set(deptUsers.map((u) => u._id.toString()));

    companyGroup.members.forEach((m) => {
      const uid = (m.user?._id || m.user).toString();
      if (deptUserIds.has(uid)) {
        m.isArchived = false; 
      } else {
        m.isArchived = true;  
      }
    });

    const existingIds = new Set(
      companyGroup.members.map((m) => (m.user?._id || m.user).toString())
    );
    for (const u of deptUsers) {
      const uid = u._id.toString();
      if (!existingIds.has(uid)) {
        companyGroup.addMember(u._id, 'member');
        const newMember = companyGroup.getMember(u._id);
        if (newMember) newMember.lastReadAt = new Date();
      }
    }

    await companyGroup.save();
    console.log(`✅ Đã đồng bộ nhóm company phòng ban ${departmentId}. Tổng: ${deptUsers.length}`);
  } catch (error) {
    console.error('Lỗi đồng bộ thành viên nhóm company:', error);
  }
};

// ==========================================
// TAB 1: QUẢN LÝ USER
// ==========================================

router.get('/users', async (req, res) => {
  try {
    const users = await User.find()
      .select('-password -socketIds')
      .populate('department', 'name code')
      .sort({ createdAt: -1 });
    res.json(users);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

router.post(
  '/users',
  uploadService.avatarUploader.fields([
    { name: 'avatar', maxCount: 1 },
    { name: 'coverImage', maxCount: 1 },
  ]),
  async (req, res) => {
    try {
      const {
        employeeId,
        email,
        fullName,
        password,
        departmentId,
        role,
        ...rest
      } = req.body;

      const adminId = req.user._id;

      const avatarFile = req.files?.avatar?.[0];
      const coverFile = req.files?.coverImage?.[0];
      const avatarUrl = avatarFile
        ? uploadService.buildFileInfo(avatarFile, 'avatars').url
        : 'none';
      const coverUrl = coverFile
        ? uploadService.buildFileInfo(coverFile, 'avatars').url
        : 'none';

      const existingUser = await User.findOne({
        $or: [{ employeeId }, { email: email?.toLowerCase() }],
      });
      if (existingUser) {
        return res.status(400).json({ message: 'Employee ID or Email already exists!' });
      }

      if (role === 'manager') {
        const existingManager = await User.findOne({
          department: departmentId,
          role: 'manager',
        });
        if (existingManager) {
          return res.status(400).json({ message: 'This department already has a Manager.' });
        }
      }

      const salt = await bcrypt.genSalt(10);
      const hashedPassword = await bcrypt.hash(password, salt);

      const newUser = new User({
        ...rest,
        employeeId,
        email: email?.toLowerCase(),
        fullName,
        password: hashedPassword,
        department: departmentId,
        role,
        avatar: avatarUrl,
        coverImage: coverUrl,
      });
      const savedUser = await newUser.save();

      if (departmentId) {
        await syncCompanyGroupMembers(departmentId);
      }

      if (role === 'manager') {
        await Department.findByIdAndUpdate(departmentId, {
          manager: savedUser._id,
        });
      }

      await chatOrderService.ensureDefaultConversations(savedUser);

      await ActivityLog.create({
        userId: adminId,
        action: 'CREATE_USER',
        target: savedUser._id.toString(),
        details: { fullName, employeeId, role },
      });

      const created = await User.findById(savedUser._id)
        .select('-password -socketIds')
        .populate('department', 'name code');
      res.status(201).json(created);
    } catch (error) {
      res.status(500).json({ message: error.message });
    }
  }
);

router.put(
  '/users/:id',
  uploadService.avatarUploader.fields([
    { name: 'avatar', maxCount: 1 },
    { name: 'coverImage', maxCount: 1 },
  ]),
  async (req, res) => {
    try {
      const user = await User.findById(req.params.id);
      if (!user) return res.status(404).json({ message: 'User not found' });

      const adminId = req.user._id;
      const oldRole = user.role;
      const oldDeptId = user.department ? user.department.toString() : null;

      const newRole = req.body.role;
      const newDeptId = req.body.departmentId || user.department;

      if (newRole === 'manager') {
        const existingManager = await User.findOne({
          department: newDeptId,
          role: 'manager',
          _id: { $ne: user._id },
        });
        if (existingManager) {
          return res.status(400).json({ message: 'This department already has a Manager.' });
        }
      }

      if (req.body.employeeId && req.body.employeeId !== user.employeeId) {
        const checkId = await User.findOne({ employeeId: req.body.employeeId });
        if (checkId) return res.status(400).json({ message: 'Employee ID already exists!' });
      }
      if (req.body.email && req.body.email.toLowerCase() !== user.email.toLowerCase()) {
        const checkEmail = await User.findOne({ email: req.body.email.toLowerCase() });
        if (checkEmail) return res.status(400).json({ message: 'Email already exists!' });
      }

      const avatarFile = req.files?.avatar?.[0];
      const coverFile = req.files?.coverImage?.[0];

      const { password, departmentId, avatar, coverImage, ...updateData } = req.body;

      Object.assign(user, updateData);
      if (departmentId) user.department = departmentId;
      if (updateData.email) user.email = updateData.email.toLowerCase();

      if (avatarFile) {
        if (user.avatar && user.avatar !== 'none') {
          uploadService.deleteFile(user.avatar);
        }
        user.avatar = uploadService.buildFileInfo(avatarFile, 'avatars').url;
      } else if (avatar === 'none') {
        if (user.avatar && user.avatar !== 'none') {
          uploadService.deleteFile(user.avatar);
        }
        user.avatar = 'none';
      }

      if (coverFile) {
        if (user.coverImage && user.coverImage !== 'none') {
          uploadService.deleteFile(user.coverImage);
        }
        user.coverImage = uploadService.buildFileInfo(coverFile, 'avatars').url;
      } else if (coverImage === 'none') {
        if (user.coverImage && user.coverImage !== 'none') {
          uploadService.deleteFile(user.coverImage);
        }
        user.coverImage = 'none';
      }

      if (password && password.trim() !== '') {
        const salt = await bcrypt.genSalt(10);
        user.password = await bcrypt.hash(password, salt);
      }

      await user.save();

      const departmentChanged =
        oldDeptId && newDeptId && oldDeptId !== newDeptId.toString();

      if (departmentChanged) {
        await chatOrderService.handleDepartmentChange(user._id, oldDeptId, newDeptId);
        await syncCompanyGroupMembers(oldDeptId);
        await syncCompanyGroupMembers(newDeptId);
      } else if (newDeptId) {
        await syncCompanyGroupMembers(newDeptId);
      }

      if (newRole === 'manager') {
        await Department.findByIdAndUpdate(newDeptId, { manager: user._id });
      } else if (oldRole === 'manager' && newRole !== 'manager') {
        await Department.updateMany({ manager: user._id }, { manager: null });
      }

      if (departmentChanged && req.io) {
        req.io.to(`user:${user._id}`).emit('chat:list:refresh');
        req.io.to(`user:${user._id}`).emit('user:department-changed', { newDepartment: newDeptId });
      }

      await ActivityLog.create({
        userId: adminId,
        action: 'UPDATE_USER',
        target: user._id.toString(),
        details: { updatedFields: Object.keys(req.body) },
      });

      const updated = await User.findById(user._id)
        .select('-password -socketIds')
        .populate('department', 'name code');
      res.json(updated);
    } catch (error) {
      res.status(500).json({ message: error.message });
    }
  }
);

router.patch('/users/:id/lock', async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ message: 'User not found' });

    const adminId = req.user._id;
    user.status = user.status === 'active' ? 'locked' : 'active';

    if (user.status === 'locked') {
      user.isOnline = false;
      user.socketIds = [];
    }
    await user.save();

    if (user.status === 'locked' && req.io) {
      req.io.to(`user:${user._id}`).emit('user:locked');
    }

    await ActivityLog.create({
      userId: adminId,
      action: user.status === 'active' ? 'UNLOCK_USER' : 'LOCK_USER',
      target: user._id.toString(),
    });

    res.json({
      message: `Account has been ${user.status === 'active' ? 'unlocked' : 'locked'}`,
      status: user.status,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

router.delete('/users/:id', async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ message: 'User not found' });

    const adminId = req.user._id;
    const oldDeptId = user.department;

    if (user.role === 'manager') {
      await Department.updateMany({ manager: user._id }, { manager: null });
    }

    await Conversation.updateMany(
      { 'members.user': user._id },
      { $pull: { members: { user: user._id } } }
    );

    await user.deleteOne();

    if (oldDeptId) {
      await syncCompanyGroupMembers(oldDeptId);
    }

    await ActivityLog.create({
      userId: adminId,
      action: 'DELETE_USER',
      target: user._id.toString(),
      details: { fullName: user.fullName, employeeId: user.employeeId },
    });

    res.json({ message: 'User deleted successfully!' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// ==========================================
// TAB 2: QUẢN LÝ DEPARTMENT
// ==========================================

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

router.post('/departments', async (req, res) => {
  try {
    const { name, code, description, managerId } = req.body;
    const adminId = req.user._id;

    const newDept = new Department({
      name,
      code,
      description,
      manager: managerId || null,
    });
    await newDept.save();

    if (managerId) {
      await User.findByIdAndUpdate(managerId, {
        role: 'manager',
        department: newDept._id,
      });
    }

    await ActivityLog.create({
      userId: adminId,
      action: 'CREATE_DEPARTMENT',
      target: newDept._id.toString(),
    });

    const populated = await Department.findById(newDept._id).populate('manager', 'fullName employeeId');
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
    const adminId = req.user._id;
    const deptId = req.params.id;

    const oldDept = await Department.findById(deptId);
    if (!oldDept) return res.status(404).json({ message: 'Department not found' });

    const oldManagerId = oldDept.manager ? oldDept.manager.toString() : null;
    const newManagerId = managerId || null;

    const updatedDept = await Department.findByIdAndUpdate(
      deptId,
      { ...rest, manager: newManagerId },
      { new: true }
    ).populate('manager', 'fullName employeeId');

    if (oldManagerId && oldManagerId !== newManagerId) {
      await User.findByIdAndUpdate(oldManagerId, { role: 'employee' });
    }

    if (newManagerId && newManagerId !== oldManagerId) {
      await User.findByIdAndUpdate(newManagerId, {
        role: 'manager',
        department: deptId,
      });
    }

    await syncCompanyGroupMembers(deptId);

    await ActivityLog.create({
      userId: adminId,
      action: 'UPDATE_DEPARTMENT',
      target: deptId,
    });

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

    const adminId = req.user._id;

    const userCount = await User.countDocuments({
      department: dept._id,
      status: 'active',
    });
    if (userCount > 0) {
      return res.status(400).json({
        message: `Cannot delete: ${userCount} active user(s) still in this department.`,
      });
    }

    await Conversation.updateOne(
      { type: 'company', department: dept._id },
      { isArchived: true }
    );

    await dept.deleteOne();

    await ActivityLog.create({
      userId: adminId,
      action: 'DELETE_DEPARTMENT',
      target: dept._id.toString(),
    });

    res.json({ message: 'Department deleted successfully!' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// ==========================================
// TAB 3: QUẢN LÝ NHÓM CHAT (CONVERSATIONS)
// ==========================================

router.get('/conversations', async (req, res) => {
  try {
    const convs = await Conversation.find({
      type: { $in: ['group', 'company'] },
    })
      .populate('members.user', 'fullName employeeId avatar')
      .populate('createdBy', 'fullName')
      .populate({
        path: 'department',
        select: 'name manager',
        populate: { path: 'manager', select: 'fullName' },
      })
      .sort({ updatedAt: -1 });
    res.json(convs);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

router.post(
  '/conversations',
  uploadService.avatarUploader.single('avatar'),
  async (req, res) => {
    try {
      const { name, members, createdBy, type, departmentId } = req.body;
      const adminId = req.user._id;
      const avatarUrl = req.file
        ? uploadService.buildFileInfo(req.file, 'avatars').url
        : 'none';

      let finalMembers = []; 
      let finalOwner = createdBy;
      let finalName = name;

      if (type === 'company') {
        if (!departmentId) {
          return res.status(400).json({ message: 'Please select a department!' });
        }

        const dept = await Department.findById(departmentId);
        if (!dept) {
          return res.status(404).json({ message: 'Department not found!' });
        }

        const existingCompany = await Conversation.findOne({
          type: 'company',
          department: departmentId,
        });
        if (existingCompany) {
          return res.status(400).json({
            message: 'A company group for this department already exists!',
          });
        }

        const deptUsers = await User.find({
          department: departmentId,
          status: 'active',
        });
        if (deptUsers.length === 0) {
          return res.status(400).json({ message: 'This department has no employees!' });
        }
        if (!dept.manager) {
          return res.status(400).json({ message: 'This department has no manager!' });
        }

        finalOwner = dept.manager;
        finalName = dept.name;
        finalMembers = deptUsers.map((u) => ({
          user: u._id,
          role: 'member',
          joinedAt: new Date(),
          lastReadAt: new Date(),
        }));
        if (!finalMembers.some((m) => m.user.toString() === finalOwner.toString())) {
          finalMembers.push({
            user: finalOwner,
            role: 'manager',
            joinedAt: new Date(),
            lastReadAt: new Date(),
          });
        }
      } else {
        const existingCompany = await Conversation.findOne({
          type: 'company',
          name: name,
        });
        if (existingCompany) {
          return res.status(400).json({
            message: 'This name is already used by a Company group. Please choose another name!',
          });
        }

        const memberIds = typeof members === 'string' ? JSON.parse(members) : members;
        finalMembers = (memberIds || []).map((id) => ({
          user: id,
          role: id === finalOwner?.toString() ? 'manager' : 'member',
          joinedAt: new Date(),
          lastReadAt: new Date(),
        }));
      }

      const newConv = new Conversation({
        name: finalName,
        type: type || 'company',
        members: finalMembers,
        createdBy: finalOwner,
        avatar: avatarUrl,
        department: type === 'company' ? departmentId : null,
        lastMessageAt: new Date(),
      });
      await newConv.save();

      await ActivityLog.create({
        userId: adminId,
        action: 'CREATE_GROUP',
        target: newConv._id.toString(),
        details: { name: finalName, type },
      });

      if (req.io) {
        finalMembers.forEach((m) => {
          req.io.to(`user:${m.user}`).emit('chat:list:refresh');
        });
      }

      res.status(201).json(newConv);
    } catch (error) {
      res.status(500).json({ message: error.message });
    }
  }
);

router.put(
  '/conversations/:id',
  uploadService.avatarUploader.single('avatar'),
  async (req, res) => {
    try {
      const { name, members, createdBy, avatar } = req.body;
      const adminId = req.user._id;

      const conv = await Conversation.findById(req.params.id);
      if (!conv) return res.status(404).json({ message: 'Group not found' });

      if (name) conv.name = name;
      if (members && members !== 'undefined') {
        const memberIds = typeof members === 'string' ? JSON.parse(members) : members;
        const existingMap = new Map(
          conv.members.map((m) => [(m.user?._id || m.user).toString(), m])
        );
        conv.members = memberIds.map((id) => {
          const idStr = id.toString();
          if (existingMap.has(idStr)) return existingMap.get(idStr);
          return {
            user: id,
            role: 'member',
            joinedAt: new Date(),
            lastReadAt: new Date(),
          };
        });
      }
      if (createdBy) conv.createdBy = createdBy;

      if (req.file) {
        if (conv.avatar && conv.avatar !== 'none') {
          uploadService.deleteFile(conv.avatar);
        }
        conv.avatar = uploadService.buildFileInfo(req.file, 'avatars').url;
      } else if (avatar === 'none') {
        if (conv.avatar && conv.avatar !== 'none') {
          uploadService.deleteFile(conv.avatar);
        }
        conv.avatar = 'none';
      }

      await conv.save();

      const populatedConv = await Conversation.findById(conv._id)
        .populate('members.user', 'fullName employeeId avatar')
        .populate('createdBy', 'fullName')
        .populate({
          path: 'department',
          select: 'name manager',
          populate: { path: 'manager', select: 'fullName' },
        });

      await ActivityLog.create({
        userId: adminId,
        action: 'UPDATE_GROUP',
        target: req.params.id,
      });

      if (req.io) {
        conv.members.forEach((m) => {
          req.io.to(`user:${m.user?._id || m.user}`).emit('chat:list:refresh');
        });
      }

      res.json(populatedConv);
    } catch (error) {
      res.status(500).json({ message: error.message });
    }
  }
);

router.delete('/conversations/:id', async (req, res) => {
  try {
    const conv = await Conversation.findById(req.params.id);
    if (!conv) return res.status(404).json({ message: 'Group not found' });

    const adminId = req.user._id;
    await Message.deleteMany({ conversationId: conv._id });
    await conv.deleteOne();

    await ActivityLog.create({
      userId: adminId,
      action: 'DELETE_GROUP',
      target: conv._id.toString(),
    });

    if (req.io) {
      conv.members.forEach((m) => {
        req.io.to(`user:${m.user?._id || m.user}`).emit('chat:list:refresh');
      });
    }

    res.json({ message: 'Group chat deleted successfully!' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// ==========================================
// TAB 4 & 5: GIÁM SÁT TIN NHẮN & LỊCH SỬ
// ==========================================

/**
 * GET /api/admin/messages
 * Lấy tin nhắn có giải mã, lọc theo User/Department
 */
router.get('/messages', async (req, res) => {
  try {
    const { userId, departmentId, startDate, endDate } = req.query;
    let conversationFilter = {};

    // 1. XÁC ĐỊNH CÁC CONVERSATION LIÊN QUAN
    if (userId) {
      // Lọc theo user: Tìm các conversation mà user này tham gia
      conversationFilter['members.user'] = userId;
    } else if (departmentId) {
      // Lọc theo department: Tìm company group hoặc các nhóm chứa thành viên phòng ban
      const deptUsers = await User.find({ department: departmentId }).distinct('_id');
      conversationFilter = {
        $or: [
          { type: 'company', department: departmentId },
          { type: 'group', 'members.user': { $in: deptUsers } },
          { type: 'private', 'members.user': { $in: deptUsers } } // Mở rộng tìm cả chat 1-1 nếu cần
        ]
      };
    } else {
      // Nếu không có bộ lọc nào, trả về toàn bộ (hoặc giới hạn 100 tin gần nhất để tránh lag)
      conversationFilter = {}; 
    }

    const conversations = await Conversation.find(conversationFilter).select('_id');
    const convIds = conversations.map(c => c._id);

    // 2. XÂY DỰNG QUERY TIN NHẮN
    let messageQuery = { conversationId: { $in: convIds } };

    if (startDate && endDate) {
      messageQuery.createdAt = {
        $gte: new Date(startDate),
        $lte: new Date(endDate),
      };
    }

    // 3. LẤY VÀ GIẢI MÃ TIN NHẮN
    const messages = await Message.find(messageQuery)
      .populate('senderId', 'fullName employeeId department avatar')
      .populate({
        path: 'conversationId',
        select: 'name type members',
        populate: { path: 'members.user', select: 'fullName department' },
      })
      .sort({ createdAt: -1 })
      .limit(500) // Giới hạn để tránh overload nếu không lọc
      .lean();

    // GIẢI MÃ NỘI DUNG VÀ TÊN FILE
    const decryptedMessages = messages.map(msg => {
      // Giải mã text
      const decryptedContent = msg.content ? cryptoService.decryptText(msg.content) : '';
      
      let decryptedReply = null;
      if (msg.replyTo && msg.replyTo.content) {
        decryptedReply = {
          ...msg.replyTo,
          content: cryptoService.decryptText(msg.replyTo.content)
        };
      }

      return {
        ...msg,
        content: decryptedContent,
        replyTo: decryptedReply,
        fileName: msg.fileName || 'Attachment',
      };
    });

    res.json(decryptedMessages);
  } catch (error) {
    console.error('Admin get messages error:', error);
    res.status(500).json({ message: error.message });
  }
});

router.get('/logs', async (req, res) => {
  try {
    const logs = await ActivityLog.find()
      .populate('userId', 'fullName employeeId role avatar department')
      .sort({ createdAt: -1 });
    res.json(logs);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

module.exports = router;