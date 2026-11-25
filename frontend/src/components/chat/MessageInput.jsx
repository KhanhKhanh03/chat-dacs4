import { useState, useRef, useEffect } from 'react';
import { Smile, Paperclip, Send, X, Loader2 } from 'lucide-react';
import EmojiPicker from 'emoji-picker-react';
import { useChat } from '../../contexts/ChatContext';

export default function MessageInput({ conversationId }) {
  const { sendMessage, sendFile } = useChat();
  
  const [text, setText] = useState('');
  const [showEmoji, setShowEmoji] = useState(false);
  const [file, setFile] = useState(null);
  const [isSending, setIsSending] = useState(false);
  
  const fileInputRef = useRef(null);
  const emojiPickerRef = useRef(null);
  const inputRef = useRef(null);

  // Đóng Emoji khi click ra ngoài
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (emojiPickerRef.current && !emojiPickerRef.current.contains(event.target)) {
        setShowEmoji(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Chọn Emoji
  const onEmojiClick = (emojiObject) => {
    setText((prev) => prev + emojiObject.emoji);
    setShowEmoji(false);
    inputRef.current?.focus(); // Focus lại vào ô nhập
  };

  // Chọn File
  const handleFileChange = (e) => {
    const selected = e.target.files[0];
    if (selected) setFile(selected);
  };

  // Gửi tin nhắn
  const handleSend = async () => {
    if ((!text.trim() && !file) || isSending) return;

    try {
      setIsSending(true);

      if (file) {
        await sendFile(conversationId, file);
        setFile(null);
        if (fileInputRef.current) fileInputRef.current.value = '';
      }
      
      if (text.trim()) {
        await sendMessage(conversationId, text.trim());
        setText('');
      }
    } catch (error) {
      console.error('Lỗi gửi tin nhắn:', error);
      alert('Không thể gửi tin nhắn!');
    } finally {
      setIsSending(false);
    }
  };

  // Nhấn Enter để gửi, Shift + Enter để xuống dòng
  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <div className="p-4 bg-white border-t border-gray-200 relative">
      {/* Hiển thị file đang chờ gửi */}
      {file && (
        <div className="flex items-center gap-2 mb-3 p-2 bg-blue-50 text-blue-700 rounded-lg w-fit max-w-full border border-blue-200">
          <Paperclip className="w-4 h-4 flex-shrink-0" />
          <span className="text-sm truncate max-w-[200px]" title={file.name}>
            {file.name}
          </span>
          <button 
            onClick={() => { setFile(null); if (fileInputRef.current) fileInputRef.current.value = ''; }}
            className="p-1 hover:bg-blue-200 rounded-full transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Thanh nhập tin nhắn */}
      <div className="flex items-end gap-2 bg-gray-50 border border-gray-300 rounded-2xl p-2 focus-within:border-blue-500 focus-within:ring-1 focus-within:ring-blue-500 transition-all">
        
        {/* Nút chọn File */}
        <button
          onClick={() => fileInputRef.current?.click()}
          className="p-2 text-gray-500 hover:text-blue-600 hover:bg-blue-50 rounded-full transition"
          title="Đính kèm file"
        >
          <Paperclip className="w-5 h-5" />
        </button>
        <input
          type="file"
          ref={fileInputRef}
          onChange={handleFileChange}
          className="hidden"
        />

        {/* Ô nhập văn bản */}
        <textarea
          ref={inputRef}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Nhập tin nhắn..."
          className="flex-1 bg-transparent border-none outline-none resize-none max-h-32 py-2 px-1 text-sm text-gray-800 placeholder-gray-400 custom-scrollbar"
          rows={1}
          style={{ minHeight: '40px' }}
        />

        {/* Nút chọn Emoji */}
        <div className="relative" ref={emojiPickerRef}>
          <button
            onClick={() => setShowEmoji(!showEmoji)}
            className={`p-2 rounded-full transition ${showEmoji ? 'bg-yellow-100 text-yellow-600' : 'text-gray-500 hover:text-yellow-600 hover:bg-yellow-50'}`}
            title="Biểu tượng cảm xúc"
          >
            <Smile className="w-5 h-5" />
          </button>

          {/* Bảng Emoji */}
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

        {/* Nút Gửi */}
        <button
          onClick={handleSend}
          disabled={(!text.trim() && !file) || isSending}
          className={`p-2.5 rounded-full transition-all flex items-center justify-center ${
            (text.trim() || file) 
              ? 'bg-blue-600 text-white hover:bg-blue-700 shadow-md' 
              : 'bg-gray-200 text-gray-400 cursor-not-allowed'
          }`}
          title="Gửi tin nhắn"
        >
          {isSending ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Send className="w-4 h-4 -ml-0.5" />
          )}
        </button>
      </div>
      
      <div className="text-center mt-2">
        <span className="text-[10px] text-gray-400">
          Nhấn <kbd className="font-sans font-bold">Enter</kbd> để gửi, <kbd className="font-sans font-bold">Shift + Enter</kbd> để xuống dòng
        </span>
      </div>
    </div>
  );
}