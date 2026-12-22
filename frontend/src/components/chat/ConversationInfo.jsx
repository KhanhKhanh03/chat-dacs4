import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import {
  Users, LogOut, FileText, Image as ImageIcon,
  Link as LinkIcon, Download, Crown, UserMinus, Upload, X, Loader2, ExternalLink,
  User, Edit3, ShieldAlert
} from 'lucide-react';
import { Empty, Spin, Modal, Tooltip, message as antdMessage, Popconfirm, Input } from 'antd';
import { useChat } from '../../contexts/ChatContext';
import { useAuth } from '../../contexts/AuthContext';
import { useSocket } from '../../contexts/SocketContext';
import chatApi from '../../api/chatApi';
import axiosClient from '../../api/axiosClient';
import ImagePreviewModal from './ImagePreviewModal';
import dayjs from 'dayjs';

// =========================================================
// COMPONENT PHỤ: Tải ảnh an toàn qua API (kèm Token)
// =========================================================
const SafeImage = ({ messageId, fileName, onClick }) => {
  const [src, setSrc] = useState(null);
  const [loading, setLoading] = useState(true);
  const urlRef = useRef(null);

  useEffect(() => {
    let isMounted = true;
    setLoading(true);
    
    axiosClient.get(`/chat/images/${messageId}`, { responseType: 'blob' })
      .then((res) => {
        if (!isMounted) return;
        const url = URL.createObjectURL(res.data);
        urlRef.current = url;
        setSrc(url);
      })
      .catch((err) => {
        if (err.response?.status !== 404) {
          console.error('Lỗi tải ảnh trong ConversationInfo:', err);
        }
      })
      .finally(() => {
        if (isMounted) setLoading(false);
      });

    return () => {
      isMounted = false;
      if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    };
  }, [messageId]);

  if (loading) {
    return (
      <div className="w-full h-full bg-gray-200 animate-pulse flex items-center justify-center">
        <Loader2 className="w-4 h-4 animate-spin text-gray-400" />
      </div>
    );
  }
  if (!src) {
    return (
      <div className="w-full h-full bg-gray-100 flex items-center justify-center text-xs text-gray-400">
        <ImageIcon className="w-4 h-4" />
      </div>
    );
  }

  return (
    <img 
      src={src} 
      alt={fileName} 
      className="w-full h-full object-cover cursor-pointer hover:opacity-80 transition" 
      onClick={() => onClick({ src, name: fileName })}
    />
  );
};

/**
 * ConversationInfo — Cột phải hiển thị thông tin conversation
 */
