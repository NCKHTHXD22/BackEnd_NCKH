import { loadJson } from '../map2d/useGeoJson';

const plain = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase().trim();

/** Nguồn cho ô tìm kiếm khi đang ở khu vực mô phỏng: địa danh và trạm trong area.json. */
export async function loadAreaPlaces(area) {
  const info = await loadJson(`${area.dataUrl}/area.json`);
  const [lat, lon] = [0, 1].map(i => (info.bounds2d[0][i] + info.bounds2d[1][i]) / 2);
  return [
    { kind: 'ward', id: info.id, name: info.commune, lat, lon },
    ...info.places.map(p => ({ kind: 'place', id: p.name, name: p.name, lat: p.lat, lon: p.lon })),
    ...info.stations.map(s => ({ kind: s.kind, id: s.id, name: s.name, lat: s.lat, lon: s.lon })),
  ].map(p => ({ ...p, key: plain(p.name) }));
}
