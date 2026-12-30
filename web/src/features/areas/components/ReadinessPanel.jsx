import { useTranslation } from 'react-i18next';
import { FaDatabase } from 'react-icons/fa';
import { Panel } from '../../map2d/panels/ui';
import { pick } from '../../map2d/pick';

const LOOK = { open: 'bg-emerald-100 text-emerald-900', sim: 'bg-amber-100 text-amber-950', wait: 'bg-slate-200 text-slate-800' };

/** Khu vực này đã có gì và còn chờ số liệu gì. */
export default function ReadinessPanel({ info, onClose }) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  return (
    <Panel title={t('areas.readiness.title')} icon={<FaDatabase className="text-blue-600" />} onClose={onClose} closeLabel={t('map2d.close')}>
      <p className="border-b border-slate-200 px-3 py-2.5 text-xs leading-relaxed text-slate-600">{t('areas.readiness.hint')}</p>
      <ul>
        {info.readiness.map(r => (
          <li key={r.name} className="border-b border-slate-200 px-3 py-2.5 last:border-0">
            <div className="flex items-start justify-between gap-3">
              <h3 className="font-semibold leading-snug text-slate-900">{pick(r, 'name', lang)}</h3>
              <span className={`shrink-0 rounded px-1.5 py-0.5 text-xs font-semibold ${LOOK[r.state]}`}>{t(`areas.readiness.${r.state}`)}</span>
            </div>
            <p className="mt-0.5 text-xs leading-relaxed text-slate-600">{pick(r, 'detail', lang)}</p>
          </li>
        ))}
      </ul>
      <p className="border-t border-slate-200 bg-slate-50 px-3 py-2 text-xs leading-relaxed text-slate-600">{info.credits}</p>
    </Panel>
  );
}
