import dayjs from 'dayjs';
import { Check, CheckCheck } from 'lucide-react';

export default function MessageBubble({ message, isMine }) {
  const senderName = message.sender?.fullName || 'User';
  const senderAvatar = message.sender?.avatar;
  const timeString = dayjs(message.createdAt).format('HH:mm');

  // Giả lập trạng thái: nếu là tin nhắn của mình và id chẵn thì coi như đã đọc (để test UI)
  // Thực tế sẽ lấy từ trường message.isRead của database
  const isRead = message.isRead || false; 

  return (
    <div className={`flex ${isMine ? 'justify-end' : 'justify-start'} mb-3`}>
      <div className={`flex items-end gap-2 max-w-[75%] ${isMine ? 'flex-row-reverse' : 'flex-row'}`}>
        
        {/* Avatar (Chỉ hiện ở tin nhắn của người khác) */}
        {!isMine && (
          <div className="flex-shrink-0 mb-1">
            {senderAvatar ? (
              <img 
                src={senderAvatar} 
                alt={senderName} 
                className="w-8 h-8 rounded-full object-cover border-2 border-black" 
              />
            ) : (
              <div className="w-8 h-8 rounded-full bg-brand-mint text-black flex items-center justify-center text-xs font-bold border-2 border-black">
                {senderName.charAt(0)}
              </div>
            )}
          </div>
        )}

        {/* Nội dung tin nhắn */}
        <div className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}>
          
          {/* Tên người gửi (Chỉ hiện trong nhóm và không phải của mình) */}
          {!isMine && (
            <span className="text-[11px] font-bold text-gray-500 mb-1 ml-1">{senderName}</span>
          )}
          
          {/* BONG BÓNG CHAT */}
          <div 
            className={`px-4 py-2.5 text-[14px] leading-relaxed break-words whitespace-pre-wrap shadow-sm font-medium ${
              isMine 
                ? 'bg-brand-mint text-black rounded-2xl rounded-br-sm' // Tin của mình: Nền Mint Green, chữ Đen
                : 'bg-white border border-gray-200 text-black rounded-2xl rounded-bl-sm' // Tin người khác: Nền Trắng, viền xám, chữ Đen
            }`}
          >
            {message.content}
          </div>
          
          {/* THỜI GIAN & TRẠNG THÁI (Đã đọc / Chưa đọc) */}
          <div className={`flex items-center gap-1.5 mt-1 ${isMine ? 'mr-1 flex-row-reverse' : 'ml-1'}`}>
            <span className="text-[10px] text-gray-400 font-bold">
              {timeString}
            </span>
            
            {isMine && (
              <span className={`flex items-center ${isRead ? 'text-blue-500' : 'text-gray-400'}`}>
                {isRead ? (
                  <CheckCheck className="w-3.5 h-3.5" /> // Đã đọc (2 dấu tick xanh)
                ) : (
                  <Check className="w-3.5 h-3.5" />     // Chưa đọc (1 dấu tick xám)
                )}
              </span>
            )}
          </div>
        </div>

      </div>
    </div>
  );
}