require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const path = require('path');
const http = require('http');

// ================= IMPORT ROUTES =================
const adminRoutes = require('./routes/adminRoutes');
const authRoutes = require('./routes/authRoutes');
const taskRoutes = require('./routes/taskRoutes');
const announcementRoutes = require('./routes/announcementRoutes');
const documentRoutes = require('./routes/documentRoutes');
const chatRoutes = require('./routes/chatRoutes');
const userRoutes = require('./routes/userRoutes');
const departmentRoutes = require('./routes/departmentRoutes');
const eventRoutes = require('./routes/eventRoutes'); 

// ================= IMPORT SOCKET =================
const initChatSocket = require('./socket/chatSocket');

const app = express();
const server = http.createServer(app);

// ================= KHỞI TẠO SOCKET.IO =================
// Phải khởi tạo trước khi cấu hình middleware để lấy được biến `io`
// (Bên trong file socket/chatSocket.js cũng cần cấu hình CORS mở nhé)
const io = initChatSocket(server);
app.set('io', io);

// ================= MIDDLEWARE =================
// ⭐ CẤU HÌNH CORS: Cho phép mọi IP trong mạng LAN kết nối tới
app.use(
  cors({
    origin: process.env.CLIENT_URL || 'http://localhost:5173', // Tự động chấp nhận mọi domain/IP gọi tới
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  })
);

// Parse dữ liệu JSON từ body request (tăng limit cho file base64 nếu cần)
app.use(express.json({ limit: '50mb' })); // Tăng lên 50mb phòng trường hợp gửi file nặng
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// CẤU HÌNH PHỤC VỤ FILE TĨNH (Để xem ảnh upload)
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// QUAN TRỌNG: Gắn req.io cho tất cả controller (phải đặt TRƯỚC các route)
app.use((req, res, next) => {
  req.io = io;
  next();
});

// ================= KẾT NỐI MONGODB ATLAS =================
mongoose
  .connect(process.env.MONGODB_URI)
  .then(() => console.log('✅ KẾT NỐI MONGODB ATLAS THÀNH CÔNG!'))
  .catch((err) => console.error('❌ LỖI KẾT NỐI MONGODB:', err.message));

// ================= ROUTES =================
// API Test kiểm tra sức khỏe hệ thống
app.get('/api/health', (req, res) => {
  res.json({
    status: 'OK',
    message: 'Backend đang chạy và đã kết nối Database thành công!',
  });
});

// Sử dụng Routes Quản trị (Admin)
app.use('/api/admin', adminRoutes);

// Sử dụng Routes Xác thực (Auth)
app.use('/api/auth', authRoutes);

// Sử dụng Routes Người dùng (User) — profile, search, online
app.use('/api/users', userRoutes);

// Sử dụng Routes Phòng ban (Department) — search, members
app.use('/api/departments', departmentRoutes);

// Sử dụng Routes Chat (Conversations, Messages, Groups)
app.use('/api/chat', chatRoutes);

// Sử dụng Routes Công việc (Tasks)
app.use('/api/tasks', taskRoutes);

// Sử dụng Routes Thông báo (Announcements)
app.use('/api/announcements', announcementRoutes);

// Sử dụng Routes Tài liệu (Documents)
app.use('/api/documents', documentRoutes);

// Sử dụng Routes Sự kiện (Events)
app.use('/api/events', eventRoutes);

// ================= XỬ LÝ LỖI TOÀN CỤC =================
// Nếu gọi sai đường dẫn API
app.use((req, res, next) => {
  res.status(404).json({ message: 'API không tồn tại!' });
});

// Bắt các lỗi phát sinh trong quá trình chạy (try/catch)
app.use((err, req, res, next) => {
  console.error('❌ Lỗi Server:', err.stack);
  res.status(500).json({ message: 'Đã xảy ra lỗi trên server!', error: err.message });
});

// ================= KHỞI ĐỘNG SERVER =================
const PORT = process.env.PORT || 5000;

// ⭐ LẮNG NGHE TRÊN 0.0.0.0 ĐỂ MỞ CỔNG CHO MẠNG LAN
server.listen(PORT, () => {
  console.log(`🚀 Server Backend đang chạy tại cổng: ${PORT}`);
  console.log(`👉 Link test API (Máy bạn): http://localhost:${PORT}/api/health`);
  console.log(`👉 Link test API (Máy Quỳnh): http://172.26.80.225:${PORT}/api/health`);
  console.log(`🔌 Socket.IO đang lắng nghe tại cổng: ${PORT}`);
  console.log(`⚠️ Lưu ý: Nhớ tắt Tường lửa (Firewall) nếu máy khác không kết nối được.`);
});