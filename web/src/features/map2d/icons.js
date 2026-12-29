import L from 'leaflet';
import hydroDamImg from '../../assets/images/hydro-dam.png';
import { ALARM_COLORS, GREY, inkOn, LAKE_COLORS, LEVEL_ONLY, rainColor } from '../../utils/hydroStatus';

// Ghim mặc định của Leaflet (hộp gửi thông tin ngập dùng để chọn vị trí)
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
});

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const cache = new Map();
function icon(key, make) {
  if (!cache.has(key)) {
    const { html, size, anchor, popup } = make();
    cache.set(key, new L.DivIcon({ className: 'm2-icon', html, iconSize: size, iconAnchor: anchor, popupAnchor: popup }));
  }
  return cache.get(key);
}
const label = text => (text ? `<span class="m2-label">${esc(text)}</span>` : '');
const ROMAN = ['', 'I', 'II', 'III'];
const WAVE = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M2 9c1.7 1.5 3.3 1.5 5 0s3.3-1.5 5 0 3.3 1.5 5 0 3.3-1.5 5 0"/><path d="M2 16c1.7 1.5 3.3 1.5 5 0s3.3-1.5 5 0 3.3 1.5 5 0 3.3-1.5 5 0"/></svg>';

/** Mức chi tiết theo độ phóng: 0 toàn lưu vực, 1 vừa, 2 gần (hiện tên). */
export const tierOf = zoom => (zoom < 10 ? 0 : zoom < 12 ? 1 : 2);

/** Trạm mưa: chấm tròn tô theo lượng mưa. Mưa đáng kể thì to và ghi số mm; không mưa, thiếu số liệu chỉ là chấm nhỏ. */
export function rainIcon(mm, tier) {
  const color = rainColor(mm);
  if (mm == null || mm < (tier ? 1 : 10)) {
    const d = tier === 2 ? 14 : 10;
    return icon(`r0|${color}|${d}`, () => ({
      html: `<i class="m2-dot" style="background:${color}"></i>`, size: [d, d], anchor: [d / 2, d / 2], popup: [0, -d / 2],
    }));
  }
  const text = Math.round(mm), d = text >= 100 ? 32 : 26;
  return icon(`r|${text}`, () => ({
    html: `<b class="m2-rain" style="background:${color};color:${inkOn(color)}">${text}</b>`, size: [d, d], anchor: [d / 2, d / 2], popup: [0, -d / 2],
  }));
}

/** Trạm mực nước: ô vuông tô theo báo động, ghi I/II/III khi vượt ngưỡng (không chỉ dựa vào màu). */
export function waterIcon(s, tier, text) {
  const color = s.level == null ? GREY : s.alarm == null ? LEVEL_ONLY : ALARM_COLORS[s.alarm];
  const d = s.main || s.alarm > 0 ? 28 : 20;
  const caption = tier === 2 ? text : '';
  return icon(`w|${color}|${d}|${s.alarm}|${caption}`, () => ({
    html: `<b class="m2-water" style="background:${color};color:${inkOn(color)}">${ROMAN[s.alarm] || WAVE}</b>${label(caption)}`,
    size: [d, d], anchor: [d / 2, d / 2], popup: [0, -d / 2],
  }));
}

/** Hồ chứa: ghim có hình đập, viền theo mức cảnh báo của máy chủ, xám khi chưa biết mức. */
export function lakeIcon(status, tier, name) {
  const color = LAKE_COLORS[status] ?? GREY;
  const w = tier || status === 'danger' || status === 'warning' ? 34 : 26, h = Math.round(w * 1.24);
  const caption = tier === 2 ? name : '';
  const mark = ['warning', 'danger'].includes(status) ? '<em class="m2-mark" style="background:' + color + '">!</em>' : '';
  return icon(`l|${color}|${w}|${caption}`, () => ({
    html: `<div class="m2-pin" style="width:${w}px;height:${w}px;border-color:${color}"><img src="${hydroDamImg}" alt=""></div>${mark}${label(caption)}`,
    size: [w, h], anchor: [w / 2, h], popup: [0, -h + 2],
  }));
}

export const postIcon = () => icon('post', () => ({
  html: `<div class="m2-pin m2-pin-post"><span>${WAVE}</span></div>`, size: [30, 38], anchor: [15, 38], popup: [0, -36],
}));

export const hereIcon = () => icon('here', () => ({ html: '<i class="m2-here"></i>', size: [18, 18], anchor: [9, 9], popup: [0, -9] }));
