const mongoose = require('mongoose');

const documentSchema = new mongoose.Schema({
  name: { type: String, required: true },
  type: { type: String, enum: ['pdf', 'doc', 'excel', 'img', 'other'], required: true },
  size: { type: String, required: true },
  url: { type: String, required: true },
  uploader: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  scope: { type: String, enum: ['my', 'shared', 'department'], default: 'my' },
  department: { type: String }, // VD: "IT", "HR"
  folder: { type: String, default: 'General' },
  isDeleted: { type: Boolean, default: false },
  starredBy: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    // Thêm vào trong documentSchema (dưới dòng uploader)
  sharedWith: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  versions: [{
    version: Number,
    url: String,
    updatedAt: { type: Date, default: Date.now }
  }]
  
}, { timestamps: true });

module.exports = mongoose.model('Document', documentSchema);