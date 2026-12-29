import { alarmLevel, isStale } from '../../utils/hydroStatus';
import { RESERVOIRS } from '../../utils/reservoirs';

// Đưa bản ghi của các API về một dạng: tọa độ là số, chỗ thiếu số liệu là null (không ghi thành 0).
export const num = v => (v === null || v === undefined || v === '' || !Number.isFinite(Number(v)) ? null : Number(v));
const list = v => (Array.isArray(v) ? v : []);
/** "HỒ SÔNG TRANH 2" → "Hồ Sông Tranh 2"; tên viết thường sẵn thì giữ nguyên. */
const properName = s => (s && s === s.toLocaleUpperCase('vi')
  ? s.split(' ').map(w => (/\d/.test(w) ? w : w.charAt(0) + w.slice(1).toLocaleLowerCase('vi'))).join(' ') : s);
/** Tên hồ trong CSDL có nơi kèm chữ "Hồ", có nơi không: luôn trả về đúng một chữ "Hồ" ở đầu. */
const lakeTitle = s => (s ? `Hồ ${properName(s.normalize('NFC')).replace(/^hồ\s+/i, '')}` : s);
const placed = x => x.lat && x.lon;

export const toRain = rows => list(rows).map((s, i) => {
  const stale = isStale(s.lastUpdate);
  return {
    id: s.uuid ?? `rain-${i}`, uuid: s.uuid, name: s.name,
    lat: num(s.location?.lat ?? s.lat), lon: num(s.location?.lng ?? s.lng),
    mm: stale ? null : num(s.sumDepth), stale,
    time: s.lastUpdate ?? null,
    place: [s.address, s.area?.name && `${s.area.type ?? ''} ${s.area.name}`.trim()].filter(Boolean).join(', '),
  };
}).filter(placed);

export const toStations = rows => list(rows).map((s, i) => {
  const stale = isStale(s.level_time);
  const level = stale ? null : num(s.level);
  return {
    id: s.code ?? `water-${s.id ?? i}`, code: s.code, name: s.name, river: s.river,
    lat: num(s.location?.lat ?? s.lat), lon: num(s.location?.lng ?? s.lng),
    level, lastLevel: num(s.level), stale, time: s.level_time ?? null,
    alarm: alarmLevel(level, s.thresholds), thresholds: s.thresholds ?? null,
    main: s.kind === 'river_kttv',
  };
}).filter(placed);

const configOf = r => RESERVOIRS[r.Id_Lake]
  ?? Object.values(RESERVOIRS).find(c => [r.Lake_Name, r.name].some(n => n && n.toLowerCase() === c.name.toLowerCase()));

export const toReservoirs = (rows, alerts) => {
  const alertOf = new Map(list(alerts).map(a => [Number(a.lake_id), a]));
  return list(rows).map(r => {
    // Tuyến đập trong utils/reservoirs.js chính xác hơn tọa độ trong CSDL (CSDL giữ tọa độ lấy mưa cho mô hình)
    const at = configOf(r);
    const alert = alertOf.get(Number(r.Id_Lake));
    const level = num(r.htl);
    return {
      id: Number(r.Id_Lake), name: lakeTitle(r.name || r.Lake_Name), address: r.address,
      lat: at?.lat ?? num(r.lat ?? r.location?.coordinates?.[1]), lon: at?.lon ?? num(r.lon ?? r.location?.coordinates?.[0]),
      inflow: num(r.qvao), release: num(r.luuluongxa), spill: num(r.q_spillway),
      level: level > 0 ? level : null,           // CSDL ghi 0 khi chưa có mực nước
      time: r.lastUpdate ?? null, stale: isStale(r.lastUpdate),
      // Cảnh báo tính từ hơn 6 giờ trước không còn đúng với hiện tại
      alert: alert && !isStale(alert.checked_at) ? alert : null,
      status: alert && !isStale(alert.checked_at) && alert.is_active !== false ? alert.alert_level : alert ? 'normal' : null,
      // Dạng LakeModal đang đọc
      raw: { ...r, Q_to_Lake: num(r.qvao) ?? 0, Q_discharge: num(r.luuluongxa) ?? 0, WaterLevel_Upstream: level ?? 0, Total_Q_discharge: num(r.luuluongxa) ?? 0 },
    };
  }).filter(placed);
};

export const toPosts = rows => list(rows).filter(p => p.status === 'approved').map(p => ({
  ...p, id: p._id, lat: num(p.location?.latitude), lon: num(p.location?.longitude),
})).filter(placed);

/** Việc cần chú ý trên bản đồ, nặng trước. severity: 3 nguy hiểm, 2 cảnh báo, 1 theo dõi. */
export function buildAlerts({ rain, water, reservoirs }) {
  const out = [];
  for (const r of reservoirs) {
    const severity = { danger: 3, warning: 2, watch: 1 }[r.status];
    if (severity) out.push({ id: `lake-${r.id}`, type: 'lake', layer: 'reservoirs', severity, item: r, time: r.alert.checked_at });
    if (!r.stale && r.spill > 0) out.push({ id: `spill-${r.id}`, type: 'spill', layer: 'reservoirs', severity: 2, item: r, time: r.time });
  }
  for (const s of water) if (s.alarm > 0) out.push({ id: `water-${s.id}`, type: 'water', layer: 'water', severity: s.alarm, item: s, time: s.time });
  for (const s of rain) if (s.mm >= 50) out.push({ id: `rain-${s.id}`, type: 'rain', layer: 'rain', severity: s.mm >= 100 ? 3 : 2, item: s, time: s.time });
  return out.sort((a, b) => b.severity - a.severity);
}
