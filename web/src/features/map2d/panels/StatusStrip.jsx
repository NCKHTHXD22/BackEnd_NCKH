import { useTranslation } from 'react-i18next';
import { FaCloudRain, FaSyncAlt, FaTint, FaWater } from 'react-icons/fa';
import { useMapFormat } from '../format';

const CHIP = 'pointer-events-auto flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 text-[13px] text-slate-700 transition-colors';

/** Tình hình hiện tại, đọc được ngay khi mở bản đồ: mưa lớn nhất, trạm vượt báo động, hồ cần chú ý, giờ cập nhật. */
export default function StatusStrip({ data, onFocus, onAlerts }) {
  const { t } = useTranslation();
  const f = useMapFormat();
  const { rain, water, reservoirs, loading, failed, updatedAt } = data;
  const top = rain.reduce((m, s) => (s.mm != null && s.mm > (m?.mm ?? 0) ? s : m), null);
  const measured = rain.some(s => s.mm != null);
  const graded = water.filter(s => s.alarm != null), over = graded.filter(s => s.alarm > 0);
  const known = reservoirs.filter(r => r.status), noted = known.filter(r => r.status !== 'normal');
  const first = loading && !updatedAt;

  return (
    <div className="pointer-events-none absolute inset-x-2 top-2 z-[1000] flex justify-center sm:left-[var(--rail,4rem)] sm:right-16 sm:top-3">
      <div className="pointer-events-auto flex max-w-full gap-1 overflow-x-auto rounded-xl bg-white/95 p-1 shadow-lg shadow-slate-900/10" role="group" aria-label={t('map2d.status.title')}>
        {first ? <span className={CHIP}>{t('map2d.loading')}</span> : (
          <>
            <button type="button" disabled={!top} onClick={() => onFocus('rain', top)} className={`${CHIP} enabled:hover:bg-slate-100`}>
              <FaCloudRain className="text-sky-600" />
              {top ? <span>{t('map2d.status.maxRain')} <b className="text-slate-900">{f.number(top.mm, 1)} mm</b>, {top.name}</span> : t(measured ? 'map2d.status.noRain' : 'map2d.status.noRainData')}
            </button>
            <button type="button" onClick={onAlerts} className={`${CHIP} hover:bg-slate-100 ${over.length ? 'bg-orange-100 text-orange-950' : ''}`}>
              <FaTint className={over.length ? 'text-orange-700' : 'text-blue-600'} />
              {graded.length ? <span>{t('map2d.status.overAlarm')} <b className="text-slate-900">{over.length}/{graded.length}</b></span> : t('map2d.status.noLevels')}
            </button>
            {known.length > 0 && (
              <button type="button" onClick={onAlerts} className={`${CHIP} hover:bg-slate-100 ${noted.length ? 'bg-orange-100 text-orange-950' : ''}`}>
                <FaWater className={noted.length ? 'text-orange-700' : 'text-blue-600'} /><span>{t('map2d.status.lakes')} <b className="text-slate-900">{noted.length}/{known.length}</b></span>
              </button>
            )}
          </>
        )}
        <button type="button" disabled={loading} onClick={() => data.reload()} title={t('map2d.status.reload')} className={`${CHIP} enabled:hover:bg-slate-100 ${failed.length ? 'bg-red-50 text-red-800' : ''}`}>
          <FaSyncAlt className={loading ? 'animate-spin' : ''} size={12} />
          {failed.length > 0 ? t('map2d.status.failed', { count: failed.length }) : updatedAt && t('map2d.status.updated', { time: f.clock(updatedAt) })}
        </button>
      </div>
    </div>
  );
}
