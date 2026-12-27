// Đọc và rút gọn chuỗi số liệu. Không truy cập CSDL.
import { CHECKS } from "../../api/config/hec.js";

/** Số liệu thiếu (null, NaN, −901...) đổi thành null. */
export const clean = v => (Number.isFinite(v) && v > CHECKS.missing_below ? v : null);

export const timeAt = (s, i) => new Date(s.start).getTime() + i * s.interval_seconds * 1000;

/** Giá trị tại thời điểm t, nội suy tuyến tính giữa hai bước; null khi ngoài chuỗi hoặc thiếu số liệu. */
export const valueAt = (s, t) => {
    const x = (t - new Date(s.start).getTime()) / (s.interval_seconds * 1000);
    const i = Math.floor(x);
    if (i < 0 || x > s.values.length - 1) return null;
    const a = clean(s.values[i]);
    if (x === i || a === null) return a;
    const b = clean(s.values[i + 1]);
    return b === null ? null : a + (b - a) * (x - i);
};

/** Cắt chuỗi theo khoảng thời gian; trả về chỉ số [đầu, cuối). */
const range = (s, from, to) => {
    const t0 = new Date(s.start).getTime(), step = s.interval_seconds * 1000;
    const first = from == null ? 0 : Math.max(0, Math.ceil((from - t0) / step));
    const last = to == null ? s.values.length : Math.min(s.values.length, Math.floor((to - t0) / step) + 1);
    return [first, Math.max(first, last)];
};

/**
 * Rút gọn còn tối đa maxPoints điểm mà vẫn giữ giá trị lớn nhất và nhỏ nhất của từng nhóm, nên không mất đỉnh lũ.
 * Nhóm có số liệu thiếu được thêm một điểm null để biểu đồ đứt đoạn đúng chỗ.
 */
export const downsample = (s, { from, to, maxPoints }) => {
    const [first, last] = range(s, from, to);
    const n = last - first;
    const at = i => [timeAt(s, i), clean(s.values[i])];
    if (n <= maxPoints) return { sampled: false, points: Array.from({ length: n }, (_, k) => at(first + k)) };

    // Trừ sẵn hai điểm đầu và cuối của khoảng
    const buckets = Math.max(1, Math.floor((maxPoints - 2) / 3));
    const points = [at(first)];
    for (let b = 0; b < buckets; b++) {
        const lo = first + 1 + Math.floor(((n - 2) * b) / buckets), hi = first + 1 + Math.floor(((n - 2) * (b + 1)) / buckets);
        let min = -1, max = -1, gap = -1;
        for (let i = lo; i < hi; i++) {
            const v = clean(s.values[i]);
            if (v === null) { if (gap < 0) gap = i; continue; }
            if (min < 0 || v < s.values[min]) min = i;
            if (max < 0 || v > s.values[max]) max = i;
        }
        for (const i of [...new Set([min, max, gap])].filter(i => i >= 0).sort((a, b) => a - b)) points.push(at(i));
    }
    points.push(at(last - 1));
    return { sampled: true, points };
};
