import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import L from 'leaflet';
import { Marker, Popup, useMapEvents } from 'react-leaflet';
import { useMapFormat } from '../../map2d/format';
import { postIcon } from '../../map2d/icons';
import { pick } from '../../map2d/pick';
import { PostPopup } from '../../map2d/popups';

const icons = Object.fromEntries(['rain', 'water'].map(k => [k, new L.DivIcon({ className: 'm2-icon', html: `<i class="area-station area-station-${k}"></i>`, iconSize: [20, 20], iconAnchor: [10, 10], popupAnchor: [0, -10] })]));
const Row = ({ name, children }) => <div className="flex justify-between gap-4 border-t border-slate-200 py-1.5"><span className="text-slate-600">{name}</span><b className="text-right tabular-nums text-slate-900">{children}</b></div>;

/** Trạm chưa nối số liệu và tin ngập của người dân. */
export default function AreaMarkers({ info, layers, posts, markers }) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  return (
    <>
      {layers.stations && info.stations.map(s => (
        <Marker key={s.id} position={[s.lat, s.lon]} icon={icons[s.kind]} alt={s.name} ref={m => { if (m) markers.current[s.id] = m; else delete markers.current[s.id]; }}>
          <Popup maxWidth={280}>
            <div className="text-[13px] leading-relaxed text-slate-700">
              <h3 className="pr-6 text-base font-bold text-slate-900">{s.name}</h3>
              <p>{t(`areas.station.${s.kind}`)}, {s.place}</p>
              <p className="my-2 rounded-md bg-amber-50 px-2 py-1.5 font-medium text-amber-950">{t('areas.station.wait')}</p>
              <p>{t('areas.station.measures', { list: pick(s, 'measures', lang) })} {pick(s, 'note', lang)}</p>
              <p className="mt-1 text-xs text-slate-500">{t('areas.station.source', { name: pick(info, 'stationSource', lang) })}</p>
            </div>
          </Popup>
        </Marker>
      ))}
      {layers.posts && posts.map(p => <Marker key={p.id} position={[p.lat, p.lon]} icon={postIcon()} alt={t('mapPanel.communityFloodLayer')}><Popup maxWidth={320}><PostPopup p={p} /></Popup></Marker>)}
    </>
  );
}

/** Bấm vào một điểm bất kỳ: nơi này cao bao nhiêu, đầm lên tới đâu thì ngập. */
export function PointPopup({ grid, level, disabled }) {
  const { t } = useTranslation();
  const f = useMapFormat();
  const [at, setAt] = useState(null);
  useMapEvents({ click: e => { if (!disabled) setAt(e.latlng); } });
  if (!at || !grid || disabled) return null;
  const p = grid.at(at.lat, at.lng, level);
  if (!p) return null;
  return (
    <Popup key={`${at.lat},${at.lng}`} position={at} maxWidth={280} eventHandlers={{ remove: () => setAt(null) }}>
      <div className="w-60 text-[13px] text-slate-700">
        <h3 className="mb-1.5 pr-6 text-base font-bold text-slate-900">{t('areas.point.title')}</h3>
        {p.water ? <p>{t('areas.point.water')}</p> : (
          <>
            <Row name={t('areas.point.ground')}>{p.highGround ? t('areas.point.over', { value: 11 }) : `${f.number(p.ground, 1)} m`}</Row>
            <Row name={t('areas.point.threshold')}>{p.threshold == null ? t('areas.point.over', { value: 4 }) : `+${f.number(p.threshold, 1)} m`}</Row>
            <Row name={t('areas.point.depth')}>{f.number(p.depth, 1)} m</Row>
            <p className="mt-1 text-xs leading-relaxed text-slate-500">{t('areas.point.note')}</p>
          </>
        )}
      </div>
    </Popup>
  );
}
