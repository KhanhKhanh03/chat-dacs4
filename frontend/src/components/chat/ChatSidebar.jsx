import { useState, useMemo, useCallback } from 'react';
import { Search, Users, Shield, Loader2, User } from 'lucide-react';
import { Empty, message, Modal } from 'antd';
import { useChat } from '../../contexts/ChatContext';
import { useSocket } from '../../contexts/SocketContext';
import { useAuth } from '../../contexts/AuthContext';

export default function ChatSidebar({
  activeConversation,
  onSelectConversation,
}) {
  const { user: currentUser } = useAuth();
  const { isUserOnline } = useSocket();
  const {
    conversations,
    unreadCounts,
    loadingConversations,
    admins,          
    openDirectChat,  
  } = useChat();

  const [searchText, setSearchText] = useState('');
  const [filterType, setFilterType] = useState('all'); // all | unread | online
  const [isAdminModalOpen, setIsAdminModalOpen] = useState(false); 

  // HÀM LẤY URL ẢNH QUA API GIẢI MÃ CHO USER
  const getUserImageUrl = (userId) => {
    if (!userId) return null;
    return `http://localhost:5000/api/users/${userId}/image/avatar`;
  };

  // ==================== HELPERS ====================
  const getChatPartner = useCallback(
    (conv) => {
      if (!conv) return null;
      
      if (conv.type === 'group' || conv.type === 'company') {
        return {
          name: conv.name || 'Group',
          fullName: conv.name || 'Group',
          avatar: conv.avatar && conv.avatar !== 'none' ? conv.avatar : null,
          isGroup: true,
          isDepartment: conv.type === 'company',
          members: conv.members || [],
          typeLabel: conv.type === 'company' ? 'Department' : 'Project',
          role: null,
        };
      }

      if (conv.otherUser) {
        return {
          _id: conv.otherUser._id,
          fullName: conv.otherUser.fullName || 'Người dùng',
          avatar: null, 
          role: conv.otherUser.role,
          department: conv.otherUser.department,
          isGroup: false,
          isOnline: isUserOnline(conv.otherUser._id),
        };
      }

      const members = conv.members || [];
      const partnerMember = members.find((m) => {
        const id = m.user?._id || m.user || m._id;
        return id !== currentUser?._id;
      });
      
      const partnerUser = partnerMember?.user || partnerMember || {};
      const partnerId = partnerUser._id || partnerMember?.user;

      return {
        _id: partnerId,
        fullName: partnerUser.fullName || partnerMember?.fullName || 'Người dùng',
        avatar: null, 
        role: partnerUser.role || partnerMember?.role,
        department: partnerUser.department,
        isGroup: false,
        isOnline: isUserOnline(partnerId),
      };
    },
    [currentUser, isUserOnline]
  );

  // ==================== HANDLERS ====================
  const handleSelectAdmin = async (adminId) => {
    setIsAdminModalOpen(false); 
    try {
      const conv = await openDirectChat(adminId);
      if (conv && onSelectConversation) {
        onSelectConversation(conv);
      }
    } catch (err) {
      console.error(err);
      message.error('Không thể kết nối với Admin!');
    }
  };

  // ==================== FILTER + SORT ====================
  const filteredConversations = useMemo(() => {
    let list = [...conversations];

    // 1. SẮP XẾP ĐỂ CONVERSATION CÓ TIN NHẮN LÊN TRƯỚC (ƯU TIÊN KHI GỘP)
    list.sort((a, b) => {
      if (a.lastMessage && !b.lastMessage) return -1;
      if (!a.lastMessage && b.lastMessage) return 1;
      return 0;
    });

    // 2. GỘP CONVERSATION THEO ID NGƯỜI DÙNG (TRÁNH LẶP)
    const uniqueMap = new Map();
    list.forEach((conv) => {
      // Xác định key để gộp
      let key;
      if (conv.type === 'group' || conv.type === 'company') {
        key = conv._id; // Group giữ nguyên ID
      } else {
        // Chat 1-1: Gộp theo ID của người kia
        let partnerId = conv.otherUser?._id;
        if (!partnerId) {
          const members = conv.members || [];
          const partner = members.find((m) => {
            const id = m.user?._id || m.user || m._id;
            return id !== currentUser?._id;
          });
          partnerId = partner?.user?._id || partner?.user || partner?._id;
        }
        key = partnerId || conv._id;
      }

      if (!uniqueMap.has(key)) {
        uniqueMap.set(key, conv);
      }
    });
    list = Array.from(uniqueMap.values());

    // 3. LỌC THEO FILTER TYPE
    if (filterType === 'unread') {
      list = list.filter((c) => (unreadCounts[c._id] || c.unreadCount || 0) > 0);
    }
    if (filterType === 'online') {
      list = list.filter((c) => {
        if (c.type !== 'private') return false;
        const p = getChatPartner(c);
        return p?.isOnline;
      });
    }

    // 4. LỌC THEO SEARCH TEXT
    if (searchText.trim()) {
      const q = searchText.toLowerCase();
      list = list.filter((c) => {
        const p = getChatPartner(c);
        return p?.name?.toLowerCase().includes(q) || p?.fullName?.toLowerCase().includes(q);
      });
    }

    // 5. SẮP XẾP LẠI LẦN CUỐI (theo lastMessageAt và logic ưu tiên)
    const chattedConvs = list.filter((c) => !!c.lastMessage)
      .sort((a, b) => new Date(b.lastMessageAt || 0) - new Date(a.lastMessageAt || 0));

    const defaultConvs = list.filter((c) => !c.lastMessage);

    defaultConvs.sort((a, b) => {
      const pa = getChatPartner(a);
      const pb = getChatPartner(b);

      if (a.type === 'company' && b.type !== 'company') return -1;
      if (a.type !== 'company' && b.type === 'company') return 1;

      if (pa?.role === 'manager' && pb?.role !== 'manager') return -1;
      if (pa?.role !== 'manager' && pb?.role === 'manager') return 1;

      return (pa?.fullName || '').localeCompare(pb?.fullName || '');
    });

    return [
      ...chattedConvs,
      ...defaultConvs,
    ];
  }, [conversations, filterType, unreadCounts, searchText, getChatPartner, currentUser]);

  // ==================== COMPONENT: CUSTOM AVATAR ====================
  const CustomAvatar = ({ partner, size = 48 }) => {
    const [imgError, setImgError] = useState(false);

    // Xác định URL ảnh: Nhóm thì dùng Base64 trực tiếp, User thì gọi API
    const imageUrl = partner?.isGroup 
      ? (partner.avatar && partner.avatar !== 'none' ? partner.avatar : null)
      : getUserImageUrl(partner?._id);

    // Nếu có URL và chưa bị lỗi tải -> Hiển thị ảnh
    if (imageUrl && !imgError) {
      return (
        <img
          src={imageUrl}
          alt={partner?.name || partner?.fullName}
          onError={() => setImgError(true)}
          className="rounded-full object-cover border-2 border-black bg-white"
          style={{ width: size, height: size }}
        />
      );
    }

    // Nếu không có ảnh (hoặc ảnh lỗi) -> Nền xanh, viền đen
    return (
      <div 
        className="rounded-full bg-brand-mint border-2 border-black flex items-center justify-center text-black font-bold"
        style={{ width: size, height: size, fontSize: size * 0.4 }}
      >
        {partner?.isGroup ? (
          <Users size={size * 0.5} />
        ) : (partner?.name || partner?.fullName) ? (
          (partner.name || partner.fullName).charAt(0).toUpperCase()
        ) : (
          <User size={size * 0.5} />
        )}
      </div>
    );
  };

  // ==================== RENDER ITEM ====================
  const renderItem = (conv) => {
    const partner = getChatPartner(conv);
    const isActive = activeConversation?._id === conv._id;
    const unread = unreadCounts[conv._id] || conv.unreadCount || 0;
    const lastMsg = conv.lastMessage;

    const lastMsgText =
      lastMsg?.type === 'file'
        ? `📎 ${lastMsg.fileName || 'File'}`
        : lastMsg?.type === 'image'
        ? '🖼️ Hình ảnh'
        : lastMsg?.type === 'link'
        ? `🔗 ${lastMsg.content}`
        : lastMsg?.content || 'Chưa có tin nhắn';

    const lastTime = conv.lastMessageAt
      ? new Date(conv.lastMessageAt).toLocaleTimeString('vi-VN', {
          hour: '2-digit',
          minute: '2-digit',
        })
      : '';

    const isAdmin = conv.type === 'private' && partner?.role === 'admin';
    const isManager = conv.type === 'private' && partner?.role === 'manager';

    return (
      <div
        key={conv._id}
        onClick={() => onSelectConversation?.(conv)}
        className={`flex items-center gap-3 p-3 cursor-pointer transition-colors border-l-4 ${
          isActive
            ? 'bg-brand-gray border-black'
            : 'hover:bg-brand-gray border-transparent'
        }`}
      >
        <div className="relative flex-shrink-0">
          <CustomAvatar partner={partner} size={48} />
          
          {!partner?.isGroup && partner?._id && (
            <span
              className={`absolute bottom-0 right-0 w-3.5 h-3.5 rounded-full border-2 border-white ${
                partner?.isOnline ? 'bg-green-500' : 'bg-gray-400'
              }`}
            />
          )}
          {isAdmin && (
            <span className="absolute -top-1 -left-1 bg-black text-brand-mint rounded-full p-0.5">
              <Shield className="w-3 h-3" />
            </span>
          )}
          {isManager && (
            <span className="absolute -top-1 -left-1 bg-blue-500 text-white rounded-full p-0.5">
              <Users className="w-3 h-3" />
            </span>
          )}
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex justify-between items-center mb-1">
            <span className="font-bold text-sm text-black truncate">
              {partner?.name || partner?.fullName || 'Người dùng'}
              {partner?.isGroup && (
                <span className="ml-1 text-[9px] text-gray-500 font-normal">
                  ({partner.members?.length || 0})
                </span>
              )}
            </span>
            <span className="text-[10px] text-gray-400 font-semibold whitespace-nowrap ml-2">
              {lastTime}
            </span>
          </div>
          <p className={`text-xs truncate ${unread > 0 ? 'text-black font-bold' : 'text-gray-500'}`}>
            {lastMsgText}
          </p>
        </div>

        {/* BADGE UNREAD - MÀU ĐEN, CHỮ XANH LÁ */}
        {unread > 0 && (
          <div 
            className="flex-shrink-0 w-5 h-5 rounded-full flex items-center justify-center font-bold text-[10px]"
            style={{ backgroundColor: '#000000', color: '#90EE90' }}
          >
            {unread > 99 ? '99+' : unread}
          </div>
        )}
      </div>
    );
  };

  // ==================== RENDER ====================
  return (
    <div className="w-80 border-r border-gray-200 flex flex-col flex-shrink-0 bg-white h-full relative">
      <div className="p-3 border-b border-gray-100">
        <div className="relative mb-3">
          <Search className="absolute left-3 top-2.5 text-gray-400 w-4 h-4" />
          <input
            type="text"
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            placeholder="Tìm user, department, group..."
            className="w-full bg-brand-gray pl-9 pr-3 py-2 rounded-xl text-sm outline-none border-2 border-transparent focus:border-black transition-colors"
          />
        </div>

        <div className="flex gap-2 text-xs font-bold">
          {[
            { key: 'all', label: 'All' },
            { key: 'unread', label: 'Unread' },
            { key: 'online', label: 'Online' },
          ].map((f) => (
            <button
              key={f.key}
              onClick={() => setFilterType(f.key)}
              className={`px-3 py-1.5 rounded-lg transition-colors border-2 ${
                filterType === f.key
                  ? 'bg-black text-brand-mint border-black'
                  : 'bg-white text-gray-600 border-gray-200 hover:border-gray-300'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto custom-scrollbar">
        {loadingConversations ? (
          <div className="flex justify-center py-8">
            <Loader2 className="w-6 h-6 animate-spin text-gray-400" />
          </div>
        ) : filteredConversations.length === 0 ? (
          <Empty
            description={<span className="text-sm text-gray-400">Không có cuộc trò chuyện</span>}
            className="mt-8"
            image={Empty.PRESENTED_IMAGE_SIMPLE}
          />
        ) : (
          filteredConversations.map(renderItem)
        )}
      </div>

      <div className="p-4 border-t border-gray-100 bg-white">
        <button
          onClick={() => setIsAdminModalOpen(true)}
          className="w-full flex items-center justify-center gap-2 text-sm text-brand-mint bg-black hover:bg-gray-800 py-3 rounded-xl font-bold transition shadow-md"
        >
          <Shield className="w-4 h-4" /> Chat với Admin
        </button>
      </div>

      <Modal
        title={<div className="text-lg font-bold">Chọn Admin để liên hệ</div>}
        open={isAdminModalOpen}
        onCancel={() => setIsAdminModalOpen(false)}
        footer={null}
        destroyOnHidden 
        centered
      >
        <div className="mt-4 flex flex-col gap-2 max-h-80 overflow-y-auto custom-scrollbar">
          {admins.length === 0 ? (
            <p className="text-gray-500 text-center py-4">Đang tải danh sách Admin...</p>
          ) : (
            admins.map((admin) => (
              <div
                key={admin._id}
                onClick={() => handleSelectAdmin(admin._id)}
                className="flex items-center gap-3 p-3 rounded-xl cursor-pointer hover:bg-gray-100 border border-transparent hover:border-gray-200 transition-colors"
              >
                <CustomAvatar 
                  partner={{ 
                    _id: admin._id, 
                    fullName: admin.fullName, 
                    isGroup: false 
                  }} 
                  size={40} 
                />
                <div className="flex-1">
                  <p className="font-bold text-sm text-black">{admin.fullName}</p>
                  <p className="text-xs text-gray-500">Quản trị viên</p>
                </div>
              </div>
            ))
          )}
        </div>
      </Modal>
    </div>
  );
}