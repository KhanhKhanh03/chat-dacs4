const mongoose = require('mongoose');
const Task = require('../models/Task');
const User = require('../models/User');
const Conversation = require('../models/Conversation');
const Document = require('../models/Document');
const ActivityLog = require('../models/ActivityLog');
const { calcPriority } = require('../utils/taskPriority');

// ==========================================
// HELPERS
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

const refreshPriorities = async () => {
  const tasks = await Task.find({ status: { $ne: 'done' } }).select(
    '_id deadline priority status updatedAt'
  );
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

const cleanupOldDoneTasks = async () => {
  const twoMonthsAgo = new Date();
  twoMonthsAgo.setMonth(twoMonthsAgo.getMonth() - 2);
  await Task.deleteMany({ status: 'done', updatedAt: { $lt: twoMonthsAgo } });
};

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

const populateTask = (id) =>
  Task.findById(id)
    .populate('assignee')
    .populate('department', 'name code')
    .populate('createdBy', 'fullName employeeId avatar')
    .populate('attachments', 'name type size url')
    .populate('rejectedBy', 'fullName employeeId avatar')
    .populate('approvedBy', 'fullName employeeId avatar');

// ==========================================
// GET /tasks
// ==========================================
exports.getTasks = async (req, res) => {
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
      .populate('rejectedBy', 'fullName employeeId avatar')
      .populate('approvedBy', 'fullName employeeId avatar')
      .sort({ createdAt: -1 });

    res.json(tasks);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// ==========================================
// POST /tasks
// ==========================================
exports.createTask = async (req, res) => {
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

      if (req.user.role === 'employee' && (u.role === 'admin' || u.role === 'manager')) {
        return res.status(403).json({ message: 'Employees cannot assign tasks to Admin or Manager!' });
      }
      departmentId = u.department;
    } else if (assigneeType === 'group' || assigneeType === 'department') {
      const conv = await Conversation.findById(assigneeId);
      if (!conv) return res.status(404).json({ message: 'Conversation not found' });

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
      originalDeadline: deadline,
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

    const populated = await populateTask(task._id);
    res.status(201).json(populated);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// ==========================================
// PUT /tasks/:id
// ==========================================
exports.updateTask = async (req, res) => {
  try {
    const task = await Task.findById(req.params.id);
    if (!task) return res.status(404).json({ message: 'Task not found' });

    const isAdmin = req.user.role === 'admin';
    const creatorId = safeId(task.createdBy);
    const isCreator = creatorId && creatorId === safeId(req.user._id);

    if (!isAdmin && !isCreator) {
      return res.status(403).json({ message: 'Only creator or admin can edit' });
    }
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

    const populated = await populateTask(task._id);
    res.json(populated);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// ==========================================
// PATCH /tasks/:id/accept
// ==========================================
exports.acceptTask = async (req, res) => {
  try {
    const task = await Task.findById(req.params.id);
    if (!task) return res.status(404).json({ message: 'Task not found' });
    if (task.status !== 'todo') return res.status(400).json({ message: 'Task is not in To Do' });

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
};

// ==========================================
// POST /tasks/:id/upload — Assignee upload nhiều file
// ==========================================
exports.uploadFiles = async (req, res) => {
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
        name: Buffer.from(f.originalname, 'latin1').toString('utf8'),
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
    task.submittedAt = now;
    task.reviewStartedAt = now;
    task.updatedAt = now;
    // Đánh dấu assignee nộp trễ nếu submittedAt > deadline
    task.assigneeLateAtSubmission = now > task.deadline;
    task.priority = calcPriority(task.deadline, task.status, now);

    await task.save();

    await ActivityLog.create({
      userId: req.user._id,
      action: 'UPLOAD_TASK_FILES',
      target: task._id.toString(),
      details: { count: createdDocIds.length, late: task.assigneeLateAtSubmission },
    });

    const populated = await populateTask(task._id);
    res.json(populated);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// ==========================================
// DELETE /tasks/:id/attachments/:attachmentId
// ==========================================
exports.deleteAttachment = async (req, res) => {
  try {
    const { id, attachmentId } = req.params;
    const task = await Task.findById(id);
    if (!task) return res.status(404).json({ message: 'Task not found' });

    // Không cho xóa khi task ở Review hoặc Done
    if (['review', 'done'].includes(task.status)) {
      return res.status(400).json({
        message: 'Cannot delete attachment when task is in Review or Done',
      });
    }

    const isAdmin = req.user.role === 'admin';
    const isCreator = safeId(task.createdBy) === safeId(req.user._id);
    const allowedAssignee = await isAssignee(task, req.user._id);

    if (!isAdmin && !isCreator && !allowedAssignee) {
      return res.status(403).json({ message: 'You do not have permission to delete this attachment' });
    }

    // Kiểm tra attachment có trong task không
    const attachIdStr = safeId(attachmentId);
    const exists = task.attachments.some((a) => safeId(a) === attachIdStr);
    if (!exists) return res.status(404).json({ message: 'Attachment not found in task' });

    // Xóa Document + khỏi mảng
    await Document.deleteOne({ _id: attachmentId });
    task.attachments = task.attachments.filter((a) => safeId(a) !== attachIdStr);
    task.filesCount = task.attachments.length;
    await task.save();

    await ActivityLog.create({
      userId: req.user._id,
      action: 'DELETE_TASK_ATTACHMENT',
      target: task._id.toString(),
      details: { attachmentId },
    });

    const populated = await populateTask(task._id);
    res.json(populated);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// ==========================================
// PATCH /tasks/:id/reject — Creator đưa task từ Review về In Progress
// body: { newDeadline?: ISO string }
// ==========================================
exports.rejectTask = async (req, res) => {
  try {
    const task = await Task.findById(req.params.id);
    if (!task) return res.status(404).json({ message: 'Task not found' });
    if (task.status !== 'review') {
      return res.status(400).json({ message: 'Task is not in Review' });
    }

    const isAdmin = req.user.role === 'admin';
    const isCreator = safeId(task.createdBy) === safeId(req.user._id);
    if (!isAdmin && !isCreator) {
      return res.status(403).json({ message: 'Only creator or admin can reject' });
    }

    const { newDeadline } = req.body;
    const now = new Date();

    // Xác định creator có duyệt trễ không (now > deadline hiện tại)
    const creatorLate = now > task.deadline;

    if (newDeadline) {
      if (new Date(newDeadline) <= now) {
        return res.status(400).json({ message: 'New deadline must be in the future' });
      }
      task.deadline = newDeadline;
      task.deadlineExtendedAt = now;
      // Gia hạn → reset cờ late của assignee (tính lại từ deadline mới)
      task.assigneeLateAtSubmission = false;
      task.creatorLateApproval = false; // gia hạn thì không tính creator late
      task.priority = calcPriority(newDeadline, 'in_progress', now);
    } else {
      // Không gia hạn → nếu creator duyệt trễ, đánh dấu creatorLateApproval
      // và KHÔNG hiển thị late của assignee
      task.assigneeLateAtSubmission = false;
      task.creatorLateApproval = creatorLate;
      task.priority = calcPriority(task.deadline, 'in_progress', now);
    }

    task.status = 'in_progress';
    task.rejectedAt = now;
    task.rejectedBy = req.user._id;
    task.rejectionCount = (task.rejectionCount || 0) + 1;
    task.submittedAt = null; // reset để assignee nộp lại
    task.reviewStartedAt = null;

    await task.save();

    await ActivityLog.create({
      userId: req.user._id,
      action: 'REJECT_TASK',
      target: task._id.toString(),
      details: { newDeadline: newDeadline || null, creatorLate },
    });

    const populated = await populateTask(task._id);
    res.json(populated);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// ==========================================
// PATCH /tasks/:id/approve
// ==========================================
exports.approveTask = async (req, res) => {
  try {
    const task = await Task.findById(req.params.id);
    if (!task) return res.status(404).json({ message: 'Task not found' });
    if (task.status !== 'review') return res.status(400).json({ message: 'Task is not in Review' });

    const isAdmin = req.user.role === 'admin';
    const isCreator = safeId(task.createdBy) === safeId(req.user._id);
    if (!isAdmin && !isCreator) {
      return res.status(403).json({ message: 'Only creator or admin can approve' });
    }

    const now = new Date();

    // Xác định doneStatus
    const assigneeLate = task.submittedAt && task.submittedAt > task.deadline;
    const creatorLate = now > task.deadline && !assigneeLate;

    if (assigneeLate) {
      task.doneStatus = 'assignee_late';
    } else if (creatorLate) {
      task.doneStatus = 'creator_late';
    } else {
      task.doneStatus = 'on_time';
    }

    task.status = 'done';
    task.approvedAt = now;
    task.completedAt = now;
    task.approvedBy = req.user._id;
    task.priority = calcPriority(task.deadline, task.status, now);

    await task.save();

    await ActivityLog.create({
      userId: req.user._id,
      action: 'APPROVE_TASK',
      target: task._id.toString(),
      details: { doneStatus: task.doneStatus },
    });

    const populated = await populateTask(task._id);
    res.json(populated);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// ==========================================
// DELETE /tasks/:id
// ==========================================
exports.deleteTask = async (req, res) => {
  try {
    const task = await Task.findById(req.params.id);
    if (!task) return res.status(404).json({ message: 'Task not found' });

    const isAdmin = req.user.role === 'admin';
    const isCreator = safeId(task.createdBy) === safeId(req.user._id);

    if (!isAdmin) {
      if (!isCreator) return res.status(403).json({ message: 'You cannot delete this task' });
      if (task.status === 'done') return res.status(400).json({ message: 'Cannot delete completed tasks' });
      // Không cho xóa khi creatorLateApproval = true
      if (task.creatorLateApproval) {
        return res.status(400).json({
          message: 'Cannot delete task: creator approved late. Please resolve first.',
        });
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
};

// ==========================================
// GET /tasks/assignees/options
// ==========================================
exports.getAssigneeOptions = async (req, res) => {
  try {
    const me = req.user;

    let usersQuery = {};
    if (me.role === 'admin') {
      usersQuery = {};
    } else if (me.role === 'manager') {
      usersQuery = { $or: [{ _id: me._id }, { department: me.department }] };
    } else {
      usersQuery = { role: 'employee' };
    }

    const users = await User.find(usersQuery).select('fullName employeeId avatar role');
    const groups = await Conversation.find({ type: 'group', members: me._id }).select('name avatar');
    const companyGroups = await Conversation.find({ type: 'company', members: me._id })
      .select('name avatar department')
      .populate('department', 'name code');

    res.json({
      users,
      groups,
      departments: me.role === 'employee' ? [] : companyGroups,
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// ==========================================
// GET /tasks/documents/:id/download
// ==========================================
exports.downloadDocument = async (req, res) => {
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
};