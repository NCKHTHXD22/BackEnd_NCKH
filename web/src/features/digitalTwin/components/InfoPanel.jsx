import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { FaInfoCircle } from 'react-icons/fa';
import { FIELDS, fmt, pick } from '../data/fields.js';
import { PANEL, PANEL_HEAD, CloseButton } from './ui.jsx';
import StationLive from './StationLive.jsx';
import LakeModal from '../../../components/Map/LakeModal';
import { useMapFormat } from '../../map2d/format';
import { LAKE_COLORS } from '../../../utils/hydroStatus';
import { getAdminToken } from '../../../services/auth';

/** Số liệu hiện tại của hồ, cùng nguồn với bản đồ 2D. */
function LakeNow({ r }) {
  const { t } = useTranslation();
  const f = useMapFormat();
  return (
    <section className="mb-3 rounded-xl bg-blue-50 p-2.5">
      <div className="flex items-center justify-between gap-2 text-xs text-slate-600">
        <span>{t('map3d.lakeNow', { time: f.time(r.time) })}</span>
        {r.status && <span className="inline-flex shrink-0 items-center gap-1.5 font-semibold text-slate-800"><i className="h-2.5 w-2.5 rounded-full" style={{ background: LAKE_COLORS[r.status] }} />{t(`map2d.lakeLevel.${r.status}`)}</span>}
      </div>
      <dl className="mt-1.5 grid grid-cols-3 gap-2">
        {[['digitalTwin.sim.qIn', r.inflow, 'm³/s'], ['digitalTwin.sim.qOut', r.release, 'm³/s'], ['digitalTwin.field.level_m', r.level, 'm']].map(([k, v, unit]) => (
          <div key={k} className="flex flex-col-reverse">
            <dt className="text-xs text-slate-600">{t(k)}</dt>
            <dd className="text-base font-bold leading-tight tabular-nums text-slate-900">{f.number(v, 1)} <span className="text-xs font-normal text-slate-600">{unit}</span></dd>
          </div>
        ))}
      </dl>
      {r.stale && <p className="mt-1.5 text-xs text-amber-900">{t('map3d.lakeStale')}</p>}
    </section>
  );
}

