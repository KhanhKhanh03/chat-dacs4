const Department = require('../models/Department');
const User = require('../models/User');
const Conversation = require('../models/Conversation');
const chatOrderService = require('../services/chatOrderService');

/**
 * ============================================================
 * DEPARTMENT CONTROLLER
 * ------------------------------------------------------------
 * - CRUD department
 * - Lấy danh sách member của department
 * - Tìm kiếm department theo tên
 * - Hook khi đổi department của user -> chatOrderService
 * ============================================================
 */

// ============================================================
// 1. CRUD DEPARTMENT
// ============================================================

/**
 * GET /api/departments
 * Lấy danh sách department (kèm số user)
 * Public cho user đã login (dùng cho filter, dropdown, search)
 * Query: ?q=keyword (tìm theo tên)
 */
exports.getAllDepartments = async (req, res) => {
  try {
    const { q } = req.query;
    const query = {};
    if (q && q.trim()) {
      query.name = { $regex: q.trim(), $options: 'i' };
    }

    const departments = await Department.find(query).sort({ name: 1 }).lean();

    // Đếm số user active mỗi department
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
    res.status(500).json({ message: err.message || 'Failed to load departments' });
  }
};

/**
 * GET /api/departments/search?q=keyword
 * Tìm kiếm department theo tên (cho global search)
 */
exports.searchDepartments = async (req, res) => {
  try {
    const { q } = req.query;
    if (!q || !q.trim()) return res.json([]);

    const departments = await Department.find({
      name: { $regex: q.trim(), $options: 'i' },
    })
      .select('name description')
      .limit(20)
      .lean();

    res.json(departments);
  } catch (err) {
    console.error('searchDepartments error:', err);
    res.status(500).json({ message: err.message });
  }
};

/**
 * GET /api/departments/:id
 * Lấy chi tiết 1 department
 */
exports.getDepartmentById = async (req, res) => {
  try {
    const dept = await Department.findById(req.params.id).lean();
    if (!dept) return res.status(404).json({ message: 'Department not found' });

    // Đếm user
    const userCount = await User.countDocuments({
      department: dept._id,
      status: 'active',
    });

    res.json({ ...dept, userCount });
  } catch (err) {
    console.error('getDepartmentById error:', err);
    res.status(500).json({ message: err.message });
  }
};

/**
 * GET /api/departments/:id/members
 * Lấy danh sách member của department
 * Sort: manager trước, employee sau, tên A-Z
 */
exports.getDepartmentMembers = async (req, res) => {
  try {
    const { id } = req.params;

    const dept = await Department.findById(id).lean();
    if (!dept) return res.status(404).json({ message: 'Department not found' });

    const members = await User.aggregate([
      {
        $match: {
          department: dept._id,
          status: 'active',
        },
      },
      {
        $addFields: {
          roleOrder: {
            $switch: {
              branches: [
                { case: { $eq: ['$role', 'manager'] }, then: 0 },
                { case: { $eq: ['$role', 'employee'] }, then: 1 },
                { case: { $eq: ['$role', 'admin'] }, then: 2 },
              ],
              default: 3,
            },
          },
        },
      },
      { $sort: { roleOrder: 1, fullName: 1 } },
      {
        $project: {
          fullName: 1,
          avatar: 1,
          employeeId: 1,
          role: 1,
          level: 1,
          email: 1,
          phone: 1,
          isOnline: 1,
          lastActiveAt: 1,
        },
      },
    ]);

    res.json({ department: dept, members });
  } catch (err) {
    console.error('getDepartmentMembers error:', err);
    res.status(500).json({ message: err.message });
  }
};

/**
 * POST /api/admin/departments
 * Tạo department mới (admin)
 * Body: { name, description? }
 */
