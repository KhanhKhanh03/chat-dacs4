/**
 * Helper tính nhãn ngày cho date separator trong chat.
 */

// Trả về key so sánh ngày: "YYYY-MM-DD" (local time)
export function getDateKey(dateInput) {
  const d = new Date(dateInput);
  if (isNaN(d.getTime())) return '';
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

// Trả về nhãn hiển thị: "Hôm nay" / "Hôm qua" / "Thứ Hai" / "15/03/2026"
export function getDateLabel(dateInput) {
  const d = new Date(dateInput);
  if (isNaN(d.getTime())) return '';

  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const msgStart = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const diffDays = Math.round((todayStart - msgStart) / (1000 * 60 * 60 * 24));

  if (diffDays === 0) return 'Hôm nay';
  if (diffDays === 1) return 'Hôm qua';
  if (diffDays > 1 && diffDays < 7) {
    const weekdays = ['Chủ Nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];
    return weekdays[d.getDay()];
  }

  const day = String(d.getDate()).padStart(2, '0');
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const year = d.getFullYear();
  return year === now.getFullYear() ? `${day}/${month}` : `${day}/${month}/${year}`;
}

// Kiểm tra 2 tin nhắn có cùng ngày không
export function isSameDay(a, b) {
  return getDateKey(a) === getDateKey(b);
}

// Kiểm tra 2 tin nhắn có cách nhau < 5 phút không (để gộp cụm)
export function isWithinMinutes(a, b, minutes = 5) {
  const ta = new Date(a).getTime();
  const tb = new Date(b).getTime();
  if (isNaN(ta) || isNaN(tb)) return false;
  return Math.abs(tb - ta) < minutes * 60 * 1000;
}