/**
 * Tính mức độ ưu tiên (priority) của task.
 * 
 * Quy tắc:
 * - Nếu task đang ở cột 'review' hoặc 'done': Tính từ lúc task được chuyển sang cột đó (updatedAt) đến deadline.
 * - Nếu task đang ở cột 'todo' hoặc 'in_progress': Tính từ thời điểm hiện tại (now) đến deadline.
 * 
 * Phân loại:
 * - late   : Đã quá hạn (thời điểm tính > deadline)
 * - high   : Còn <= 2 ngày
 * - medium : Còn <= 14 ngày (2 tuần)
 * - low    : Còn > 14 ngày
 * 
 * @param {Date|string} deadline - Hạn chót của task
 * @param {string} status - Trạng thái hiện tại của task ('todo', 'in_progress', 'review', 'done')
 * @param {Date|string} [updatedAt] - Thời điểm cập nhật gần nhất (dùng cho review/done)
 * @param {Date} [now=new Date()] - Thời điểm hiện tại
 * @returns {'late'|'high'|'medium'|'low'}
 */
function calcPriority(deadline, status, updatedAt, now = new Date()) {
  if (!deadline) return 'low';

  const deadlineMs = new Date(deadline).getTime();
  if (Number.isNaN(deadlineMs)) return 'low';

  let compareMs;

  // Nếu task ở cột review hoặc done, tính từ lúc cập nhật trạng thái (updatedAt)
  if ((status === 'review' || status === 'done') && updatedAt) {
    const updatedMs = new Date(updatedAt).getTime();
    compareMs = Number.isNaN(updatedMs) ? now.getTime() : updatedMs;
  } else {
    // Các trường hợp còn lại tính theo thời điểm hiện tại
    compareMs = now.getTime();
  }

  const diffMs = deadlineMs - compareMs;

  // Đã quá hạn
  if (diffMs < 0) return 'late';

  const days = diffMs / (1000 * 60 * 60 * 24);

  if (days <= 2) return 'high';
  if (days <= 14) return 'medium';
  return 'low';
}

/**
 * Trả về thứ hạng số của priority để dùng cho việc sắp xếp.
 * Thứ tự: late (0) → high (1) → medium (2) → low (3)
 * 
 * @param {'late'|'high'|'medium'|'low'} priority 
 * @returns {number}
 */
function priorityRank(priority) {
  const map = { late: 0, high: 1, medium: 2, low: 3 };
  return map[priority] ?? 3;
}

module.exports = { calcPriority, priorityRank };