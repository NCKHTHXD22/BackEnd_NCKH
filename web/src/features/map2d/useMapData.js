import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import mapApi from '../../api/mapApi';
import { buildAlerts, toPosts, toRain, toReservoirs, toStations } from './data';

const REFRESH_MS = 10 * 60e3;                 // cùng nhịp với lớp trạm của bản đồ 3D
const SOURCES = {
  rain: mapApi.getRainStations, water: mapApi.getWaterLevelStations, reservoirs: mapApi.getReservoirs,
  lakeAlerts: mapApi.getReservoirAlerts, posts: mapApi.getPublicPosts,
};

/** Số liệu của bản đồ: tự tải lại mỗi 10 phút khi trang đang mở. Nguồn nào lỗi thì giữ số liệu lần trước và được nêu tên trong `failed`. */
export default function useMapData() {
  const [raw, setRaw] = useState({});
  const [failed, setFailed] = useState([]);
  const [loading, setLoading] = useState(true);
  const [updatedAt, setUpdatedAt] = useState(null);
  const lastTry = useRef(0);
  const alive = useRef(true);

  const reload = useCallback(async (names = Object.keys(SOURCES)) => {
    if (names.length > 1) lastTry.current = Date.now();
    setLoading(true);
    const results = await Promise.allSettled(names.map(n => SOURCES[n]()));
    if (!alive.current) return;
    // API trả về thứ không phải danh sách (vd. trang lỗi HTML) cũng là lỗi
    const good = names.filter((_, i) => results[i].status === 'fulfilled' && Array.isArray(results[i].value));
    setRaw(r => ({ ...r, ...Object.fromEntries(good.map(n => [n, results[names.indexOf(n)].value])) }));
    setFailed(f => [...f.filter(n => !names.includes(n)), ...names.filter(n => !good.includes(n))]);
    if (names.length > 1 && good.length) setUpdatedAt(new Date());
    setLoading(false);
  }, []);

  useEffect(() => {
    alive.current = true;
    reload();
    const tick = () => { if (!document.hidden && Date.now() - lastTry.current >= REFRESH_MS) reload(); };
    const timer = setInterval(tick, 30e3);
    document.addEventListener('visibilitychange', tick);
    return () => { alive.current = false; clearInterval(timer); document.removeEventListener('visibilitychange', tick); };
  }, [reload]);

  const data = useMemo(() => {
    const d = { rain: toRain(raw.rain), water: toStations(raw.water), reservoirs: toReservoirs(raw.reservoirs, raw.lakeAlerts), posts: toPosts(raw.posts) };
    return { ...d, alerts: buildAlerts(d) };
  }, [raw]);

  return { ...data, loading, failed, updatedAt, reload };
}
