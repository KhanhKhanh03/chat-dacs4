const mongoose = require('mongoose');

const documentSchema = new mongoose.Schema({
  name: { type: String, required: true },
  type: { type: String, enum: ['pdf', 'doc', 'excel', 'img', 'other'], required: true },
  size: { type: Number, default: 0 }, // Đổi sang Number để lưu bytes
  url: { type: String, default: '' }, // Có thể rỗng nếu dùng base64
  
  uploader: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  scope: { type: String, enum: ['my', 'shared', 'department'], default: 'my' },
  department: { type: String }, // VD: "IT", "HR"
  folder: { type: String, default: 'General' },
  isDeleted: { type: Boolean, default: false },
  starredBy: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  sharedWith: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  
  // Thêm các trường phục vụ Task
  task: { type: mongoose.Schema.Types.ObjectId, ref: 'Task', default: null },
  data: { type: String, default: null }, // Lưu base64: "data:mime;base64,..."

  versions: [{
    version: Number,
    url: String,
    data: String,
    updatedAt: { type: Date, default: Date.now }
  }]
}, { timestamps: true });

module.exports = mongoose.model('Document', documentSchema);