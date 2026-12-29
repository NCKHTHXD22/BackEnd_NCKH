import { useTranslation } from 'react-i18next';
import { FaLayerGroup } from 'react-icons/fa';
import { pick } from '../pick';
import { BASEMAPS } from '../basemaps';
import useGeoJson from '../useGeoJson';
import { Panel } from './ui';

const GROUPS = [
  ['observe', ['rain', 'water', 'reservoirs']],
  ['community', ['posts']],
  ['geography', ['basin', 'rivers', 'wards', 'border', 'relief']],
];
const Title = ({ children }) => <h3 className="mb-1 mt-4 text-[13px] font-bold text-slate-900">{children}</h3>;

export default function LayersPanel({ settings, patch, setLayer, counts, errors, onClose }) {
  const { t, i18n } = useTranslation();
  const index = useGeoJson('/data/dt/flood_scenarios/index.json');
  const { layers, base, flood, floodOpacity } = settings;
  const scenarios = index.data?.scenarios ?? [];
  const options = past => scenarios.filter(s => s.id.startsWith('lu_') === past).map(s => <option key={s.id} value={s.id}>{pick(s, 'name', i18n.language)}</option>);

  return (
    <Panel title={t('map2d.layers.title')} icon={<FaLayerGroup className="text-blue-600" />} onClose={onClose} closeLabel={t('map2d.close')}>
      <div className="-mt-4 p-3">
        <Title>{t('mapPanel.baseMapTitle')}</Title>
        <div className="grid grid-cols-2 gap-1.5">
          {Object.entries(BASEMAPS).map(([key, b]) => (
            <button key={key} type="button" aria-pressed={base === key} onClick={() => patch({ base: key })}
              className={`min-h-10 rounded-lg border px-2 py-1.5 text-left text-[13px] font-medium leading-snug transition-colors ${base === key ? 'border-blue-600 bg-blue-50 text-blue-800' : 'border-slate-300 text-slate-700 hover:bg-slate-50'}`}>
              {t(b.labelKey)}
            </button>
          ))}
        </div>

        {GROUPS.map(([group, ids]) => (
          <div key={group}>
            <Title>{t(`map2d.layers.${group}`)}</Title>
            {ids.map(id => (
              <label key={id} className="flex min-h-9 cursor-pointer items-center gap-2.5 rounded-lg px-1.5 text-slate-800 hover:bg-slate-50">
                <input type="checkbox" className="h-4 w-4 accent-blue-600" checked={layers[id]} onChange={e => setLayer(id, e.target.checked)} />
                <span className="flex-1">{t(`map2d.layer.${id}`)}</span>
                {errors.includes(id) ? <span className="text-xs text-red-700">{t('map2d.loadError')}</span>
                  : counts[id] != null && <span className="text-xs tabular-nums text-slate-500">{counts[id]}</span>}
              </label>
            ))}
          </div>
        ))}

        <Title>{t('map2d.flood.title')}</Title>
        <p className="mb-2 text-xs leading-relaxed text-slate-600">{t('map2d.flood.hint')}</p>
        {index.error ? <p className="text-xs text-red-700">{t('map2d.loadError')}</p> : (
          <select value={flood} aria-label={t('map2d.flood.title')} onChange={e => patch({ flood: e.target.value })}
            className="h-10 w-full rounded-lg border border-slate-300 bg-white px-2 text-[13px] text-slate-800">
            <option value="">{t('map2d.flood.none')}</option>
            <optgroup label={t('map2d.flood.past')}>{options(true)}</optgroup>
            <optgroup label={t('map2d.flood.byAlarm')}>{options(false)}</optgroup>
          </select>
        )}
        {flood && errors.includes('flood') && <p className="mt-1.5 text-xs text-red-700">{t('map2d.loadError')}</p>}
        {flood && (
          <label className="mt-2 flex items-center gap-3 text-[13px] text-slate-700">
            {t('map2d.flood.opacity')}
            <input type="range" min="0.2" max="1" step="0.05" value={floodOpacity} onChange={e => patch({ floodOpacity: Number(e.target.value) })} className="flex-1 accent-blue-600" />
          </label>
        )}
      </div>
    </Panel>
  );
}
