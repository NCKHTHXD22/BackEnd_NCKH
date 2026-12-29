import { useEffect, useState } from 'react';

const files = new Map();      // mỗi tệp chỉ tải một lần trong phiên
export function loadJson(url) {
  if (!files.has(url)) {
    files.set(url, fetch(url).then(r => { if (!r.ok) throw new Error(`${url}: ${r.status}`); return r.json(); })
      .catch(e => { files.delete(url); throw e; }));
  }
  return files.get(url);
}

/** Tệp JSON tĩnh, chỉ tải khi cần (enabled). Trả về { data, error }. */
export default function useGeoJson(url, enabled = true) {
  const [state, setState] = useState({});
  useEffect(() => {
    if (!enabled || !url) return undefined;
    let alive = true;
    loadJson(url).then(data => alive && setState({ url, data })).catch(() => alive && setState({ url, error: true }));
    return () => { alive = false; };
  }, [url, enabled]);
  return enabled && state.url === url ? state : {};
}
