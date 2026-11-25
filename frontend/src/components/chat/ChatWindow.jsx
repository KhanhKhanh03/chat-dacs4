import { useState, useRef, useEffect, useMemo, useLayoutEffect } from 'react';
import {
  Search, Info, Paperclip, Send, Smile, Users, X, Loader2, ArrowUp,
  ChevronUp, ChevronDown
} from 'lucide-react';
import { Input, Spin, message as antdMessage, Tooltip } from 'antd';
import EmojiPicker from 'emoji-picker-react'; // ⭐ Import thư viện Emoji
import MessageBubble from './MessageBubble';
import { useChat } from '../../contexts/ChatContext';
import { useSocket } from '../../contexts/SocketContext';
import { useAuth } from '../../contexts/AuthContext';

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
  
  // State cho Emoji
  const [showEmoji, setShowEmoji] = useState(false);

  const messagesEndRef = useRef(null);
  const messagesContainerRef = useRef(null);
  const fileInputRef = useRef(null);
  const firstUnreadRef = useRef(null);
  const typingTimeoutRef = useRef(null);
  const emojiPickerRef = useRef(null); // Ref để đóng emoji khi click ra ngoài
  
  // Dùng để kiểm tra xem có tin nhắn mới hay không
  const prevMessageCount = useRef(0);

  const convId = conversation?._id;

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

  // ==================== SOCKET: JOIN ROOM, TYPING & DELIVERED/READ ====================
  useEffect(() => {
    if (!socket || !isConnected || !convId) return;

    // 1. Join room khi mở conversation
    socket.emit('conversation:join', { conversationId: convId });

    // 2. Lắng nghe sự kiện typing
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

    // 3. Tự động báo "Đã nhận" và "Đã xem" khi có tin nhắn mới
    const handleNewMessage = (message) => {
      if ((message.senderId?._id || message.senderId) !== currentUser?._id) {
        socket.emit('message:delivered', { conversationId: convId, messageId: message._id });
        socket.emit('message:read', { conversationId: convId, messageId: message._id });
      }
    };

    socket.on('typing', handleTyping);
    socket.on('message:new', handleNewMessage);

    return () => {
      socket.emit('conversation:leave', { conversationId: convId });
      socket.off('typing', handleTyping);
      socket.off('message:new', handleNewMessage);
    };
  }, [socket, isConnected, convId, currentUser]);

  // ==================== TÌM KIẾM ====================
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
    if (isSearchOpen && matchIndices.length > 0) {
      const msgIndex = matchIndices[currentMatchIndex];
      const element = document.getElementById(`msg-${currentMessages[msgIndex]?._id}`);
      if (element) element.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [currentMatchIndex, matchIndices, isSearchOpen, currentMessages]);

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

  // Reset state khi đổi conversation
  useEffect(() => {
    setIsSearchOpen(false);
    setSearchMessageText('');
    setInputText('');
    setPendingFile(null);
    setTypingUsers([]);
    setShowEmoji(false);
    prevMessageCount.current = 0;
  }, [convId]);

  // ==================== HANDLERS ====================
  
  // Chọn Emoji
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
    setInputText('');
    setShowEmoji(false); // Đóng emoji khi gửi
    
    try {
      await sendMessage(convId, text);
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
    if (e.target.scrollTop === 0 && convId && !loadingMore) {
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
      firstUnreadRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
      setShowJumpToUnread(false);
    } else {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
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

  // ==================== RENDER ====================
  if (!conversation) return <div className="flex-1 flex bg-brand-gray"></div>;

  const partnerId = chatPartner?._id ? String(chatPartner._id) : null;
  const partnerOnline = chatPartner?.isGroup ? true : partnerId ? isUserOnline(partnerId) : false;
  const displayName = chatPartner?.name || chatPartner?.fullName || 'Người dùng';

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
              {chatPartner?.avatar ? (
                <img src={getImageUrl(chatPartner.avatar)} className="w-10 h-10 rounded-full object-cover border-2 border-black" />
              ) : (
                <div className="w-10 h-10 rounded-full bg-brand-mint text-black flex items-center justify-center font-bold border-2 border-black text-lg">
                  {chatPartner?.isGroup ? <Users className="w-5 h-5" /> : displayName.charAt(0).toUpperCase()}
                </div>
              )}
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

          <div className="flex gap-2 text-gray-500">
            <Tooltip title="Tìm tin nhắn">
              <button
                onClick={() => {
                  setIsSearchOpen(!isSearchOpen);
                  setSearchMessageText('');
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

        {/* THANH TÌM KIẾM THÔNG MINH */}
        {isSearchOpen && (
          <div className="px-6 py-2 bg-gray-50 border-t border-gray-200 flex items-center gap-3">
            <Input
              autoFocus
              placeholder="Tìm tin nhắn trong cuộc trò chuyện..."
              value={searchMessageText}
              onChange={(e) => setSearchMessageText(e.target.value)}
              prefix={<Search className="w-4 h-4 text-gray-400" />}
              allowClear
              className="flex-1 rounded-lg border-gray-300"
            />
            {searchMessageText.trim() !== '' && (
              <div className="flex items-center gap-2">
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
                <button onClick={() => setIsSearchOpen(false)} className="text-xs text-gray-500 hover:text-black font-semibold ml-2">
                  Đóng
                </button>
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
          currentMessages.map((msg, index) => {
            const isFirstUnread = firstUnreadMessage && msg._id === firstUnreadMessage._id;
            const isMatch = searchMessageText.trim() && msg.content?.toLowerCase().includes(searchMessageText.toLowerCase()) && !msg.deleted;
            const isCurrentMatch = matchIndices.length > 0 && matchIndices[currentMatchIndex] === index;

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
                  isHighlighted={isCurrentMatch}
                  isSearchMatch={!!isMatch}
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
        {/* File đính kèm preview */}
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
            placeholder="Nhập tin nhắn..." className="flex-1 bg-transparent outline-none text-sm text-black placeholder-gray-500 font-medium" disabled={uploading}
          />
          
          {/* ⭐ NÚT EMOJI VÀ BẢNG CHỌN EMOJI */}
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
    </div>
  );
}