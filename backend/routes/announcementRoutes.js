const express = require('express');
const multer = require('multer');
const path = require('path');
const router = express.Router();
const { 
  getAnnouncements, createAnnouncement, markAsRead, deleteAnnouncement, getReadReceipts 
} = require('../controllers/announcementController');
const { verifyToken } = require('./authRoutes');

// Cấu hình lưu file tạm
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, 'uploads/'),
  filename: (req, file, cb) => cb(null, Date.now() + path.extname(file.originalname))
});
const upload = multer({ storage });

// Routes
router.get('/', verifyToken, getAnnouncements);
router.post('/', verifyToken, upload.array('attachments', 5), createAnnouncement);
router.put('/:id/read', verifyToken, markAsRead);
router.delete('/:id', verifyToken, deleteAnnouncement);
router.get('/:id/receipts', verifyToken, getReadReceipts);

module.exports = router;