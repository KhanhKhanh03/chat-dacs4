const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');
const multer = require('multer');

const Task = require('../models/Task');
const User = require('../models/User');
const Conversation = require('../models/Conversation');
const Document = require('../models/Document');
const ActivityLog = require('../models/ActivityLog');
const { calcPriority } = require('../utils/taskPriority');

const upload = multer({ storage: multer.memoryStorage() });

// ==========================================
// MIDDLEWARE: XÁC THỰC
// ==========================================
const auth = async (req, res, next) => {
  try {
    const userId = req.headers['x-user-id'];
    if (!userId) return res.status(401).json({ message: 'Unauthorized: missing x-user-id' });
    const user = await User.findById(userId);
    if (!user) return res.status(401).json({ message: 'Unauthorized: user not found' });
    req.user = user;
    next();
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// ==========================================
// HELPER: LẤY ID AN TOÀN (tránh lỗi toString)
// ==========================================
const safeId = (obj) => {
  if (!obj) return null;
  if (typeof obj === 'string') return obj;
  if (obj._id) return obj._id.toString();
  if (typeof obj.toString === 'function') {
    const str = obj.toString();
    return str === '[object Object]' ? null : str;
  }
  return null;
};

// ==========================================
// HELPER: CẬP NHẬT PRIORITY THEO DEADLINE
// ==========================================
const refreshPriorities = async () => {
  const tasks = await Task.find({ status: { $ne: 'done' } }).select('_id deadline priority status updatedAt');
  const bulk = tasks
    .map((t) => {
      const p = calcPriority(t.deadline, t.status, t.updatedAt);
      if (p !== t.priority) {
        return { updateOne: { filter: { _id: t._id }, update: { priority: p } } };
      }
      return null;
    })
    .filter(Boolean);
  if (bulk.length) await Task.bulkWrite(bulk);
};

// ==========================================
// HELPER: XÓA TASK DONE QUÁ 2 THÁNG
// ==========================================
const cleanupOldDoneTasks = async () => {
  const twoMonthsAgo = new Date();
  twoMonthsAgo.setMonth(twoMonthsAgo.getMonth() - 2);
  await Task.deleteMany({ status: 'done', updatedAt: { $lt: twoMonthsAgo } });
};

// ==========================================
// HELPER: KIỂM TRA USER CÓ PHẢI ASSIGNEE KHÔNG
// ==========================================
const isAssignee = async (task, userId) => {
  if (!task.assignee) return false;
  const assigneeId = safeId(task.assignee);
  const uid = safeId(userId);
  if (!assigneeId || !uid) return false;

  if (task.assigneeType === 'user') {
    return assigneeId === uid;
  }
  const conv = await Conversation.findOne({ _id: task.assignee, members: uid });
  return !!conv;
};

// ==========================================
// GET /tasks — LẤY DANH SÁCH TASK THEO QUYỀN
// ==========================================
router.get('/', auth, async (req, res) => {
  try {
    await cleanupOldDoneTasks();
    await refreshPriorities();

    const me = req.user;
    let filter = {};

    if (me.role !== 'admin') {
      const groups = await Conversation.find({
        members: me._id,
        type: { $in: ['group', 'company'] },
      }).select('_id type');

      const groupIds = groups.filter((g) => g.type === 'group').map((g) => g._id);
      const companyIds = groups.filter((g) => g.type === 'company').map((g) => g._id);

      filter = {
        $or: [
          { createdBy: me._id },
          { assigneeType: 'user', assignee: me._id },
          { assigneeType: 'group', assignee: { $in: groupIds } },
          { assigneeType: 'department', assignee: { $in: companyIds } },
        ],
      };
    }

    const tasks = await Task.find(filter)
      .populate('assignee')
      .populate('department', 'name code')
      .populate('createdBy', 'fullName employeeId avatar')
      .populate('attachments', 'name type size url')
      .sort({ createdAt: -1 });

    res.json(tasks);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ==========================================
// POST /tasks — TẠO TASK
// (Đã thêm ràng buộc: Employee không được giao cho Admin/Manager)
// ==========================================
router.post('/', auth, async (req, res) => {
  try {
    const { title, description, assigneeType, assigneeId, deadline } = req.body;

    if (!title || !deadline) {
      return res.status(400).json({ message: 'Title and deadline are required' });
    }
    if (new Date(deadline) <= new Date()) {
      return res.status(400).json({ message: 'Deadline must be in the future' });
    }

    let assigneeModel = 'User';
    let departmentId = null;

    if (assigneeType === 'user') {
      const u = await User.findById(assigneeId);
      if (!u) return res.status(404).json({ message: 'Assignee user not found' });
      
      // RÀNG BUỘC: Employee không được giao task cho Admin hoặc Manager
      if (req.user.role === 'employee' && (u.role === 'admin' || u.role === 'manager')) {
        return res.status(403).json({ message: 'Employees cannot assign tasks to Admin or Manager!' });
      }

      departmentId = u.department;
    } else if (assigneeType === 'group' || assigneeType === 'department') {
      const conv = await Conversation.findById(assigneeId);
      if (!conv) return res.status(404).json({ message: 'Conversation not found' });
      
      // RÀNG BUỘC: Employee không được giao task cho phòng ban (group company)
      if (req.user.role === 'employee' && assigneeType === 'department') {
        return res.status(403).json({ message: 'Employees cannot assign tasks to a whole department!' });
      }

      assigneeModel = 'Conversation';
      departmentId = conv.department || null;
      if (assigneeType === 'department' && conv.type !== 'company') {
        return res.status(400).json({ message: 'Selected conversation is not a company group' });
      }
      if (assigneeType === 'group' && conv.type !== 'group') {
        return res.status(400).json({ message: 'Selected conversation is not a project group' });
      }
    } else {
      return res.status(400).json({ message: 'Invalid assigneeType' });
    }

    const priority = calcPriority(deadline, 'todo', null);

    const task = await Task.create({
      title,
      description,
      assigneeType,
      assignee: assigneeId,
      assigneeModel,
      department: departmentId,
      deadline,
      priority,
      status: 'todo',
      createdBy: req.user._id,
    });

    await ActivityLog.create({
      userId: req.user._id,
      action: 'CREATE_TASK',
      target: task._id.toString(),
      details: { title, assigneeType },
    });

    const populated = await Task.findById(task._id)
      .populate('assignee')
      .populate('department', 'name code')
      .populate('createdBy', 'fullName employeeId avatar');

    res.status(201).json(populated);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ==========================================
// PUT /tasks/:id — SỬA TASK
// (Chỉ Creator được sửa khi task ở cột To do)
// ==========================================
router.put('/:id', auth, async (req, res) => {
  try {
    const task = await Task.findById(req.params.id);
    if (!task) return res.status(404).json({ message: 'Task not found' });

    const isAdmin = req.user.role === 'admin';
    const creatorId = safeId(task.createdBy);
    const isCreator = creatorId && creatorId === safeId(req.user._id);

    if (!isAdmin && !isCreator) {
      return res.status(403).json({ message: 'Only creator or admin can edit' });
    }

    // RÀNG BUỘC: Người tạo chỉ được sửa khi task ở cột To do
    if (!isAdmin && task.status !== 'todo') {
      return res.status(400).json({ message: 'You can only edit tasks in the To Do column' });
    }
    if (task.status === 'done') {
      return res.status(400).json({ message: 'Cannot edit completed tasks' });
    }

    const { title, description, deadline } = req.body;
    if (title) task.title = title;
    if (description !== undefined) task.description = description;
    if (deadline) {
      if (new Date(deadline) <= new Date()) {
        return res.status(400).json({ message: 'Deadline must be in the future' });
      }
      task.deadline = deadline;
      task.priority = calcPriority(deadline, task.status, task.updatedAt);
    }
    await task.save();

    const populated = await Task.findById(task._id)
      .populate('assignee')
      .populate('department', 'name code')
      .populate('createdBy', 'fullName employeeId avatar');
    res.json(populated);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ==========================================
// PATCH /tasks/:id/accept — ASSIGNEE NHẬN TASK (todo → in_progress)
// ==========================================
router.patch('/:id/accept', auth, async (req, res) => {
  try {
    const task = await Task.findById(req.params.id);
    if (!task) return res.status(404).json({ message: 'Task not found' });
    if (task.status !== 'todo') {
      return res.status(400).json({ message: 'Task is not in To Do' });
    }

    const allowed = await isAssignee(task, req.user._id);
    if (!allowed) return res.status(403).json({ message: 'You are not the assignee' });

    task.status = 'in_progress';
    task.acceptedAt = new Date();
    task.priority = calcPriority(task.deadline, task.status, task.updatedAt);
    await task.save();

    await ActivityLog.create({
      userId: req.user._id,
      action: 'ACCEPT_TASK',
      target: task._id.toString(),
    });

    res.json(task);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ==========================================
// PATCH /tasks/:id/review — ASSIGNEE CHUYỂN SANG REVIEW (in_progress → review)
// (Thay thế cho việc Upload file)
// ==========================================
router.patch('/:id/review', auth, async (req, res) => {
  try {
    const task = await Task.findById(req.params.id);
    if (!task) return res.status(404).json({ message: 'Task not found' });
    if (task.status !== 'in_progress') {
      return res.status(400).json({ message: 'Task must be in In Progress to move to Review' });
    }

    const allowed = await isAssignee(task, req.user._id);
    if (!allowed) return res.status(403).json({ message: 'You are not the assignee' });

    task.status = 'review';
    const now = new Date();
    task.updatedAt = now;
    task.priority = calcPriority(task.deadline, task.status, now);
    await task.save();

    await ActivityLog.create({
      userId: req.user._id,
      action: 'MOVE_TO_REVIEW',
      target: task._id.toString(),
    });

    res.json(task);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ==========================================
// POST /tasks/:id/upload — ASSIGNEE UPLOAD FILE (in_progress → review)
// (Vẫn giữ lại API này nếu cần dùng cho tương lai, nhưng UI đã ẩn)
// ==========================================
router.post('/:id/upload', auth, upload.array('files', 20), async (req, res) => {
  try {
    const task = await Task.findById(req.params.id);
    if (!task) return res.status(404).json({ message: 'Task not found' });
    if (task.status !== 'in_progress') {
      return res.status(400).json({ message: 'Task must be in In Progress to upload' });
    }

    const allowed = await isAssignee(task, req.user._id);
    if (!allowed) return res.status(403).json({ message: 'You are not the assignee' });

    const files = req.files || [];
    if (!files.length) return res.status(400).json({ message: 'No files uploaded' });

    const typeMap = {
      pdf: 'pdf',
      doc: 'doc',
      docx: 'doc',
      xls: 'excel',
      xlsx: 'excel',
      png: 'img',
      jpg: 'img',
      jpeg: 'img',
      gif: 'img',
    };

    const createdDocIds = [];
    for (const f of files) {
      const ext = (f.originalname.split('.').pop() || '').toLowerCase();
      const doc = await Document.create({
        name: f.originalname,
        type: typeMap[ext] || 'other',
        size: f.size,
        url: '',
        data: `data:${f.mimetype};base64,${f.buffer.toString('base64')}`,
        folder: 'task',
        scope: 'department',
        uploader: req.user._id,
        task: task._id,
      });
      createdDocIds.push(doc._id);
    }

    task.attachments.push(...createdDocIds);
    task.filesCount = task.attachments.length;
    task.status = 'review';
    
    const now = new Date();
    task.updatedAt = now;
    task.priority = calcPriority(task.deadline, task.status, now);
    
    await task.save();

    await ActivityLog.create({
      userId: req.user._id,
      action: 'UPLOAD_TASK_FILES',
      target: task._id.toString(),
      details: { count: createdDocIds.length },
    });

    const populated = await Task.findById(task._id)
      .populate('assignee')
      .populate('department', 'name code')
      .populate('createdBy', 'fullName employeeId avatar')
      .populate('attachments', 'name type size url');

    res.json(populated);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ==========================================
// PATCH /tasks/:id/approve — CREATOR DUYỆT (review → done)
// ==========================================
router.patch('/:id/approve', auth, async (req, res) => {
  try {
    const task = await Task.findById(req.params.id);
    if (!task) return res.status(404).json({ message: 'Task not found' });
    if (task.status !== 'review') {
      return res.status(400).json({ message: 'Task is not in Review' });
    }

    const isAdmin = req.user.role === 'admin';
    const creatorId = safeId(task.createdBy);
    const isCreator = creatorId && creatorId === safeId(req.user._id);

    if (!isAdmin && !isCreator) {
      return res.status(403).json({ message: 'Only creator or admin can approve' });
    }

    task.status = 'done';
    task.approvedAt = new Date();
    
    const now = new Date();
    task.updatedAt = now;
    task.priority = calcPriority(task.deadline, task.status, now);
    
    await task.save();

    await ActivityLog.create({
      userId: req.user._id,
      action: 'APPROVE_TASK',
      target: task._id.toString(),
    });

    res.json(task);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ==========================================
// DELETE /tasks/:id
// Admin: xóa task + files
// Creator: chỉ xóa khi todo/in_progress/review (files giữ lại)
// ==========================================
router.delete('/:id', auth, async (req, res) => {
  try {
    const task = await Task.findById(req.params.id);
    if (!task) return res.status(404).json({ message: 'Task not found' });

    const isAdmin = req.user.role === 'admin';
    const creatorId = safeId(task.createdBy);
    const isCreator = creatorId && creatorId === safeId(req.user._id);

    if (!isAdmin) {
      if (!isCreator) {
        return res.status(403).json({ message: 'You cannot delete this task' });
      }
      if (task.status === 'done') {
        return res.status(400).json({ message: 'Cannot delete completed tasks' });
      }
    }

    if (isAdmin) {
      await Document.deleteMany({ task: task._id });
    } else {
      await Document.updateMany({ task: task._id }, { task: null });
    }

    await task.deleteOne();

    await ActivityLog.create({
      userId: req.user._id,
      action: 'DELETE_TASK',
      target: task._id.toString(),
    });

    res.json({ message: 'Task deleted successfully' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ==========================================
// GET /tasks/assignees/options — LẤY DANH SÁCH ĐỂ CHỌN ASSIGNEE
// (Đã lọc bỏ Admin/Manager nếu người gọi là Employee)
// ==========================================
router.get('/assignees/options', auth, async (req, res) => {
  try {
    const me = req.user;

    let usersQuery = {};
    if (me.role === 'admin') {
      usersQuery = {};
    } else if (me.role === 'manager') {
      usersQuery = { $or: [{ _id: me._id }, { department: me.department }] };
    } else {
      // Employee: Chỉ lấy những user là employee (không lấy admin, manager)
      usersQuery = { role: 'employee' };
    }

    const users = await User.find(usersQuery).select('fullName employeeId avatar role');

    const groups = await Conversation.find({
      type: 'group',
      members: me._id,
    }).select('name avatar');

    const companyGroups = await Conversation.find({
      type: 'company',
      members: me._id,
    }).select('name avatar department').populate('department', 'name code');

    res.json({
      users,
      groups,
      // Nếu là employee, trả về mảng rỗng cho departments để đề phòng
      departments: me.role === 'employee' ? [] : companyGroups,
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ==========================================
// GET /tasks/documents/:id/download — TẢI FILE (giải mã base64)
// ==========================================
router.get('/documents/:id/download', auth, async (req, res) => {
  try {
    const doc = await Document.findById(req.params.id);
    if (!doc) return res.status(404).json({ message: 'Document not found' });
    if (!doc.data) return res.status(404).json({ message: 'File data missing' });

    const match = /^data:(.+);base64,(.+)$/.exec(doc.data);
    if (!match) return res.status(400).json({ message: 'Invalid file encoding' });

    const [, mime, b64] = match;
    const buffer = Buffer.from(b64, 'base64');
    res.setHeader('Content-Type', mime);
    res.setHeader('Content-Disposition', `attachment; filename="${doc.name}"`);
    res.send(buffer);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;