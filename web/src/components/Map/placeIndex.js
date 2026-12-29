import mapApi from '../../api/mapApi';
import { toRain, toReservoirs, toStations } from '../../features/map2d/data';
import { loadJson } from '../../features/map2d/useGeoJson';

const plain = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase().trim();
let ready = null;

async function build() {
  const results = await Promise.allSettled([
    mapApi.getReservoirs().then(r => toReservoirs(r).map(x => ({ kind: 'reservoirs', id: x.id, name: x.name, lat: x.lat, lon: x.lon }))),
    mapApi.getWaterLevelStations().then(r => toStations(r).map(x => ({ kind: 'water', id: x.id, name: x.name, lat: x.lat, lon: x.lon }))),
    loadJson('/data/dt/admin_wards.geojson').then(g => g.features.map(({ properties: p }) => ({ kind: 'ward', id: p.code, name: p.name, lat: p.label_lat, lon: p.label_lon }))),
    mapApi.getRainStations().then(r => toRain(r).map(x => ({ kind: 'rain', id: x.id, name: x.name, lat: x.lat, lon: x.lon }))),
  ]);
  const places = results.flatMap(r => (r.status === 'fulfilled' ? r.value : [])).filter(p => p.name).map(p => ({ ...p, key: plain(p.name) }));
  if (!places.length) throw new Error('Không tải được danh sách địa điểm');
  if (results.some(r => r.status === 'rejected')) ready = null;      // lần sau tải lại để đủ nguồn
  return places;
}
export function loadPlaces() {
  ready ??= build().catch(e => { ready = null; throw e; });
  return ready;
}

/** Khớp đầu tên, đầu từ, rồi giữa từ; tối đa 8 kết quả. */
export function findPlaces(places, text) {
  const q = plain(text);
  if (!q) return [];
  const score = p => (p.key.startsWith(q) ? 0 : p.key.includes(` ${q}`) ? 1 : p.key.includes(q) ? 2 : 9);
  return places.map(p => [score(p), p]).filter(([s]) => s < 9).sort((a, b) => a[0] - b[0]).slice(0, 8).map(([, p]) => p);
}
