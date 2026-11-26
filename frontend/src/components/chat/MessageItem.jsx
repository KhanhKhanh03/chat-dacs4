import { useState, useEffect, useRef } from 'react';
import axiosClient from '../../api/axiosClient';
import {
  FileText, Download, ExternalLink, Loader2,
} from 'lucide-react';
import ImagePreviewModal from './ImagePreviewModal';

// =========================================================
// HÀM SỬA LỖI FONT TIẾNG VIỆT TRIỆT ĐỂ
// =========================================================
const fixFileNameEncoding = (str) => {
  if (!str) return 'Tệp đính kèm';

  // Bổ sung ký tự ♦ ♣ ♥ ♠ vào danh sách nhận diện lỗi
  const mojibakePattern = /Ã|Â|Ä|Å|áº|á»|â€|ðŸ|♦|♣|♥|♠/;

  if (!mojibakePattern.test(str)) {
    return str;
  }

  try {
    const bytes = Uint8Array.from(
      Array.from(str, (char) => char.charCodeAt(0))
    );

    const decoded = new TextDecoder('utf-8', {
      fatal: true
    }).decode(bytes);

    // Nếu giải mã thành công và không còn ký tự lỗi
    if (decoded && !/[♦♣♥♠]/.test(decoded)) {
      return decoded;
    }
  } catch (error) {
    // Nếu TextDecoder lỗi, thử dùng escape/unescape
    try {
      return decodeURIComponent(escape(str));
    } catch (e) {
      // ignore
    }
  }

  return str;
};

/**
 * MessageItem — Render nội dung 1 tin nhắn theo type (Text, File, Image, Link)
 */
