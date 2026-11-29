const Announcement = require('../models/Announcement');
const User = require('../models/User');
const Department = require('../models/Department');
const { sendMail } = require('../utils/mailer');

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
      .sort({ pinned: -1, createdAt: -1 });

    res.status(200).json(announcements);
  } catch (error) {
    res.status(500).json({ message: 'Lỗi server', error: error.message });
  }
};
const createAnnouncement = async (req, res) => {
  try {
    const { title, summary, content, type, department, pinned } = req.body;

    const attachments = req.files ? req.files.map(file => ({
      name: file.originalname,
      url: `/uploads/${file.filename}`,
      size: (file.size / 1024 / 1024).toFixed(2) + ' MB'
    })) : [];

    const newAnnouncement = new Announcement({
      title, summary, content, type, department,
      pinned: pinned === 'true',
      scheduledAt: Date.now(),   // ⭐ luôn là hiện tại
      attachments,
      author: req.user.id
    });

    await newAnnouncement.save();

    if (type === 'important' || type === 'urgent') {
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

  // Chỉ lấy employee active
  const baseQuery = { status: 'active', role: 'employee' };

  if (announcement.department === 'All Departments') {
    users = await User.find(baseQuery).select('email fullName');
  } else {
    const dept = await Department.findOne({ name: announcement.department });
    if (!dept) {
      console.warn('⚠️ Department not found:', announcement.department);
      return;
    }
    users = await User.find({ ...baseQuery, department: dept._id })
      .select('email fullName');
  }

  const emails = users.map(u => u.email).filter(Boolean);
  if (emails.length === 0) {
    console.log('ℹ️ No employee to send announcement email.');
    return;
  }

  // ============ LABEL TIẾNG ANH (hệ thống) ============
  const isUrgent = announcement.type === 'urgent';
  const typeLabel = isUrgent ? 'URGENT' : 'IMPORTANT';
  const typeColor = isUrgent ? '#dc2626' : '#ea580c';
  const typeBgSoft = isUrgent ? '#fef2f2' : '#fff7ed';
  const link = `${process.env.CLIENT_URL || 'http://localhost:5173'}/announcements`;

  const formattedTime = new Date(announcement.createdAt).toLocaleString('en-US', {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});

  const year = new Date().getFullYear();

  // ============ HTML EMAIL ============
  const html = `
  <!DOCTYPE html>
  <html>
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${typeLabel} Announcement</title>
  </head>
  <body style="margin:0;padding:0;background:#f4f5f7;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f5f7;padding:32px 16px;">
      <tr>
        <td align="center">

          <!-- CARD -->
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0"
                 style="max-width:600px;background:#ffffff;border-radius:12px;overflow:hidden;box-shadow:0 2px 8px rgba(0,0,0,0.06);">

            <!-- HEADER -->
            <tr>
              <td style="background:linear-gradient(135deg, ${typeColor} 0%, ${isUrgent ? '#b91c1c' : '#c2410c'} 100%);padding:28px 32px;">
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                  <tr>
                    <td>
                      <div style="display:inline-block;background:rgba(255,255,255,0.2);color:#ffffff;
                                  font-size:11px;font-weight:700;letter-spacing:1.2px;
                                  padding:6px 12px;border-radius:20px;text-transform:uppercase;">
                        ${typeLabel} ANNOUNCEMENT
                      </div>
                      <h1 style="margin:16px 0 0 0;color:#ffffff;font-size:22px;font-weight:700;line-height:1.3;">
                        ${announcement.title}
                      </h1>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>

            <!-- BODY -->
            <tr>
              <td style="padding:32px;">

                <!-- Summary -->
                <p style="margin:0 0 20px 0;color:#475569;font-size:15px;line-height:1.6;">
                  ${announcement.summary}
                </p>

                <!-- Content box -->
                <div style="background:#f8fafc;border-left:4px solid ${typeColor};
                            border-radius:6px;padding:16px 20px;margin:0 0 24px 0;">
                  <p style="margin:0;color:#334155;font-size:14px;line-height:1.7;">
                    ${announcement.content.replace(/\n/g, '<br/>')}
                  </p>
                </div>

                <!-- Meta info -->
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0"
                       style="border-top:1px solid #e2e8f0;padding-top:20px;margin-bottom:28px;">
                  <tr>
                    <td style="padding:6px 0;font-size:13px;color:#94a3b8;width:110px;">
                      Department
                    </td>
                    <td style="padding:6px 0;font-size:13px;color:#334155;font-weight:600;">
                      ${announcement.department}
                    </td>
                  </tr>
                  <tr>
                    <td style="padding:6px 0;font-size:13px;color:#94a3b8;">
                      Posted at
                    </td>
                    <td style="padding:6px 0;font-size:13px;color:#334155;font-weight:600;">
                      ${formattedTime}
                    </td>
                  </tr>
                  <tr>
                    <td style="padding:6px 0;font-size:13px;color:#94a3b8;">
                      Priority
                    </td>
                    <td style="padding:6px 0;">
                      <span style="display:inline-block;background:${typeBgSoft};color:${typeColor};
                                   font-size:11px;font-weight:700;letter-spacing:0.5px;
                                   padding:3px 10px;border-radius:12px;text-transform:uppercase;">
                        ${typeLabel}
                      </span>
                    </td>
                  </tr>
                </table>

                <!-- CTA Button -->
                <table role="presentation" cellpadding="0" cellspacing="0">
                  <tr>
                    <td style="border-radius:8px;background:${typeColor};">
                      <a href="${link}"
                         style="display:inline-block;padding:12px 28px;color:#ffffff;
                                font-size:14px;font-weight:600;text-decoration:none;
                                border-radius:8px;letter-spacing:0.3px;">
                        View Announcement &rarr;
                      </a>
                    </td>
                  </tr>
                </table>

              </td>
            </tr>

            <!-- FOOTER -->
            <tr>
              <td style="background:#f8fafc;padding:20px 32px;border-top:1px solid #e2e8f0;">
                <p style="margin:0;color:#94a3b8;font-size:12px;line-height:1.5;text-align:center;">
                  This is an automated email from <strong style="color:#64748b;">KoQo-Tech</strong>.<br/>
                  Please do not reply to this message.
                </p>
                <p style="margin:8px 0 0 0;color:#cbd5e1;font-size:11px;text-align:center;">
                  &copy; ${year} KoQo-Tech Enterprise. All rights reserved.
                </p>
              </td>
            </tr>

          </table>
          <!-- /CARD -->

        </td>
      </tr>
    </table>
  </body>
  </html>
  `;

  // Gửi tuần tự
  for (const email of emails) {
    await sendMail({
      to: email,
      subject: `[${typeLabel}] ${announcement.title}`,
      html,
    });
  }

  console.log(`✅ Sent "${announcement.title}" to ${emails.length} employee(s).`);
};

// ⭐ module.exports PHẢI nằm CUỐI FILE, sau tất cả các hàm
module.exports = {
  getAnnouncements,
  createAnnouncement,
  markAsRead,
  deleteAnnouncement,
  getReadReceipts,
};