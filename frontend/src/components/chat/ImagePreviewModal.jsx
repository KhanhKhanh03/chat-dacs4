import { useState, useEffect, useRef, useCallback } from 'react';
import {
  X, Download, ZoomIn, ZoomOut, RotateCcw, ChevronLeft, ChevronRight,
} from 'lucide-react';

/**
 * ImagePreviewModal — Modal xem ảnh full-size
 *
 * Props:
 * - open: boolean
 * - image: { src, name } — ảnh hiện tại
 * - images: array [{ src, name }] — (optional) danh sách ảnh để điều hướng
 * - initialIndex: number — (optional) vị trí bắt đầu trong `images`
 * - onClose: callback đóng modal
 */
export default function ImagePreviewModal({
  open,
  image,
  images,
  initialIndex = 0,
  onClose,
}) {
  const [scale, setScale] = useState(1);
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const [currentIndex, setCurrentIndex] = useState(initialIndex);
  const [isDragging, setIsDragging] = useState(false);
  const dragStartRef = useRef({ x: 0, y: 0 });
  const containerRef = useRef(null);

  // Danh sách ảnh để điều hướng
  const list = images && images.length > 0 ? images : image ? [image] : [];
  const currentImage = list[currentIndex] || image;

  // Reset khi mở/đổi ảnh
  useEffect(() => {
    if (open) {
      setScale(1);
      setPosition({ x: 0, y: 0 });
      setCurrentIndex(initialIndex || 0);
    }
  }, [open, initialIndex]);

  // Reset khi đổi ảnh
  useEffect(() => {
    setScale(1);
    setPosition({ x: 0, y: 0 });
  }, [currentIndex]);

  // Khóa scroll body khi mở
  useEffect(() => {
    if (open) {
      const prev = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      return () => {
        document.body.style.overflow = prev;
      };
    }
  }, [open]);

  // Keyboard shortcuts
  useEffect(() => {
    if (!open) return;
    const handleKey = (e) => {
      if (e.key === 'Escape') onClose?.();
      if (e.key === 'ArrowLeft') goPrev();
      if (e.key === 'ArrowRight') goNext();
      if (e.key === '+' || e.key === '=') zoomIn();
      if (e.key === '-') zoomOut();
      if (e.key === '0') resetZoom();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, currentIndex, list.length]);

  // ==================== ZOOM ====================
  const zoomIn = () => setScale((s) => Math.min(s + 0.25, 5));
  const zoomOut = () => setScale((s) => Math.max(s - 0.25, 0.5));
  const resetZoom = () => {
    setScale(1);
    setPosition({ x: 0, y: 0 });
  };

  // Cuộn chuột để zoom
  const handleWheel = useCallback(
    (e) => {
      e.preventDefault();
      if (e.deltaY < 0) zoomIn();
      else zoomOut();
    },
    []
  );

  // ==================== PAN (DRAG) ====================
  const handleMouseDown = (e) => {
    if (scale <= 1) return; // chỉ kéo khi đã zoom
    setIsDragging(true);
    dragStartRef.current = {
      x: e.clientX - position.x,
      y: e.clientY - position.y,
    };
  };

  const handleMouseMove = (e) => {
    if (!isDragging) return;
    setPosition({
      x: e.clientX - dragStartRef.current.x,
      y: e.clientY - dragStartRef.current.y,
    });
  };

  const handleMouseUp = () => setIsDragging(false);

  // ==================== NAVIGATION ====================
  const goPrev = () => {
    if (list.length <= 1) return;
    setCurrentIndex((i) => (i - 1 + list.length) % list.length);
  };
  const goNext = () => {
    if (list.length <= 1) return;
    setCurrentIndex((i) => (i + 1) % list.length);
  };

  // ==================== DOWNLOAD ====================
  const handleDownload = async () => {
    if (!currentImage?.src) return;
    try {
      // Nếu same-origin → dùng fetch blob để đảm bảo tải về
      const res = await fetch(currentImage.src);
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = currentImage.name || 'image';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      // Fallback: mở tab mới
      window.open(currentImage.src, '_blank');
    }
  };

  if (!open || !currentImage) return null;

  return (
    <div
      className="fixed inset-0 z-[9999] bg-black/90 flex flex-col"
      onClick={onClose}
    >
      {/* ================= TOOLBAR ================= */}
      <div
        className="flex items-center justify-between px-4 py-3 text-white flex-shrink-0"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-sm font-medium truncate max-w-xs">
            {currentImage.name || 'Ảnh'}
          </span>
          {list.length > 1 && (
            <span className="text-xs text-white/60">
              ({currentIndex + 1}/{list.length})
            </span>
          )}
        </div>

        <div className="flex items-center gap-1">
          <button
            onClick={zoomOut}
            className="p-2 rounded-lg hover:bg-white/10 transition"
            title="Thu nhỏ (-)"
          >
            <ZoomOut className="w-5 h-5" />
          </button>
          <span className="text-xs w-12 text-center font-mono">
            {Math.round(scale * 100)}%
          </span>
          <button
            onClick={zoomIn}
            className="p-2 rounded-lg hover:bg-white/10 transition"
            title="Phóng to (+)"
          >
            <ZoomIn className="w-5 h-5" />
          </button>
          <button
            onClick={resetZoom}
            className="p-2 rounded-lg hover:bg-white/10 transition"
            title="Reset (0)"
          >
            <RotateCcw className="w-5 h-5" />
          </button>
          <div className="w-px h-6 bg-white/20 mx-1" />
          <button
            onClick={handleDownload}
            className="p-2 rounded-lg hover:bg-white/10 transition"
            title="Tải về"
          >
            <Download className="w-5 h-5" />
          </button>
          <button
            onClick={onClose}
            className="p-2 rounded-lg hover:bg-white/10 transition ml-1"
            title="Đóng (Esc)"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* ================= IMAGE AREA ================= */}
      <div
        ref={containerRef}
        className="flex-1 relative overflow-hidden flex items-center justify-center"
        onWheel={handleWheel}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
        onClick={(e) => e.stopPropagation()}
        style={{ cursor: scale > 1 ? (isDragging ? 'grabbing' : 'grab') : 'default' }}
      >
        {/* Nút điều hướng */}
        {list.length > 1 && (
          <>
            <button
              onClick={goPrev}
              className="absolute left-4 top-1/2 -translate-y-1/2 bg-white/10 hover:bg-white/20 text-white p-3 rounded-full transition z-10"
              title="Ảnh trước (←)"
            >
              <ChevronLeft className="w-6 h-6" />
            </button>
            <button
              onClick={goNext}
              className="absolute right-4 top-1/2 -translate-y-1/2 bg-white/10 hover:bg-white/20 text-white p-3 rounded-full transition z-10"
              title="Ảnh sau (→)"
            >
              <ChevronRight className="w-6 h-6" />
            </button>
          </>
        )}

        {/* Ảnh */}
        <img
          src={currentImage.src}
          alt={currentImage.name || 'preview'}
          draggable={false}
          className="select-none max-w-full max-h-full object-contain transition-transform duration-100"
          style={{
            transform: `translate(${position.x}px, ${position.y}px) scale(${scale})`,
            cursor: scale > 1 ? (isDragging ? 'grabbing' : 'grab') : 'default',
          }}
          onClick={(e) => e.stopPropagation()}
        />
      </div>

      {/* ================= HINT ================= */}
      <div className="text-center text-white/50 text-xs py-2 flex-shrink-0">
        Cuộn chuột để zoom · Kéo để di chuyển · ← → để chuyển ảnh · Esc để đóng
      </div>
    </div>
  );
}