const mongoose = require('mongoose');

const eventSchema = new mongoose.Schema({
  title: { type: String, required: true },
  description: { type: String, default: '' },
  start: { type: Date, required: true },
  end: { type: Date, required: true },
  type: { type: String, enum: ['important', 'normal', 'danger'], default: 'normal' },
  location: { type: String, default: '' },
  onlineLink: { type: String, default: '' },
  participants: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  department: { type: String, default: 'All Departments' },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true }
}, { timestamps: true });

module.exports = mongoose.model('Event', eventSchema);