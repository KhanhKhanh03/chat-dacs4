
const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Conversation = require('../models/Conversation');
const chatService = require('../services/chatService');
const chatOrderService = require('../services/chatOrderService');
const cryptoService = require('../services/cryptoService');

// Map userId -> Set<socketId>
const onlineUsers = new Map();

/**
 * Khởi tạo Socket.IO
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

    console.log(
      `[Socket] Connected: ${socket.user.fullName} (${socket.id})`
    );

    // 1. Join room cá nhân
    socket.join(`user:${userId}`);

    // 2. Cập nhật online status
    try {
      await User.findByIdAndUpdate(userId, {
        $set: {
          isOnline: true,
          lastActiveAt: new Date(),
        },
        $addToSet: {
          socketIds: socket.id,
        },
      });

      if (!onlineUsers.has(userId)) {
        onlineUsers.set(userId, new Set());
      }

      onlineUsers.get(userId).add(socket.id);

      io.emit('user:online', {
        userId,
        fullName: socket.user.fullName,
        avatar: socket.user.avatar,
      });

      const onlineIds = Array.from(onlineUsers.keys());
      socket.emit('users:online-list', onlineIds);
    } catch (err) {
      console.error('[Socket] setOnline error:', err);
    }

    // 3. Tự tạo conversation mặc định
    try {
      const userDoc = await User.findById(userId)
        .populate('department', 'name');

      if (userDoc) {
        await chatOrderService.ensureDefaultConversations(userDoc);
      }
    } catch (err) {
      console.error(
        '[Socket] ensureDefaultConversations error:',
        err
      );
    }

    // 4. Join tất cả conversation rooms
    try {
      const conversations = await Conversation.find({
        'members.user': userId,
        'members.isArchived': { $ne: true },
      })
        .select('_id')
        .lean();

      conversations.forEach((conversation) => {
        socket.join(conversation._id.toString());
      });

      console.log(
        `[Socket] ${socket.user.fullName} joined ${conversations.length} rooms`
      );
    } catch (err) {
      console.error('[Socket] join rooms error:', err);
    }

    // ========================================================
    // EVENTS
    // ========================================================

    // ---------- JOIN CONVERSATION ----------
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

    // ---------- LEAVE CONVERSATION ----------
    socket.on('conversation:leave', ({ conversationId }) => {
      if (conversationId) {
        socket.leave(conversationId);
      }
    });

    // ---------- TYPING INDICATOR ----------
    socket.on('typing:start', ({ conversationId }) => {
  if (!conversationId) return;
  
  // Đảm bảo socket đã join room
  socket.join(conversationId);
  
  // Gửi cho người khác
  socket.to(conversationId).emit('typing', {
    conversationId,
    userId: socket.userId,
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
        const {
          conversationId,
          type = 'text',
          content,
          linkPreview,
        } = payload;

        if (!conversationId) {
          return callback?.({
            error: 'Conversation ID is required',
          });
        }

        if (!content || !content.trim()) {
          return callback?.({
            error: 'Content is required',
          });
        }

        const message = await chatService.sendMessage(
          conversationId,
          userId,
          {
            type,
            content,
            linkPreview,
          }
        );

        // Giải mã nội dung trước khi gửi qua Socket
        let messageToSend = { ...message };

        if (messageToSend.content) {
          messageToSend.content =
            cryptoService.decryptText(messageToSend.content);
        }

        // Chỉ phát tin nhắn mới trong conversation room.
        // KHÔNG refresh toàn bộ danh sách chat sau mỗi tin nhắn.
        io.to(conversationId).emit(
          'message:new',
          messageToSend
        );

        callback?.({
          success: true,
          message: messageToSend,
        });
      } catch (err) {
        console.error('[Socket] message:send error:', err);

        callback?.({
          error: err.message,
        });
      }
    });

    // ---------- MESSAGE DELIVERED ----------
    socket.on(
      'message:delivered',
      ({ conversationId, messageId }) => {
        try {
          if (!conversationId || !messageId) return;

          socket.to(conversationId).emit(
            'message:delivered',
            {
              conversationId,
              messageId,
              userId,
            }
          );
        } catch (err) {
          console.error(
            '[Socket] message:delivered error:',
            err
          );
        }
      }
    );

    // ---------- MESSAGE READ ----------
    socket.on(
      'message:read',
      async ({ conversationId, messageId }) => {
        try {
          if (!conversationId) return;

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

          socket.emit('unread:updated', {
            conversationId,
            count: 0,
          });
        } catch (err) {
          console.error('[Socket] message:read error:', err);
        }
      }
    );

    // ---------- CLIENT REQUEST REFRESH LIST ----------
    socket.on('chat:list:refresh:request', async () => {
      try {
        const list =
          await chatOrderService.getChatListForUser(userId);

        socket.emit('chat:list:refreshed', list);
      } catch (err) {
        console.error(
          '[Socket] chat:list:refresh:request error:',
          err
        );
      }
    });

    // ---------- DISCONNECT ----------
    socket.on('disconnect', async (reason) => {
      console.log(
        `[Socket] Disconnected: ${socket.user.fullName} (${socket.id}) - ${reason}`
      );

      try {
        await User.findByIdAndUpdate(userId, {
          $pull: {
            socketIds: socket.id,
          },
          $set: {
            lastActiveAt: new Date(),
          },
        });

        if (onlineUsers.has(userId)) {
          onlineUsers.get(userId).delete(socket.id);

          if (onlineUsers.get(userId).size === 0) {
            onlineUsers.delete(userId);

            await User.findByIdAndUpdate(userId, {
              $set: { isOnline: false },
            });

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

  // Kick user
  io.kickUser = (userId) => {
    const sockets = onlineUsers.get(userId);

    if (sockets) {
      sockets.forEach((sid) => {
        const socket = io.sockets.sockets.get(sid);

        if (socket) {
          socket.emit('user:locked');
          socket.disconnect(true);
        }
      });
    }
  };

  // Get online users
  io.getOnlineUsers = () => Array.from(onlineUsers.keys());

  // Refresh chat list khi thực sự cần
  io.refreshChatListForUser = async (userId) => {
    try {
      const list =
        await chatOrderService.getChatListForUser(userId);

      io.to(`user:${userId}`).emit(
        'chat:list:refreshed',
        list
      );
    } catch (err) {
      console.error(
        '[Socket] refreshChatListForUser error:',
        err
      );
    }
  };

  // Emit event tới một user
  io.emitToUser = (userId, event, data) => {
    io.to(`user:${userId}`).emit(event, data);
  };

  return io;
}

module.exports = initChatSocket;
