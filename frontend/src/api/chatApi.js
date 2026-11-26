import axiosClient from './axiosClient';

/**
 * Chat API — Frontend
 */
const chatApi = {
  // ==================== CONVERSATIONS ====================
  getConversations: () => axiosClient.get('/chat/conversations'),
  
  // Dùng để mở/tạo chat 1-1
  getOrCreateDirect: (userId) => axiosClient.post(`/chat/direct/${userId}`),
  
  // Alias (Tên thay thế) - Để phòng trường hợp code cũ gọi tên này
  openDirectConversation: (userId) => axiosClient.post(`/chat/direct/${userId}`),
  
  getConversationById: (conversationId) => axiosClient.get(`/chat/conversations/${conversationId}`),
  markAsRead: (conversationId, messageId) => axiosClient.post(`/chat/conversations/${conversationId}/read`, { messageId }),

  // ==================== MESSAGES ====================
  getMessages: (conversationId, params = {}) => axiosClient.get(`/chat/conversations/${conversationId}/messages`, { params }),
  
  // ⭐ Cập nhật thêm tham số replyTo (ID của tin nhắn được trả lời)
  sendMessage: (conversationId, content, replyTo = null) => 
    axiosClient.post(`/chat/conversations/${conversationId}/messages`, { content, replyTo }),
    
  sendFile: (conversationId, file, onUploadProgress) => {
    const formData = new FormData();
    formData.append('file', file);
    return axiosClient.post(`/chat/conversations/${conversationId}/messages/file`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      onUploadProgress,
    });
  },
  sendLink: (conversationId, url) => axiosClient.post(`/chat/conversations/${conversationId}/messages/link`, { url }),
  
  // Sửa lại đường dẫn Delete & Revoke cho khớp với Backend Routes
  deleteMessage: (messageId) => axiosClient.delete(`/chat/messages/${messageId}`),
  revokeMessage: (messageId) => axiosClient.delete(`/chat/messages/${messageId}`), // Khớp với router.delete('/messages/:messageId')
  
  getFirstUnread: (conversationId) => axiosClient.get(`/chat/conversations/${conversationId}/unread-first`),

  // ==================== GHIM TIN NHẮN (MỚI) ====================
  pinMessage: (messageId) => axiosClient.patch(`/chat/messages/${messageId}/pin`),
  unpinMessage: (messageId) => axiosClient.patch(`/chat/messages/${messageId}/unpin`),
  getPinnedMessages: (conversationId) => axiosClient.get(`/chat/conversations/${conversationId}/pinned`),

  // ==================== AI FEATURES (MỚI) ====================
  summarizeUnread: (conversationId) => axiosClient.post(`/chat/conversations/${conversationId}/summarize`),
  smartSearch: (conversationId, query) => axiosClient.get(`/chat/conversations/${conversationId}/smart-search`, { params: { q: query } }),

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
  searchGroups: (keyword) => axiosClient.get(`/chat/groups/search`, { params: { q: keyword } }),
  getAdmins: () => axiosClient.get('/users/admins'),

  // ==================== SETTINGS ====================
  updateTheme: (theme) => axiosClient.put('/auth/theme', { theme }),
  updateProfile: (formData) => axiosClient.put('/auth/profile', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  }),
  changePassword: (data) => axiosClient.put('/auth/password', data),
};

export default chatApi;