exports.createDepartment = async (req, res) => {
  try {
    const { name, description = '' } = req.body;

    if (!name || !name.trim()) {
      return res.status(400).json({ message: 'Department name is required' });
    }

    // Check trùng (case-insensitive)
    const existing = await Department.findOne({
      name: { $regex: `^${name.trim()}$`, $options: 'i' },
    });
    if (existing) {
      return res.status(400).json({ message: 'Department name already exists' });
    }

    const dept = await Department.create({
      name: name.trim(),
      description: description.trim(),
    });

    res.status(201).json(dept);
  } catch (err) {
    console.error('createDepartment error:', err);
    res.status(500).json({ message: err.message || 'Failed to create department' });
  }
};

/**
 * PUT /api/admin/departments/:id
 * Cập nhật department (admin)
 * Body: { name?, description? }
 */
exports.updateDepartment = async (req, res) => {
  try {
    const { name, description } = req.body;
    const dept = await Department.findById(req.params.id);
    if (!dept) return res.status(404).json({ message: 'Department not found' });

    const oldName = dept.name;

    if (name !== undefined) {
      const trimmed = name.trim();
      if (!trimmed) {
        return res.status(400).json({ message: 'Department name cannot be empty' });
      }
      // Check trùng (trừ chính nó)
      const existing = await Department.findOne({
        _id: { $ne: dept._id },
        name: { $regex: `^${trimmed}$`, $options: 'i' },
      });
      if (existing) {
        return res.status(400).json({ message: 'Department name already exists' });
      }
      dept.name = trimmed;
    }

    if (description !== undefined) dept.description = description.trim();

    await dept.save();

    // Cập nhật tên department conversation tương ứng
    if (name !== undefined && dept.name !== oldName) {
      await Conversation.updateOne(
        { type: 'company', department: dept._id },
        { name: dept.name }
      );

      // Emit socket cho tất cả member của department
      if (req.io) {
        const members = await User.find({
          department: dept._id,
          status: 'active',
        })
          .select('_id')
          .lean();
        members.forEach((m) => {
          req.io.to(`user:${m._id}`).emit('chat:list:refresh');
          req.io.to(`user:${m._id}`).emit('department:updated', {
            departmentId: dept._id,
            name: dept.name,
          });
        });
      }
    }

    res.json(dept);
  } catch (err) {
    console.error('updateDepartment error:', err);
    res.status(500).json({ message: err.message });
  }
};

/**
 * DELETE /api/admin/departments/:id
 * Xóa department (admin)
 * Chỉ xóa được khi không còn user active
 */
exports.deleteDepartment = async (req, res) => {
  try {
    const { id } = req.params;

    const dept = await Department.findById(id);
    if (!dept) return res.status(404).json({ message: 'Department not found' });

    // Đếm user còn trong department
    const userCount = await User.countDocuments({
      department: id,
      status: 'active',
    });
    if (userCount > 0) {
      return res.status(400).json({
        message: `Cannot delete: ${userCount} active user(s) still in this department. Please move them to another department first.`,
      });
    }

    // Archive department conversation (không xóa để giữ tin nhắn cũ)
    await Conversation.updateOne(
      { type: 'company', department: id },
      { isArchived: true }
    );

    await Department.findByIdAndDelete(id);

    res.json({ success: true, message: 'Department deleted successfully' });
  } catch (err) {
    console.error('deleteDepartment error:', err);
    res.status(500).json({ message: err.message });
  }
};

// ============================================================
// 2. QUẢN LÝ USER TRONG DEPARTMENT
// ============================================================

/**
 * POST /api/admin/departments/:id/members
 * Thêm user vào department (admin)
 * Body: { userId }
 * -> Trigger chatOrderService.handleDepartmentChange
 */
