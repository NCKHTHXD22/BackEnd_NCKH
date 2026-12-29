import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CircleMarker, Polyline, useMapEvents } from 'react-leaflet';
import { createPortal } from 'react-dom';
import { useMapFormat } from './format';

const INK = '#be123c';
const DOT = { color: '#fff', weight: 2, fillColor: INK, fillOpacity: 1, interactive: false };
const BTN = 'h-8 rounded-lg border border-slate-300 px-2.5 text-[13px] font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-40';

/** Đo khoảng cách theo đường gấp khúc: mỗi lần bấm bản đồ thêm một điểm. */
export default function MeasureTool({ host, onClose }) {
  const { t } = useTranslation();
  const f = useMapFormat();
  const [points, setPoints] = useState([]);
  const map = useMapEvents({ click: e => setPoints(p => [...p, e.latlng]) });
  const meters = points.slice(1).reduce((sum, p, i) => sum + map.distance(points[i], p), 0);
  const total = meters < 1000 ? `${f.number(meters, 0)} m` : `${f.number(meters / 1000)} km`;
  return (
    <>
      <Polyline positions={points} pathOptions={{ color: INK, weight: 3, interactive: false }} />
      {points.map((p, i) => <CircleMarker key={i} center={p} radius={5} pathOptions={DOT} />)}
      {host && createPortal(
        <div className="absolute inset-x-2 top-14 z-[1001] mx-auto flex w-fit max-w-[calc(100%-1rem)] flex-wrap items-center justify-center gap-2 rounded-xl bg-white px-3 py-2 text-[13px] text-slate-700 shadow-lg shadow-slate-900/15 sm:top-16" role="status">
          {points.length < 2 ? t('map2d.measure.hint') : <span>{t('map2d.measure.total')} <b className="text-slate-900">{total}</b></span>}
          <button type="button" className={BTN} disabled={!points.length} onClick={() => setPoints(p => p.slice(0, -1))}>{t('map2d.measure.undo')}</button>
          <button type="button" className={BTN} onClick={onClose}>{t('map2d.measure.done')}</button>
        </div>, host)}
    </>
  );
}
