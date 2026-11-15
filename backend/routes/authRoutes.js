const express = require('express');
const router = express.Router();
const { login, getMe } = require('../controllers/authController');
const jwt = require('jsonwebtoken');

// Middleware xác thực token
const verifyToken = (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (authHeader) {
    const token = authHeader.split(' ')[1];
    jwt.verify(token, process.env.JWT_SECRET || 'koqo_secret_key_sieu_bao_mat', (err, user) => {
      if (err) return res.status(403).json({ message: 'Token không hợp lệ hoặc đã hết hạn!' });
      req.user = user;
      next();
    });
  } else {
    res.status(401).json({ message: 'Bạn chưa đăng nhập!' });
  }
};

router.post('/login', login);
router.get('/me', verifyToken, getMe);

module.exports = { router, verifyToken };