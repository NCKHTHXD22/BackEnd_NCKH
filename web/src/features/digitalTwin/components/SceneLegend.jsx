import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FaChevronDown, FaChevronUp } from 'react-icons/fa';
import { LAKE_COLORS } from '../../../utils/hydroStatus';
import { pick } from '../data/fields.js';

// Lớp vẽ bằng chấm trên bản đồ thì mẫu màu cũng tròn
const POINTS = ['rain_stations', 'wl_stations', 'reservoirs', 'forecast'];

const Swatch = ({ color, ring, round, children }) => (
  <li className="inline-flex items-center gap-1.5">
    <i className={`inline-block h-3 w-3 shrink-0 ${ring ? 'rounded-full border-[3px]' : `${round ? 'rounded-full' : 'rounded-[3px]'} border border-slate-500/50`}`} style={ring ? { borderColor: color } : { background: color }} />{children}
  </li>
);

/** Chú giải của các lớp đang bật, theo danh mục lớp. Lớp ngập có chú giải ngay trên thanh thời gian. */
export default function SceneLegend({ catalog, state, lakeAlerts, folded }) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const [open, setOpen] = useState(() => !folded && window.innerWidth >= 1024 && window.innerHeight >= 700);
  const shown = (catalog?.groups ?? []).flatMap(g => catalog.layers.filter(l => l.group === g && l.legend && l.id !== 'flood_hand' && state[l.id]?.visible && state[l.id].status === 'ready'));
  if (!shown.length) return null;
  return (
    <section aria-label={t('map2d.legend.title')} className={`pointer-events-auto max-w-full rounded-xl bg-white/95 text-xs text-slate-700 shadow-lg shadow-slate-900/20 sm:w-[270px] ${folded ? 'sm:mr-14' : ''}`}>
      <button type="button" aria-expanded={open} onClick={() => setOpen(o => !o)} className="flex h-9 w-full items-center justify-between gap-3 px-3 text-[13px] font-semibold text-slate-900">
        {t('map2d.legend.title')} {open ? <FaChevronDown size={11} /> : <FaChevronUp size={11} />}
      </button>
      {open && (
        <div className="max-h-[min(36vh,20rem)] space-y-2.5 overflow-y-auto px-3 pb-3">
          {shown.map(l => (
            <div key={l.id}>
              <h3 className="mb-1 font-semibold text-slate-900">{pick(l, 'name', lang)}</h3>
              <ul className="flex flex-wrap gap-x-3 gap-y-1">
                {l.legend.map(x => <Swatch key={x.label} round={POINTS.includes(l.id)} color={x.color}>{pick(x, 'label', lang)}</Swatch>)}
                {l.id === 'reservoirs' && lakeAlerts && ['watch', 'warning', 'danger'].map(k => <Swatch key={k} ring color={LAKE_COLORS[k]}>{t(`map2d.lakeLevel.${k}`)}</Swatch>)}
              </ul>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
