import { createContext, useContext, useEffect, useRef, useState, useCallback } from 'react';
import { io } from 'socket.io-client';
import { useAuth } from './AuthContext';

const SocketContext = createContext(null);

// URL backend (khớp với axiosClient)
const SOCKET_URL = 'http://localhost:5000';

export const SocketProvider = ({ children }) => {
  const { user, token, loading } = useAuth();

  const socketRef = useRef(null);
  const [isConnected, setIsConnected] = useState(false);
  // Set các userId đang online (Lưu dạng String)
  const [onlineUsers, setOnlineUsers] = useState(new Set());

  // Lấy userId ra để làm dependency, tránh việc re-render khi object `user` thay đổi
  const userId = user?._id || user?.id;

  // ==================== KHỞI TẠO / HỦY SOCKET ====================
  useEffect(() => {
    // Lấy token mới nhất từ localStorage
    const currentToken = token || localStorage.getItem('token');

    // Chưa login → không kết nối
    if (!userId || !currentToken) {
      if (socketRef.current) {
        socketRef.current.disconnect();
        socketRef.current = null;
        setIsConnected(false);
        setOnlineUsers(new Set());
      }
      return;
    }

    // Tạo kết nối mới
    const socket = io(SOCKET_URL, {
      auth: { token: currentToken },
      transports: ['polling', 'websocket'], // Chỉ dùng websocket để tránh lỗi fallback
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
    });

    socketRef.current = socket;

    // ==================== SỰ KIỆN KẾT NỐI ====================
    socket.on('connect', () => {
      console.log('✅ Socket connected:', socket.id);
      setIsConnected(true);
    });

    socket.on('disconnect', (reason) => {
      console.log('❌ Socket disconnected:', reason);
      setIsConnected(false);
    });

    socket.on('connect_error', (err) => {
      console.error('⚠️ Socket connect error:', err.message);
      // Nếu lỗi xác thực, lấy token mới nhất từ localStorage
      if (err.message === 'Authentication failed' || err.message === 'Token expired') {
        const newToken = localStorage.getItem('token');
        if (newToken) {
          socket.auth = { token: newToken };
        }
      }
    });

    // ==================== ONLINE / OFFLINE ====================
    socket.on('user:online', ({ userId: onlineId }) => {
      if (!onlineId) return;
      const idStr = String(onlineId);
      setOnlineUsers((prev) => {
        const next = new Set(prev);
        next.add(idStr);
        return next;
      });
    });

    socket.on('user:offline', ({ userId: offlineId }) => {
      if (!offlineId) return;
      const idStr = String(offlineId);
      setOnlineUsers((prev) => {
        const next = new Set(prev);
        next.delete(idStr);
        return next;
      });
    });

    // Server gửi danh sách online ban đầu khi vừa connect
    socket.on('users:online-list', (userIds) => {
      if (!Array.isArray(userIds)) return;
      const stringIds = userIds.map((id) => String(id));
      setOnlineUsers(new Set(stringIds));
    });

    // ==================== CLEANUP ====================
    return () => {
      socket.off('connect');
      socket.off('disconnect');
      socket.off('connect_error');
      socket.off('user:online');
      socket.off('user:offline');
      socket.off('users:online-list');
      socket.disconnect();
      socketRef.current = null;
      setIsConnected(false);
    };
  }, [userId, token]); // <-- Chỉ phụ thuộc vào userId và token

  // ==================== CẬP NHẬT TOKEN KHI REFRESH ====================
  
// ==================== KHỞI TẠO TỪ LOCALSTORAGE ====================
useEffect(() => {
  let mounted = true;

  const initializeAuth = async () => {
    try {
      const storedToken = localStorage.getItem('token');
      const storedUser = localStorage.getItem('user');

      if (!storedToken || !storedUser) {
        if (mounted) {
          setUser(null);
          setToken(null);
        }
        return;
      }

      const res = await axiosClient.get('/auth/me');

      const freshUser = res?.data?.user || res?.data;
      const newToken = localStorage.getItem('token') || storedToken;

      if (mounted) {
        if (freshUser) {
          setUser(freshUser);
          localStorage.setItem('user', JSON.stringify(freshUser));
        }

        setToken(newToken);
      }
    } catch (error) {
      console.error('Auth initialization failed:', error);

      localStorage.removeItem('token');
      localStorage.removeItem('refreshToken');
      localStorage.removeItem('user');

      if (mounted) {
        setUser(null);
        setToken(null);
      }
    } finally {
      if (mounted) {
        setLoading(false);
      }
    }
  };

  initializeAuth();

  return () => {
    mounted = false;
  };
}, []);


  // ==================== HELPER METHODS ====================
  const emit = useCallback((event, data, callback) => {
    if (socketRef.current && socketRef.current.connected) {
      socketRef.current.emit(event, data, callback);
    } else {
      console.warn('⚠️ Socket chưa kết nối, không thể emit:', event);
    }
  }, []);

  const on = useCallback((event, handler) => {
    if (socketRef.current) {
      socketRef.current.on(event, handler);
    }
  }, []);

  const off = useCallback((event, handler) => {
    if (socketRef.current) {
      socketRef.current.off(event, handler);
    }
  }, []);

  const isUserOnline = useCallback(
    (checkId) => {
      if (!checkId) return false;
      const idStr = String(checkId);
      const myId = String(user?._id || user?.id);
      
      if (myId === idStr) return isConnected;
      return onlineUsers.has(idStr);
    },
    [onlineUsers, user, isConnected]
  );

  const forceReconnect = useCallback(() => {
    if (socketRef.current) {
      const newToken = localStorage.getItem('token');
      if (newToken) {
        socketRef.current.auth = { token: newToken };
      }
      socketRef.current.disconnect().connect();
    }
  }, []);

  const value = {
    socket: socketRef.current,
    isConnected,
    onlineUsers,
    isUserOnline,
    forceReconnect,
    emit,
    on,
    off,
  };

  return <SocketContext.Provider value={value}>{children}</SocketContext.Provider>;
};

// ==================== CUSTOM HOOK ====================
export const useSocket = () => {
  const context = useContext(SocketContext);
  if (!context) {
    throw new Error('useSocket phải được dùng bên trong SocketProvider');
  }
  return context;
};

export default SocketContext;