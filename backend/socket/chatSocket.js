const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Conversation = require('../models/Conversation');
const Message = require('../models/Message');
const chatService = require('../services/chatService');
const chatOrderService = require('../services/chatOrderService');
const cryptoService = require('../services/cryptoService');

/**
 * ============================================================
 * CHAT SOCKET
 * ------------------------------------------------------------
 * Xử lý real-time:
 * - Auth bằng JWT (handshake.auth.token)
 * - Online/offline (join room user:${userId}, cập nhật isOnline, socketIds)
 * - Tự tạo conversation mặc định khi login
 * - Join/leave room conversation
 * - Gửi/nhận tin nhắn (message:new)
 * - Trạng thái: Đã nhận (message:delivered), Đã xem (message:read)
 * - Thu hồi tin nhắn (message:revoked)
 * - Typing indicator
 * - Kick/lock user (disconnect)
 * ============================================================
 */

// Map userId -> Set<socketId> (cache in-memory, đồng bộ với User.socketIds trong DB)
const onlineUsers = new Map();

/**
 * Khởi tạo Socket.IO
 * @param {http.Server} server - HTTP server instance
 * @returns {Server} io instance
 */
function initChatSocket(server) {
  const io = new Server(server, {
    cors: {
      origin: process.env.CLIENT_URL || 'http://localhost:5173',
      credentials: true,
    },
    pingTimeout: 60000,
    pingInterval: 25000,
  });

  // ==================== AUTH MIDDLEWARE ====================
  io.use(async (socket, next) => {
  try {
    const token = socket.handshake.auth?.token;

    if (!token) {
      return next(new Error('No token provided'));
    }

    const secret = process.env.JWT_SECRET;

    if (!secret) {
      console.error('[Socket] JWT_SECRET is not configured');
      return next(new Error('Server authentication configuration error'));
    }

    const decoded = jwt.verify(token, secret);

    const userId = decoded.id || decoded.userId || decoded._id;

    if (!userId) {
      return next(new Error('Invalid token payload'));
    }

    const user = await User.findById(userId)
      .select('_id fullName avatar role department status theme');

    if (!user) {
      return next(new Error('User not found'));
    }

    if (user.status === 'locked') {
      return next(new Error('Account is locked'));
    }

    socket.userId = user._id.toString();
    socket.user = user;

    next();

  } catch (err) {
    console.error('[Socket] Auth error:', err.message);

    if (err.name === 'TokenExpiredError') {
      return next(new Error('Token expired'));
    }

    return next(new Error('Authentication failed'));
  }
});

  // ==================== CONNECTION ====================
  io.on('connection', async (socket) => {
    const userId = socket.userId;
    console.log(`[Socket] Connected: ${socket.user.fullName} (${socket.id})`);

    // 1. Join room cá nhân (nhận event riêng: kick, refresh list, ...)
    socket.join(`user:${userId}`);

    // 2. Cập nhật online status
    try {
      await User.findByIdAndUpdate(userId, {
        $set: { isOnline: true, lastActiveAt: new Date() },
        $addToSet: { socketIds: socket.id },
      });

      // Cache in-memory
      if (!onlineUsers.has(userId)) onlineUsers.set(userId, new Set());
      onlineUsers.get(userId).add(socket.id);

      // Broadcast online tới tất cả (kể cả chính mình — để đồng bộ multi-tab)
      io.emit('user:online', {
        userId,
        fullName: socket.user.fullName,
        avatar: socket.user.avatar,
      });

      // Gửi danh sách online hiện tại cho user vừa connect
      const onlineIds = Array.from(onlineUsers.keys());
      socket.emit('users:online-list', onlineIds);
    } catch (err) {
      console.error('[Socket] setOnline error:', err);
    }

    // 3. Tự tạo conversation mặc định (department + admin + member cùng department)
    try {
      const userDoc = await User.findById(userId).populate('department', 'name');
      if (userDoc) {
        await chatOrderService.ensureDefaultConversations(userDoc);
      }
    } catch (err) {
      console.error('[Socket] ensureDefaultConversations error:', err);
    }

    // 4. Join tất cả conversation rooms mà user là member
    try {
      const conversations = await Conversation.find({
        'members.user': userId,
        'members.isArchived': { $ne: true },
      })
        .select('_id')
        .lean();

      conversations.forEach((c) => {
        socket.join(c._id.toString());
      });
      console.log(
        `[Socket] ${socket.user.fullName} joined ${conversations.length} rooms`
      );
    } catch (err) {
      console.error('[Socket] join rooms error:', err);
    }

    // ============================================================
    // EVENTS
    // ============================================================

    // ---------- JOIN / LEAVE CONVERSATION ----------
    socket.on('conversation:join', async ({ conversationId }) => {
      try {
        const conv = await Conversation.findById(conversationId)
          .select('members')
          .lean();
        if (!conv) return;
        const isMember = conv.members.some(
          (m) => (m.user?._id || m.user).toString() === userId
        );
        if (isMember) {
          socket.join(conversationId);
          socket.emit('conversation:joined', { conversationId });
        }
      } catch (err) {
        console.error('[Socket] conversation:join error:', err);
      }
    });

    socket.on('conversation:leave', ({ conversationId }) => {
      socket.leave(conversationId);
    });

    // ---------- TYPING INDICATOR ----------
    socket.on('typing:start', ({ conversationId }) => {
      if (!conversationId) return;
      socket.to(conversationId).emit('typing', {
        conversationId,
        userId,
        fullName: socket.user.fullName,
        isTyping: true,
      });
    });

    socket.on('typing:stop', ({ conversationId }) => {
      if (!conversationId) return;
      socket.to(conversationId).emit('typing', {
        conversationId,
        userId,
        fullName: socket.user.fullName,
        isTyping: false,
      });
    });

    // ---------- SEND MESSAGE ----------
    socket.on('message:send', async (payload, callback) => {
      try {
        const { conversationId, type = 'text', content, linkPreview } = payload;

        if (!content || !content.trim()) {
          return callback?.({ error: 'Content is required' });
        }

        const message = await chatService.sendMessage(conversationId, userId, {
          type,
          content,
          linkPreview,
        });

        // GIẢI MÃ NỘI DUNG TRƯỚC KHI GỬI QUA SOCKET
        let messageToSend = { ...message };
        if (messageToSend.content) {
          messageToSend.content = cryptoService.decryptText(messageToSend.content);
        }

        // Emit tới tất cả member trong conversation (kể cả sender)
        io.to(conversationId).emit('message:new', messageToSend);

        // Refresh list chat của tất cả member
        const conv = await Conversation.findById(conversationId)
          .select('members')
          .lean();
        conv?.members?.forEach((m) => {
          const uid = (m.user?._id || m.user).toString();
          io.to(`user:${uid}`).emit('chat:list:refresh');
        });

        callback?.({ success: true, message: messageToSend });
      } catch (err) {
        console.error('[Socket] message:send error:', err);
        callback?.({ error: err.message });
      }
    });

    // ---------- ĐÃ NHẬN TIN NHẮN (DELIVERED) ----------
    socket.on('message:delivered', ({ conversationId, messageId }) => {
      try {
        socket.to(conversationId).emit('message:delivered', {
          conversationId,
          messageId,
          userId,
        });
      } catch (err) {
        console.error('[Socket] message:delivered error:', err);
      }
    });

    // ---------- ĐÃ XEM TIN NHẮN (READ) ----------
    socket.on('message:read', async ({ conversationId, messageId }) => {
      try {
        const result = await chatService.markAsRead(
          conversationId,
          userId,
          messageId || null
        );

        socket.to(conversationId).emit('message:read', {
          conversationId,
          userId,
          messageId: messageId || null,
          readAt: result.readAt,
        });

        socket.emit('unread:updated', { conversationId, count: 0 });
      } catch (err) {
        console.error('[Socket] message:read error:', err);
      }
    });

    // ---------- CLIENT GỬI YÊU CẦU REFRESH LIST ----------
    socket.on('chat:list:refresh:request', async () => {
      try {
        const list = await chatOrderService.getChatListForUser(userId);
        socket.emit('chat:list:refreshed', list);
      } catch (err) {
        console.error('[Socket] chat:list:refresh:request error:', err);
      }
    });

    // ---------- DISCONNECT ----------
    socket.on('disconnect', async (reason) => {
      console.log(
        `[Socket] Disconnected: ${socket.user.fullName} (${socket.id}) - ${reason}`
      );

      try {
        await User.findByIdAndUpdate(userId, {
          $pull: { socketIds: socket.id },
          $set: { lastActiveAt: new Date() },
        });

        if (onlineUsers.has(userId)) {
          onlineUsers.get(userId).delete(socket.id);
          if (onlineUsers.get(userId).size === 0) {
            onlineUsers.delete(userId);
            await User.findByIdAndUpdate(userId, { $set: { isOnline: false } });

            io.emit('user:offline', {
              userId,
              lastActiveAt: new Date(),
            });
          }
        }
      } catch (err) {
        console.error('[Socket] disconnect error:', err);
      }
    });
  });

  // ==================== HELPER METHODS ====================
  io.kickUser = (userId) => {
    const sockets = onlineUsers.get(userId);
    if (sockets) {
      sockets.forEach((sid) => {
        const s = io.sockets.sockets.get(sid);
        if (s) {
          s.emit('user:locked');
          s.disconnect(true);
        }
      });
    }
  };

  io.getOnlineUsers = () => Array.from(onlineUsers.keys());

  io.refreshChatListForUser = async (userId) => {
    try {
      const list = await chatOrderService.getChatListForUser(userId);
      io.to(`user:${userId}`).emit('chat:list:refreshed', list);
      io.to(`user:${userId}`).emit('chat:list:refresh');
    } catch (err) {
      console.error('[Socket] refreshChatListForUser error:', err);
    }
  };

  io.emitToUser = (userId, event, data) => {
    io.to(`user:${userId}`).emit(event, data);
  };

  return io;
}

module.exports = initChatSocket;