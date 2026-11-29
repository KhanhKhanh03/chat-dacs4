const Announcement = require('../models/Announcement');
const User = require('../models/User');
const Department = require('../models/Department');
const { sendMail } = require('../utils/mailer');

// ==================== LẤY DANH SÁCH THÔNG BÁO ====================
const getAnnouncements = async (req, res) => {
  try {
    const { role, department } = req.user;
    let query = {};

    if (role === 'employee') {
      query.$or = [
        { department: 'All Departments' },
        { department: department }
      ];
    }

    const announcements = await Announcement.find(query)
      .populate('author', 'fullName avatar')
      .sort({ pinned: -1, scheduledAt: -1, createdAt: -1 });

    const now = new Date();
    const visibleAnnouncements = announcements.filter(a => a.scheduledAt <= now);

    res.status(200).json(visibleAnnouncements);
  } catch (error) {
    res.status(500).json({ message: 'Lỗi server', error: error.message });
  }
};

// ==================== TẠO THÔNG BÁO MỚI ====================
const createAnnouncement = async (req, res) => {
  try {
    const { title, summary, content, type, department, pinned, scheduledAt } = req.body;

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
      author: req.user.id
    });

    await newAnnouncement.save();

    // Chỉ gửi mail khi type là important / urgent
    if (type === 'important' || type === 'urgent') {
      // Không await để response trả về nhanh, tránh block API
      sendAnnouncementEmails(newAnnouncement).catch(err =>
        console.error('Lỗi gửi mail thông báo:', err.message)
      );
    }

    res.status(201).json({ message: 'Tạo thông báo thành công!', announcement: newAnnouncement });
  } catch (error) {
    res.status(500).json({ message: 'Lỗi server', error: error.message });
  }
};

// ==================== ĐÁNH DẤU ĐÃ ĐỌC ====================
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

// ==================== XÓA THÔNG BÁO ====================
const deleteAnnouncement = async (req, res) => {
  try {
    await Announcement.findByIdAndDelete(req.params.id);
    res.status(200).json({ message: 'Đã xóa thông báo' });
  } catch (error) {
    res.status(500).json({ message: 'Lỗi server', error: error.message });
  }
};

// ==================== LẤY THỐNG KÊ LƯỢT XEM ====================
const getReadReceipts = async (req, res) => {
  try {
    const announcement = await Announcement.findById(req.params.id).populate('readBy', 'fullName email');
    if (!announcement) return res.status(404).json({ message: 'Không tìm thấy' });
    res.status(200).json({ readBy: announcement.readBy });
  } catch (error) {
    res.status(500).json({ message: 'Lỗi server', error: error.message });
  }
};

// ==================== HÀM PHỤ: LẤY NGƯỜI NHẬN & GỬI MAIL ====================
const sendAnnouncementEmails = async (announcement) => {
  let users = [];

  // ⭐ CHỈ LẤY EMPLOYEE ACTIVE
  const baseQuery = { status: 'active', role: 'employee' };

  if (announcement.department === 'All Departments') {
    users = await User.find(baseQuery).select('email fullName');
  } else {
    // department là TÊN phòng ban (String) → tìm Department theo name để lấy _id
    const dept = await Department.findOne({ name: announcement.department });
    if (!dept) {
      console.warn('⚠️ Không tìm thấy phòng ban:', announcement.department);
      return;
    }
    users = await User.find({ ...baseQuery, department: dept._id })
      .select('email fullName');
  }

  const emails = users.map(u => u.email).filter(Boolean);
  if (emails.length === 0) {
    console.log('ℹ️ Không có employee nào để gửi thông báo.');
    return;
  }

  // Nội dung HTML
  const typeLabel = announcement.type === 'urgent' ? '🔴 KHẨN CẤP' : '🟠 QUAN TRỌNG';
  const typeColor = announcement.type === 'urgent' ? '#dc2626' : '#ea580c';
  const link = `${process.env.CLIENT_URL || 'http://localhost:5173'}/announcements`;

  const html = `
    <div style="font-family:Arial,sans-serif;max-width:600px;margin:auto;border:1px solid #eee;border-radius:8px;overflow:hidden">
      <div style="background:${typeColor};color:#fff;padding:16px 20px;">
        <h2 style="margin:0;font-size:18px;">${typeLabel}</h2>
      </div>
      <div style="padding:20px;">
        <h3 style="margin-top:0;color:#111;">${announcement.title}</h3>
        <p style="color:#555;"><strong>Tóm tắt:</strong> ${announcement.summary}</p>
        <div style="background:#f9f9f9;padding:12px;border-radius:6px;color:#333;margin:16px 0;">
          ${announcement.content.replace(/\n/g, '<br/>')}
        </div>
        <p style="color:#888;font-size:13px;">
          <strong>Phòng ban:</strong> ${announcement.department}<br/>
          <strong>Thời gian:</strong> ${new Date(announcement.scheduledAt).toLocaleString('vi-VN')}
        </p>
        <a href="${link}"
           style="display:inline-block;background:${typeColor};color:#fff;padding:10px 20px;border-radius:6px;text-decoration:none;font-weight:bold;">
          Xem thông báo
        </a>
      </div>
      <div style="padding:12px 20px;background:#fafafa;color:#999;font-size:12px;text-align:center;">
        Email tự động từ hệ thống KoQo-Tech. Vui lòng không trả lời.
      </div>
    </div>
  `;

  // Gửi tuần tự (tránh bị Gmail giới hạn rate khi gửi hàng loạt)
  for (const email of emails) {
    await sendMail({
      to: email,
      subject: `[${typeLabel}] ${announcement.title}`,
      html,
    });
  }

  console.log(`✅ Đã gửi thông báo "${announcement.title}" đến ${emails.length} employee.`);
};

// ⭐ module.exports PHẢI nằm CUỐI FILE, sau tất cả các hàm
module.exports = {
  getAnnouncements,
  createAnnouncement,
  markAsRead,
  deleteAnnouncement,
  getReadReceipts,
};