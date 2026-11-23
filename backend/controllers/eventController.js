const Event = require('../models/Event');
const Task = require('../models/Task');

// Lấy danh sách sự kiện (kết hợp cả Task Deadline)
const getEvents = async (req, res) => {
  try {
    const { month, year } = req.query;
    
    // Lấy sự kiện
    let query = {};
    if (month && year) {
      const start = new Date(year, month - 1, 1);
      const end = new Date(year, month, 0, 23, 59, 59);
      query.start = { $gte: start, $lte: end };
    }
    const events = await Event.find(query).populate('participants', 'fullName avatar');

    // Lấy Task Deadline để hiển thị lên lịch (Yêu cầu từ file Word)
    let taskQuery = { deadline: { $ne: null } };
    if (month && year) {
      const start = new Date(year, month - 1, 1);
      const end = new Date(year, month, 0, 23, 59, 59);
      taskQuery.deadline = { $gte: start, $lte: end };
    }
    const tasks = await Task.find(taskQuery).select('title deadline status');

    res.json({ events, tasks });
  } catch (error) {
    res.status(500).json({ message: 'Error fetching events', error: error.message });
  }
};

// Tạo sự kiện mới
const createEvent = async (req, res) => {
  try {
    const { title, description, start, end, type, location, onlineLink, participants } = req.body;
    const newEvent = new Event({
      title, description, start, end, type, location, onlineLink, participants,
      createdBy: req.user.id
    });
    await newEvent.save();
    res.status(201).json(newEvent);
  } catch (error) {
    res.status(500).json({ message: 'Error creating event', error: error.message });
  }
};

// Cập nhật sự kiện
const updateEvent = async (req, res) => {
  try {
    const event = await Event.findById(req.params.id);
    if (!event) return res.status(404).json({ message: 'Not found' });
    
    // Phân quyền: Chỉ Admin hoặc người tạo mới được sửa
    if (req.user.role !== 'admin' && event.createdBy.toString() !== req.user.id) {
      return res.status(403).json({ message: 'You do not have permission' });
    }

    Object.assign(event, req.body);
    await event.save();
    res.json(event);
  } catch (error) {
    res.status(500).json({ message: 'Error updating event', error: error.message });
  }
};

// Xóa sự kiện
const deleteEvent = async (req, res) => {
  try {
    const event = await Event.findById(req.params.id);
    if (!event) return res.status(404).json({ message: 'Not found' });

    if (req.user.role !== 'admin' && event.createdBy.toString() !== req.user.id) {
      return res.status(403).json({ message: 'You do not have permission' });
    }

    await Event.findByIdAndDelete(req.params.id);
    res.json({ message: 'Deleted successfully' });
  } catch (error) {
    res.status(500).json({ message: 'Error deleting event', error: error.message });
  }
};

module.exports = { getEvents, createEvent, updateEvent, deleteEvent };