import { useCallback, useEffect, useState } from 'react';
import { BASEMAPS } from './basemaps';

const KEY = 'map2d.settings';
const DEFAULTS = {
  base: 'admin',
  layers: { rain: true, water: true, reservoirs: true, posts: false, basin: true, rivers: false, wards: false, border: true, relief: false },
  flood: '', floodOpacity: 0.75,
};

const clean = s => ({
  base: BASEMAPS[s?.base] ? s.base : DEFAULTS.base,
  layers: Object.fromEntries(Object.entries(DEFAULTS.layers).map(([k, on]) => [k, typeof s?.layers?.[k] === 'boolean' ? s.layers[k] : on])),
  flood: typeof s?.flood === 'string' ? s.flood : '',
  floodOpacity: s?.floodOpacity >= 0.2 && s.floodOpacity <= 1 ? s.floodOpacity : DEFAULTS.floodOpacity,
});

// Liên kết chia sẻ (?layers=rain,water&base=google&flood=lu_2025) thắng lựa chọn đã nhớ trên máy
function initial(params) {
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem(KEY)); } catch { /* trình duyệt chặn localStorage */ }
  const s = clean({ ...saved, flood: '' });      // lớp ngập là kịch bản: không tự bật lại ở lần mở sau
  if (params.get('layers') !== null) {
    const on = params.get('layers').split(',');
    s.layers = Object.fromEntries(Object.keys(DEFAULTS.layers).map(k => [k, on.includes(k)]));
  }
  if (BASEMAPS[params.get('base')]) s.base = params.get('base');
  if (/^\w+$/.test(params.get('flood') ?? '')) s.flood = params.get('flood');
  return s;
}

/** Lớp đang bật, bản đồ nền, vùng ngập đang xem; nhớ trên trình duyệt. */
export default function useMapSettings(params) {
  const [settings, setSettings] = useState(() => initial(params));
  useEffect(() => {
    try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch { /* bỏ qua */ }
  }, [settings]);
  const patch = useCallback(p => setSettings(s => ({ ...s, ...p })), []);
  const setLayer = useCallback((id, on) => setSettings(s => (s.layers[id] === on ? s : { ...s, layers: { ...s.layers, [id]: on } })), []);
  return { settings, patch, setLayer };
}

export function shareUrl(view, { layers, base, flood }) {
  const q = new URLSearchParams({ lat: view.lat.toFixed(5), lon: view.lon.toFixed(5), zoom: view.zoom, base, layers: Object.keys(layers).filter(k => layers[k]).join(',') });
  if (flood) q.set('flood', flood);
  return `${window.location.origin}/?${q}`;
}
