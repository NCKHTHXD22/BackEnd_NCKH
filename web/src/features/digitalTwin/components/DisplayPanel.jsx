import { useTranslation } from 'react-i18next';
import { FaSlidersH } from 'react-icons/fa';
import { Panel } from '../../map2d/panels/ui';
import { BASEMAPS } from '../map/viewer.js';

export function Choice({ title, name, value, options, onChange, hint }) {
  return (
    <fieldset className="border-b border-slate-200 px-3 py-3">
      <legend className="float-left mb-1.5 w-full text-[13px] font-semibold text-slate-900">{title}</legend>
      <div className="clear-both flex gap-1 rounded-xl bg-slate-100 p-1">
        {options.map(([id, label]) => (
          <label key={id} className="flex-1 cursor-pointer">
            <input type="radio" name={name} checked={value === id} onChange={() => onChange(id)} className="peer sr-only" />
            <span className="flex h-9 items-center justify-center rounded-lg px-2 text-[13px] font-medium text-slate-600 hover:text-blue-700 peer-checked:bg-white peer-checked:font-semibold peer-checked:text-blue-700 peer-checked:shadow-sm peer-focus-visible:outline peer-focus-visible:outline-3 peer-focus-visible:outline-blue-500">{label}</span>
          </label>
        ))}
      </div>
      {hint && <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{hint}</p>}
    </fieldset>
  );
}

/** Cách hiển thị: nền, ngày đêm, độ nét, phóng đại địa hình; kèm cách điều khiển góc nhìn. */
export default function DisplayPanel({ basemap, onBasemap, night, onNight, quality, onQuality, exag, onExag, isMobile, onClose }) {
  const { t } = useTranslation();
  return (
    <Panel title={t('map3d.display.title')} icon={<FaSlidersH className="text-blue-600" />} onClose={onClose} closeLabel={t('map2d.close')}>
      <Choice title={t('digitalTwin.basemap')} name="dt-base" value={basemap} onChange={onBasemap}
        options={Object.keys(BASEMAPS).map(k => [k, t(`digitalTwin.basemaps.${k}`)])} />
      <Choice title={t('map3d.display.light')} name="dt-light" value={night ? 'night' : 'day'} onChange={v => onNight(v === 'night')}
        options={['day', 'night'].map(k => [k, t(`digitalTwin.${k}`)])} />
      <Choice title={t('map3d.display.quality')} name="dt-quality" value={quality} onChange={onQuality}
        options={[['high', t('digitalTwin.qualityHigh')], ['standard', t('digitalTwin.qualityStandard')]]} hint={t('digitalTwin.qualityHint')} />
      <label className="block border-b border-slate-200 px-3 py-3">
        <span className="flex justify-between text-[13px] font-semibold text-slate-900">{t('map3d.display.terrain')} <span className="tabular-nums text-blue-700">×{exag.toFixed(1)}</span></span>
        <input type="range" min="1" max="4" step="0.5" value={exag} onChange={e => onExag(Number(e.target.value))} className="mt-2 w-full accent-blue-600" />
        <span className="mt-1 block text-xs leading-relaxed text-slate-600">{t('map3d.display.terrainHint')}</span>
      </label>
      <div className="px-3 py-3 text-xs leading-relaxed text-slate-600">
        <h3 className="mb-1 text-[13px] font-semibold text-slate-900">{t('map3d.controls.title')}</h3>
        <ul className="space-y-1">
          {['move', 'zoom', 'tilt'].map(k => <li key={k}>{t(`map3d.controls.${isMobile ? 'touch' : 'mouse'}.${k}`)}</li>)}
        </ul>
      </div>
    </Panel>
  );
}
