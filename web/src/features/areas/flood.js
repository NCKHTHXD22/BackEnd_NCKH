import { loadJson } from '../map2d/useGeoJson';

export const DRY = 0.01;                       // dưới mức này coi như mực nước bình thường
export const MIN_DEPTH = 0.02;                 // m, mỏng hơn thì chưa tính là ngập
export const DEPTHS = [                        // cận trên (m), màu vùng ngập, màu nhà ngập
  { to: 0.5, water: '#8fd3e8', house: '#f2c14e' },
  { to: 1, water: '#3b9fd1', house: '#ee7f2d' },
  { to: 2, water: '#1f6db3', house: '#d62f2f' },
  { to: Infinity, water: '#1b3f86', house: '#7a1f6b' },
];

/** Độ sâu (m) tại nơi có mặt nước bằng k × mực nước đầm và cao độ nền `ground`. */
export const depthAt = (level, { threshold, k, ground }) => (level > DRY && level > threshold ? Math.max(k * level - ground, 0) : 0);
export const roadFlooded = (road, level) => level > DRY && road.f.some(f => f < level);

/** Số liệu ngập theo mực nước đầm: diện tích, công trình, đường. */
export async function loadFlood(dataUrl) {
  const [houses, roads, areas] = await Promise.all(['nha_ngap', 'duong', 'dientich'].map(n => loadJson(`${dataUrl}/${n}.json`)));
  const stats = level => {
    let buildings = 0, inCommune = 0, deep = 0, metres = 0;
    if (level > DRY) {
      for (const [threshold, k, ground, commune, floors] of houses.d) {
        const d = depthAt(level, { threshold, k, ground });
        if (d <= MIN_DEPTH) continue;
        buildings++;
        if (commune === 0) inCommune++;
        if (d > 1 && floors < 2) deep++;
      }
      for (const r of roads) metres += (r.m * r.f.filter(f => f < level).length) / r.f.length;
    }
    const [km2, km2Commune] = level > DRY ? areas[(Math.round(level * 20) / 20).toFixed(2)] : [0, 0];
    return { km2, km2Commune, buildings, inCommune, deep, roadKm: metres / 1000 };
  };
  return { roads, stats };
}
