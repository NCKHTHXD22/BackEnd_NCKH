import { useTranslation } from 'react-i18next';
import { FaLayerGroup } from 'react-icons/fa';
import { BASEMAPS } from '../../map2d/basemaps';
import { pick } from '../../map2d/pick';
import { Panel } from '../../map2d/panels/ui';

const Title = ({ children }) => <h3 className="mb-1 mt-4 text-[13px] font-bold text-slate-900">{children}</h3>;
const LAYER_IDS = ['flood', 'observed', 'roads', 'border', 'places', 'stations', 'posts'];

export default function AreaLayersPanel({ info, base, onBase, layers, setLayer, counts, errors, onClose }) {
  const { t, i18n } = useTranslation();
  const bases = [['own', pick(info.imagery, 'name', i18n.language)], ...Object.entries(BASEMAPS).map(([k, b]) => [k, t(b.labelKey)])];
  return (
    <Panel title={t('map2d.layers.title')} icon={<FaLayerGroup className="text-blue-600" />} onClose={onClose} closeLabel={t('map2d.close')}>
      <div className="-mt-4 p-3">
        <Title>{t('mapPanel.baseMapTitle')}</Title>
        <div className="grid grid-cols-2 gap-1.5">
          {bases.map(([key, name]) => (
            <button key={key} type="button" aria-pressed={base === key} onClick={() => onBase(key)}
              className={`min-h-10 rounded-lg border px-2 py-1.5 text-left text-[13px] font-medium leading-snug transition-colors first:col-span-2 ${base === key ? 'border-blue-600 bg-blue-50 text-blue-800' : 'border-slate-300 text-slate-700 hover:bg-slate-50'}`}>
              {name}
            </button>
          ))}
        </div>
        <Title>{t('areas.layers.title')}</Title>
        {LAYER_IDS.map(id => (
          <label key={id} className="flex min-h-9 cursor-pointer items-center gap-2.5 rounded-lg px-1.5 text-slate-800 hover:bg-slate-50">
            <input type="checkbox" className="h-4 w-4 shrink-0 accent-blue-600" checked={layers[id]} onChange={e => setLayer(id, e.target.checked)} />
            <span className="flex-1 leading-snug">{id === 'observed' ? pick(info.observed, 'name', i18n.language) : t(`areas.layers.${id}`)}</span>
            {errors.includes(id) ? <span className="text-xs text-red-700">{t('map2d.loadError')}</span> : counts[id] != null && <span className="text-xs tabular-nums text-slate-500">{counts[id]}</span>}
          </label>
        ))}
      </div>
    </Panel>
  );
}
