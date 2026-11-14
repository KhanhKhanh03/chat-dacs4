import axiosClient from './axiosClient';

export const authApi = {
  login: (employeeId, password) => {
    return axiosClient.post('/auth/login', { employeeId, password });
  },
};