export default function MessageItem({ message, isMine }) {
  const [previewImage, setPreviewImage] = useState(null);
  const [imageSrc, setImageSrc] = useState(null);
  const [loadingImage, setLoadingImage] = useState(false);
  const [downloadingFile, setDownloadingFile] = useState(false);
  
  const imageUrlRef = useRef(null);

  // Tự động tải ảnh qua Axios (có kèm token) để giải mã AES
  useEffect(() => {
    if (message?.type === 'image' && message._id) {
      setLoadingImage(true);
      setImageSrc(null);
      
      axiosClient.get(`/chat/images/${message._id}`, { responseType: 'blob' })
        .then((res) => {
          const url = URL.createObjectURL(res.data);
          imageUrlRef.current = url;
          setImageSrc(url);
        })
        .catch((err) => {
          // Bỏ qua lỗi 404 trong console cho đỡ rác mắt
          if (err.response?.status !== 404) {
            console.error('Lỗi tải ảnh:', err);
          }
        })
        .finally(() => {
          setLoadingImage(false);
        });
    }
    
    // Cleanup URL object khi unmount hoặc đổi tin nhắn
    return () => {
      if (imageUrlRef.current) {
        URL.revokeObjectURL(imageUrlRef.current);
        imageUrlRef.current = null;
      }
    };
  }, [message?._id, message?.type]);

  if (!message) return null;

  // Sửa tên file nếu có lỗi font
  const displayFileName = fixFileNameEncoding(message.fileName);

  // ==================== SYSTEM / THU HỒI ====================
  if (message.type === 'system' || message.deleted) {
    return (
      <div className="flex justify-center my-2">
        <span className="text-[11px] bg-gray-200 text-gray-600 font-semibold px-3 py-1 rounded-full italic">
          {message.deleted ? 'Tin nhắn đã bị thu hồi' : message.content}
        </span>
      </div>
    );
  }

  // ==================== TEXT ====================
  if (message.type === 'text' || !message.type) {
    const urlRegex = /(https?:\/\/[^\s]+)/g;
    const parts = message.content?.split(urlRegex) || [];

    return (
      <p className={`text-sm whitespace-pre-wrap break-words leading-relaxed ${isMine ? 'text-black' : 'text-black'}`}>
        {parts.map((part, i) => {
          if (part.match(urlRegex)) {
            return (
              <a
                key={i}
                href={part}
                target="_blank"
                rel="noopener noreferrer"
                className="text-blue-600 underline hover:text-blue-800 break-all"
              >
                {part}
              </a>
            );
          }
          return <span key={i}>{part}</span>;
        })}
      </p>
    );
  }

  // ==================== FILE ====================
  if (message.type === 'file') {
    const sizeText = message.fileSize
      ? message.fileSize > 1024 * 1024
        ? `${(message.fileSize / (1024 * 1024)).toFixed(1)} MB`
        : `${(message.fileSize / 1024).toFixed(1)} KB`
      : '';

    const handleDownloadFile = async () => {
      setDownloadingFile(true);
      try {
        const res = await axiosClient.get(`/chat/files/${message._id}/download`, {
          responseType: 'blob',
        });
        const url = window.URL.createObjectURL(new Blob([res.data]));
        const link = document.createElement('a');
        link.href = url;
        link.setAttribute('download', displayFileName); // Tải về với tên đã fix font
        document.body.appendChild(link);
        link.click();
        link.remove();
        window.URL.revokeObjectURL(url);
      } catch (err) {
        console.error('Lỗi tải file:', err);
        alert('Không thể tải file, vui lòng thử lại!');
      } finally {
        setDownloadingFile(false);
      }
    };

    return (
      <button
        onClick={handleDownloadFile}
        disabled={downloadingFile}
        className={`flex items-center gap-2 p-2 rounded-lg transition min-w-[200px] text-left ${
          isMine ? 'bg-white/40 hover:bg-white/60' : 'bg-gray-100 hover:bg-gray-200'
        }`}
      >
        <div className={`p-2 rounded-lg ${isMine ? 'bg-white/60' : 'bg-white'}`}>
          <FileText className={`w-5 h-5 ${isMine ? 'text-black' : 'text-gray-600'}`} />
        </div>
        <div className="flex-1 min-w-0">
          <p className={`text-xs font-bold truncate ${isMine ? 'text-black' : 'text-black'}`} title={displayFileName}>
            {displayFileName}
          </p>
          <p className={`text-[10px] ${isMine ? 'text-black/60' : 'text-gray-500'}`}>
            {sizeText || 'Tải về'}
          </p>
        </div>
        {downloadingFile ? (
          <Loader2 className="w-4 h-4 flex-shrink-0 animate-spin text-gray-500" />
        ) : (
          <Download className={`w-4 h-4 flex-shrink-0 ${isMine ? 'text-black' : 'text-gray-500'}`} />
        )}
      </button>
    );
  }

  // ==================== IMAGE ====================
  if (message.type === 'image') {
    return (
      <>
        <div
          onClick={() => {
            if (imageSrc) setPreviewImage({ src: imageSrc, name: displayFileName });
          }}
          className={`rounded-lg overflow-hidden max-w-[240px] border border-black/10 ${
            imageSrc ? 'cursor-pointer hover:opacity-90 transition' : ''
          }`}
        >
          {loadingImage ? (
            <div className="w-[240px] h-40 bg-gray-200 animate-pulse flex items-center justify-center">
              <Loader2 className="w-6 h-6 animate-spin text-gray-400" />
            </div>
          ) : imageSrc ? (
            <img
              src={imageSrc}
              alt={displayFileName}
              className="w-full h-auto object-cover max-h-64 bg-gray-100"
              loading="lazy"
            />
          ) : (
            // Khung thay thế khi ảnh lỗi (không có viền đỏ chói)
            <div className="w-[200px] h-12 bg-black/5 flex items-center justify-center text-[11px] text-black/50 rounded-lg italic">
              Ảnh không khả dụng
            </div>
          )}
        </div>
        <ImagePreviewModal
          open={!!previewImage}
          image={previewImage}
          onClose={() => setPreviewImage(null)}
        />
      </>
    );
  }

  // ==================== LINK ====================
  if (message.type === 'link') {
    const preview = message.linkPreview || {};
    return (
      <a
        href={message.content}
        target="_blank"
        rel="noopener noreferrer"
        className={`flex flex-col rounded-lg overflow-hidden border transition min-w-[240px] max-w-[280px] ${
          isMine
            ? 'border-black/20 hover:border-black/40 bg-white/20'
            : 'border-gray-200 hover:border-gray-300 bg-gray-50'
        }`}
      >
        {preview.image && (
          <img
            src={preview.image}
            alt={preview.title || 'preview'}
            className="w-full h-28 object-cover"
          />
        )}
        <div className="p-2">
          {preview.title && (
            <p className={`text-xs font-bold line-clamp-1 ${isMine ? 'text-black' : 'text-black'}`}>
              {preview.title}
            </p>
          )}
          {preview.description && (
            <p className={`text-[10px] line-clamp-2 mt-0.5 ${isMine ? 'text-black/70' : 'text-gray-500'}`}>
              {preview.description}
            </p>
          )}
          <div className={`flex items-center gap-1 mt-1 text-[10px] ${isMine ? 'text-blue-800' : 'text-blue-600'}`}>
            <ExternalLink className="w-3 h-3" />
            <span className="truncate">{message.content}</span>
          </div>
        </div>
      </a>
    );
  }

  // Fallback (Trường hợp không xác định được type)
  return (
    <p className={`text-sm ${isMine ? 'text-black' : 'text-black'}`}>
      {message.content || '[Tin nhắn không hỗ trợ]'}
    </p>
  );
}