import axios from 'axios';

const axiosClient = axios.create({
  baseURL: 'http://localhost:5000/api',
  headers: { 'Content-Type': 'application/json' },
});

// ==================== REQUEST INTERCEPTOR ====================
// Gắn access token vào mọi request
axiosClient.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// ==================== RESPONSE INTERCEPTOR ====================
// Cờ đánh dấu đang refresh để tránh gọi refresh nhiều lần song song
let isRefreshing = false;
// Hàng đợi các request đang chờ refresh xong
let failedQueue = [];

const processQueue = (error, token = null) => {
  failedQueue.forEach((prom) => {
    if (error) {
      prom.reject(error);
    } else {
      prom.resolve(token);
    }
  });
  failedQueue = [];
};

axiosClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    const requestUrl = originalRequest?.url?.split('?')[0];

    // Không xử lý refresh cho chính request login/refresh
    const isAuthRequest =
      requestUrl?.endsWith('/auth/login') ||
      requestUrl?.endsWith('/auth/refresh');

    // Nếu không phải lỗi 401 hoặc là request auth → trả lỗi luôn
    if (
      !error.response ||
      error.response.status !== 401 ||
      isAuthRequest ||
      originalRequest._retry
    ) {
      // Với 401/403 không phải auth → đá về login (giữ hành vi cũ)
      if (
        error.response &&
        (error.response.status === 401 || error.response.status === 403) &&
        !isAuthRequest
      ) {
        localStorage.removeItem('token');
        localStorage.removeItem('refreshToken');
        localStorage.removeItem('user');
        window.location.href = '/login';
      }
      return Promise.reject(error);
    }

    // ==================== XỬ LÝ REFRESH TOKEN ====================
    const refreshToken = localStorage.getItem('refreshToken');

    // Không có refresh token → đá về login
    if (!refreshToken) {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      window.location.href = '/login';
      return Promise.reject(error);
    }

    // Đánh dấu request này đã thử refresh 1 lần
    originalRequest._retry = true;

    // Nếu đang refresh → đưa request vào hàng đợi chờ
    if (isRefreshing) {
      return new Promise((resolve, reject) => {
        failedQueue.push({ resolve, reject });
      })
        .then((newToken) => {
          originalRequest.headers.Authorization = `Bearer ${newToken}`;
          return axiosClient(originalRequest);
        })
        .catch((err) => Promise.reject(err));
    }

    isRefreshing = true;

    try {
      // Gọi API refresh (dùng axios gốc để tránh interceptor đệ quy)
      const response = await axios.post(
        'http://localhost:5000/api/auth/refresh',
        { refreshToken }
      );

      const newAccessToken = response.data.accessToken;
      const newRefreshToken = response.data.refreshToken || refreshToken;

      // Lưu token mới
      localStorage.setItem('token', newAccessToken);
      localStorage.setItem('refreshToken', newRefreshToken);

      // Cập nhật header mặc định cho các request sau
      axiosClient.defaults.headers.common.Authorization = `Bearer ${newAccessToken}`;

      // Gửi token mới cho các request đang chờ
      processQueue(null, newAccessToken);

      // Gửi lại request gốc với token mới
      originalRequest.headers.Authorization = `Bearer ${newAccessToken}`;
      return axiosClient(originalRequest);
    } catch (refreshError) {
      // Refresh thất bại → xóa hết và về login
      processQueue(refreshError, null);
      localStorage.removeItem('token');
      localStorage.removeItem('refreshToken');
      localStorage.removeItem('user');
      window.location.href = '/login';
      return Promise.reject(refreshError);
    } finally {
      isRefreshing = false;
    }
  }
);

export default axiosClient;