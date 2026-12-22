import { useState } from 'react';
import { Dropdown, message as antdMessage } from 'antd';
import { MoreVertical, Trash2, Check, CheckCheck, Reply, Pin, PinOff, FileText, Image as ImageIcon } from 'lucide-react';
import dayjs from 'dayjs';
import { useAuth } from '../../contexts/AuthContext';
import chatApi from '../../api/chatApi';
import MessageItem from './MessageItem';

// HÀM LẤY URL ẢNH QUA API GIẢI MÃ
const getUserImageUrl = (userId) => {
  if (!userId) return null;
  return `http://localhost:5000/api/users/${userId}/image/avatar`;
};

export default function MessageBubble({
  message,
  isMine,
  showAvatar,
  isFirstInGroup = true,   // ⭐ Tin đầu cụm (hiện avatar + tên)
  isLastInGroup = true,    // ⭐ Tin cuối cụm (hiện thời gian + trạng thái)
  isHighlighted,
  isSearchMatch,
  onReply,
  onPinUpdate,
}) {
  const { user: currentUser } = useAuth();
  const [isHovered, setIsHovered] = useState(false);
  const [imgError, setImgError] = useState(false);

  const isRevoked = message.deleted || message.type === 'system';

  // Chỉ cho phép thu hồi trong vòng 60 phút
  const canRevoke = isMine && !isRevoked && dayjs().diff(dayjs(message.createdAt), 'minute') <= 60;

  const handleRevoke = async () => {
    try {
      await chatApi.revokeMessage(message._id);
      antdMessage.success('Đã thu hồi tin nhắn');
    } catch (err) {
      antdMessage.error(err.response?.data?.message || 'Không thể thu hồi tin nhắn này');
    }
  };

  const handlePinToggle = async () => {
    try {
      if (message.isPinned) {
        await chatApi.unpinMessage(message._id);
        antdMessage.success('Đã bỏ ghim tin nhắn');
      } else {
        await chatApi.pinMessage(message._id);
        antdMessage.success('Đã ghim tin nhắn');
      }
      if (onPinUpdate) onPinUpdate();
    } catch (err) {
      antdMessage.error('Thao tác thất bại');
    }
  };

  // Cấu hình Menu 3 chấm
  const menuItems = [
    {
      key: 'reply',
      label: <span className="font-semibold">Trả lời</span>,
      icon: <Reply className="w-4 h-4" />,
      onClick: () => onReply && onReply(),
    },
    {
      key: 'pin',
      label: <span className="font-semibold">{message.isPinned ? 'Bỏ ghim' : 'Ghim tin nhắn'}</span>,
      icon: message.isPinned ? <PinOff className="w-4 h-4" /> : <Pin className="w-4 h-4" />,
      onClick: handlePinToggle,
    },
  ];

  if (canRevoke) {
    menuItems.push({
      key: 'revoke',
      label: <span className="text-red-500 font-bold">Thu hồi</span>,
      icon: <Trash2 className="w-4 h-4 text-red-500" />,
      onClick: handleRevoke,
    });
  }

  // Hàm xử lý URL ảnh
  const getImageUrl = (url) => {
    if (!url || url === 'none') return null;
    return url.startsWith('data:') || url.startsWith('http') ? url : `http://localhost:5000${url}`;
  };

  // ================= RENDER TIN NHẮN HỆ THỐNG / ĐÃ THU HỒI =================
  if (isRevoked) {
    return (
      <div className="flex justify-center my-2 w-full">
        <span className="text-[11px] bg-gray-200 text-gray-500 font-semibold px-3 py-1 rounded-full italic border border-gray-300">
          {message.content || 'Tin nhắn đã bị thu hồi'}
        </span>
      </div>
    );
  }

  const senderName = message.senderId?.fullName || message.sender?.fullName || 'User';
  const senderId = message.senderId?._id || message.senderId || message.sender?._id;
  const timeString = dayjs(message.createdAt).format('HH:mm');

  const isRead = message.readBy?.length > 0;
  const isDelivered = message.deliveredTo?.length > 0;

  // Màu nền bubble
  let bubbleClass = isMine
    ? 'bg-brand-mint text-black rounded-2xl rounded-br-sm'
    : 'bg-white text-black border border-gray-200 rounded-2xl rounded-bl-sm';

  if (isSearchMatch) {
    bubbleClass = isHighlighted
      ? 'bg-orange-400 text-white border-2 border-orange-500 shadow-md rounded-2xl'
      : 'bg-yellow-200 text-black border border-yellow-300 rounded-2xl';
  }

  // Bo góc nối tiếp khi là tin sau trong cụm
  let bubbleRadius = '';
  if (!isFirstInGroup) {
    bubbleRadius = isMine
      ? 'rounded-2xl rounded-tr-sm'
      : 'rounded-2xl rounded-tl-sm';
  }

  // Hàm lấy nội dung hiển thị của tin nhắn được Reply
  const getReplyPreviewText = (replyMsg) => {
    if (!replyMsg) return '';
    if (replyMsg.type === 'file') return `📎 ${replyMsg.fileName || 'File đính kèm'}`;
    if (replyMsg.type === 'image') return '🖼️ Hình ảnh';
    return replyMsg.content || 'Tin nhắn';
  };

  const avatarUrl = getUserImageUrl(senderId);

  // Cờ hiển thị
  const showAvatarAndName = showAvatar && !isMine && isFirstInGroup;
  const bottomSpacing = isFirstInGroup ? 'mb-3' : 'mb-1';
  const showTime = isLastInGroup || isHovered;

  return (
    <div
      className={`flex ${isMine ? 'justify-end' : 'justify-start'} ${bottomSpacing} group`}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      <div className={`flex items-start gap-2 max-w-[75%] ${isMine ? 'flex-row-reverse' : 'flex-row'}`}>

        {/* Cột avatar: luôn giữ chỗ để bubble thẳng hàng dọc */}
        {showAvatar && !isMine && (
          <div className="flex-shrink-0 w-8">
            {isFirstInGroup && (
              avatarUrl && !imgError ? (
                <img
                  src={avatarUrl}
                  alt={senderName}
                  onError={() => setImgError(true)}
                  className="w-8 h-8 rounded-full object-cover border-2 border-black bg-white"
                />
              ) : (
                <div className="w-8 h-8 rounded-full bg-brand-mint text-black flex items-center justify-center text-xs font-bold border-2 border-black">
                  {senderName.charAt(0)}
                </div>
              )
            )}
          </div>
        )}

        {/* Nội dung: tên (chỉ đầu cụm) + bubble + thời gian */}
        <div className={`flex flex-col min-w-0 ${isMine ? 'items-end' : 'items-start'}`}>

          {/* Tên người gửi — chỉ hiện ở tin đầu cụm */}
          {showAvatarAndName && (
            <span className="text-[11px] font-bold text-gray-500 mb-1 ml-1">
              {senderName}
            </span>
          )}

          <div className="flex items-center gap-2">
            {/* Nút Menu 3 chấm (chỉ hiện khi hover) */}
            {isHovered && (
              <Dropdown menu={{ items: menuItems }} trigger={['click']} placement={isMine ? "bottomLeft" : "bottomRight"}>
                <button className="p-1.5 rounded-full hover:bg-gray-200 text-gray-400 transition bg-white/50 shadow-sm opacity-0 group-hover:opacity-100">
                  <MoreVertical className="w-4 h-4" />
                </button>
              </Dropdown>
            )}

            {/* BONG BÓNG CHAT */}
            <div className={`px-4 py-2.5 text-[14px] leading-relaxed break-words shadow-sm font-medium ${bubbleClass} ${bubbleRadius}`}>

              {/* Khung trích dẫn tin nhắn được Reply */}
              {message.replyTo && (
                <div className={`mb-2 p-2 rounded-lg text-xs border-l-4 ${isMine ? 'bg-black/10 border-black/30 text-black/80' : 'bg-gray-100 border-gray-400 text-gray-600'}`}>
                  <p className="font-bold flex items-center gap-1 mb-0.5">
                    <Reply className="w-3 h-3" />
                    {message.replyTo.senderId?.fullName || 'Ai đó'}
                  </p>
                  <p className="truncate opacity-90 flex items-center gap-1">
                    {message.replyTo.type === 'file' && <FileText className="w-3 h-3" />}
                    {message.replyTo.type === 'image' && <ImageIcon className="w-3 h-3" />}
                    {getReplyPreviewText(message.replyTo)}
                  </p>
                </div>
              )}

              {/* Icon Ghim nhỏ */}
              {message.isPinned && (
                <div className={`flex items-center gap-1 text-[10px] mb-1 font-bold ${isMine ? 'text-yellow-900' : 'text-yellow-600'}`}>
                  <Pin className="w-3 h-3" /> Đã ghim
                </div>
              )}

              <MessageItem message={message} isMine={isMine} />
            </div>
          </div>

          {/* THỜI GIAN & TRẠNG THÁI — chỉ hiện ở tin cuối cụm hoặc khi hover */}
          <div
            className={`flex items-center gap-1.5 mt-1 ${isMine ? 'mr-1 flex-row-reverse' : 'ml-1'} transition-opacity ${
              showTime ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
            }`}
          >
            <span className="text-[10px] text-gray-400 font-bold">
              {timeString}
            </span>

            {isMine && (
              <span className="flex items-center gap-1">
                {isRead ? (
                  <>
                    <CheckCheck className="w-3 h-3 text-blue-500" />
                    <span className="text-[10px] text-blue-500 font-semibold">Đã xem</span>
                  </>
                ) : isDelivered ? (
                  <>
                    <CheckCheck className="w-3 h-3 text-gray-500" />
                    <span className="text-[10px] text-gray-500 font-semibold">Đã nhận</span>
                  </>
                ) : (
                  <>
                    <Check className="w-3 h-3 text-gray-400" />
                    <span className="text-[10px] text-gray-400 font-semibold">Đã gửi</span>
                  </>
                )}
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}