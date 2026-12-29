import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FaCloudShowersHeavy, FaHistory, FaHome, FaWater } from 'react-icons/fa';
import { Panel } from '../../map2d/panels/ui';
import { useMapFormat } from '../../map2d/format';
import { isExpired, issuedAt } from '../data/issue.js';

const ITEMS = [['forecast', <FaCloudShowersHeavy />], ['replay', <FaHistory />], ['hoian', <FaHome />]];

/** Chọn một kịch bản lũ để xem. Mỗi lúc chỉ mở một, vì mỗi kịch bản vẽ vùng ngập riêng. */
export default function ScenarioPanel({ events, active, onOpen, onStop, onClose }) {
  const { t } = useTranslation();
  const f = useMapFormat();
  const [issue, setIssue] = useState(null);
  const ev = events?.find(e => e.group === 'forecast');

  // Gói dự báo là tệp dựng sẵn, chỉ mới khi có người chạy lại → nêu rõ lúc phát báo trước khi mở
  useEffect(() => {
    if (!ev) return undefined;
    let alive = true;
    fetch(`${ev.url}${ev.dir}/meta.json`).then(r => r.json()).then(m => alive && setIssue(m.forecast?.issue_time ?? null)).catch(() => {});
    return () => { alive = false; };
  }, [ev]);

  return (
    <Panel title={t('map3d.scenario.title')} icon={<FaWater className="text-blue-600" />} onClose={onClose} closeLabel={t('map2d.close')}>
      <p className="border-b border-slate-200 px-3 py-2.5 text-xs leading-relaxed text-slate-600">{t('map3d.scenario.hint')}</p>
      <ul>
        {ITEMS.map(([id, icon]) => {
          const on = active === id;
          return (
            <li key={id} className="border-b border-slate-200 px-3 py-3 last:border-0">
              <div className="flex gap-3">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-700">{icon}</span>
                <div className="min-w-0 flex-1">
                  <h3 className="font-semibold leading-snug text-slate-900">{t(`map3d.scenario.${id}.name`)}</h3>
                  <p className="mt-0.5 text-xs leading-relaxed text-slate-600">{t(`map3d.scenario.${id}.about`)}</p>
                  {id === 'forecast' && issue && (isExpired(issue)
                    ? <p className="mt-1.5 rounded-md bg-amber-50 px-2 py-1.5 text-xs leading-relaxed text-amber-900">{t('map3d.scenario.expired', { time: f.time(issuedAt(issue)) })}</p>
                    : <p className="mt-1 text-xs font-medium text-slate-700">{t('map3d.scenario.issued', { time: f.time(issuedAt(issue)) })}</p>)}
                  <button type="button" onClick={() => (on ? onStop() : onOpen(id))}
                    className={`mt-2 h-9 rounded-lg px-4 text-[13px] font-semibold transition-colors ${on ? 'bg-slate-200 text-slate-800 hover:bg-slate-300' : 'bg-blue-600 text-white hover:bg-blue-700'}`}>
                    {t(on ? 'map3d.scenario.stop' : 'map3d.scenario.open')}
                  </button>
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}
