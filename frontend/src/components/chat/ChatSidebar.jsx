import { useState, useMemo, useCallback, useEffect } from 'react';
import { Search, Users, Shield, Loader2, User, X } from 'lucide-react';
import { Empty, message, Modal, Avatar, List } from 'antd';
import { useChat } from '../../contexts/ChatContext';
import { useSocket } from '../../contexts/SocketContext';
import { useAuth } from '../../contexts/AuthContext';
import chatApi from '../../api/chatApi';

/**
 * ChatSidebar — Cột trái danh sách conversation
 */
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
    openConversation
  } = useChat();

  const [searchText, setSearchText] = useState('');
  const [filterType, setFilterType] = useState('all'); // all | unread | online

  // State cho Modal chọn Admin
  const [isAdminModalOpen, setIsAdminModalOpen] = useState(false);
  const [admins, setAdmins] = useState([]);
  const [loadingAdmins, setLoadingAdmins] = useState(false);

  // ==================== HELPERS ====================
  const getImageUrl = (url) => {
    if (!url || url === 'none') return null;
    return url.startsWith('data:') || url.startsWith('http') ? url : `http://localhost:5000${url}`;
  };

  const getChatPartner = useCallback(
    (conv) => {
      if (!conv) return null;
      if (conv.type === 'group' || conv.type === 'company') {
        return {
          name: conv.name || 'Group',
          avatar: conv.avatar && conv.avatar !== 'none' ? conv.avatar : null,
          isGroup: true,
          isDepartment: conv.type === 'company',
          members: conv.members || [],
          typeLabel: conv.type === 'company' ? 'Department' : 'Project',
          role: null,
        };
      }
      // private: tìm member khác mình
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
        avatar: partnerUser.avatar && partnerUser.avatar !== 'none' ? partnerUser.avatar : null,
        role: partnerUser.role || partnerMember?.role,
        department: partnerUser.department,
        isGroup: false,
        isOnline: isUserOnline(partnerId),
      };
    },
    [currentUser, isUserOnline]
  );

  // Format thời gian hiển thị ở list chat
  const formatTime = (dateStr) => {
    if (!dateStr) return '';
    const date = new Date(dateStr);
    const now = new Date();
    
    // Nếu là hôm nay -> Hiện Giờ:Phút
    if (date.toDateString() === now.toDateString()) {
      return date.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
    }
    
    // Nếu là hôm qua -> Hiện "Hôm qua"
    const yesterday = new Date(now);
    yesterday.setDate(now.getDate() - 1);
    if (date.toDateString() === yesterday.toDateString()) {
      return 'Hôm qua';
    }
    
    // Cũ hơn -> Hiện Ngày/Tháng
    return date.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' });
  };

  // ==================== ADMIN MODAL ====================
  const handleOpenAdminModal = async () => {
  setIsAdminModalOpen(true);
  setLoadingAdmins(true);
  try {
    const res = await chatApi.getAdmins();
    setAdmins(res.data || []); // Phải set đúng res.data
  } catch (err) {
    console.error(err);
    message.error('Không thể tải danh sách Admin');
  } finally {
    setLoadingAdmins(false);
  }
};

  const handleSelectAdmin = async (adminId) => {
    try {
      // Gọi API tạo hoặc lấy conversation 1-1
      const res = await chatApi.getOrCreateDirect(adminId);
      openConversation(res.data); // Mở chat
      setIsAdminModalOpen(false);
    } catch (err) {
      message.error('Lỗi khi mở chat với Admin');
    }
  };

  // ==================== FILTER + SORT ====================
  const filteredConversations = useMemo(() => {
    let list = [...conversations];

    // ----- Filter -----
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

    // ----- Search -----
    if (searchText.trim()) {
      const q = searchText.toLowerCase();
      list = list.filter((c) => {
        const p = getChatPartner(c);
        return p?.name?.toLowerCase().includes(q) || p?.fullName?.toLowerCase().includes(q);
      });
    }

    // ----- Phân loại để sort -----
    const isAdminConv = (c) => {
      if (c.type !== 'private') return false;
      const p = getChatPartner(c);
      return p?.role === 'admin';
    };

    const departmentConvs = list.filter((c) => c.type === 'company');
    const adminConvs = list.filter(isAdminConv);
    const directChatted = list.filter((c) => c.type === 'private' && !isAdminConv(c) && (c.lastMessage || c.lastMessageAt));
    const directDefault = list.filter((c) => c.type === 'private' && !isAdminConv(c) && !c.lastMessage && !c.lastMessageAt);
    const groupConvs = list.filter((c) => c.type === 'group');

    directChatted.sort((a, b) => new Date(b.lastMessageAt || 0) - new Date(a.lastMessageAt || 0));

    directDefault.sort((a, b) => {
      const pa = getChatPartner(a);
      const pb = getChatPartner(b);
      const roleOrder = (r) => (r === 'manager' ? 0 : 1);
      const ra = roleOrder(pa?.role);
      const rb = roleOrder(pb?.role);
      if (ra !== rb) return ra - rb;
      return (pa?.fullName || '').localeCompare(pb?.fullName || '');
    });

    groupConvs.sort((a, b) => new Date(b.lastMessageAt || 0) - new Date(a.lastMessageAt || 0));

    // Trả về thứ tự chuẩn
    return [...departmentConvs, ...directChatted, ...directDefault, ...groupConvs, ...adminConvs];
  }, [conversations, filterType, unreadCounts, searchText, getChatPartner]);

  // ==================== RENDER ITEM ====================
  const renderItem = (conv) => {
    const partner = getChatPartner(conv);
    const isActive = activeConversation?._id === conv._id;
    const unread = unreadCounts[conv._id] || conv.unreadCount || 0;
    const lastMsg = conv.lastMessage;

    const lastMsgText =
      lastMsg?.type === 'file' ? `📎 ${lastMsg.fileName || 'File'}`
      : lastMsg?.type === 'image' ? '🖼️ Hình ảnh'
      : lastMsg?.type === 'link' ? `🔗 ${lastMsg.content}`
      : lastMsg?.content || 'Chưa có tin nhắn';

    const lastTime = formatTime(conv.lastMessageAt);
    const isAdmin = conv.type === 'private' && partner?.role === 'admin';

    return (
      <div
        key={conv._id}
        onClick={() => onSelectConversation?.(conv)}
        className={`flex items-center gap-3 p-3 cursor-pointer transition-colors border-l-4 ${
          isActive ? 'bg-brand-gray border-black' : 'hover:bg-brand-gray border-transparent'
        }`}
      >
        {/* Avatar + chấm online */}
        <div className="relative flex-shrink-0">
          {/* SỬA LỖI AVATAR VỠ TẠI ĐÂY */}
          {partner?.avatar ? (
            <img
              src={getImageUrl(partner.avatar)}
              alt={partner.name || partner.fullName}
              className="w-12 h-12 rounded-full object-cover border-2 border-black"
            />
          ) : (
            <div className="w-12 h-12 rounded-full bg-brand-mint text-black flex items-center justify-center font-bold text-lg border-2 border-black">
              {partner?.isGroup ? (
                // Nếu là nhóm, hiển thị chữ cái đầu của tên nhóm
                (partner?.name?.charAt(0) || <Users className="w-6 h-6" />)
              ) : partner?.name || partner?.fullName ? (
                (partner.name || partner.fullName).charAt(0).toUpperCase()
              ) : (
                <User className="w-5 h-5" />
              )}
            </div>
          )}

          {/* Chấm xanh online */}
          {!partner?.isGroup && partner?._id && (
            <span
              className={`absolute bottom-0 right-0 w-3.5 h-3.5 rounded-full border-2 border-white ${
                partner?.isOnline ? 'bg-green-500' : 'bg-gray-400'
              }`}
            />
          )}

          {/* Icon Admin */}
          {isAdmin && (
            <span className="absolute -top-1 -left-1 bg-black text-brand-mint rounded-full p-0.5">
              <Shield className="w-3 h-3" />
            </span>
          )}
        </div>

        {/* Nội dung */}
        <div className="flex-1 min-w-0">
          <div className="flex justify-between items-center mb-1">
            <span className="font-bold text-sm text-black truncate leading-relaxed">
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

        {/* Badge unread */}
        {unread > 0 && (
          <div className="flex-shrink-0 w-5 h-5 rounded-full bg-black text-brand-mint text-[10px] flex items-center justify-center font-bold">
            {unread > 99 ? '99+' : unread}
          </div>
        )}
      </div>
    );
  };

  // ==================== RENDER ====================
  return (
    <div className="w-80 border-r border-gray-200 flex flex-col flex-shrink-0 bg-white h-full">
      {/* Search + Filter */}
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
            { key: 'all', label: 'Tất cả' },
            { key: 'unread', label: 'Chưa đọc' },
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

      {/* Danh sách */}
      <div className="flex-1 overflow-y-auto custom-scrollbar">
        {loadingConversations ? (
          <div className="flex justify-center py-8">
            <Loader2 className="w-6 h-6 animate-spin text-gray-400" />
          </div>
        ) : filteredConversations.length === 0 ? (
          <Empty description={<span className="text-sm text-gray-400">Không có cuộc trò chuyện</span>} className="mt-8" image={Empty.PRESENTED_IMAGE_SIMPLE} />
        ) : (
          filteredConversations.map(renderItem)
        )}
      </div>

      {/* Nút Chat với Admin (Cố định dưới cùng) */}
      <div className="p-4 border-t border-gray-100 bg-white">
        <button
          onClick={handleOpenAdminModal}
          className="w-full flex items-center justify-center gap-2 text-sm text-brand-mint bg-black hover:bg-gray-800 py-2.5 rounded-xl font-bold transition shadow-md"
        >
          <Shield className="w-4 h-4" /> Chat với Admin
        </button>
      </div>

      {/* Modal chọn Admin */}
      <Modal
        title={<span className="font-bold text-gray-800">Chọn Admin để trao đổi</span>}
        open={isAdminModalOpen}
        onCancel={() => setIsAdminModalOpen(false)}
        footer={null}
        width={400}
        centered
      >
        {loadingAdmins ? (
          <div className="flex justify-center py-6"><Loader2 className="w-6 h-6 animate-spin text-gray-400" /></div>
        ) : admins.length === 0 ? (
          <Empty description="Không có Admin nào khác" />
        ) : (
          <List
            dataSource={admins}
            renderItem={(admin) => (
              <List.Item 
                className="cursor-pointer hover:bg-gray-50 rounded-lg p-2 transition border-b-0"
                onClick={() => handleSelectAdmin(admin._id)}
              >
                <List.Item.Meta
                  avatar={
                    <div className="relative">
                      <Avatar src={getImageUrl(admin.avatar)} size={40} className="bg-[#285C43] border border-gray-200">
                        {admin.fullName?.charAt(0)}
                      </Avatar>
                      {isUserOnline(admin._id) && (
                        <span className="absolute bottom-0 right-0 w-2.5 h-2.5 bg-green-500 border-2 border-white rounded-full"></span>
                      )}
                    </div>
                  }
                  title={<span className="font-bold text-gray-800">{admin.fullName}</span>}
                  description={<span className="text-xs text-gray-500">{isUserOnline(admin._id) ? 'Đang online' : 'Offline'}</span>}
                />
              </List.Item>
            )}
          />
        )}
      </Modal>
    </div>
  );
}