const Document = require('../models/Document');
const path = require('path');
const fs = require('fs');

// Upload File
const uploadDocument = async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ message: 'No file uploaded' });

    const { scope, folder } = req.body;
    const originalName = Buffer.from(req.file.originalname, 'latin1').toString('utf8');
    const fileExt = path.extname(originalName).toLowerCase();
    
    // Xác định loại file
    let type = 'other';
    if (fileExt === '.pdf') type = 'pdf';
    else if (['.doc', '.docx'].includes(fileExt)) type = 'doc';
    else if (['.xls', '.xlsx', '.csv'].includes(fileExt)) type = 'excel';
    else if (['.png', '.jpg', '.jpeg', '.gif'].includes(fileExt)) type = 'img';

    const sizeInBytes = req.file.size; 
    
    // CHUYỂN ĐỔI SANG BASE64
    const base64Data = `data:${req.file.mimetype};base64,${req.file.buffer.toString('base64')}`;

    // Kiểm tra xem file này đã tồn tại trong cùng 1 folder chưa (để tạo version mới)
    let existingDoc = await Document.findOne({ 
      name: originalName,
      folder: folder || 'General',
      scope: scope || 'my',
      isDeleted: false 
    });

    if (existingDoc) {
      // Nếu có, cập nhật version
      const newVersionNum = existingDoc.versions.length + 1;
      existingDoc.versions.push({ version: newVersionNum, url: '', data: base64Data });
      existingDoc.url = ''; // Xóa url cũ
      existingDoc.data = base64Data; // Cập nhật data mới nhất
      existingDoc.size = sizeInBytes;
      await existingDoc.save();
      return res.status(200).json({ message: 'New version uploaded!', document: existingDoc });
    }

    // Nếu chưa có, tạo mới
    const newDoc = new Document({
      name: originalName,
      type,
      size: sizeInBytes,
      url: '', 
      data: base64Data, // Lưu Base64
      uploader: req.user.id,
      scope: scope || 'my',
      department: scope === 'department' ? req.user.department : null,
      folder: folder || 'General',
      versions: [{ version: 1, url: '', data: base64Data }]
    });

    await newDoc.save();
    res.status(201).json({ message: 'File uploaded successfully', document: newDoc });
  } catch (error) {
    res.status(500).json({ message: 'Upload failed', error: error.message });
  }
};
// Lấy danh sách file
const getDocuments = async (req, res) => {
  try {
    const { scope, search, sort, trash } = req.query;
    let query = { isDeleted: trash === 'true' };
    
    // Logic Phân quyền
    if (scope === 'my') {
      query.uploader = req.user.id;
      query.scope = 'my';
    } else if (scope === 'shared') {
      query.$or = [
        { scope: 'shared' }, 
        { sharedWith: req.user.id }
      ];
    } else if (scope === 'department') {
      if (req.user.role === 'admin') {
        query.scope = 'department';
      } else {
        query.scope = 'department';
        query.department = req.user.department; // Chỉ thấy của phòng mình
      }
    } else if (scope === 'starred') {
      query.starredBy = req.user.id;
    }

    if (search) {
      query.name = { $regex: search, $options: 'i' };
    }

    // Logic Sắp xếp
    let sortOption = { createdAt: -1 };
    if (sort === 'name_asc') sortOption = { name: 1 };
    if (sort === 'name_desc') sortOption = { name: -1 };
    if (sort === 'oldest') sortOption = { createdAt: 1 };
    if (sort === 'size') sortOption = { size: -1 };

    const docs = await Document.find(query).populate('uploader', 'fullName avatar').sort(sortOption);
    res.status(200).json(docs);
  } catch (error) {
    res.status(500).json({ message: 'Error fetching docs', error: error.message });
  }
};

// Star / Unstar
const toggleStar = async (req, res) => {
  try {
    const doc = await Document.findById(req.params.id);
    if (!doc) return res.status(404).json({ message: 'Not found' });

    const userId = req.user.id;
    if (doc.starredBy.includes(userId)) {
      doc.starredBy = doc.starredBy.filter(id => id.toString() !== userId);
    } else {
      doc.starredBy.push(userId);
    }
    await doc.save();
    res.status(200).json({ message: 'Toggled star', starredBy: doc.starredBy });
  } catch (error) {
    res.status(500).json({ message: 'Error', error: error.message });
  }
};

// Đổi tên file
const renameDocument = async (req, res) => {
  try {
    const { name } = req.body;
    const doc = await Document.findByIdAndUpdate(req.params.id, { name }, { new: true });
    res.status(200).json(doc);
  } catch (error) {
    res.status(500).json({ message: 'Error renaming', error: error.message });
  }
};

// Xóa mềm / Khôi phục
const toggleTrash = async (req, res) => {
  try {
    const doc = await Document.findById(req.params.id);
    if (!doc) return res.status(404).json({ message: 'Not found' });

    doc.isDeleted = !doc.isDeleted;
    await doc.save();
    res.status(200).json({ message: doc.isDeleted ? 'Moved to trash' : 'Restored', doc });
  } catch (error) {
    res.status(500).json({ message: 'Error', error: error.message });
  }
};

// Xóa vĩnh viễn (Chỉ Admin)
const permanentDelete = async (req, res) => {
  try {
    const doc = await Document.findById(req.params.id);
    if (!doc) return res.status(404).json({ message: 'Not found' });
    await Document.findByIdAndDelete(req.params.id);
    res.status(200).json({ message: 'Deleted permanently' });
  } catch (error) {
    res.status(500).json({ message: 'Error', error: error.message });
  }
};
// Chia sẻ file cho User
const shareDocument = async (req, res) => {
  try {
    const { userIds } = req.body; // Mảng ID người dùng được chọn
    const doc = await Document.findByIdAndUpdate(
      req.params.id,
      { $addToSet: { sharedWith: { $each: userIds } } }, // $addToSet giúp tránh bị trùng ID
      { new: true }
    );
    res.status(200).json({ message: 'Shared successfully', doc });
  } catch (error) {
    res.status(500).json({ message: 'Error sharing', error: error.message });
  }
};
module.exports = { uploadDocument, getDocuments, toggleStar, renameDocument, toggleTrash, permanentDelete, shareDocument };