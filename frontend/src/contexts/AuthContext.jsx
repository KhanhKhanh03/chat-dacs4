import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import axiosClient from '../api/axiosClient';

const AuthContext = createContext(null);

// Hàm lấy dữ liệu ban đầu từ localStorage (chạy đồng bộ)
const getInitialAuth = () => {
  try {
    const storedToken = localStorage.getItem('token');
    const storedUser = localStorage.getItem('user');
    if (storedToken && storedUser) {
      return { token: storedToken, user: JSON.parse(storedUser) };
    }
  } catch (error) {
    console.error('Lỗi đọc dữ liệu từ localStorage:', error);
  }
  return { token: null, user: null };
};

export const AuthProvider = ({ children }) => {
  // Lấy dữ liệu ngay lập tức để tránh bị null lúc mới load
  const initialAuth = getInitialAuth();
  
  const [user, setUser] = useState(initialAuth.user);
  const [token, setToken] = useState(initialAuth.token);
  const [loading, setLoading] = useState(true);

  // ==================== KHỞI TẠO TỪ LOCALSTORAGE ====================
  useEffect(() => {
    const storedToken = localStorage.getItem('token');
    const storedUser = localStorage.getItem('user');

    if (storedToken && storedUser) {
      // Verify phiên với server
      (async () => {
        try {
          const res = await axiosClient.get('/auth/me');
          const freshUser = res?.data?.user || res?.data;
          if (freshUser) {
            setUser(freshUser);
            localStorage.setItem('user', JSON.stringify(freshUser));
          }
          // Token có thể đã được refresh tự động bởi axiosClient
          const newToken = localStorage.getItem('token');
          if (newToken) setToken(newToken);
        } catch (err) {
          // Token hỏng hoặc refresh fail → xóa sạch
          localStorage.removeItem('token');
          localStorage.removeItem('refreshToken');
          localStorage.removeItem('user');
          setUser(null);
          setToken(null);
        }
      })();
    }
    
    setLoading(false);
  }, []);

  // ==================== LOGIN ====================
  const login = useCallback((userData, accessToken, refreshToken = null) => {
    setUser(userData);
    setToken(accessToken);
    localStorage.setItem('token', accessToken);
    localStorage.setItem('user', JSON.stringify(userData));
    if (refreshToken) {
      localStorage.setItem('refreshToken', refreshToken);
    }
  }, []);

  // ==================== LOGOUT ====================
  const logout = useCallback(async () => {
    try {
      await axiosClient.post('/auth/logout').catch(() => {});
    } finally {
      setUser(null);
      setToken(null);
      localStorage.removeItem('token');
      localStorage.removeItem('refreshToken');
      localStorage.removeItem('user');
    }
  }, []);

  // ==================== UPDATE USER ====================
  const updateUser = useCallback((newUserData) => {
    setUser((prev) => {
      const updated =
        typeof newUserData === 'function'
          ? newUserData(prev)
          : { ...prev, ...newUserData };
      localStorage.setItem('user', JSON.stringify(updated));
      return updated;
    });
  }, []);

  // ==================== REFRESH USER ====================
  const refreshUser = useCallback(async () => {
    try {
      const res = await axiosClient.get('/auth/me');
      const freshUser = res?.data?.user || res?.data;
      if (freshUser) {
        setUser(freshUser);
        localStorage.setItem('user', JSON.stringify(freshUser));
      }
      return freshUser;
    } catch {
      return null;
    }
  }, []);

  // ==================== DERIVED STATE ====================
  const isAuthenticated = !!token && !!user;
  const isAdmin = user?.role === 'admin';
  const isManager = user?.role === 'manager';

  // ==================== VALUE ====================
  const value = {
    user,
    token,
    loading,
    isAuthenticated,
    isAdmin,
    isManager,
    login,
    logout,
    updateUser,
    refreshUser,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

// ==================== CUSTOM HOOK ====================
export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth phải được sử dụng bên trong AuthProvider');
  }
  return context;
};

export default AuthContext;