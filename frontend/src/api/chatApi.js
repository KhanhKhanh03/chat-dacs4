import axiosClient from './axiosClient';

/**
 * Chat API — Frontend
 */
const chatApi = {
  // ==================== CONVERSATIONS ====================
  getConversations: () => axiosClient.get('/chat/conversations'),
  getOrCreateDirect: (userId) => axiosClient.post(`/chat/direct/${userId}`),
  getConversationById: (conversationId) => axiosClient.get(`/chat/conversations/${conversationId}`),
  markAsRead: (conversationId, messageId) => axiosClient.post(`/chat/conversations/${conversationId}/read`, { messageId }),

  // ==================== MESSAGES ====================
  getMessages: (conversationId, params = {}) => axiosClient.get(`/chat/conversations/${conversationId}/messages`, { params }),
  sendMessage: (conversationId, content) => axiosClient.post(`/chat/conversations/${conversationId}/messages`, { content }),
  sendFile: (conversationId, file, onUploadProgress) => {
    const formData = new FormData();
    formData.append('file', file);
    return axiosClient.post(`/chat/conversations/${conversationId}/messages/file`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      onUploadProgress,
    });
  },
  sendLink: (conversationId, url) => axiosClient.post(`/chat/conversations/${conversationId}/messages/link`, { url }),
  deleteMessage: (conversationId, messageId) => axiosClient.delete(`/chat/conversations/${conversationId}/messages/${messageId}`),
  revokeMessage: (messageId) => axiosClient.delete(`/chat/messages/${messageId}/revoke`),
  getFirstUnread: (conversationId) => axiosClient.get(`/chat/conversations/${conversationId}/unread-first`),

  // ==================== SEARCH & MEDIA ====================
  searchMessages: (conversationId, keyword) => axiosClient.get(`/chat/conversations/${conversationId}/search`, { params: { q: keyword } }),
  getFiles: (conversationId) => axiosClient.get(`/chat/conversations/${conversationId}/files`),
  getImages: (conversationId) => axiosClient.get(`/chat/conversations/${conversationId}/images`),
  getLinks: (conversationId) => axiosClient.get(`/chat/conversations/${conversationId}/links`),

  // ==================== UNREAD ====================
  getUnreadCount: () => axiosClient.get('/chat/unread'),

  // ==================== GROUPS ====================
  createGroup: (data) => axiosClient.post('/chat/groups', data),
  updateGroup: (groupId, data) => axiosClient.put(`/chat/groups/${groupId}/info`, data),
  updateGroupAvatar: (groupId, file) => {
    const formData = new FormData();
    formData.append('avatar', file);
    return axiosClient.put(`/chat/groups/${groupId}/avatar`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },
  transferManager: (groupId, newManagerId) => axiosClient.put(`/chat/groups/${groupId}/manager`, { newManagerId }),
  kickMember: (groupId, memberId) => axiosClient.delete(`/chat/groups/${groupId}/members/${memberId}`),
  addMembers: (groupId, memberIds) => axiosClient.post(`/chat/groups/${groupId}/members`, { memberIds }),
  leaveGroup: (groupId) => axiosClient.post(`/chat/groups/${groupId}/leave`),
  getGroupMembers: (groupId) => axiosClient.get(`/chat/groups/${groupId}/members`),

  // ==================== USERS & DEPARTMENTS ====================
  searchUsers: (keyword) => axiosClient.get('/users/search', { params: { q: keyword } }),
  getUserProfile: (userId) => axiosClient.get(`/users/${userId}/profile`),
  searchDepartments: (keyword) => axiosClient.get('/departments', { params: { q: keyword } }),
  searchGroups: (keyword) => axiosClient.get('/chat/groups/search', { params: { q: keyword } }),
  
  // BỔ SUNG: Lấy danh sách Admin để chat
  getAdmins: () => axiosClient.get('/users/admins'),

  // ==================== SETTINGS ====================
  updateTheme: (theme) => axiosClient.put('/auth/theme', { theme }),
  updateProfile: (formData) => axiosClient.put('/auth/profile', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  }),
  changePassword: (data) => axiosClient.put('/auth/password', data),
};

export default chatApi;