import { useTranslation } from 'react-i18next';
import { pick } from '../pick';
import { useMapFormat } from '../format';
import useGeoJson from '../useGeoJson';

/** Nhắc rằng vùng ngập đang xem là trận lũ đã qua hoặc kịch bản, không phải ngập lúc này. */
export default function FloodBanner({ id, onClose }) {
  const { t, i18n } = useTranslation();
  const f = useMapFormat();
  const { data } = useGeoJson(`/data/dt/flood_scenarios/${id}/meta.json`);
  if (!data) return null;
  return (
    <div className="absolute inset-x-14 top-14 z-[999] mx-auto flex w-fit max-w-[calc(100%-7rem)] items-center gap-3 rounded-xl bg-amber-100 py-1.5 pl-3 pr-1.5 text-[13px] leading-snug text-amber-950 shadow-lg shadow-slate-900/10 sm:top-16">
      <p><b>{pick(data, 'title', i18n.language)}</b>, {f.number(data.max.area_km2, 0)} km². {t(id.startsWith('lu_') ? 'map2d.flood.notNowPast' : 'map2d.flood.notNowScenario')}</p>
      <button type="button" onClick={onClose} className="h-8 shrink-0 rounded-lg px-2.5 font-semibold hover:bg-amber-200">{t('map2d.flood.off')}</button>
    </div>
  );
}
