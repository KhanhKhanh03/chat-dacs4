const mongoose = require('mongoose');

const announcementSchema = new mongoose.Schema({
  title: { type: String, required: true },
  summary: { type: String, required: true },
  content: { type: String, required: true },
  type: { 
    type: String, 
    enum: ['general', 'important', 'urgent', 'event'], 
    default: 'general' 
  },
  department: { type: String, default: 'All Departments' },
  author: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  pinned: { type: Boolean, default: false },
  readBy: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  attachments: [{ 
    name: String, 
    url: String, 
    size: String 
  }],
  scheduledAt: { type: Date, default: Date.now }, // Lên lịch đăng
}, { timestamps: true });

module.exports = mongoose.model('Announcement', announcementSchema);