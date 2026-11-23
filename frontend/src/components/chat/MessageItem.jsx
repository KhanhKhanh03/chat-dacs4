import { useState } from 'react';
import {
  FileText, Download, ExternalLink, Image as ImageIcon, Loader2,
} from 'lucide-react';
import ImagePreviewModal from './ImagePreviewModal';

/**
 * MessageItem — Render nội dung 1 tin nhắn theo type
 *
 * Props:
 * - message: object tin nhắn { type, content, fileUrl, fileName, fileSize, linkPreview, ... }
 * - isMine: boolean — tin nhắn của mình hay người khác (để style)
 */
export default function MessageItem({ message, isMine }) {
  const [previewImage, setPreviewImage] = useState(null);

  if (!message) return null;

  // Hàm xử lý URL ảnh/file
  const getImageUrl = (url) => {
    if (!url || url === 'none') return null;
    return url.startsWith('data:') || url.startsWith('http') ? url : `http://localhost:5000${url}`;
  };

  // ==================== SYSTEM MESSAGE ====================
  if (message.type === 'system') {
    return (
      <div className="flex justify-center my-2">
        <span className="text-[11px] bg-gray-200 text-gray-600 font-semibold px-3 py-1 rounded-full italic">
          {message.content}
        </span>
      </div>
    );
  }

  // ==================== TEXT ====================
  if (message.type === 'text' || !message.type) {
    // Hàm phát hiện URL trong văn bản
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

    const fileUrl = getImageUrl(message.fileUrl);

    return (
      <a
        href={fileUrl}
        target="_blank"
        rel="noopener noreferrer"
        download={message.fileName}
        className={`flex items-center gap-2 p-2 rounded-lg transition min-w-[200px] ${
          isMine
            ? 'bg-white/40 hover:bg-white/60'
            : 'bg-gray-100 hover:bg-gray-200'
        }`}
      >
        <div className={`p-2 rounded-lg ${isMine ? 'bg-white/60' : 'bg-white'}`}>
          <FileText className={`w-5 h-5 ${isMine ? 'text-black' : 'text-gray-600'}`} />
        </div>
        <div className="flex-1 min-w-0">
          <p className={`text-xs font-bold truncate ${isMine ? 'text-black' : 'text-black'}`}>
            {message.fileName || 'File'}
          </p>
          <p className={`text-[10px] ${isMine ? 'text-black/60' : 'text-gray-500'}`}>
            {sizeText || 'Tải về'}
          </p>
        </div>
        <Download className={`w-4 h-4 flex-shrink-0 ${isMine ? 'text-black' : 'text-gray-500'}`} />
      </a>
    );
  }

  // ==================== IMAGE ====================
  if (message.type === 'image') {
    const imageUrl = getImageUrl(message.fileUrl);

    return (
      <>
        <div
          onClick={() =>
            setPreviewImage({ src: imageUrl, name: message.fileName })
          }
          className="cursor-pointer rounded-lg overflow-hidden max-w-[240px] hover:opacity-90 transition border border-black/10"
        >
          <img
            src={imageUrl}
            alt={message.fileName || 'image'}
            className="w-full h-auto object-cover max-h-64 bg-gray-100"
            loading="lazy"
            onError={(e) => {
              e.target.onerror = null;
              e.target.src = 'https://placehold.co/200x200?text=Loi+Anh';
            }}
          />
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
            <p
              className={`text-xs font-bold line-clamp-1 ${
                isMine ? 'text-black' : 'text-black'
              }`}
            >
              {preview.title}
            </p>
          )}
          {preview.description && (
            <p
              className={`text-[10px] line-clamp-2 mt-0.5 ${
                isMine ? 'text-black/70' : 'text-gray-500'
              }`}
            >
              {preview.description}
            </p>
          )}
          <div
            className={`flex items-center gap-1 mt-1 text-[10px] ${
              isMine ? 'text-blue-800' : 'text-blue-600'
            }`}
          >
            <ExternalLink className="w-3 h-3" />
            <span className="truncate">{message.content}</span>
          </div>
        </div>
      </a>
    );
  }

  // Fallback
  return (
    <p className={`text-sm ${isMine ? 'text-black' : 'text-black'}`}>
      {message.content || '[Tin nhắn không hỗ trợ]'}
    </p>
  );
}