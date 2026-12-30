// Danh sách khu vực của web. Thêm một khu vực = thêm một mục ở đây.
//   status 'live': có trạm, hồ và API riêng, dùng trang bản đồ đầy đủ (page/Home/HomePage, features/digitalTwin).
//   status 'sim' : chưa có số liệu đo, dựng từ bộ tệp tĩnh ở dataUrl (mô tả trong area.json) và luôn ghi rõ là mô phỏng.
// Bộ tệp nặng nên để trên máy chủ API; chạy trên máy phát triển thì đọc từ web/public/data/areas.
const DATA = import.meta.env.DEV ? '/data/areas' : `${import.meta.env.VITE_API_URL}/area-data`;

export const AREAS = [
  { id: 'vgtb', status: 'live', province: 'Đà Nẵng', center: { lat: 16.0544, lng: 108.2022 } },
  { id: 'oloan', status: 'sim', province: 'Đắk Lắk', center: { lat: 13.272, lng: 109.27 }, dataUrl: `${DATA}/oloan` },
];
export const AREA_PARAM = 'khu';

/** Khu vực theo tham số ?khu=. Không ghi thì là lưu vực Vu Gia – Thu Bồn, để các liên kết cũ vẫn mở đúng. */
export const areaOf = params => AREAS.find(a => a.id === params.get(AREA_PARAM)) ?? AREAS[0];

/** Khu vực gần một điểm nhất: dùng để ghi đúng tỉnh vào tin ngập, dù người gửi đang mở khu vực khác. */
export const nearestArea = ({ lat, lng }) => AREAS.reduce((a, b) => (Math.hypot(b.center.lat - lat, b.center.lng - lng) < Math.hypot(a.center.lat - lat, a.center.lng - lng) ? b : a));

/** Đường dẫn giữ đúng khu vực: areaUrl('/', 'oloan', { muc: 1.2 }) → /?khu=oloan&muc=1.2 */
export function areaUrl(path, id, extra = {}) {
  const q = new URLSearchParams(id === AREAS[0].id ? {} : { [AREA_PARAM]: id });
  for (const [k, v] of Object.entries(extra)) if (v != null && v !== '') q.set(k, v);
  const s = q.toString();
  return s ? `${path}?${s}` : path;
}
