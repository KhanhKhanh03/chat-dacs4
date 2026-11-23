// backend/middlewares/auth.js
const jwt = require('jsonwebtoken');
const User = require('../models/User');

const JWT_SECRET = process.env.JWT_SECRET || 'koqo_secret_key_sieu_bao_mat';

/**
 * Middleware xác thực JWT
 * - Đọc token từ header Authorization: Bearer <token>
 * - Verify token
 * - Gán req.user = user object (có _id, id, role, ...)
 */
const authenticate = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ message: 'No token provided' });
    }

    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, JWT_SECRET);

    // Lấy user từ DB (đảm bảo user còn tồn tại + không bị khóa)
    const user = await User.findById(decoded.id || decoded.userId).select('-password');
    if (!user) {
      return res.status(401).json({ message: 'User not found' });
    }
    if (user.status === 'locked') {
      return res.status(403).json({ message: 'Account is locked' });
    }

    // Gán cả _id và id để tương thích code cũ
    req.user = user;
    req.user.id = user._id;

    next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return res.status(401).json({ message: 'Token expired' });
    }
    return res.status(401).json({ message: 'Invalid token' });
  }
};

/**
 * Middleware phân quyền admin
 * Phải dùng SAU authenticate
 */
const requireAdmin = (req, res, next) => {
  if (!req.user || req.user.role !== 'admin') {
    return res.status(403).json({ message: 'Admin access required' });
  }
  next();
};

/**
 * Middleware phân quyền manager hoặc admin
 */
const requireManager = (req, res, next) => {
  if (!req.user || !['admin', 'manager'].includes(req.user.role)) {
    return res.status(403).json({ message: 'Manager access required' });
  }
  next();
};

module.exports = {
  authenticate,
  requireAdmin,
  requireManager,
};