import axiosClient from './axiosClient';

export const announcementApi = {
  getAll: () => axiosClient.get('/announcements'),
  create: (data) => {
    const formData = new FormData();
    formData.append('title', data.title);
    formData.append('summary', data.summary);
    formData.append('content', data.content);
    formData.append('type', data.type);
    formData.append('department', data.department);
    formData.append('pinned', data.pinned);

    // ⭐ Chỉ append attachments NẾU có (tránh lỗi undefined.forEach)
    if (Array.isArray(data.attachments) && data.attachments.length > 0) {
      data.attachments.forEach(file => formData.append('attachments', file));
    }

    return axiosClient.post('/announcements', formData, {
      headers: { 'Content-Type': 'multipart/form-data' }
    });
  },
  markAsRead: (id) => axiosClient.put(`/announcements/${id}/read`),
  delete: (id) => axiosClient.delete(`/announcements/${id}`),
  getReceipts: (id) => axiosClient.get(`/announcements/${id}/receipts`)
};