// Bảng thông tin khi bấm vào một đối tượng. Với hồ chứa, thẻ "Hiện trạng" và "Dự báo" nhúng đúng các tab
// của bảng vận hành hồ 2D (LakeModal): Tổng quan + Vận hành (admin, có mô phỏng đập) và Dự báo.
export default function InfoPanel({ info, related, onClose, onGoto, onOpenLake, lakeData, lakeNow, className = '', wideClassName = '' }) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const [tab, setTab] = useState('info');
  useEffect(() => setTab(info?.tab ?? 'info'), [info?.props?.code, info?.tab]);
  if (!info) return null;
  const { layer, props } = info;
  const fields = (FIELDS[layer.id] ?? []).filter(([k]) => props[k] != null && props[k] !== '');
  const isLake = layer.id === 'reservoirs';
  const isStation = layer.id === 'wl_stations' || layer.id === 'rain_stations';
  // Chỉ hiện thẻ có nội dung: hồ chứa có cả hiện trạng và dự báo, trạm quan trắc có hiện trạng
  const TABS = [['info', 'tabInfo'], ...(isLake || isStation ? [['live', 'tabLive']] : []), ...(isLake ? [['fc', 'tabForecast']] : [])];
  const wide = isLake && tab !== 'info';
  const isAdmin = !!getAdminToken();
  const lakeId = props.lake_id;

  return (
    <div className={`${PANEL} flex flex-col animate-fade-in ${wide ? wideClassName : className}`}>
      <div className={PANEL_HEAD}>
        <div className="min-w-0">
          <p className="text-xs font-medium text-slate-500 flex items-center gap-1.5"><FaInfoCircle className="text-blue-600" /> {pick(layer, 'name', lang)}</p>
          <h2 className="text-base font-bold text-slate-800 leading-snug break-words">{props.name ?? props.code}</h2>
          <code className="text-xs text-slate-500">{props.code}</code>
        </div>
        <CloseButton onClick={onClose} label={t('digitalTwin.info.close')} />
      </div>
      <div className={`flex gap-1 px-3 pt-3 ${TABS.length < 2 ? 'hidden' : ''}`}>
        {TABS.map(([k, key]) => (
          <button key={k} onClick={() => setTab(k)}
            className={`px-3 h-8 rounded-lg text-xs font-semibold transition-colors ${tab === k ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-blue-50 hover:text-blue-700'}`}>
            {t(`digitalTwin.info.${key}`)}
          </button>
        ))}
      </div>
      <div className="p-3 overflow-y-auto">
        {tab === 'info' && (
          <>
            {isLake && lakeNow && <LakeNow r={lakeNow} />}
            {fields.length ? (
              <table className="w-full text-[13px]">
                <tbody>
                  {fields.map(([k, unit]) => (
                    <tr key={k} className="border-b border-slate-100 last:border-0">
                      <th className="text-left font-normal text-slate-500 py-1.5 pr-2 align-top w-[52%]">{t(`digitalTwin.field.${k}`)}</th>
                      <td className="py-1.5 font-medium text-slate-800">
                        {unit === 'enum' ? t(`digitalTwin.enum.${k}.${props[k]}`)
                          : <>{fmt(props[k], lang)}{unit ? ` ${t(`digitalTwin.unit.${unit}`)}` : ''}</>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : <p className="text-xs text-slate-500">{t('digitalTwin.info.noProps')}</p>}
            {layer.id === 'reservoirs' && props.has_spec === false && (
              <p className="mt-2 text-xs bg-amber-50 text-amber-900 rounded-md px-2.5 py-2">{t('digitalTwin.info.noSpec')}</p>
            )}
            {(related.length > 0 || (layer.id === 'reservoirs' && onOpenLake)) && (
              <>
                <h4 className="mt-3 mb-1.5 text-xs font-bold text-slate-600">{t('digitalTwin.info.related')}</h4>
                <div className="flex flex-wrap gap-1.5">
                  {layer.id === 'reservoirs' && onOpenLake && (
                    <button onClick={() => onOpenLake(props.lake_id)}
                      className="min-h-10 px-3 rounded-lg text-[13px] font-semibold bg-blue-600 text-white hover:bg-blue-700">
                      {t('digitalTwin.info.openLake')}
                    </button>
                  )}
                  {related.map(r => (
                    <button key={r.code} onClick={() => onGoto(r.layerId, r.code)}
                      className="min-h-10 px-3 rounded-lg text-[13px] font-semibold bg-white border border-blue-200 text-blue-700 hover:bg-blue-50">
                      {t(r.labelKey)}
                    </button>
                  ))}
                </div>
              </>
            )}
            {layer.source && <p className="mt-3 text-xs text-slate-500">{t('digitalTwin.info.source', { src: pick(layer, 'source', lang) })}</p>}
          </>
        )}
        {tab === 'live' && isStation && <StationLive layerId={layer.id} props={props} />}
        {wide && !lakeData && <p className="text-xs text-slate-500 animate-pulse-soft">{t('digitalTwin.info.loadingLake')}</p>}
        {wide && lakeData && (
          <div className="-mx-3 -mb-3 border-t border-slate-100">
            {tab === 'live' && (
              <>
                <LakeModal embedded tab="overview" lakeId={lakeId} lakeData={lakeData} />
                {isAdmin
                  ? <div className="border-t border-slate-200"><LakeModal embedded tab="operation" lakeId={lakeId} lakeData={lakeData} /></div>
                  : <p className="mx-6 mb-6 -mt-2 text-xs bg-violet-50 text-violet-900 rounded-md px-2.5 py-2">{t('digitalTwin.info.operationAdminOnly')}</p>}
              </>
            )}
            {tab === 'fc' && <LakeModal embedded tab="forecast" lakeId={lakeId} lakeData={lakeData} />}
          </div>
        )}
      </div>
    </div>
  );
}
