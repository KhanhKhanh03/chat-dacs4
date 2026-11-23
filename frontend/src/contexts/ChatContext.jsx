import {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  useRef,
} from 'react';
import chatApi from '../api/chatApi';
import { useAuth } from './AuthContext';
import { useSocket } from './SocketContext';

const ChatContext = createContext(null);

export const ChatProvider = ({ children }) => {
  const { user } = useAuth();
  const { socket, isConnected } = useSocket();

  const [conversations, setConversations] = useState([]);
  const [activeConversation, setActiveConversation] = useState(null);
  const [messages, setMessages] = useState({});
  const [unreadCounts, setUnreadCounts] = useState({});
  const [totalUnread, setTotalUnread] = useState(0);
  
  const [loadingConversations, setLoadingConversations] = useState(false);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [error, setError] = useState(null);

  // Ref giữ activeConversation mới nhất
  const activeConvRef = useRef(null);
  useEffect(() => {
    activeConvRef.current = activeConversation;
  }, [activeConversation]);

  // ==================== FETCH CONVERSATIONS ====================
  const fetchConversations = useCallback(async () => {
    if (!user) return;
    setLoadingConversations(true);
    setError(null);
    try {
      const res = await chatApi.getConversations();
      const list = res.data.conversations || res.data || [];
      setConversations(list);

      const counts = {};
      let total = 0;
      list.forEach((conv) => {
        const count = conv.unreadCount || 0;
        if (count > 0) {
          counts[conv._id] = count;
          total += count;
        }
      });
      setUnreadCounts(counts);
      setTotalUnread(total);
    } catch (err) {
      console.error('❌ Lỗi fetch conversations:', err);
      setError(err.response?.data?.message || 'Không thể tải danh sách chat');
    } finally {
      setLoadingConversations(false);
    }
  }, [user]);

  useEffect(() => {
    if (user) {
      fetchConversations();
    } else {
      setConversations([]);
      setActiveConversation(null);
      setMessages({});
      setUnreadCounts({});
      setTotalUnread(0);
    }
  }, [user, fetchConversations]);

  // ==================== MỞ CONVERSATION ====================
  const openConversation = useCallback(
    async (conversation) => {
      if (!conversation) return;
      const convId = conversation._id || conversation;

      setActiveConversation(conversation);
      activeConvRef.current = conversation;

      if (socket && isConnected) {
        socket.emit('conversation:join', { conversationId: convId });
      }

      if (!messages[convId] || messages[convId].length === 0) {
        setLoadingMessages(true);
        try {
          const res = await chatApi.getMessages(convId, { limit: 30 });
          const msgs = res.data.messages || res.data || [];
          setMessages((prev) => ({ ...prev, [convId]: msgs }));
        } catch (err) {
          console.error('❌ Lỗi fetch messages:', err);
          setError(err.response?.data?.message || 'Không thể tải tin nhắn');
        } finally {
          setLoadingMessages(false);
        }
      }

      try {
        await chatApi.markAsRead(convId);
        
        setUnreadCounts((prev) => {
          const next = { ...prev };
          const removed = next[convId] || 0;
          delete next[convId];
          setTotalUnread((t) => Math.max(0, t - removed));
          return next;
        });

        const now = new Date();
        setConversations((prev) =>
          prev.map((c) => {
            if (c._id === convId) {
              const updatedMembers = c.members?.map((m) => {
                const id = m.user?._id || m.user || m._id;
                if (id === user?._id) return { ...m, lastReadAt: now };
                return m;
              });
              return { ...c, unreadCount: 0, members: updatedMembers || c.members };
            }
            return c;
          })
        );
      } catch (err) {
        console.error('❌ Lỗi markAsRead:', err);
      }
    },
    [socket, isConnected, messages, user]
  );

  const closeConversation = useCallback(() => {
    if (activeConvRef.current && socket && isConnected) {
      socket.emit('conversation:leave', { conversationId: activeConvRef.current._id });
    }
    setActiveConversation(null);
    activeConvRef.current = null;
  }, [socket, isConnected]);

  // ==================== HELPER: THÊM TIN NHẮN MỚI ====================
  const appendMessage = useCallback((conversationId, message, isActive) => {
    // 1. Cập nhật danh sách tin nhắn
    setMessages((prev) => {
      const list = prev[conversationId] || [];
      if (list.some((m) => m._id === message._id)) return prev;
      return { ...prev, [conversationId]: [...list, message] };
    });

    // 2. Cập nhật Conversation (đưa lên đầu, đổi lastMessage)
    setConversations((prev) => {
      const idx = prev.findIndex((c) => c._id === conversationId);
      if (idx === -1) {
        fetchConversations();
        return prev;
      }
      const updated = {
        ...prev[idx],
        lastMessage: message,
        lastMessageAt: message.createdAt,
        unreadCount: isActive ? 0 : (prev[idx].unreadCount || 0) + 1,
      };
      const next = [...prev];
      next.splice(idx, 1);
      next.unshift(updated);
      return next;
    });

    // 3. Tăng số tin nhắn chưa đọc (Badge) nếu không phải conversation đang mở
    if (!isActive) {
      setUnreadCounts((prev) => ({ ...prev, [conversationId]: (prev[conversationId] || 0) + 1 }));
      setTotalUnread((t) => t + 1);
    }
  }, [fetchConversations]);

  // ==================== GỬI TIN NHẮN ====================
  const sendMessage = useCallback(
    async (conversationId, content) => {
      if (!content?.trim()) return;
      try {
        const res = await chatApi.sendMessage(conversationId, content.trim());
        const newMessage = res.data.message || res.data;
        appendMessage(conversationId, newMessage, true);
        return newMessage;
      } catch (err) {
        console.error('❌ Lỗi gửi tin nhắn:', err);
        throw err;
      }
    },
    [appendMessage]
  );

  const sendFile = useCallback(
    async (conversationId, file, onProgress) => {
      try {
        const res = await chatApi.sendFile(conversationId, file, onProgress);
        const newMessage = res.data.message || res.data;
        appendMessage(conversationId, newMessage, true);
        return newMessage;
      } catch (err) {
        console.error('❌ Lỗi gửi file:', err);
        throw err;
      }
    },
    [appendMessage]
  );

  // ==================== SOCKET LISTENERS ====================
  useEffect(() => {
    if (!socket || !isConnected) return;

    const handleNewMessage = (message) => {
      const convId = message.conversationId || message.conversation;
      if (!convId) return;

      const currentActive = activeConvRef.current;
      const isActive = currentActive && currentActive._id === convId;

      appendMessage(convId, message, isActive);

      if (isActive) {
        chatApi.markAsRead(convId).catch(() => {});
      }
    };

    // Lắng nghe khi đối phương ĐÃ NHẬN (Delivered)
    const handleMessageDelivered = ({ conversationId, messageId, userId }) => {
      setMessages((prev) => {
        const list = prev[conversationId];
        if (!list) return prev;
        return {
          ...prev,
          [conversationId]: list.map((m) =>
            m._id === messageId
              ? {
                  ...m,
                  deliveredTo: [
                    ...(m.deliveredTo || []),
                    { user: userId, deliveredAt: new Date() },
                  ],
                }
              : m
          ),
        };
      });
    };

    // Lắng nghe khi đối phương ĐÃ XEM (Read)
    const handleMessageRead = ({ conversationId, userId, messageId }) => {
      setMessages((prev) => {
        const list = prev[conversationId];
        if (!list) return prev;
        return {
          ...prev,
          [conversationId]: list.map((m) =>
            m._id === messageId
              ? {
                  ...m,
                  readBy: [
                    ...(m.readBy || []),
                    { user: userId, readAt: new Date() },
                  ],
                }
              : m
          ),
        };
      });
    };

    const handleMessageRevoked = ({ messageId, conversationId }) => {
      setMessages((prev) => {
        const list = prev[conversationId];
        if (!list) return prev;
        return {
          ...prev,
          [conversationId]: list.map((m) =>
            m._id === messageId
              ? { ...m, deleted: true, content: 'Tin nhắn đã bị thu hồi', type: 'system' }
              : m
          ),
        };
      });
      setConversations((prev) =>
        prev.map((c) => {
          if (c._id === conversationId && c.lastMessage?._id === messageId) {
            return {
              ...c,
              lastMessage: { ...c.lastMessage, deleted: true, content: 'Tin nhắn đã bị thu hồi', type: 'system' }
            };
          }
          return c;
        })
      );
    };

    const handleChatListRefresh = () => fetchConversations();

    socket.on('message:new', handleNewMessage);
    socket.on('message:delivered', handleMessageDelivered);
    socket.on('message:read', handleMessageRead);
    socket.on('message:revoked', handleMessageRevoked);
    socket.on('chat:list:refresh', handleChatListRefresh);

    return () => {
      socket.off('message:new', handleNewMessage);
      socket.off('message:delivered', handleMessageDelivered);
      socket.off('message:read', handleMessageRead);
      socket.off('message:revoked', handleMessageRevoked);
      socket.off('chat:list:refresh', handleChatListRefresh);
    };
  }, [socket, isConnected, appendMessage, fetchConversations]);

  const loadMoreMessages = useCallback(
    async (conversationId) => {
      const current = messages[conversationId];
      if (!current || current.length === 0) return 0;
      
      const oldest = current[0];
      try {
        const res = await chatApi.getMessages(conversationId, {
          before: oldest._id,
          limit: 30,
        });
        const older = res.data.messages || res.data || [];
        
        if (older.length > 0) {
          setMessages((prev) => ({
            ...prev,
            [conversationId]: [...older, ...prev[conversationId]],
          }));
        }
        return older.length;
      } catch (err) {
        console.error('❌ Lỗi load more messages:', err);
        return 0;
      }
    },
    [messages]
  );

  const createGroup = useCallback(
    async (data) => {
      const res = await chatApi.createGroup(data);
      const newConv = res.data.conversation || res.data;
      setConversations((prev) => [newConv, ...prev]);
      return newConv;
    },
    []
  );

  const updateConversationLocal = useCallback((conversationId, patch) => {
    setConversations((prev) =>
      prev.map((c) => (c._id === conversationId ? { ...c, ...patch } : c))
    );
    setActiveConversation((prev) =>
      prev && prev._id === conversationId ? { ...prev, ...patch } : prev
    );
  }, []);

  const removeConversationLocal = useCallback((conversationId) => {
    setConversations((prev) => prev.filter((c) => c._id !== conversationId));
    setMessages((prev) => {
      const next = { ...prev };
      delete next[conversationId];
      return next;
    });
    setActiveConversation((prev) =>
      prev && prev._id === conversationId ? null : prev
    );
  }, []);

  const value = {
    conversations,
    activeConversation,
    messages,
    unreadCounts,
    totalUnread,
    loadingConversations,
    loadingMessages,
    error,

    fetchConversations,
    openConversation,
    closeConversation,
    sendMessage,
    sendFile,
    loadMoreMessages,
    createGroup,
    updateConversationLocal,
    removeConversationLocal,
    setActiveConversation,
  };

  return <ChatContext.Provider value={value}>{children}</ChatContext.Provider>;
};

export const useChat = () => {
  const context = useContext(ChatContext);
  if (!context) {
    throw new Error('useChat phải được dùng bên trong ChatProvider');
  }
  return context;
};

export default ChatContext;