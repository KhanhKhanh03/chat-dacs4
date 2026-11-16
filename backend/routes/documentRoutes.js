const express = require('express');
const multer = require('multer');
const path = require('path');
const router = express.Router();
const { verifyToken } = require('./authRoutes');
const { uploadDocument, getDocuments, toggleStar, renameDocument, toggleTrash, permanentDelete, shareDocument } = require('../controllers/documentController'); 
// Setup Multer
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, 'uploads/'),
  filename: (req, file, cb) => {
    // Fix lỗi font tiếng Việt
    const originalName = Buffer.from(file.originalname, 'latin1').toString('utf8');
    const ext = path.extname(originalName);
    cb(null, Date.now() + ext);
  }
});
const upload = multer({ storage });

router.get('/', verifyToken, getDocuments);
router.post('/upload', verifyToken, upload.single('file'), uploadDocument);
router.put('/:id/star', verifyToken, toggleStar);
router.put('/:id/rename', verifyToken, renameDocument);
router.put('/:id/trash', verifyToken, toggleTrash);
router.put('/:id/share', verifyToken, shareDocument);
router.delete('/:id', verifyToken, permanentDelete);

module.exports = router;