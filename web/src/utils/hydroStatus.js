// Phân cấp mưa, mực nước, hồ chứa dùng chung cho bản đồ 2D và bản đồ số 3D, để một trạm luôn có cùng màu ở hai bản đồ.
export const GREY = '#94a3b8';                 // không có số liệu mới
export const STALE_MS = 6 * 3600e3;            // số liệu cũ hơn 6 giờ coi như không có
export const isStale = time => !time || Date.now() - new Date(time).getTime() > STALE_MS;

/** Cấp mưa: ngưỡng dưới (mm) và màu, từ lớn xuống nhỏ. */
export const RAIN_CLASSES = [
  { min: 100, color: '#7e22ce' },
  { min: 50, color: '#dc2626' },
  { min: 25, color: '#f97316' },
  { min: 10, color: '#eab308' },
];
export const RAIN_LIGHT = '#38bdf8';
export const RAIN_NONE = '#e2e8f0';
export function rainColor(mm) {
  if (mm == null) return GREY;
  return RAIN_CLASSES.find(c => mm >= c.min)?.color ?? (mm > 0 ? RAIN_LIGHT : RAIN_NONE);
}

export const ALARM_COLORS = ['#22c55e', '#eab308', '#f97316', '#dc2626'];   // dưới BĐ I, BĐ I, II, III
/** Màu chữ đọc rõ trên nền màu của trạm. */
export const inkOn = color => (['#eab308', RAIN_LIGHT, RAIN_NONE, '#f97316', '#f59e0b', '#22c55e'].includes(color) ? '#0f172a' : '#ffffff');
export const LEVEL_ONLY = '#3b82f6';           // có mực nước, chưa có ngưỡng báo động
/** Cấp báo động 0–3 theo ngưỡng BĐ I/II/III; null khi thiếu số liệu hoặc ngưỡng. */
export function alarmLevel(level, th) {
  if (level == null || th?.level1 == null) return null;
  if (th.level3 != null && level >= th.level3) return 3;
  if (th.level2 != null && level >= th.level2) return 2;
  return level >= th.level1 ? 1 : 0;
}

/** Mức cảnh báo hồ chứa do máy chủ tính (API /reservoir-alerts). */
export const LAKE_LEVELS = ['normal', 'watch', 'warning', 'danger'];
export const LAKE_COLORS = { normal: '#0284c7', watch: '#eab308', warning: '#f97316', danger: '#dc2626' };
