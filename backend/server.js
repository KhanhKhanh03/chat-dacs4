require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const path = require('path'); // Thêm thư viện path để xử lý đường dẫn

// Import các Routes
const adminRoutes = require('./routes/adminRoutes');
const { router: authRoutes } = require('./routes/authRoutes');
const announcementRoutes = require('./routes/announcementRoutes');
const documentRoutes = require('./routes/documentRoutes');
const app = express();

// ================= MIDDLEWARE =================
// Cho phép Frontend gọi API
app.use(cors({
  origin: 'http://localhost:5173', // Địa chỉ chạy React (Vite)
  credentials: true
}));

// Parse dữ liệu JSON từ body request
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// CẤU HÌNH PHỤC VỤ FILE TĨNH (Để xem ảnh upload)
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// ================= KẾT NỐI MONGODB ATLAS =================
mongoose.connect(process.env.MONGODB_URI)
  .then(() => console.log('✅ KẾT NỐI MONGODB ATLAS THÀNH CÔNG!'))
  .catch((err) => console.error('❌ LỖI KẾT NỐI MONGODB:', err.message));

// ================= ROUTES =================
// API Test kiểm tra sức khỏe hệ thống
app.get('/api/health', (req, res) => {
  res.json({ 
    status: 'OK', 
    message: 'Backend đang chạy và đã kết nối Database thành công!' 
  });
});

// Sử dụng Routes Quản trị (Admin)
app.use('/api/admin', adminRoutes);

// Sử dụng Routes Xác thực (Auth)
app.use('/api/auth', authRoutes);
app.use('/api/announcements', announcementRoutes);
app.use('/api/documents', documentRoutes);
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
app.listen(PORT, () => {
  console.log(`🚀 Server Backend đang chạy tại: http://localhost:${PORT}`);
  console.log(`👉 Link test API: http://localhost:${PORT}/api/health`);
  console.log(`👉 Link API Admin: http://localhost:${PORT}/api/admin/users`);
});