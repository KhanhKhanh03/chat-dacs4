import axiosClient from './axiosClient';

export const eventApi = {
  getAll: (month, year) => axiosClient.get(`/events?month=${month}&year=${year}`),
  create: (data) => axiosClient.post('/events', data),
  update: (id, data) => axiosClient.put(`/events/${id}`, data),
  delete: (id) => axiosClient.delete(`/events/${id}`),
};