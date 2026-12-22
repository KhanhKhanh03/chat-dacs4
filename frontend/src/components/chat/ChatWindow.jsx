import { useState, useRef, useEffect, useMemo, useLayoutEffect } from 'react';
import {
  Search, Info, Paperclip, Send, Smile, Users, X, Loader2, ArrowUp,
  ChevronUp, ChevronDown, Sparkles, Pin, Reply, BrainCircuit
} from 'lucide-react';
import { Input, Spin, message as antdMessage, Tooltip, Modal } from 'antd';
import EmojiPicker from 'emoji-picker-react';
import MessageBubble from './MessageBubble';
import DateSeparator from './DateSeparator';
import { getDateKey, getDateLabel, isSameDay, isWithinMinutes } from '../../utils/dateLabel';
import { useChat } from '../../contexts/ChatContext';
import { useSocket } from '../../contexts/SocketContext';
import { useAuth } from '../../contexts/AuthContext';
import chatApi from '../../api/chatApi';

// HÀM LẤY URL ẢNH QUA API GIẢI MÃ
const getUserImageUrl = (userId) => {
  if (!userId) return null;
  return `http://localhost:5000/api/users/${userId}/image/avatar`;
};

export default function ChatWindow({
  conversation,
  chatPartner,
  onOpenProfile,
  onToggleRightPanel,
  isRightPanelOpen,
}) {
  const { user: currentUser } = useAuth();
  const { socket, isConnected, isUserOnline } = useSocket();
  const {
    messages,
    loadingMessages,
    sendMessage,
    sendFile,
    loadMoreMessages,
    markConversationRead,
  } = useChat();

  // ==================== LOCAL STATE ====================
  const [inputText, setInputText] = useState('');
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [searchMessageText, setSearchMessageText] = useState('');
  const [matchIndices, setMatchIndices] = useState([]);
  const [currentMatchIndex, setCurrentMatchIndex] = useState(0);

  const [pendingFile, setPendingFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [typingUsers, setTypingUsers] = useState([]);
  const [showJumpToUnread, setShowJumpToUnread] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [showEmoji, setShowEmoji] = useState(false);

  const [replyingTo, setReplyingTo] = useState(null);

  const [pinnedMessages, setPinnedMessages] = useState([]);
  const [showPinnedModal, setShowPinnedModal] = useState(false);

  const [isSummarizing, setIsSummarizing] = useState(false);
  const [summaryModalOpen, setSummaryModalOpen] = useState(false);
  const [summaryText, setSummaryText] = useState('');
  const [aiSearchAnswer, setAiSearchAnswer] = useState(null);
  const [isAiSearching, setIsAiSearching] = useState(false);

  const messagesEndRef = useRef(null);
  const messagesContainerRef = useRef(null);
  const fileInputRef = useRef(null);
  const firstUnreadRef = useRef(null);
  const typingTimeoutRef = useRef(null);
  const emojiPickerRef = useRef(null);
  const prevMessageCount = useRef(0);
  const readTriggeredRef = useRef(null);

  const convId = conversation?._id;

  // ==================== ĐÁNH DẤU ĐÃ ĐỌC NGAY KHI MỞ CONVERSATION ====================
  useEffect(() => {
    if (convId) {
      markConversationRead(convId);
    }
  }, [convId, markConversationRead]);

  // Đóng bảng Emoji khi click ra ngoài
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (emojiPickerRef.current && !emojiPickerRef.current.contains(event.target)) {
        setShowEmoji(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // ==================== MESSAGES ====================
  const currentMessages = useMemo(() => {
    if (!convId) return [];
    return messages[convId] || [];
  }, [convId, messages]);

  // ⭐ Mảng hiển thị: chèn DateSeparator khi đổi ngày + tính cờ gộp cụm (đầu/cuối)
  const displayItems = useMemo(() => {
    const items = [];
    let prevMsg = null;
    let prevDateKey = null;

    currentMessages.forEach((msg, index) => {
      const dateKey = getDateKey(msg.createdAt);

      // 1. Chèn date separator khi sang ngày mới
      if (dateKey && dateKey !== prevDateKey) {
        items.push({
          kind: 'separator',
          key: `sep-${dateKey}`,
          label: getDateLabel(msg.createdAt),
        });
        prevDateKey = dateKey;
      }

      // 2. Tính gộp cụm: cùng người gửi + cùng ngày + < 5 phút
      //    Tin hệ thống / đã thu hồi luôn tách riêng (đầu & cuối cụm)
      const senderId = msg.senderId?._id || msg.senderId || msg.sender?._id;
      const prevSenderId = prevMsg
        ? (prevMsg.senderId?._id || prevMsg.senderId || prevMsg.sender?._id)
        : null;

      const isSystemOrRevoked = msg.deleted || msg.type === 'system';
      const prevIsSystemOrRevoked = prevMsg
        ? (prevMsg.deleted || prevMsg.type === 'system')
        : false;

      const isFirstInGroup =
        isSystemOrRevoked ||
        prevIsSystemOrRevoked ||
        !prevMsg ||
        String(prevSenderId) !== String(senderId) ||
        !isSameDay(prevMsg.createdAt, msg.createdAt) ||
        !isWithinMinutes(prevMsg.createdAt, msg.createdAt, 5);

      items.push({
        kind: 'message',
        message: msg,
        index,
        isFirstInGroup,
        isLastInGroup: true, // tạm gán, sẽ tính lại ở bước 3
      });

      prevMsg = msg;
    });

    // 3. Đánh dấu isLastInGroup: tin là cuối cụm nếu item kế tiếp
    //    không phải message, hoặc là đầu cụm mới
    for (let i = 0; i < items.length; i++) {
      if (items[i].kind !== 'message') continue;
      const next = items[i + 1];
      const nextIsMessage = next && next.kind === 'message';
      items[i].isLastInGroup = !nextIsMessage || next.isFirstInGroup;
    }

    return items;
  }, [currentMessages]);

  // ==================== SOCKET: JOIN ROOM, TYPING, PIN & DELIVERED/READ ====================
  useEffect(() => {
    if (!socket || !isConnected || !convId) return;

    socket.emit('conversation:join', { conversationId: convId });

    const handleTyping = ({ conversationId, userId, isTyping, fullName }) => {
      if (conversationId !== convId || userId === currentUser?._id) return;

      setTypingUsers((prev) => {
        if (isTyping) {
          if (prev.some((u) => u.userId === userId)) return prev;
          return [...prev, { userId, fullName }];
        }
        return prev.filter((u) => u.userId !== userId);
      });
    };

    const handleNewMessage = (message) => {
      const senderId = message.senderId?._id || message.senderId || message.sender?._id;
      if (String(senderId) !== String(currentUser?._id)) {
        socket.emit('message:delivered', {
          conversationId: convId,
          messageId: message._id
        });
      }
    };

    const handleMessagePinned = ({ conversationId }) => {
      if (conversationId !== convId) return;
      chatApi.getPinnedMessages(convId).then(res => setPinnedMessages(res.data || []));
    };

    socket.on('typing', handleTyping);
    socket.on('message:new', handleNewMessage);
    socket.on('message:pinned', handleMessagePinned);

    return () => {
      socket.emit('conversation:leave', { conversationId: convId });
      socket.off('typing', handleTyping);
      socket.off('message:new', handleNewMessage);
      socket.off('message:pinned', handleMessagePinned);
    };
  }, [socket, isConnected, convId, currentUser]);

  // Fetch danh sách tin nhắn ghim khi mở conversation
  useEffect(() => {
    if (!convId) return;
    chatApi.getPinnedMessages(convId)
      .then(res => setPinnedMessages(res.data || []))
      .catch(err => console.error('Lỗi lấy tin nhắn ghim', err));
  }, [convId]);

  // ==================== TÌM KIẾM CƠ BẢN ====================
  useEffect(() => {
    if (!isSearchOpen || !searchMessageText.trim()) {
      setMatchIndices([]);
      setCurrentMatchIndex(0);
      return;
    }
    const lowerKeyword = searchMessageText.toLowerCase();
    const indices = [];
    currentMessages.forEach((msg, index) => {
      if (msg.content && msg.content.toLowerCase().includes(lowerKeyword) && !msg.deleted) {
        indices.push(index);
      }
    });
    setMatchIndices(indices);
    if (indices.length > 0) setCurrentMatchIndex(indices.length - 1);
    else setCurrentMatchIndex(0);
  }, [searchMessageText, currentMessages, isSearchOpen]);

  useEffect(() => {
    if (isSearchOpen && matchIndices.length > 0 && !aiSearchAnswer) {
      const msgIndex = matchIndices[currentMatchIndex];
      const element = document.getElementById(`msg-${currentMessages[msgIndex]?._id}`);
      if (element) element.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [currentMatchIndex, matchIndices, isSearchOpen, currentMessages, aiSearchAnswer]);

  // ==================== TIN NHẮN CHƯA ĐỌC ====================
  const firstUnreadMessage = useMemo(() => {
    if (!convId || !currentUser) return null;
    const msgs = messages[convId] || [];
    const member = conversation?.members?.find((m) => {
      const id = m.user?._id || m.user || m._id;
      return id === currentUser._id;
    });
    const lastReadAt = member?.lastReadAt ? new Date(member.lastReadAt).getTime() : 0;
    if (!lastReadAt) return null;
    return msgs.find((m) => {
      const senderId = m.senderId?._id || m.senderId || m.sender?._id;
      return senderId !== currentUser._id && new Date(m.createdAt).getTime() > lastReadAt;
    }) || null;
  }, [convId, messages, conversation, currentUser]);

  // ==================== ĐÁNH DẤU ĐỌC KHI TIN ĐẦU TIÊN THỰC SỰ HIỂN THỊ ====================
  useEffect(() => {
    if (
      !convId ||
      !firstUnreadMessage ||
      !firstUnreadRef.current ||
      !messagesContainerRef.current ||
      loadingMessages ||
      isSearchOpen
    ) {
      return;
    }

    const unreadMessageId = String(firstUnreadMessage._id);
    if (readTriggeredRef.current === unreadMessageId) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry?.isIntersecting || entry.intersectionRatio < 0.5) return;

        readTriggeredRef.current = unreadMessageId;
        observer.disconnect();

        markConversationRead(convId);
        setShowJumpToUnread(false);
      },
      {
        root: messagesContainerRef.current,
        threshold: [0, 0.5, 1]
      }
    );

    observer.observe(firstUnreadRef.current);
    return () => observer.disconnect();
  }, [
    convId,
    firstUnreadMessage?._id,
    loadingMessages,
    isSearchOpen,
    markConversationRead
  ]);

  // ==================== SCROLL EFFECTS ====================
  useLayoutEffect(() => {
    if (!loadingMessages) {
      setTimeout(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'auto' });
      }, 50);
    }
  }, [convId, loadingMessages]);

  useEffect(() => {
    if (loadingMessages || isSearchOpen) return;
    const container = messagesContainerRef.current;
    if (!container) return;

    const isNearBottom = container.scrollHeight - container.scrollTop - container.clientHeight < 250;

    if (currentMessages.length > prevMessageCount.current) {
      const lastMsg = currentMessages[currentMessages.length - 1];
      const isMine = (lastMsg?.senderId?._id || lastMsg?.senderId) === currentUser?._id;

      if (isNearBottom || isMine) {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
      }
    }
    prevMessageCount.current = currentMessages.length;
  }, [currentMessages.length, loadingMessages, isSearchOpen, currentUser?._id]);

  useEffect(() => {
    setShowJumpToUnread(!!firstUnreadMessage);
  }, [firstUnreadMessage]);

  useEffect(() => {
    setIsSearchOpen(false);
    setSearchMessageText('');
    setInputText('');
    setPendingFile(null);
    setTypingUsers([]);
    setShowEmoji(false);
    setReplyingTo(null);
    setAiSearchAnswer(null);
    prevMessageCount.current = 0;
    readTriggeredRef.current = null;
  }, [convId]);

  // ==================== HANDLERS ====================
  const onEmojiClick = (emojiObject) => {
    setInputText((prev) => prev + emojiObject.emoji);
    setShowEmoji(false);
  };

  const handleSend = async () => {
    if (!convId) return;
    if (pendingFile) {
      setUploading(true);
      try {
        await sendFile(convId, pendingFile);
        setPendingFile(null);
      } catch (err) {
        antdMessage.error('Gửi file thất bại');
      } finally {
        setUploading(false);
      }
      return;
    }
    if (!inputText.trim()) return;

    const text = inputText.trim();
    const currentReplyId = replyingTo?._id;

    setInputText('');
    setShowEmoji(false);
    setReplyingTo(null);

    try {
      await sendMessage(convId, text, currentReplyId);
      if (isSearchOpen) setIsSearchOpen(false);
      setTimeout(() => messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 100);
    } catch (err) {
      antdMessage.error('Gửi tin nhắn thất bại');
      setInputText(text);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleInputChange = (e) => {
    setInputText(e.target.value);
    if (socket && isConnected && convId) {
      socket.emit('typing:start', { conversationId: convId });
      clearTimeout(typingTimeoutRef.current);
      typingTimeoutRef.current = setTimeout(() => {
        socket.emit('typing:stop', { conversationId: convId });
      }, 1500);
    }
  };

  const handleFileSelect = (e) => {
    const file = e.target.files?.[0];
    if (file) setPendingFile(file);
    e.target.value = '';
  };

  const handleScroll = async (e) => {
    const { scrollTop } = e.target;
    if (scrollTop <= 0 && convId && !loadingMore) {
      setLoadingMore(true);
      try {
        await loadMoreMessages(convId);
      } finally {
        setLoadingMore(false);
      }
    }
  };

  const jumpToFirstUnread = () => {
    if (firstUnreadRef.current) {
      firstUnreadRef.current.scrollIntoView({
        behavior: 'smooth',
        block: 'center'
      });
    }
  };

  const handleNextMatch = () => {
    if (matchIndices.length === 0) return;
    setCurrentMatchIndex((prev) => (prev + 1) % matchIndices.length);
  };

  const handlePrevMatch = () => {
    if (matchIndices.length === 0) return;
    setCurrentMatchIndex((prev) => (prev - 1 + matchIndices.length) % matchIndices.length);
  };

  const getImageUrl = (url) => {
    if (!url || url === 'none') return null;
    return url.startsWith('data:') || url.startsWith('http') ? url : `http://localhost:5000${url}`;
  };

  // ==================== AI HANDLERS ====================
  const handleSummarize = async () => {
    setIsSummarizing(true);
    try {
      const res = await chatApi.summarizeUnread(convId);
      setSummaryText(res.data.summary);
      setSummaryModalOpen(true);
    } catch (err) {
      antdMessage.error('Không thể tóm tắt lúc này!');
    } finally {
      setIsSummarizing(false);
    }
  };

  const handleAiSearch = async () => {
    if (!searchMessageText.trim()) return antdMessage.warning('Vui lòng nhập câu hỏi!');
    setIsAiSearching(true);
    setAiSearchAnswer(null);
    setMatchIndices([]);
    try {
      const res = await chatApi.smartSearch(convId, searchMessageText);
      setAiSearchAnswer(res.data.answer);
    } catch (err) {
      antdMessage.error('AI không thể trả lời lúc này!');
    } finally {
      setIsAiSearching(false);
    }
  };

  // ==================== RENDER ====================
  if (!conversation) return <div className="flex-1 flex bg-brand-gray"></div>;

  const partnerId = chatPartner?._id ? String(chatPartner._id) : null;
  const partnerOnline = chatPartner?.isGroup ? true : partnerId ? isUserOnline(partnerId) : false;
  const displayName = chatPartner?.name || chatPartner?.fullName || 'Người dùng';

  const headerAvatarUrl = chatPartner?.isGroup
    ? (chatPartner.avatar && chatPartner.avatar !== 'none' ? getImageUrl(chatPartner.avatar) : null)
    : getUserImageUrl(chatPartner?._id);

  return (
    <div className="flex-1 flex flex-col min-w-0 bg-brand-gray relative">
      {/* ================= HEADER ================= */}
      <div className="bg-white border-b border-gray-200 flex flex-col flex-shrink-0 shadow-sm z-10">
        <div className="h-16 flex items-center justify-between px-6">
          <div className="flex items-center gap-3">
            <div
              className={`relative ${!chatPartner?.isGroup ? 'cursor-pointer' : ''}`}
              onClick={() => !chatPartner?.isGroup && onOpenProfile?.(chatPartner)}
            >
              {headerAvatarUrl ? (
                <img
                  src={headerAvatarUrl}
                  alt={displayName}
                  onError={(e) => { e.target.style.display = 'none'; e.target.nextSibling.style.display = 'flex'; }}
                  className="w-10 h-10 rounded-full object-cover border-2 border-black bg-white"
                />
              ) : null}

              <div className={`w-10 h-10 rounded-full bg-brand-mint text-black flex items-center justify-center font-bold border-2 border-black text-lg ${headerAvatarUrl ? 'hidden' : 'flex'}`}>
                {chatPartner?.isGroup ? <Users className="w-5 h-5" /> : displayName.charAt(0).toUpperCase()}
              </div>

              {!chatPartner?.isGroup && (
                <span className={`absolute bottom-0 right-0 w-3 h-3 rounded-full border-2 border-white ${partnerOnline ? 'bg-green-500' : 'bg-gray-400'}`} />
              )}
            </div>

            <div>
              <h3 className="font-bold text-black text-base flex items-center gap-2 leading-relaxed">
                {displayName}
                {chatPartner?.isGroup && (
                  <span className="text-[10px] bg-brand-gray border border-gray-300 px-2 py-0.5 rounded-md font-semibold text-gray-600">
                    {chatPartner.typeLabel}
                  </span>
                )}
              </h3>
              <p className="text-xs text-gray-500 font-medium mt-0.5">
                {typingUsers.length > 0 ? (
                  <span className="text-green-600 italic">{typingUsers.map((u) => u.fullName).join(', ')} đang nhập...</span>
                ) : chatPartner?.isGroup ? (
                  `${chatPartner.members?.length || 0} thành viên`
                ) : partnerOnline ? (
                  'Đang online'
                ) : (
                  'Offline'
                )}
              </p>
            </div>
          </div>

          <div className="flex gap-2 text-gray-500 items-center">
            <Tooltip title="AI Tóm tắt tin chưa đọc">
              <button onClick={handleSummarize} disabled={isSummarizing} className="p-2 text-purple-500 hover:bg-purple-100 rounded-full transition">
                {isSummarizing ? <Loader2 className="animate-spin w-5 h-5" /> : <Sparkles className="w-5 h-5" />}
              </button>
            </Tooltip>

            <Tooltip title="Tìm tin nhắn / Hỏi AI">
              <button
                onClick={() => {
                  setIsSearchOpen(!isSearchOpen);
                  setSearchMessageText('');
                  setAiSearchAnswer(null);
                }}
                className={`p-2 rounded-full transition ${isSearchOpen ? 'bg-black text-brand-mint' : 'hover:bg-brand-gray hover:text-black'}`}
              >
                <Search className="w-5 h-5" />
              </button>
            </Tooltip>

            <Tooltip title="Thông tin">
              <button onClick={onToggleRightPanel} className={`p-2 rounded-full transition-colors ${isRightPanelOpen ? 'text-brand-mint' : 'text-gray-500 hover:bg-brand-gray'}`}>
                <Info className="w-5 h-5" />
              </button>
            </Tooltip>
          </div>
        </div>

        {/* THANH GHIM TIN NHẮN */}
        {pinnedMessages.length > 0 && (
          <div
            className="bg-yellow-50 border-t border-yellow-200 px-6 py-2 flex items-center justify-between cursor-pointer hover:bg-yellow-100 transition"
            onClick={() => setShowPinnedModal(true)}
          >
            <div className="flex items-center gap-2 text-yellow-800 text-sm font-semibold">
              <Pin className="w-4 h-4" />
              {pinnedMessages.length} tin nhắn đã ghim
            </div>
            <span className="text-xs text-yellow-600 underline">Xem tất cả</span>
          </div>
        )}

        {/* THANH TÌM KIẾM & AI SEARCH */}
        {isSearchOpen && (
          <div className="px-6 py-3 bg-gray-50 border-t border-gray-200 flex flex-col gap-2">
            <div className="flex items-center gap-3">
              <Input
                autoFocus
                placeholder="Tìm tin nhắn hoặc hỏi AI..."
                value={searchMessageText}
                onChange={(e) => {
                  setSearchMessageText(e.target.value);
                  if (aiSearchAnswer) setAiSearchAnswer(null);
                }}
                prefix={<Search className="w-4 h-4 text-gray-400" />}
                allowClear
                className="flex-1 rounded-lg border-gray-300"
              />

              <button
                onClick={handleAiSearch}
                disabled={isAiSearching}
                className="bg-purple-600 text-white px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 hover:bg-purple-700 transition disabled:opacity-50 shrink-0"
              >
                {isAiSearching ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <BrainCircuit className="w-3.5 h-3.5" />}
                Hỏi AI
              </button>

              {searchMessageText.trim() !== '' && !aiSearchAnswer && (
                <div className="flex items-center gap-2 border-l border-gray-300 pl-3 shrink-0">
                  <span className="text-xs font-semibold text-gray-500 whitespace-nowrap">
                    {matchIndices.length > 0 ? `${currentMatchIndex + 1}/${matchIndices.length}` : '0/0'}
                  </span>
                  <div className="flex bg-white border border-gray-300 rounded-lg overflow-hidden">
                    <button onClick={handlePrevMatch} disabled={matchIndices.length === 0} className="p-1 hover:bg-gray-100 disabled:opacity-50 border-r border-gray-300">
                      <ChevronUp className="w-4 h-4" />
                    </button>
                    <button onClick={handleNextMatch} disabled={matchIndices.length === 0} className="p-1 hover:bg-gray-100 disabled:opacity-50">
                      <ChevronDown className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}
            </div>

            {aiSearchAnswer && (
              <div className="bg-purple-50 border border-purple-200 rounded-lg p-3 text-sm text-gray-800 animate-in fade-in slide-in-from-top-2">
                <p className="font-bold text-purple-700 flex items-center gap-1.5 mb-1">
                  <Sparkles className="w-4 h-4" /> AI trả lời:
                </p>
                <div className="whitespace-pre-wrap">{aiSearchAnswer}</div>
                <button onClick={() => setAiSearchAnswer(null)} className="text-xs text-purple-500 hover:underline mt-2 font-bold">Xóa kết quả</button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* ================= MESSAGE LIST ================= */}
      <div ref={messagesContainerRef} onScroll={handleScroll} className="flex-1 overflow-y-auto p-6 space-y-2 custom-scrollbar relative">
        {loadingMore && (
          <div className="flex justify-center py-2"><Loader2 className="w-5 h-5 animate-spin text-gray-400" /></div>
        )}

        {loadingMessages ? (
          <div className="flex justify-center py-8 h-full items-center"><Spin /></div>
        ) : currentMessages.length > 0 ? (
          displayItems.map((item) => {
            // ===== DATE SEPARATOR =====
            if (item.kind === 'separator') {
              return <DateSeparator key={item.key} label={item.label} />;
            }

            // ===== MESSAGE =====
            const { message: msg, index, isFirstInGroup, isLastInGroup } = item;
            const isFirstUnread = firstUnreadMessage && msg._id === firstUnreadMessage._id;
            const isMatch =
              searchMessageText.trim() &&
              msg.content?.toLowerCase().includes(searchMessageText.toLowerCase()) &&
              !msg.deleted;
            const isCurrentMatch =
              matchIndices.length > 0 && matchIndices[currentMatchIndex] === index;

            return (
              <div key={msg._id} id={`msg-${msg._id}`} ref={isFirstUnread ? firstUnreadRef : null}>
                {isFirstUnread && !isSearchOpen && (
                  <div className="flex items-center gap-3 my-4">
                    <div className="flex-1 h-px bg-black/20" />
                    <span className="text-[11px] bg-black text-white font-bold px-3 py-1 rounded-full shadow-sm">Tin nhắn chưa đọc</span>
                    <div className="flex-1 h-px bg-black/20" />
                  </div>
                )}

                <MessageBubble
                  message={msg}
                  isMine={(msg.senderId?._id || msg.senderId || msg.sender?._id) === currentUser?._id}
                  showAvatar={chatPartner?.isGroup}
                  isFirstInGroup={isFirstInGroup}
                  isLastInGroup={isLastInGroup}
                  isHighlighted={isCurrentMatch}
                  isSearchMatch={!!isMatch}
                  onReply={() => setReplyingTo(msg)}
                  onPinUpdate={() => chatApi.getPinnedMessages(convId).then(res => setPinnedMessages(res.data || []))}
                />
              </div>
            );
          })
        ) : (
          <div className="flex flex-col items-center justify-center h-full text-gray-400">
            <Search className="w-10 h-10 mb-2 opacity-50" />
            <p>Chưa có tin nhắn. Hãy bắt đầu cuộc trò chuyện!</p>
          </div>
        )}
        <div ref={messagesEndRef} className="h-1" />
      </div>

      {/* Nút "Jump to unread" */}
      {showJumpToUnread && !isSearchOpen && (
        <button
          onClick={jumpToFirstUnread}
          className="absolute bottom-24 right-6 bg-black text-brand-mint px-4 py-2 rounded-full shadow-lg flex items-center gap-2 text-xs font-bold hover:bg-gray-800 transition z-20 animate-bounce"
        >
          <ArrowUp className="w-4 h-4" /> Tin chưa đọc
        </button>
      )}

      {/* ================= INPUT ================= */}
      <div className="p-4 bg-white border-t border-gray-200 flex-shrink-0 relative">

        {replyingTo && (
          <div className="mb-2 flex items-center gap-2 bg-blue-50 border-l-4 border-blue-500 px-3 py-2 rounded-r-lg shadow-sm">
            <div className="flex-1 min-w-0">
              <p className="text-xs font-bold text-blue-700 flex items-center gap-1">
                <Reply className="w-3 h-3" />
                Trả lời {((replyingTo.senderId?._id || replyingTo.senderId) === currentUser?._id) ? 'chính mình' : (replyingTo.senderId?.fullName || chatPartner?.name || 'Ai đó')}
              </p>
              <p className="text-xs text-gray-600 truncate">
                {replyingTo.type === 'file' ? '📎 File đính kèm' :
                 replyingTo.type === 'image' ? '🖼️ Hình ảnh' :
                 replyingTo.content || 'Tin nhắn'}
              </p>
            </div>
            <button onClick={() => setReplyingTo(null)} className="text-gray-500 hover:text-red-500 transition">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {pendingFile && (
          <div className="mb-2 flex items-center gap-2 bg-brand-gray px-3 py-2 rounded-lg text-sm">
            <Paperclip className="w-4 h-4" />
            <span className="flex-1 truncate">{pendingFile.name}</span>
            <button onClick={() => setPendingFile(null)} className="text-gray-500 hover:text-red-500"><X className="w-4 h-4" /></button>
          </div>
        )}

        <div className="flex items-center gap-2 bg-brand-gray border-2 border-gray-200 rounded-2xl px-3 py-2 focus-within:border-black transition-all shadow-sm relative">
          <button onClick={() => fileInputRef.current?.click()} className="text-gray-500 hover:text-black transition" disabled={uploading}><Paperclip className="w-5 h-5" /></button>
          <input ref={fileInputRef} type="file" onChange={handleFileSelect} className="hidden" />

          <input
            type="text" value={inputText} onChange={handleInputChange} onKeyDown={handleKeyDown}
            placeholder={replyingTo ? `Trả lời ${replyingTo.senderId?.fullName || 'tin nhắn'}...` : "Nhập tin nhắn..."}
            className="flex-1 bg-transparent outline-none text-sm text-black placeholder-gray-500 font-medium" disabled={uploading}
          />

          <div className="relative flex items-center" ref={emojiPickerRef}>
            <button
              onClick={() => setShowEmoji(!showEmoji)}
              className={`transition ${showEmoji ? 'text-yellow-500' : 'text-gray-500 hover:text-black'}`}
            >
              <Smile className="w-5 h-5" />
            </button>
            {showEmoji && (
              <div className="absolute bottom-12 right-0 z-50 shadow-2xl rounded-lg overflow-hidden border border-gray-200">
                <EmojiPicker
                  onEmojiClick={onEmojiClick}
                  searchDisabled={true}
                  skinTonesDisabled={true}
                  height={350}
                  width={300}
                />
              </div>
            )}
          </div>

          <button onClick={handleSend} disabled={uploading || (!inputText.trim() && !pendingFile)} className="bg-brand-mint text-white p-2.5 rounded-xl hover:bg-green-400 transition shadow-md disabled:opacity-50">
            {uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4 ml-0.5" />}
          </button>
        </div>
      </div>

      {/* ================= MODAL: AI TÓM TẮT ================= */}
      <Modal
        title={<span className="flex items-center gap-2 text-purple-600"><Sparkles className="w-5 h-5" /> AI Tóm tắt tin nhắn chưa đọc</span>}
        open={summaryModalOpen}
        onCancel={() => setSummaryModalOpen(false)}
        footer={<button onClick={() => setSummaryModalOpen(false)} className="px-4 py-2 bg-black text-white rounded-lg font-bold hover:bg-gray-800">Đóng</button>}
      >
        <div className="bg-purple-50 p-4 rounded-xl text-sm text-gray-800 whitespace-pre-wrap mt-2 border border-purple-100 max-h-[60vh] overflow-y-auto custom-scrollbar">
          {summaryText}
        </div>
      </Modal>

      {/* ================= MODAL: DANH SÁCH TIN GHIM ================= */}
      <Modal
        title={<span className="flex items-center gap-2 text-yellow-600"><Pin className="w-5 h-5" /> Danh sách tin nhắn đã ghim</span>}
        open={showPinnedModal}
        onCancel={() => setShowPinnedModal(false)}
        footer={null}
      >
        <div className="max-h-96 overflow-y-auto custom-scrollbar space-y-3 mt-4">
          {pinnedMessages.map((msg) => (
            <div key={msg._id} className="flex gap-3 bg-yellow-50/50 p-3 rounded-lg border border-yellow-100">
              <div className="w-8 h-8 rounded-full bg-gray-200 shrink-0 overflow-hidden">
                {msg.senderId?.avatar ? <img src={getImageUrl(msg.senderId.avatar)} className="w-full h-full object-cover" /> : <div className="w-full h-full flex items-center justify-center text-xs font-bold text-gray-500">{msg.senderId?.fullName?.charAt(0)}</div>}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-bold text-gray-700">{msg.senderId?.fullName || 'Ai đó'}</p>
                <p className="text-sm text-gray-800 mt-0.5 whitespace-pre-wrap">{msg.content || '[File/Ảnh]'}</p>
              </div>
            </div>
          ))}
        </div>
      </Modal>

    </div>
  );
}