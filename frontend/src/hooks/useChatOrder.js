import { useMemo, useCallback } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useSocket } from '../contexts/SocketContext';

/**
 * useChatOrder — Hook sắp xếp danh sách conversation theo logic nghiệp vụ
 *
 * Thứ tự ưu tiên:
 * 1. Department conversation (type 'company')          → luôn đầu
 * 2. Direct đã chat (có lastMessage)                    → sort lastMessageAt DESC
 * 3. Direct mặc định (chưa chat)                        → manager trước, tên A-Z
 * 4. Group (type 'group')                               → sort lastMessageAt DESC
 * 5. Admin conversation (direct với role admin)         → ghim cố định cuối
 *
 * @param {Array} conversations - danh sách conversation thô từ API
 * @param {Object} options - { searchText, filterType }
 * @returns {Object} { sortedConversations, getChatPartner, isAdminConv }
 */
export default function useChatOrder(conversations = [], options = {}) {
  const { searchText = '', filterType = 'all', unreadCounts = {} } = options;
  const { user: currentUser } = useAuth();
  const { isUserOnline } = useSocket();

  // ==================== HELPER: LẤY THÔNG TIN ĐỐI TƯỢNG CHAT ====================
  const getChatPartner = useCallback(
    (conv) => {
      if (!conv) return null;

      // Group hoặc Department
      if (conv.type === 'group' || conv.type === 'company') {
        return {
          name: conv.name || 'Group',
          avatar: conv.avatar && conv.avatar !== 'none' ? conv.avatar : null,
          isGroup: true,
          isDepartment: conv.type === 'company',
          members: conv.members || [],
          manager: conv.manager || null,
          typeLabel: conv.type === 'company' ? 'Department' : 'Project',
          role: null,
        };
      }

      // Private (1-1): tìm member khác mình
      const members = conv.members || [];
      const partnerMember = members.find((m) => {
        const id = m.user?._id || m.user || m._id;
        return id !== currentUser?._id;
      });
      const partnerUser = partnerMember?.user || partnerMember || {};
      const partnerId = partnerUser._id || partnerMember?.user;

      return {
        _id: partnerId,
        fullName: partnerUser.fullName || partnerMember?.fullName || 'Unknown',
        avatar:
          partnerUser.avatar && partnerUser.avatar !== 'none'
            ? partnerUser.avatar
            : null,
        role: partnerUser.role || partnerMember?.role,
        department: partnerUser.department,
        isGroup: false,
        isOnline: isUserOnline(partnerId),
      };
    },
    [currentUser, isUserOnline]
  );

  // ==================== HELPER: XÁC ĐỊNH ADMIN CONVERSATION ====================
  const isAdminConv = useCallback(
    (conv) => {
      if (conv.type !== 'private') return false;
      const p = getChatPartner(conv);
      return p?.role === 'admin';
    },
    [getChatPartner]
  );

  // ==================== SORT ====================
  const sortedConversations = useMemo(() => {
    let list = [...conversations];

    // ----- Filter -----
    if (filterType === 'unread') {
      list = list.filter(
        (c) => (unreadCounts[c._id] || c.unreadCount || 0) > 0
      );
    }
    if (filterType === 'online') {
      list = list.filter((c) => {
        if (c.type !== 'private') return false;
        const p = getChatPartner(c);
        return p?.isOnline;
      });
    }

    // ----- Search theo tên -----
    if (searchText.trim()) {
      const q = searchText.toLowerCase().trim();
      list = list.filter((c) => {
        const p = getChatPartner(c);
        return p?.name?.toLowerCase().includes(q);
      });
    }

    // ----- Phân loại -----
    const departmentConvs = [];
    const adminConvs = [];
    const directChatted = [];
    const directDefault = [];
    const groupConvs = [];

    list.forEach((c) => {
      if (c.type === 'company') {
        departmentConvs.push(c);
      } else if (isAdminConv(c)) {
        adminConvs.push(c);
      } else if (c.type === 'private') {
        if (c.lastMessage || c.lastMessageAt) {
          directChatted.push(c);
        } else {
          directDefault.push(c);
        }
      } else if (c.type === 'group') {
        groupConvs.push(c);
      }
    });

    // ----- Sort từng nhóm -----
    // Department: giữ nguyên thứ tự backend (thường chỉ có 1)
    departmentConvs.sort((a, b) => {
      const na = a.name || '';
      const nb = b.name || '';
      return na.localeCompare(nb);
    });

    // Direct đã chat: lastMessageAt DESC
    directChatted.sort(
      (a, b) =>
        new Date(b.lastMessageAt || 0) - new Date(a.lastMessageAt || 0)
    );

    // Direct mặc định: manager trước, tên A-Z
    directDefault.sort((a, b) => {
      const pa = getChatPartner(a);
      const pb = getChatPartner(b);
      const roleOrder = (r) => (r === 'manager' ? 0 : 1);
      const ra = roleOrder(pa?.role);
      const rb = roleOrder(pb?.role);
      if (ra !== rb) return ra - rb;
      return (pa?.fullName || '').localeCompare(pb?.fullName || '');
    });

    // Group: lastMessageAt DESC
    groupConvs.sort(
      (a, b) =>
        new Date(b.lastMessageAt || 0) - new Date(a.lastMessageAt || 0)
    );

    // ----- Ghép theo thứ tự cuối cùng -----
    return [
      ...departmentConvs,
      ...directChatted,
      ...directDefault,
      ...groupConvs,
      ...adminConvs, // ghim cuối
    ];
  }, [
    conversations,
    filterType,
    unreadCounts,
    searchText,
    getChatPartner,
    isAdminConv,
  ]);

  // ==================== HELPER: ĐẾM UNREAD ====================
  const getUnreadCount = useCallback(
    (convId) => unreadCounts[convId] || 0,
    [unreadCounts]
  );

  return {
    sortedConversations,
    getChatPartner,
    isAdminConv,
    getUnreadCount,
  };
}