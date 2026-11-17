import axiosClient from './axiosClient';

export const documentApi = {
  getAll: (params) => axiosClient.get('/documents', { params }),
  upload: (formData) => axiosClient.post('/documents/upload', formData, {
    headers: { 'Content-Type': 'multipart/form-data' }
  }),
  toggleStar: (id) => axiosClient.put(`/documents/${id}/star`),
  rename: (id, name) => axiosClient.put(`/documents/${id}/rename`, { name }),
  toggleTrash: (id) => axiosClient.put(`/documents/${id}/trash`),
  deletePermanent: (id) => axiosClient.delete(`/documents/${id}`),
    shareDocument: (id, userIds) => axiosClient.put(`/documents/${id}/share`, { userIds }),
};