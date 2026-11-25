const multer = require('multer');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');

/**
 * ============================================================
 * UPLOAD SERVICE
 * ------------------------------------------------------------
 * Xử lý upload file cho toàn hệ thống:
 * - Chat (file, ảnh)
 * - Documents (pdf, docx, ...)
 * - Avatar (user, group)
 * - Cover image (user)
 * - Task attachments
 * ============================================================
 */

// ==================== CẤU HÌNH ====================
const UPLOAD_ROOT = path.join(__dirname, '..', 'uploads');

const FOLDERS = {
  chat: 'chat',
  documents: 'documents',
  avatars: 'avatars',
  covers: 'covers',
  tasks: 'tasks',
  temp: 'temp',
};

// Giới hạn dung lượng (bytes)
const LIMITS = {
  chat: 20 * 1024 * 1024, // 20MB cho chat
  documents: 50 * 1024 * 1024, // 50MB cho documents
  avatars: 5 * 1024 * 1024, // 5MB cho avatar
  covers: 10 * 1024 * 1024, // 10MB cho cover
  tasks: 50 * 1024 * 1024, // 50MB cho task
};

// Loại file được phép
const ALLOWED_TYPES = {
  chat: [
    'image/jpeg', 'image/png', 'image/gif', 'image/webp', 'image/svg+xml',
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/vnd.ms-powerpoint',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'text/plain',
    'application/zip',
    'application/x-rar-compressed',
    'application/x-zip-compressed',
  ],
  documents: [
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/vnd.ms-powerpoint',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'text/plain',
    'image/jpeg', 'image/png',
  ],
  avatars: [
    'image/jpeg', 'image/png', 'image/gif', 'image/webp',
  ],
  covers: [
    'image/jpeg', 'image/png', 'image/gif', 'image/webp',
  ],
  tasks: [
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'image/jpeg', 'image/png',
    'application/zip',
  ],
};

// ==================== HELPER ====================

/**
 * Đảm bảo thư mục tồn tại (tạo nếu chưa có)
 */
function ensureFolder(folder) {
  const dir = path.join(UPLOAD_ROOT, folder);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  return dir;
}

/**
 * ⭐ Hàm sửa lỗi font tiếng Việt (Sử dụng TextDecoder để dịch ngược)
 */
function fixFileName(name) {
  if (!name) return name;
  // Nếu tên file có chứa ký tự rác (♦, ♣, ♥, ♠) của lỗi encoding
  if (/[♦♣♥♠]/.test(name)) {
    try {
      const bytes = new Uint8Array(name.split('').map((c) => c.charCodeAt(0)));
      const decoded = new TextDecoder('utf-8').decode(bytes);
      // Nếu giải mã thành công và không còn ký tự lỗi
      if (decoded && !/[♦♣♥♠]/.test(decoded)) {
        return decoded;
      }
    } catch (e) {
      // Bỏ qua lỗi và trả về tên gốc
    }
  }
  return name;
}

/**
 * Tạo tên file unique để tránh trùng
 * Format: <timestamp>_<random>_<originalName>
 */
function generateFileName(originalName) {
  const timestamp = Date.now();
  const random = crypto.randomBytes(6).toString('hex');
  const ext = path.extname(originalName);
  const baseName = path
    .basename(originalName, ext)
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 50); // giới hạn độ dài tên gốc
  return `${timestamp}_${random}_${baseName}${ext}`;
}

/**
 * Lấy loại file từ mime type (dùng cho Message.type)
 */
function getFileCategory(mimeType) {
  if (!mimeType) return 'file';
  if (mimeType.startsWith('image/')) return 'image';
  return 'file';
}

/**
 * Format dung lượng file (cho hiển thị)
 */