exports.addUserToDepartment = async (req, res) => {
  try {
    const { id } = req.params;
    const { userId } = req.body;

    if (!userId) {
      return res.status(400).json({ message: 'userId is required' });
    }

    const dept = await Department.findById(id);
    if (!dept) return res.status(404).json({ message: 'Department not found' });

    const user = await User.findById(userId);
    if (!user) return res.status(404).json({ message: 'User not found' });

    const oldDepartmentId = user.department ? user.department.toString() : null;
    if (oldDepartmentId === id) {
      return res.status(400).json({ message: 'User already in this department' });
    }

    // Cập nhật department
    user.department = id;
    await user.save();

    // Hook chat order
    await chatOrderService.handleDepartmentChange(userId, oldDepartmentId, id);

    // Emit socket
    if (req.io) {
      req.io.to(`user:${userId}`).emit('chat:list:refresh');
      req.io.to(`user:${userId}`).emit('user:department-changed', {
        newDepartment: id,
        newDepartmentName: dept.name,
      });
    }

    res.json({ success: true, department: dept });
  } catch (err) {
    console.error('addUserToDepartment error:', err);
    res.status(500).json({ message: err.message });
  }
};

/**
 * DELETE /api/admin/departments/:id/members/:userId
 * Xóa user khỏi department (admin)
 * -> Phải chuyển user sang department khác, không thể để trống
 * (Vì User.department là required)
 */
exports.removeUserFromDepartment = async (req, res) => {
  try {
    const { id, userId } = req.params;
    const { newDepartmentId } = req.body;

    if (!newDepartmentId) {
      return res.status(400).json({
        message: 'newDepartmentId is required (user must belong to a department)',
      });
    }

    if (newDepartmentId === id) {
      return res.status(400).json({ message: 'newDepartmentId must be different' });
    }

    const newDept = await Department.findById(newDepartmentId);
    if (!newDept) {
      return res.status(404).json({ message: 'New department not found' });
    }

    const user = await User.findById(userId);
    if (!user) return res.status(404).json({ message: 'User not found' });
    if (user.department?.toString() !== id) {
      return res.status(400).json({ message: 'User is not in this department' });
    }

    // Chuyển sang department mới
    user.department = newDepartmentId;
    await user.save();

    // Hook chat order
    await chatOrderService.handleDepartmentChange(userId, id, newDepartmentId);

    // Emit socket
    if (req.io) {
      req.io.to(`user:${userId}`).emit('chat:list:refresh');
      req.io.to(`user:${userId}`).emit('user:department-changed', {
        newDepartment: newDepartmentId,
        newDepartmentName: newDept.name,
      });
    }

    res.json({ success: true });
  } catch (err) {
    console.error('removeUserFromDepartment error:', err);
    res.status(500).json({ message: err.message });
  }
};

// ============================================================
// 3. THỐNG KÊ
// ============================================================

/**
 * GET /api/admin/departments/stats
 * Thống kê department: số user, số manager, số online
 */
exports.getDepartmentStats = async (req, res) => {
  try {
    const stats = await Department.aggregate([
      {
        $lookup: {
          from: 'users',
          localField: '_id',
          foreignField: 'department',
          as: 'users',
        },
      },
      {
        $project: {
          name: 1,
          description: 1,
          totalUsers: {
            $size: {
              $filter: {
                input: '$users',
                as: 'u',
                cond: { $eq: ['$$u.status', 'active'] },
              },
            },
          },
          managers: {
            $size: {
              $filter: {
                input: '$users',
                as: 'u',
                cond: {
                  $and: [
                    { $eq: ['$$u.role', 'manager'] },
                    { $eq: ['$$u.status', 'active'] },
                  ],
                },
              },
            },
          },
          onlineUsers: {
            $size: {
              $filter: {
                input: '$users',
                as: 'u',
                cond: {
                  $and: [
                    { $eq: ['$$u.isOnline', true] },
                    { $eq: ['$$u.status', 'active'] },
                  ],
                },
              },
            },
          },
        },
      },
      { $sort: { name: 1 } },
    ]);

    res.json(stats);
  } catch (err) {
    console.error('getDepartmentStats error:', err);
    res.status(500).json({ message: err.message });
  }
};