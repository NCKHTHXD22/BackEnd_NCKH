import { useTranslation } from 'react-i18next';
import { FaChevronRight, FaCloudRain, FaTint, FaWater } from 'react-icons/fa';
import { MdWarning } from 'react-icons/md';
import { formatLakeName } from '../../../utils/lakeName';
import { useMapFormat } from '../format';
import { Panel } from './ui';

const LOOK = {
  3: { bar: 'border-l-red-600', tag: 'bg-red-100 text-red-800', icon: 'bg-red-100 text-red-700' },
  2: { bar: 'border-l-orange-500', tag: 'bg-orange-100 text-orange-900', icon: 'bg-orange-100 text-orange-700' },
  1: { bar: 'border-l-yellow-500', tag: 'bg-yellow-100 text-yellow-900', icon: 'bg-yellow-100 text-yellow-800' },
};
const ICON = { lake: <FaWater />, spill: <FaWater />, water: <FaTint />, rain: <FaCloudRain /> };

export default function AlertsPanel({ alerts, failed, loading, onPick, onClose }) {
  const { t, i18n } = useTranslation();
  const f = useMapFormat();
  const text = a => {
    const x = a.item, name = a.layer === 'reservoirs' ? formatLakeName(x.name, i18n.language) : x.name || t('map.noName');
    if (a.type === 'lake') {
      return [t(`map2d.alert.lake_${x.status}`, { name }), t('map2d.alert.lakeDetail', { level: f.number(x.level), max: f.number(x.alert.htl_forecast_max) })];
    }
    if (a.type === 'spill') return [t('map2d.alert.spill', { name }), t('map2d.alert.spillDetail', { spill: f.number(x.spill), release: f.number(x.release) })];
    if (a.type === 'water') return [t('map2d.alert.water', { name, alarm: 'I'.repeat(x.alarm) }), t('map2d.alert.waterDetail', { level: f.number(x.level), limit: f.number(x.thresholds[`level${x.alarm}`]) })];
    return [t('map2d.alert.rain', { name }), t('map2d.alert.rainDetail', { mm: f.number(x.mm, 1) })];
  };
  const missing = ['lakeAlerts', 'reservoirs', 'water', 'rain'].filter(n => failed.includes(n));

  return (
    <Panel title={t('mapPanel.disasterWarning')} icon={<MdWarning className="text-orange-600" size={18} />} onClose={onClose} closeLabel={t('map2d.close')}>
      {missing.length > 0 && (
        <p className="border-b border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">{t('map2d.alert.missing', { list: missing.map(n => t(`map2d.source.${n}`)).join(', ') })}</p>
      )}
      {alerts.length === 0 && (
        <p className="px-4 py-8 text-center text-slate-600">{t(loading ? 'map2d.loading' : missing.length ? 'map2d.alert.unknown' : 'map2d.alert.empty')}</p>
      )}
      <ul>
        {alerts.map(a => {
          const [title, detail] = text(a), look = LOOK[a.severity];
          return (
            <li key={a.id} className="border-b border-slate-200 last:border-0">
              <button type="button" onClick={() => onPick(a)} className={`flex w-full items-center gap-3 border-l-4 ${look.bar} px-3 py-2.5 text-left transition-colors hover:bg-slate-50`}>
                <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${look.icon}`}>{ICON[a.type]}</span>
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold leading-snug text-slate-900">{title}</span>
                  <span className="block text-xs leading-relaxed text-slate-600">{detail}</span>
                  <span className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span className={`rounded px-1.5 py-0.5 font-semibold ${look.tag}`}>{t(`map2d.severity.${a.severity}`)}</span>{f.time(a.time)}
                  </span>
                </span>
                <FaChevronRight className="shrink-0 text-slate-400" size={12} />
              </button>
            </li>
          );
        })}
      </ul>
      <p className="border-t border-slate-200 bg-slate-50 px-3 py-2 text-xs leading-relaxed text-slate-600">{t('map2d.alert.basis')}</p>
    </Panel>
  );
}