function formatFileSize(bytes) {
  if (!bytes || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

/**
 * Xóa file vật lý (khi xóa message/avatar cũ)
 * @param {String} fileUrl - URL tương đối (VD: /uploads/chat/xxx.png)
 */
function deleteFile(fileUrl) {
  if (!fileUrl || !fileUrl.startsWith('/uploads/')) return false;
  try {
    // Chuyển URL -> đường dẫn vật lý
    const relativePath = fileUrl.replace('/uploads/', '');
    const filePath = path.join(UPLOAD_ROOT, relativePath);

    // Bảo vệ path traversal
    if (!filePath.startsWith(UPLOAD_ROOT)) return false;

    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
      return true;
    }
    return false;
  } catch (err) {
    console.error('Delete file error:', err);
    return false;
  }
}

// ==================== MULTER CONFIG ====================

/**
 * Tạo multer instance cho 1 folder cụ thể
 * @param {String} folderType - 'chat' | 'documents' | 'avatars' | 'covers' | 'tasks'
 */
function createUploader(folderType = 'chat') {
  if (!FOLDERS[folderType]) {
    throw new Error(`Invalid folder type: ${folderType}`);
  }

  const storage = multer.diskStorage({
    destination: (req, file, cb) => {
      const dir = ensureFolder(FOLDERS[folderType]);
      cb(null, dir);
    },
    filename: (req, file, cb) => {
      // ⭐ Sửa lỗi encoding tên file tiếng Việt bằng hàm mạnh
      file.originalname = fixFileName(file.originalname);
      cb(null, generateFileName(file.originalname));
    },
  });

  const fileFilter = (req, file, cb) => {
    const allowed = ALLOWED_TYPES[folderType] || [];
    if (allowed.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error(`File type ${file.mimetype} is not allowed for ${folderType}`));
    }
  };

  return multer({
    storage,
    fileFilter,
    limits: {
      fileSize: LIMITS[folderType] || 20 * 1024 * 1024,
      files: 10, // tối đa 10 file / request
    },
  });
}

// ==================== UPLOADER INSTANCES ====================

// Dùng cho chat (1 file hoặc nhiều file)
const chatUploader = createUploader('chat');

// Dùng cho task attachments
const taskUploader = createUploader('tasks');

// Dùng cho documents
const documentUploader = createUploader('documents');

// Dùng cho avatar (user + group)
const avatarUploader = createUploader('avatars');

// Dùng cho cover image (user)
const coverUploader = createUploader('covers');

// ==================== PUBLIC METHODS ====================

/**
 * Chuyển multer file object -> thông tin lưu vào DB
 * @param {Object} file - req.file hoặc phần tử của req.files
 * @param {String} folderType
 * @returns {Object} { url, name, size, mimeType, category }
 */
function buildFileInfo(file, folderType = 'chat') {
  if (!file) return null;

  // URL tương đối để lưu DB (VD: /uploads/chat/123_abc_file.pdf)
  const url = `/uploads/${FOLDERS[folderType]}/${file.filename}`;

  return {
    url,
    name: file.originalname, // Tên đã được fix font ở bước filename
    size: file.size,
    mimeType: file.mimetype,
    category: getFileCategory(file.mimetype),
  };
}

/**
 * Build thông tin cho nhiều file
 */
function buildFilesInfo(files, folderType = 'chat') {
  if (!files || !Array.isArray(files)) return [];
  return files.map((f) => buildFileInfo(f, folderType));
}

/**
 * Upload avatar (user hoặc group) — trả về URL
 * Dùng trong controller sau khi multer đã xử lý xong.
 * @param {Object} file - req.file
 * @returns {String|null} URL tương đối
 */
function buildAvatarUrl(file) {
  if (!file) return null;
  return `/uploads/${FOLDERS.avatars}/${file.filename}`;
}

/**
 * Upload cover image — trả về URL
 * @param {Object} file - req.file
 * @returns {String|null} URL tương đối
 */
function buildCoverUrl(file) {
  if (!file) return null;
  return `/uploads/${FOLDERS.covers}/${file.filename}`;
}

// ==================== EXPORT ====================
module.exports = {
  // Multer instances
  chatUploader,
  taskUploader,
  documentUploader,
  avatarUploader,
  coverUploader,

  // Helper methods
  buildFileInfo,
  buildFilesInfo,
  buildAvatarUrl,
  buildCoverUrl,
  getFileCategory,
  formatFileSize,
  deleteFile,
  ensureFolder,
  fixFileName, // Export thêm để dùng nếu cần

  // Constants (nếu cần)
  UPLOAD_ROOT,
  FOLDERS,
  LIMITS,
  ALLOWED_TYPES,
};