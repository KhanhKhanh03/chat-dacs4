const Announcement = require('../models/Announcement');

// Lấy danh sách thông báo (Đã lọc theo Role & Phòng ban)
const getAnnouncements = async (req, res) => {
  try {
    const { role, department } = req.user; // Lấy từ token
    let query = {};

    // Nếu là employee, chỉ lấy thông báo chung hoặc của phòng mình
    if (role === 'employee') {
      query.$or = [
        { department: 'All Departments' },
        { department: department }
      ];
    }
    // Manager và Admin lấy tất cả

    const announcements = await Announcement.find(query)
      .populate('author', 'fullName avatar')
      .sort({ pinned: -1, scheduledAt: -1, createdAt: -1 });

    // Chỉ trả về những thông báo đã đến giờ đăng
    const now = new Date();
    const visibleAnnouncements = announcements.filter(a => a.scheduledAt <= now);

    res.status(200).json(visibleAnnouncements);
  } catch (error) {
    res.status(500).json({ message: 'Lỗi server', error: error.message });
  }
};

// Tạo thông báo mới
const createAnnouncement = async (req, res) => {
  try {
    const { title, summary, content, type, department, pinned, scheduledAt } = req.body;
    
    // Xử lý file đính kèm (nếu có)
    const attachments = req.files ? req.files.map(file => ({
      name: file.originalname,
      url: `/uploads/${file.filename}`,
      size: (file.size / 1024 / 1024).toFixed(2) + ' MB'
    })) : [];

    const newAnnouncement = new Announcement({
      title, summary, content, type, department, 
      pinned: pinned === 'true',
      scheduledAt: scheduledAt || Date.now(),
      attachments,
      author: req.user.id // Lấy từ token middleware
    });

    await newAnnouncement.save();
    res.status(201).json({ message: 'Tạo thông báo thành công!', announcement: newAnnouncement });
  } catch (error) {
    res.status(500).json({ message: 'Lỗi server', error: error.message });
  }
};

// Đánh dấu đã đọc
const markAsRead = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;
    
    await Announcement.findByIdAndUpdate(id, { $addToSet: { readBy: userId } });
    res.status(200).json({ message: 'Đã đánh dấu đọc' });
  } catch (error) {
    res.status(500).json({ message: 'Lỗi server', error: error.message });
  }
};

// Xóa thông báo
const deleteAnnouncement = async (req, res) => {
  try {
    await Announcement.findByIdAndDelete(req.params.id);
    res.status(200).json({ message: 'Đã xóa thông báo' });
  } catch (error) {
    res.status(500).json({ message: 'Lỗi server', error: error.message });
  }
};

// Lấy thống kê lượt xem (Read Receipts)
const getReadReceipts = async (req, res) => {
  try {
    const announcement = await Announcement.findById(req.params.id).populate('readBy', 'fullName email');
    if (!announcement) return res.status(404).json({ message: 'Không tìm thấy' });
    res.status(200).json({ readBy: announcement.readBy });
  } catch (error) {
    res.status(500).json({ message: 'Lỗi server', error: error.message });
  }
};

module.exports = { 
  getAnnouncements, createAnnouncement, markAsRead, deleteAnnouncement, getReadReceipts 
};