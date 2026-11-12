import axios from 'axios';

const axiosClient = axios.create({
  baseURL: 'http://localhost:5000/api', 
  headers: { 'Content-Type': 'application/json' },
});

axiosClient.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

axiosClient.interceptors.response.use(
  (response) => response,
  (error) => {
    const requestUrl = error.config?.url?.split('?')[0];
    const isLoginRequest = requestUrl?.endsWith('/auth/login');

    if (
      error.response &&
      (error.response.status === 401 || error.response.status === 403) &&
      !isLoginRequest
    ) {
      // Token hết hạn hoặc sai -> Xóa token và đá về Login
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

export default axiosClient;