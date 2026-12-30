import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { loadFlood } from './flood';

const lastLevel = {};                          // mực nước đang xem của từng khu vực, giữ nguyên khi chuyển qua lại 2D và 3D

/** Mực nước đang xem (mở theo ?muc=) và bộ số liệu ngập của khu vực mô phỏng. */
export default function useAreaFlood(area, info) {
  const [params] = useSearchParams();
  const [level, setLevel] = useState(() => Math.min(Math.max(Number(params.get('muc') ?? lastLevel[area.id]) || 0, 0), 3));
  useEffect(() => { lastLevel[area.id] = level; }, [area, level]);
  const [state, setState] = useState({});
  useEffect(() => {
    if (!info) return undefined;
    let alive = true;
    loadFlood(area.dataUrl).then(flood => alive && setState({ flood })).catch(() => alive && setState({ error: true }));
    return () => { alive = false; };
  }, [area, info]);
  return { ...state, level, setLevel };
}
