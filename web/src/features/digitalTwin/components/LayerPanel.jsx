import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FaChevronDown, FaChevronUp, FaLayerGroup } from 'react-icons/fa';
import { Panel } from '../../map2d/panels/ui';
import { pick } from '../data/fields.js';

/** Bảng lớp bản đồ: mỗi lớp một dòng bật/tắt; độ trong suốt, độ chính xác và nguồn mở ra khi cần. Danh mục lấy từ /data/dt/layers.json. */
export default function LayerPanel({ catalog, state, paused, onToggle, onOpacity, onRetry, onClose, footer }) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const [detail, setDetail] = useState(null);
  if (!catalog) return null;
  return (
    <Panel title={t('digitalTwin.layers.title')} icon={<FaLayerGroup className="text-blue-600" />} onClose={onClose} closeLabel={t('digitalTwin.layers.collapse')}>
      {catalog.groups.map((g, gi) => {
        const items = catalog.layers.filter(l => l.group === g);
        if (!items.length) return null;
        return (
          <section key={g} className="border-b border-slate-200 px-3 pb-1.5 pt-2.5">
            <h3 className="text-xs font-semibold text-slate-500">{(lang === 'en' && catalog.groups_en?.[gi]) || g}</h3>
            {items.map(l => {
              const s = state[l.id] ?? {};
              const name = pick(l, 'name', lang);
              const pending = l.type === 'pending';
              const enabled = ['ready', 'idle'].includes(s.status);
              const hidden = s.visible && paused.includes(l.id);
              const open = detail === l.id;
              const note = pick(l, 'accuracy', lang), source = pick(l, 'source', lang);
              return (
                <div key={l.id}>
                  <div className="flex min-h-9 items-center gap-2">
                    <label className={`flex min-w-0 flex-1 items-center gap-2 py-1.5 leading-snug ${enabled ? 'cursor-pointer text-slate-800' : 'text-slate-500'}`}>
                      <input type="checkbox" className="h-4 w-4 shrink-0 accent-blue-600" checked={Boolean(s.visible)} disabled={!enabled} onChange={e => onToggle(l.id, e.target.checked)} />
                      <span>{name}</span>
                    </label>
                    {l.purpose === 'illustrative' && <span className="shrink-0 rounded border border-amber-200 bg-amber-50 px-1 text-xs font-medium text-amber-800">{t('digitalTwin.layers.illustrative')}</span>}
                    {s.status === 'loading' && <span className="shrink-0 animate-pulse-soft text-xs text-blue-600">{t('digitalTwin.layers.loading')}</span>}
                    {hidden && <span className="shrink-0 text-xs text-slate-500">{t('map3d.layers.paused')}</span>}
                    {s.status === 'error' && <button type="button" onClick={() => onRetry(l.id)} className="h-8 shrink-0 rounded-lg px-2 text-xs font-semibold text-red-700 hover:bg-red-50">{t('map3d.layers.retry')}</button>}
                    {!pending && (
                      <button type="button" aria-expanded={open} aria-label={`${t('map3d.layers.detail')}: ${name}`} title={t('map3d.layers.detail')} onClick={() => setDetail(open ? null : l.id)}
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-800">
                        {open ? <FaChevronUp size={11} /> : <FaChevronDown size={11} />}
                      </button>
                    )}
                  </div>
                  {pending && <p className="-mt-1 mb-1.5 ml-6 text-xs text-slate-500">{pick(l, 'pending', lang)}</p>}
                  {open && (
                    <div className="mb-2 ml-6 space-y-1.5 text-xs leading-relaxed text-slate-600">
                      {s.visible && s.status === 'ready' && (
                        <label className="flex items-center gap-2">{t('map2d.flood.opacity')}
                          <input type="range" min="0" max="1" step="0.05" value={s.opacity ?? 1} onChange={e => onOpacity(l.id, Number(e.target.value))} className="min-w-0 flex-1 accent-blue-600" />
                        </label>
                      )}
                      {note && <p>{note}</p>}
                      {source && <p className="text-slate-500">{t('digitalTwin.info.source', { src: source })}</p>}
                    </div>
                  )}
                </div>
              );
            })}
          </section>
        );
      })}
      {footer && <p className="bg-slate-50 px-3 py-2 text-xs text-slate-500">{footer}</p>}
    </Panel>
  );
}
