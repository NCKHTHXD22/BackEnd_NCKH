import { useTranslation } from 'react-i18next';
import { FaEye, FaLayerGroup, FaSlidersH } from 'react-icons/fa';
import { Choice } from '../../digitalTwin/components/DisplayPanel.jsx';
import { CloseButton, PANEL, PANEL_HEAD } from '../../digitalTwin/components/ui.jsx';
import { useMapFormat } from '../../map2d/format';
import { pick } from '../../map2d/pick';
import { Panel } from '../../map2d/panels/ui';
import { depthAt, MIN_DEPTH } from '../flood';
import { SCENE_LAYERS } from './scene';

export function SceneLayersPanel({ info, layers, onLayer, onClose }) {
  const { t, i18n } = useTranslation();
  const f = useMapFormat();
  const count = { buildings: info.counts.buildings, trees: info.counts.trees };
  return (
    <Panel title={t('map2d.layers.title')} icon={<FaLayerGroup className="text-blue-600" />} onClose={onClose} closeLabel={t('map2d.close')}>
      <div className="p-2">
        {Object.keys(SCENE_LAYERS).map(id => (
          <label key={id} className="flex min-h-10 cursor-pointer items-center gap-2.5 rounded-lg px-2 text-slate-800 hover:bg-slate-50">
            <input type="checkbox" className="h-4 w-4 shrink-0 accent-blue-600" checked={layers[id]} onChange={e => onLayer(id, e.target.checked)} />
            <span className="flex-1 leading-snug">{id === 'observed' ? pick(info.observed, 'name', i18n.language) : t(`areas.scene.${id}`)}</span>
            {count[id] && <span className="text-xs tabular-nums text-slate-500">{f.number(count[id], 0)}</span>}
          </label>
        ))}
      </div>
    </Panel>
  );
}

export function ViewsPanel({ info, onView, onClose }) {
  const { t, i18n } = useTranslation();
  return (
    <Panel title={t('areas.views.title')} icon={<FaEye className="text-blue-600" />} onClose={onClose} closeLabel={t('map2d.close')}>
      <div className="grid grid-cols-2 gap-1.5 p-3">
        {info.views.map(v => <button key={v.id} type="button" onClick={() => onView(v.id)} className="min-h-10 rounded-lg border border-slate-300 px-3 py-1.5 text-left text-[13px] font-medium text-slate-800 hover:border-blue-500 hover:bg-blue-50">{pick(v, 'name', i18n.language)}</button>)}
      </div>
    </Panel>
  );
}

const clock = h => `${String(Math.floor(h) % 24).padStart(2, '0')}:${String(Math.round((h % 1) * 60)).padStart(2, '0')}`;
export function SceneDisplayPanel({ info, look, onLook, isMobile, onClose }) {
  const { t, i18n } = useTranslation();
  return (
    <Panel title={t('map3d.display.title')} icon={<FaSlidersH className="text-blue-600" />} onClose={onClose} closeLabel={t('map2d.close')}>
      <Choice title={t('digitalTwin.basemap')} name="area-base" value={look.basemap} onChange={v => onLook('basemap', v)}
        options={[['own', 'Sentinel-2'], ['detail', t('areas.display.detail')]]} hint={look.basemap === 'own' ? pick(info.imagery, 'name', i18n.language) : t('areas.display.detailHint')} />
      <label className="block border-b border-slate-200 px-3 py-3">
        <span className="flex justify-between text-[13px] font-semibold text-slate-900">{t('areas.display.hour')} <span className="tabular-nums text-blue-700">{clock(look.hour)}</span></span>
        <input type="range" min="0" max="23.75" step="0.25" value={look.hour} onChange={e => onLook('hour', Number(e.target.value))} className="mt-2 w-full accent-blue-600" />
      </label>
      <Choice title={t('map3d.display.quality')} name="area-quality" value={look.quality} onChange={v => onLook('quality', v)}
        options={[['high', t('digitalTwin.qualityHigh')], ['standard', t('digitalTwin.qualityStandard')]]} hint={t('digitalTwin.qualityHint')} />
      <label className="flex min-h-11 cursor-pointer items-center gap-2.5 border-b border-slate-200 px-3 text-slate-800">
        <input type="checkbox" className="h-4 w-4 accent-blue-600" checked={look.shadows} onChange={e => onLook('shadows', e.target.checked)} /> {t('areas.display.shadows')}
      </label>
      <div className="px-3 py-3 text-xs leading-relaxed text-slate-600">
        <h3 className="mb-1 text-[13px] font-semibold text-slate-900">{t('map3d.controls.title')}</h3>
        <ul className="space-y-1">{['move', 'zoom', 'tilt'].map(k => <li key={k}>{t(`map3d.controls.${isMobile ? 'touch' : 'mouse'}.${k}`)}</li>)}</ul>
      </div>
    </Panel>
  );
}

/** Thẻ của ngôi nhà hoặc cấu kiện cầu vừa bấm. */
export function FeatureCard({ item, info, level, onClose, className }) {
  const { t } = useTranslation();
  const f = useMapFormat();
  let title, rows, note, tone = 'bg-blue-50 text-blue-950';
  if (item.kind === 'bridge') {
    title = item.name; rows = item.rows; note = t('areas.bridgeNote'); tone = 'bg-amber-50 text-amber-950';
  } else {
    const depth = depthAt(level, item);
    const wet = depth > MIN_DEPTH;
    title = t('areas.building.title', { no: item.no });
    rows = [
      [t('areas.building.commune'), info.communes[item.commune]],
      [t('areas.building.footprint'), `${f.number(item.area, 0)} m²`],
      [t('areas.building.height'), `${f.number(item.height, 1)} m`],
      [t('areas.building.source'), t(`areas.building.source${item.source}`)],
      [t('areas.building.floors'), f.number(item.floors, 0)],
      [t('areas.building.ground'), `${f.number(item.ground, 1)} m`],
      [t('areas.building.threshold'), item.threshold >= 4 ? t('areas.point.over', { value: 4 }) : `+${f.number(item.threshold)} m`],
      [t('areas.building.depth'), `${f.number(depth, 1)} m`],
    ];
    const advice = !wet ? (item.threshold >= info.level.max ? 'never' : 'dry') : item.floors >= 2 && depth < 2.5 ? 'up' : depth < 0.5 ? 'shallow' : 'leave';
    if (advice === 'leave') tone = 'bg-red-50 text-red-900';
    note = `${t(`areas.building.advice.${advice}`, { count: item.floors })}${wet ? ` ${t('areas.building.advice.model')}` : ''}`;
  }
  return (
    <aside aria-live="polite" className={`${PANEL} flex flex-col ${className}`}>
      <div className={PANEL_HEAD}><h2 className="min-w-0 truncate text-sm">{title}</h2><CloseButton onClick={onClose} label={t('map2d.close')} /></div>
      <div className="overflow-y-auto px-3 pb-3">
        <dl>{rows.map(([k, v]) => <div key={k} className="flex justify-between gap-4 border-b border-slate-200 py-1.5 text-[13px]"><dt className="text-slate-600">{k}</dt><dd className="text-right font-semibold tabular-nums text-slate-900">{v}</dd></div>)}</dl>
        <p className={`mt-2.5 rounded-lg px-2.5 py-2 text-[13px] leading-relaxed ${tone}`}>{note}</p>
      </div>
    </aside>
  );
}
