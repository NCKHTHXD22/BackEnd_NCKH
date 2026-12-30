import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FaCloudShowersHeavy, FaHistory, FaHome, FaWater } from 'react-icons/fa';
import { Panel } from '../../map2d/panels/ui';
import { useMapFormat } from '../../map2d/format';
import { forecastState, getForecast } from '../data/issue.js';

const ITEMS = [['forecast', <FaCloudShowersHeavy />], ['replay', <FaHistory />], ['hoian', <FaHome />]];

/** Chọn một kịch bản lũ để xem. Mỗi lúc chỉ mở một, vì mỗi kịch bản vẽ vùng ngập riêng. */
export default function ScenarioPanel({ events, active, onOpen, onStop, onClose }) {
  const { t } = useTranslation();
  const f = useMapFormat();
  const [run, setRun] = useState(null);                 // bản dự báo của giờ này trên máy chủ
  const [waiting, setWaiting] = useState(false);
  const stop = useRef(null);                            // đóng bảng thì thôi chờ; máy chủ vẫn tính xong và lưu lại

  useEffect(() => {
    const c = stop.current = new AbortController();
    forecastState(c.signal).then(setRun).catch(() => {});
    return () => c.abort();
  }, []);

  const openForecast = async () => {
    const { signal } = stop.current;
    setWaiting(true);
    setRun(r => ({ ...r, status: 'running', elapsed_s: 0 }));
    try {
      await getForecast(events, { signal, onProgress: p => !signal.aborted && setRun(p) });
      if (!signal.aborted) onOpen('forecast');
    } catch (err) {
      if (signal.aborted) return;
      console.warn('Không tính được dự báo', err);
      setRun({ status: 'error' });
      setWaiting(false);
    }
  };
  const seconds = run?.typical_s ?? 60;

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
                  {id === 'forecast' && !on && run && (
                    <div role="status" className={`mt-1.5 text-xs leading-relaxed ${run.status === 'error' ? 'rounded-md bg-amber-50 px-2 py-1.5 text-amber-900' : 'font-medium text-slate-700'}`}>
                      {run.status === 'ready' && t('map3d.scenario.ready', { time: f.time(run.generated_at) })}
                      {run.status === 'none' && t('map3d.scenario.compute', { count: seconds })}
                      {run.status === 'error' && t('map3d.scenario.failed')}
                      {run.status === 'running' && t(waiting ? 'map3d.scenario.running' : 'map3d.scenario.busy', { count: run.elapsed_s ?? 0, total: seconds })}
                      {waiting && (
                        <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-200">
                          <div className="h-full rounded-full bg-blue-600 transition-[width] duration-1000" style={{ width: `${Math.min(95, 5 + 90 * (run.elapsed_s ?? 0) / seconds)}%` }} />
                        </div>
                      )}
                    </div>
                  )}
                  <button type="button" disabled={waiting && id === 'forecast'} onClick={() => (on ? onStop() : id === 'forecast' ? openForecast() : onOpen(id))}
                    className={`mt-2 disabled:cursor-wait disabled:opacity-60 h-9 rounded-lg px-4 text-[13px] font-semibold transition-colors ${on ? 'bg-slate-200 text-slate-800 hover:bg-slate-300' : 'bg-blue-600 text-white hover:bg-blue-700'}`}>
                    {t(on ? 'map3d.scenario.stop' : id === 'forecast' && waiting ? 'map3d.scenario.wait' : id === 'forecast' && run?.status === 'error' ? 'map3d.scenario.retry' : 'map3d.scenario.open')}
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
