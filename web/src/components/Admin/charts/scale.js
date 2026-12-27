// Chia vạch cho trục biểu đồ. Không phụ thuộc React.
const HOUR = 3600e3, DAY = 24 * HOUR, VN = 7 * HOUR;
const TIME_STEPS = [1, 2, 3, 6, 12, 24, 48, 96, 168, 360, 720].map((h) => h * HOUR);

/** Vạch trục giờ: rơi vào giờ chẵn theo giờ Việt Nam, cách nhau ít nhất minGap điểm ảnh. */
export const timeTicks = (from, to, width, minGap = 72) => {
  const least = ((to - from) * minGap) / Math.max(width, 1);
  const step = TIME_STEPS.find((s) => s >= least) ?? 60 * DAY;
  const ticks = [];
  for (let t = Math.ceil((from + VN) / step) * step - VN; t <= to; t += step) ticks.push(t);
  return { step, ticks };
};

/** Vạch trục giá trị từ min đến max, khoảng 5 vạch, bước 1–2–2,5–5 × 10ⁿ. */
export const valueTicks = (min, max) => {
  const span = max - min || Math.abs(max) || 1;
  const power = 10 ** Math.floor(Math.log10(span / 5));
  const step = [1, 2, 2.5, 5, 10].map((k) => k * power).find((s) => span / s <= 5.5) ?? 10 * power;
  const lo = Math.floor(min / step) * step, hi = Math.max(Math.ceil(max / step) * step, lo + step);
  const ticks = [];
  for (let k = 0; lo + k * step <= hi + step / 1e6; k++) ticks.push(lo + k * step);
  return ticks;
};

/** Giá trị tại t: nội suy giữa hai điểm kề; null khi ngoài chuỗi hoặc một bên thiếu số liệu. points: [[t, v]] tăng dần. */
export const valueAt = (points, t) => {
  let lo = 0, hi = points.length - 1;
  if (hi < 0 || t < points[0][0] || t > points[hi][0]) return null;
  while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (points[mid][0] <= t) lo = mid; else hi = mid; }
  const [t0, a] = points[lo], [t1, b] = points[hi];
  if (t === t0 || t1 === t0) return a;
  if (t === t1) return b;
  return a == null || b == null ? null : a + ((b - a) * (t - t0)) / (t1 - t0);
};