export default function ConversationInfo({
  conversation,
  chatPartner,
  onClose,
  onOpenProfile,
}) {
  const { user: currentUser } = useAuth();
  const { isUserOnline } = useSocket();
  const { updateConversationLocal, removeConversationLocal } = useChat();

  const [activeTab, setActiveTab] = useState('files'); // files | images | links
  const [files, setFiles] = useState([]);
  const [images, setImages] = useState([]);
  const [links, setLinks] = useState([]);
  const [loadingMedia, setLoadingMedia] = useState(false);

  // Modals
  const [previewImage, setPreviewImage] = useState(null);
  const [isMembersOpen, setIsMembersOpen] = useState(false);
  const [isTransferOpen, setIsTransferOpen] = useState(false);
  const [isRenameOpen, setIsRenameOpen] = useState(false);
  const [newGroupName, setNewGroupName] = useState('');
  const [newManagerId, setNewManagerId] = useState('');
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [avatarImgError, setAvatarImgError] = useState(false);

  const avatarInputRef = useRef(null);

  const convId = conversation?._id;
  const isGroup = conversation?.type === 'group';
  const isCompany = conversation?.type === 'company';
  
  // Logic phân quyền
  const isManager = useMemo(() => {
    if ((!isGroup && !isCompany) || !currentUser) return false;
    const me = conversation?.members?.find(
      (m) => (m.user?._id || m.user || m._id) === currentUser._id
    );
    return me?.role === 'manager';
  }, [isGroup, isCompany, conversation, currentUser]);

  const isCreator = useMemo(() => {
    if (!isGroup || !currentUser) return false;
    const creatorId = conversation?.createdBy?._id || conversation?.createdBy;
    return creatorId === currentUser._id;
  }, [isGroup, conversation, currentUser]);

  // ==================== LOAD MEDIA ====================
  const loadMedia = useCallback(
    async (type) => {
      if (!convId) return;
      setLoadingMedia(true);
      try {
        let res;
        if (type === 'files') res = await chatApi.getFiles(convId);
        else if (type === 'images') res = await chatApi.getImages(convId);
        else if (type === 'links') res = await chatApi.getLinks(convId);
        const data = res?.data?.messages || res?.data || [];
        if (type === 'files') setFiles(data);
        if (type === 'images') setImages(data);
        if (type === 'links') setLinks(data);
      } catch (err) {
        console.error(`Lỗi load ${type}:`, err);
      } finally {
        setLoadingMedia(false);
      }
    },
    [convId]
  );

  useEffect(() => {
    if (!convId) return;
    if (activeTab === 'files') loadMedia('files');
    if (activeTab === 'images') loadMedia('images');
    if (activeTab === 'links') loadMedia('links');
  }, [convId, activeTab, loadMedia]);

  // ==================== GROUP ACTIONS ====================
  const handleChangeAvatar = async (e) => {
    const file = e.target.files?.[0];
    if (!file || !convId) return;
    setUploadingAvatar(true);
    try {
      const res = await chatApi.updateGroupAvatar(convId, file);
      const newAvatar = res?.data?.avatar || res?.data?.conversation?.avatar;
      updateConversationLocal(convId, { avatar: newAvatar });
      setAvatarImgError(false);
      antdMessage.success('Đã đổi avatar nhóm');
    } catch {
      antdMessage.error('Đổi avatar thất bại');
    } finally {
      setUploadingAvatar(false);
      e.target.value = '';
    }
  };

  const handleRenameGroup = async () => {
    if (!newGroupName.trim()) {
      return antdMessage.error('Tên nhóm không được để trống');
    }
    try {
      await chatApi.updateGroup(convId, { name: newGroupName.trim() });
      updateConversationLocal(convId, { name: newGroupName.trim() });
      antdMessage.success('Đã đổi tên nhóm');
      setIsRenameOpen(false);
    } catch {
      antdMessage.error('Đổi tên nhóm thất bại');
    }
  };

  const handleTransferManager = async () => {
    if (!newManagerId) return;
    try {
      await chatApi.transferManager(convId, newManagerId);
      const updatedMembers = conversation.members.map((m) => {
        const id = m.user?._id || m.user || m._id;
        if (id === newManagerId) return { ...m, role: 'manager' };
        if (id === currentUser._id) return { ...m, role: 'member' };
        return m;
      });
      updateConversationLocal(convId, { members: updatedMembers, isManager: false });
      antdMessage.success('Đã chuyển quyền quản lý nhóm');
      setIsTransferOpen(false);
      setNewManagerId('');
    } catch {
      antdMessage.error('Chuyển quyền thất bại');
    }
  };

  const handleKickMember = async (memberId) => {
    try {
      await chatApi.kickMember(convId, memberId);
      const updatedMembers = conversation.members.filter((m) => {
        const id = m.user?._id || m.user || m._id;
        return id !== memberId;
      });
      updateConversationLocal(convId, { members: updatedMembers });
      antdMessage.success('Đã mời thành viên ra khỏi nhóm');
    } catch (err) {
      antdMessage.error(err.response?.data?.message || 'Kick thành viên thất bại');
    }
  };

  const handleLeaveGroup = async () => {
    try {
      await chatApi.leaveGroup(convId);
      removeConversationLocal(convId);
      antdMessage.success('Đã rời nhóm');
      onClose?.();
    } catch (err) {
      antdMessage.error(err.response?.data?.message || 'Rời nhóm thất bại');
    }
  };

  // Hàm lấy URL ảnh: Group lấy Base64, User gọi API
  const getUserImageUrl = (userId) => {
    if (!userId) return null;
    return `http://localhost:5000/api/users/${userId}/image/avatar`;
  };

  const getImageUrl = (url) => {
    if (!url || url === 'none') return null;
    return url.startsWith('data:') || url.startsWith('http') ? url : `http://localhost:5000${url}`;
  };

  // Xác định URL ảnh cho header
  const isUserChat = !isGroup && !isCompany;
  const headerAvatarUrl = isUserChat 
    ? getUserImageUrl(chatPartner?._id) 
    : (conversation?.avatar && conversation.avatar !== 'none' ? getImageUrl(conversation.avatar) : null);

  // ==================== DOWNLOAD FILE ====================
  const handleDownloadFile = async (message) => {
    try {
      // Gọi API tải file (có kèm token)
      const res = await axiosClient.get(`/chat/files/${message._id}/download`, {
        responseType: 'blob',
      });
      
      // Tạo URL blob và tải xuống
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', message.fileName || 'file');
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error('Lỗi tải file:', err);
      antdMessage.error('Không thể tải file này!');
    }
  };

  // ==================== RENDER TABS CONTENT ====================
  const mediaTabContent = (type) => {
    const list = type === 'files' ? files : type === 'images' ? images : links;
    if (loadingMedia) {
      return (
        <div className="flex justify-center py-6">
          <Spin />
        </div>
      );
    }
    if (!list || list.length === 0) {
      return (
        <Empty
          description={<span className="text-xs text-gray-400">Chưa có {type === 'files' ? 'file' : type === 'images' ? 'ảnh' : 'link'} nào</span>}
          image={Empty.PRESENTED_IMAGE_SIMPLE}
          className="mt-6"
        />
      );
    }

    if (type === 'images') {
      return (
        <div className="grid grid-cols-3 gap-2 p-3">
          {list.map((m) => (
            <div
              key={m._id}
              className="aspect-square rounded-lg overflow-hidden border border-gray-200 cursor-pointer hover:opacity-80 transition"
            >
              <SafeImage 
                messageId={m._id} 
                fileName={m.fileName} 
                onClick={(data) => setPreviewImage(data)} 
              />
            </div>
          ))}
        </div>
      );
    }

    if (type === 'links') {
      return (
        <div className="p-3 space-y-2">
          {list.map((m) => (
            <a
              key={m._id}
              href={m.content}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-start gap-2.5 p-3 rounded-xl hover:bg-gray-50 transition border border-gray-200 bg-white group shadow-sm"
            >
              <div className="mt-0.5 bg-blue-100 p-1.5 rounded-lg text-blue-600 group-hover:bg-blue-200 transition">
                <LinkIcon className="w-4 h-4" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-bold text-black truncate">
                  {m.linkPreview?.title || 'Liên kết'}
                </p>
                <p className="text-[10px] text-blue-600 truncate mt-0.5 underline">{m.content}</p>
                <p className="text-[9px] text-gray-400 mt-1">
                  {dayjs(m.createdAt).format('HH:mm, DD/MM/YYYY')}
                </p>
              </div>
              <ExternalLink className="w-3.5 h-3.5 text-gray-400 flex-shrink-0 mt-1" />
            </a>
          ))}
        </div>
      );
    }

    // RENDER TAB FILE (DÙNG BUTTON VÀ GỌI API TẢI FILE)
    return (
      <div className="p-3 space-y-2">
        {list.map((m) => (
          <button
            key={m._id}
            onClick={() => handleDownloadFile(m)}
            className="w-full flex items-center gap-2 p-2.5 rounded-xl hover:bg-gray-50 transition border border-gray-200 bg-white shadow-sm group text-left"
          >
            <div className="bg-gray-100 p-2 rounded-lg text-gray-500 group-hover:bg-gray-200 transition">
              <FileText className="w-5 h-5" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-bold text-black truncate">{m.fileName || 'File'}</p>
              <p className="text-[10px] text-gray-500">
                {m.fileSize ? `${(m.fileSize / 1024).toFixed(1)} KB` : 'Tải về'}
              </p>
            </div>
            <Download className="w-4 h-4 text-gray-400 flex-shrink-0" />
          </button>
        ))}
      </div>
    );
  };

  if (!conversation || !chatPartner) return null;

  return (
    <div className="w-80 border-l border-gray-200 bg-white flex flex-col flex-shrink-0 h-full overflow-hidden">
      {/* Header */}
      <div className="flex justify-between items-center p-4 border-b border-gray-200 flex-shrink-0">
        <h3 className="font-bold text-black">Chi tiết hội thoại</h3>
        <button onClick={onClose} className="text-gray-400 hover:text-black transition">
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Profile info */}
      <div className="flex flex-col items-center pt-6 px-4 text-center flex-shrink-0 border-b border-gray-100 pb-4">
        <div className="relative group">
          <div
            className={`${isUserChat ? 'cursor-pointer hover:scale-105' : ''} transition-transform`}
            onClick={() => isUserChat && onOpenProfile?.(chatPartner)}
          >
            {headerAvatarUrl && !avatarImgError ? (
              <img
                src={headerAvatarUrl}
                alt={chatPartner.name || chatPartner.fullName}
                onError={() => setAvatarImgError(true)}
                className="w-24 h-24 rounded-full object-cover mb-3 border-4 border-white shadow-lg bg-gray-100"
              />
            ) : (
              <div className="w-24 h-24 rounded-full bg-brand-mint text-black flex items-center justify-center font-bold text-3xl mb-3 border-4 border-white shadow-lg">
                {isGroup || isCompany ? <Users className="w-10 h-10" /> : (chatPartner.name || chatPartner.fullName)?.charAt(0).toUpperCase()}
              </div>
            )}
          </div>

          {/* Chấm xanh online */}
          {isUserChat && (
            <span className={`absolute bottom-4 right-1 w-5 h-5 rounded-full border-2 border-white ${chatPartner.isOnline ? 'bg-green-500' : 'bg-gray-400'}`} />
          )}

          {/* Nút đổi avatar group */}
          {(isGroup || isCompany) && (
            <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity rounded-full bg-black/30 mb-3">
              <button
                onClick={() => avatarInputRef.current?.click()}
                className="text-white p-2 hover:bg-white/20 rounded-full transition"
                title="Đổi ảnh đại diện nhóm"
              >
                {uploadingAvatar ? <Loader2 className="w-5 h-5 animate-spin" /> : <Upload className="w-5 h-5" />}
              </button>
            </div>
          )}
          <input ref={avatarInputRef} type="file" accept="image/*" onChange={handleChangeAvatar} className="hidden" />
        </div>

        <div className="flex items-center gap-2 justify-center">
          <h3 className="font-bold text-lg text-black leading-tight text-center">
            {chatPartner.name || chatPartner.fullName || 'Người dùng'}
          </h3>
          {isGroup && (
            <Tooltip title="Đổi tên nhóm">
              <button
                onClick={() => {
                  setNewGroupName(conversation.name);
                  setIsRenameOpen(true);
                }}
                className="text-gray-400 hover:text-black transition p-1"
              >
                <Edit3 className="w-4 h-4" />
              </button>
            </Tooltip>
          )}
        </div>

        {isUserChat ? (
          <div className="flex flex-col items-center mt-1">
            <p className="text-sm text-gray-500 font-semibold">{chatPartner.department?.name || 'Employee'}</p>
            <p className={`text-xs font-bold mt-1 ${chatPartner.isOnline ? 'text-green-600' : 'text-gray-400'}`}>
              {chatPartner.isOnline ? '● Online' : '● Offline'}
            </p>
          </div>
        ) : (
          <span className="text-[11px] bg-gray-100 text-gray-600 border border-gray-200 px-3 py-1 rounded-full mt-2 font-bold tracking-wider">
            {isCompany ? 'Phòng ban' : 'Nhóm dự án'} · {conversation.members?.length || 0} thành viên
          </span>
        )}
      </div>

      {/* Actions */}
      {(isGroup || isCompany) && (
        <div className="p-4 flex flex-col gap-2 flex-shrink-0">
          <button
            onClick={() => setIsMembersOpen(true)}
            className="flex items-center justify-center gap-2 w-full py-2 bg-gray-50 hover:bg-gray-200 border border-gray-200 rounded-lg text-sm font-bold transition"
          >
            <Users className="w-4 h-4" /> Xem thành viên
          </button>
          {isGroup && (
            <Popconfirm
              title="Rời khỏi nhóm?"
              description="Bạn sẽ không thể xem tin nhắn mới sau khi rời."
              onConfirm={handleLeaveGroup}
              okText="Rời nhóm"
              cancelText="Hủy"
              okButtonProps={{ danger: true }}
            >
              <button className="flex items-center justify-center gap-2 w-full py-2 bg-red-50 hover:bg-red-100 border border-red-200 rounded-lg text-sm font-bold transition text-red-600">
                <LogOut className="w-4 h-4" /> Rời nhóm
              </button>
            </Popconfirm>
          )}
        </div>
      )}

      {/* TABS: FILE | ẢNH | LINK */}
      <div className="flex-1 flex flex-col min-h-0 border-t border-gray-200">
        <div className="grid grid-cols-3 border-b border-gray-200 bg-gray-50 flex-shrink-0">
          {[
            { key: 'files', label: 'File', icon: <FileText className="w-5 h-5" /> },
            { key: 'images', label: 'Ảnh', icon: <ImageIcon className="w-5 h-5" /> },
            { key: 'links', label: 'Link', icon: <LinkIcon className="w-5 h-5" /> }
          ].map((tab) => (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={`flex flex-col items-center justify-center gap-1.5 py-3 transition-colors
                ${activeTab === tab.key 
                  ? 'text-[#285C43] border-b-2 border-[#285C43] bg-white' 
                  : 'text-gray-500 hover:text-gray-800 hover:bg-gray-100'}`}
            >
              {tab.icon}
              <span className="text-xs font-semibold">{tab.label}</span>
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto custom-scrollbar bg-white">
          {mediaTabContent(activeTab)}
        </div>
      </div>

      {/* ================= MODAL: MEMBERS ================= */}
      <Modal
        title={<span className="font-bold">Thành viên ({conversation.members?.length || 0})</span>}
        open={isMembersOpen}
        onCancel={() => setIsMembersOpen(false)}
        footer={null}
        width={420}
      >
        <div className="max-h-96 overflow-y-auto custom-scrollbar space-y-1 mt-2">
          {(conversation.members || []).map((m) => {
            const u = m.user || {};
            const uid = u._id || m.user || m._id;
            const isMe = uid === currentUser?._id;
            const isManagerMember = m.role === 'manager';
            
            const canKick = isGroup && isCreator && !isMe && !isManagerMember;
            const memberAvatarUrl = getUserImageUrl(uid);

            return (
              <div key={uid} className="flex items-center gap-3 p-2 rounded-lg hover:bg-gray-50">
                <div className="relative">
                  {memberAvatarUrl ? (
                    <img 
                      src={memberAvatarUrl} 
                      onError={(e) => { e.target.style.display = 'none'; e.target.nextSibling.style.display = 'flex'; }}
                      className="w-9 h-9 rounded-full object-cover border border-gray-200" 
                    />
                  ) : null}
                  <div className={`w-9 h-9 rounded-full bg-brand-mint text-black flex items-center justify-center font-bold ${memberAvatarUrl ? 'hidden' : 'flex'}`}>
                    {u.fullName?.charAt(0) || <User className="w-4 h-4" />}
                  </div>
                  {isUserOnline(uid) && (
                    <span className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-green-500 border border-white" />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold text-black truncate">
                    {u.fullName || 'Unknown'} {isMe && <span className="text-gray-400 font-normal">(Bạn)</span>}
                  </p>
                  {isManagerMember && (
                    <p className="text-[10px] text-orange-600 font-bold flex items-center gap-1">
                      <Crown className="w-3 h-3" /> Trưởng nhóm
                    </p>
                  )}
                </div>
                
                {canKick && (
                  <Tooltip title="Mời ra khỏi nhóm">
                    <Popconfirm
                      title="Mời thành viên ra khỏi nhóm?"
                      onConfirm={() => handleKickMember(uid)}
                      okText="Mời ra"
                      cancelText="Hủy"
                      okButtonProps={{ danger: true }}
                    >
                      <button className="text-gray-400 hover:text-red-500 p-1.5 hover:bg-red-50 rounded transition">
                        <UserMinus className="w-4 h-4" />
                      </button>
                    </Popconfirm>
                  </Tooltip>
                )}
              </div>
            );
          })}
        </div>

        {isGroup && isManager && (
          <button
            onClick={() => {
              setIsMembersOpen(false);
              setIsTransferOpen(true);
            }}
            className="mt-4 w-full py-2 bg-black text-white rounded-lg text-sm font-bold hover:bg-gray-800 transition flex items-center justify-center gap-2"
          >
            <ShieldAlert className="w-4 h-4" /> Chuyển quyền trưởng nhóm
          </button>
        )}
      </Modal>

      {/* ================= MODAL: TRANSFER MANAGER ================= */}
      <Modal
        title={<span className="font-bold">Chuyển quyền trưởng nhóm</span>}
        open={isTransferOpen}
        onCancel={() => setIsTransferOpen(false)}
        onOk={handleTransferManager}
        okText="Chuyển quyền"
        cancelText="Hủy"
        okButtonProps={{ disabled: !newManagerId, className: 'bg-[#285C43]' }}
      >
        <p className="text-sm text-gray-500 mb-3">
          Chọn thành viên để trở thành trưởng nhóm mới. Bạn sẽ trở thành thành viên thường.
        </p>
        <div className="max-h-72 overflow-y-auto custom-scrollbar space-y-1">
          {(conversation.members || [])
            .filter((m) => {
              const id = m.user?._id || m.user || m._id;
              return id !== currentUser?._id;
            })
            .map((m) => {
              const u = m.user || {};
              const uid = u._id || m.user || m._id;
              const memberAvatarUrl = getUserImageUrl(uid);

              return (
                <div
                  key={uid}
                  onClick={() => setNewManagerId(uid)}
                  className={`flex items-center gap-3 p-2 rounded-lg cursor-pointer transition border-2 ${
                    newManagerId === uid
                      ? 'bg-green-50 border-[#285C43]'
                      : 'hover:bg-gray-50 border-transparent'
                  }`}
                >
                  {memberAvatarUrl ? (
                    <img 
                      src={memberAvatarUrl} 
                      onError={(e) => { e.target.style.display = 'none'; e.target.nextSibling.style.display = 'flex'; }}
                      className="w-8 h-8 rounded-full object-cover" 
                    />
                  ) : null}
                  <div className={`w-8 h-8 rounded-full bg-gray-200 flex items-center justify-center font-bold text-xs ${memberAvatarUrl ? 'hidden' : 'flex'}`}>
                    {u.fullName?.charAt(0)}
                  </div>
                  <span className="text-sm font-bold">{u.fullName}</span>
                </div>
              );
            })}
        </div>
      </Modal>

      {/* ================= MODAL: RENAME GROUP ================= */}
      <Modal
        title={<span className="font-bold">Đổi tên nhóm</span>}
        open={isRenameOpen}
        onCancel={() => setIsRenameOpen(false)}
        onOk={handleRenameGroup}
        okText="Lưu"
        cancelText="Hủy"
        okButtonProps={{ className: 'bg-[#285C43]' }}
      >
        <Input
          value={newGroupName}
          onChange={(e) => setNewGroupName(e.target.value)}
          placeholder="Nhập tên nhóm mới..."
          className="mt-3 h-10 rounded-lg"
          onPressEnter={handleRenameGroup}
        />
      </Modal>

      {/* ================= IMAGE PREVIEW ================= */}
      <ImagePreviewModal
        open={!!previewImage}
        image={previewImage}
        onClose={() => setPreviewImage(null)}
      />
    </div>
  );
}