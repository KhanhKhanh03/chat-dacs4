require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');

const app = express();

// Middleware
app.use(cors()); // Cho phép Frontend gọi API
app.use(express.json()); // Đọc dữ liệu dạng JSON từ request body

// ================= KẾT NỐI MONGODB ATLAS =================
mongoose.connect(process.env.MONGODB_URI)
  .then(() => console.log('✅ KẾT NỐI MONGODB ATLAS THÀNH CÔNG!'))
  .catch((err) => console.error('❌ LỖI KẾT NỐI MONGODB:', err.message));

// ================= API TEST =================
// Truy cập: http://localhost:5000/api/health
app.get('/api/health', (req, res) => {
  res.json({ 
    status: 'OK', 
    message: 'Backend đang chạy và đã kết nối Database thành công!' 
  });
});

// ================= KHỞI ĐỘNG SERVER =================
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`🚀 Server Backend đang chạy tại: http://localhost:${PORT}`);
  console.log(`👉 Link test API: http://localhost:${PORT}/api/health`);
});