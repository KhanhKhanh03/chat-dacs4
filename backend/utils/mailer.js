const nodemailer = require('nodemailer');

// Khởi tạo transporter 1 lần duy nhất (tái sử dụng)
const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS,
  },
});

/**
 * Gửi email thông báo
 * @param {Object} options
 * @param {string|string[]} options.to - Email người nhận
 * @param {string} options.subject - Tiêu đề
 * @param {string} options.html - Nội dung HTML
 */
const sendMail = async ({ to, subject, html }) => {
  if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) {
    console.warn('⚠️ Chưa cấu hình EMAIL_USER / EMAIL_PASS, bỏ qua gửi mail.');
    return;
  }
  try {
    const info = await transporter.sendMail({
      from: `"KoQo-Tech" <${process.env.EMAIL_USER}>`,
      to: Array.isArray(to) ? to.join(',') : to,
      subject,
      html,
    });
    console.log('✅ Đã gửi mail:', info.messageId);
    return info;
  } catch (error) {
    console.error('❌ Lỗi gửi mail:', error.message);
  }
};

module.exports = { sendMail };