const mongoose = require('mongoose');

const documentSchema = new mongoose.Schema({
  name: { type: String, required: true },
  type: { type: String, enum: ['pdf', 'doc', 'excel', 'img', 'other'], required: true },
  size: { type: Number, default: 0 },
  url: { type: String, default: '' },

  uploader: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  scope: { type: String, enum: ['my', 'shared', 'department'], default: 'my' },
  department: { type: String },
  folder: { type: String, default: 'General' },
  isDeleted: { type: Boolean, default: false },
  starredBy: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  sharedWith: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],

  // Task
  task: { type: mongoose.Schema.Types.ObjectId, ref: 'Task', default: null },
  // ⭐ MỚI: liên kết ngược tới Message (cho chat)
  messageId: { type: mongoose.Schema.Types.ObjectId, ref: 'Message', default: null },
  data: { type: String, default: null }, // base64 "data:mime;base64,..."

  versions: [{
    version: Number,
    url: String,
    data: String,
    updatedAt: { type: Date, default: Date.now }
  }]
}, { timestamps: true });

// Index để tìm document theo message
documentSchema.index({ messageId: 1 });

module.exports = mongoose.model('Document', documentSchema);