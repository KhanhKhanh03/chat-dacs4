import { ArrowDown, MessageCircle } from 'lucide-react';

/**
 * UnreadDivider — Divider "Tin nhắn chưa đọc"
 *
 * Dùng để chèn giữa các tin nhắn, đánh dấu vị trí bắt đầu của tin chưa đọc.
 *
 * Props:
 * - count: number — (optional) số tin chưa đọc, hiển thị badge
 * - showJumpButton: boolean — (optional) hiện nút "Jump to first unread"
 * - onJump: callback — khi click nút jump
 * - variant: 'divider' | 'button' — (optional) kiểu hiển thị
 */
export default function UnreadDivider({
  count = 0,
  showJumpButton = false,
  onJump,
  variant = 'divider',
}) {
  // ==================== VARIANT: BUTTON (nút nổi) ====================
  if (variant === 'button') {
    return (
      <button
        onClick={onJump}
        className="flex items-center gap-2 bg-black text-brand-mint px-4 py-2 rounded-full shadow-lg hover:bg-gray-800 transition text-xs font-bold"
      >
        <MessageCircle className="w-4 h-4" />
        <span>
          {count > 0 ? `${count} tin nhắn chưa đọc` : 'Tin nhắn chưa đọc'}
        </span>
        <ArrowDown className="w-4 h-4" />
      </button>
    );
  }

  // ==================== VARIANT: DIVIDER (mặc định) ====================
  return (
    <div className="flex items-center gap-3 my-4 select-none">
      <div className="flex-1 h-px bg-red-300" />
      <div className="flex items-center gap-1.5 bg-red-100 text-red-600 font-bold text-[11px] px-3 py-1 rounded-full whitespace-nowrap">
        <MessageCircle className="w-3 h-3" />
        <span>
          {count > 0 ? `${count} tin nhắn chưa đọc` : 'Tin nhắn chưa đọc'}
        </span>
        {showJumpButton && (
          <button
            onClick={onJump}
            className="ml-1 underline hover:text-red-700 transition"
            title="Cuộn tới tin chưa đọc đầu tiên"
          >
            Xem
          </button>
        )}
      </div>
      <div className="flex-1 h-px bg-red-300" />
    </div>
  );
}