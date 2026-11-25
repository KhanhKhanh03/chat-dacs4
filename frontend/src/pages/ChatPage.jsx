import { useState, useMemo, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { message as antdMessage } from 'antd';
import ChatSidebar from '../components/chat/ChatSidebar';
import ChatWindow from '../components/chat/ChatWindow';
import ConversationInfo from '../components/chat/ConversationInfo';
import CreateGroupModal from '../components/chat/CreateGroupModal';
import { useChat } from '../contexts/ChatContext';
import { useSocket } from '../contexts/SocketContext';
import { useAuth } from '../contexts/AuthContext';

/**
 * ChatPage — Trang chat chính (layout 3 cột)
 */
export default function ChatPage() {
  const navigate = useNavigate();
  const { user: currentUser } = useAuth();
  const { isUserOnline } = useSocket();
  const {
    activeConversation,
    openConversation,
    closeConversation,
    fetchConversations,
  } = useChat();

  // ==================== LOCAL STATE ====================
  // Mặc định đóng cột phải (theo yêu cầu của bạn)
  const [isRightPanelOpen, setIsRightPanelOpen] = useState(false);
  const [isCreateGroupOpen, setIsCreateGroupOpen] = useState(false);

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
          manager: conv.manager || null,
          department: conv.department,
          typeLabel: conv.type === 'company' ? 'Department' : 'Project',
          raw: conv,
        };
      }
      
      const members = conv.members || [];
      const partnerMember = members.find((m) => {
        const id = m.user?._id || m.user || m._id;
        return id !== currentUser?._id;
      });
      const partnerUser = partnerMember?.user || partnerMember || {};
      const partnerId = partnerUser._id || partnerMember?.user;
      const displayName = partnerUser.fullName || partnerMember?.fullName || 'Người dùng';

      return {
        _id: partnerId,
        name: displayName,
        fullName: displayName,
        avatar: partnerUser.avatar && partnerUser.avatar !== 'none' ? partnerUser.avatar : null,
        email: partnerUser.email,
        phone: partnerUser.phone,
        department: partnerUser.department,
        level: partnerUser.level,
        bio: partnerUser.bio,
        skills: partnerUser.skills,
        dob: partnerUser.dob,
        gender: partnerUser.gender,
        role: partnerUser.role,
        isGroup: false,
        isOnline: isUserOnline(partnerId),
      };
    },
    [currentUser, isUserOnline]
  );

  const chatPartner = getChatPartner(activeConversation);

  // ==================== HANDLERS ====================
    const handleSelectConversation = (conv) => {
    // 1. Nếu click lại đúng cuộc trò chuyện đang mở -> Bỏ qua
    if (activeConversation?._id === conv._id) return;
    
    // 2. Mở conversation mới (Context sẽ tự xử lý setActive và gọi API lấy tin nhắn)
    openConversation(conv);
    
    // 3. Đảm bảo đóng cột phải khi đổi cuộc trò chuyện
    setIsRightPanelOpen(false);
  };

  const handleOpenProfile = (partner) => {
    if (!partner || partner.isGroup || !partner._id) return;
    navigate(`/profile/${partner._id}`);
  };

  const handleGroupCreated = (conversation) => {
    setIsCreateGroupOpen(false);
    fetchConversations?.();
    if (conversation) openConversation(conversation);
    antdMessage.success('Tạo nhóm thành công!');
  };

  // ==================== RENDER ====================
  return (
    <div className="flex h-full bg-white overflow-hidden">
      {/* ================= CỘT TRÁI ================= */}
      <ChatSidebar
        activeConversation={activeConversation}
        onSelectConversation={handleSelectConversation}
        onCreateGroup={() => setIsCreateGroupOpen(true)}
      />

      {/* ================= CỘT GIỮA & CỘT PHẢI (Bọc trong div flex-1) ================= */}
      <div className="flex-1 flex h-full overflow-hidden">
        
        {/* CỘT GIỮA */}
        <ChatWindow
          conversation={activeConversation}
          chatPartner={chatPartner}
          onOpenProfile={handleOpenProfile}
          onToggleRightPanel={() => setIsRightPanelOpen((v) => !v)}
          isRightPanelOpen={isRightPanelOpen}
        />

        {/* CỘT PHẢI */}
        {activeConversation && isRightPanelOpen && (
          <div className="animate-in slide-in-from-right duration-200 h-full flex-shrink-0">
            <ConversationInfo
              conversation={activeConversation}
              chatPartner={chatPartner}
              onClose={() => setIsRightPanelOpen(false)}
              onOpenProfile={handleOpenProfile}
            />
          </div>
        )}
      </div>

      {/* ================= MODAL TẠO GROUP ================= */}
      <CreateGroupModal
        open={isCreateGroupOpen}
        onClose={() => setIsCreateGroupOpen(false)}
        onCreated={handleGroupCreated}
      />
    </div>
  );
}