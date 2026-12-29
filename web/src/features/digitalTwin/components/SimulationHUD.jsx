import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FaCloudRain, FaMountain, FaWater, FaHome, FaRoad, FaPlane, FaCube } from 'react-icons/fa';
import { PANEL } from './ui.jsx';
import { MODE_COLOR, ALARM_COLOR } from '../map/simulation.js';
import { ROAD_DEPTH_STOPS } from '../hoian/hoian.js';
import { inkOn } from '../../../utils/hydroStatus';

const HOUSE_COLORS = ['#9be7ff', '#3fa9f5', '#1f6fd1', '#7b3fe4', '#e63946'];   // DEPTH_STOPS của hoian.js
const HOUSE_LABELS = ['< 0,5 m', '0,5–1 m', '1–2 m', '2–3 m', '> 3 m'];
const ROAD_LABELS = ['0,15–0,3 m', '0,3–0,5 m', '0,5–1 m', '> 1 m'];
// pha của gói dự báo: đã qua (đo + diễn toán) · theo LSTM · một số hồ hết tầm LSTM · ngoài tầm LSTM (giữ nguyên Q đến)
const FC_PHASE_CLASS = { past: 'bg-slate-600', model: 'bg-violet-600', partial: 'bg-violet-500', hold: 'bg-amber-600' };

/** Số nhà ngập theo độ sâu + km đường ngập theo mức nguy hiểm (Hội An hoặc khu tự dựng). */
function Impact({ imp, t, fmt }) {
  return (
    <>
      <div className="flex items-center justify-between">
        <span className="text-slate-600">{t('digitalTwin.sim.houses')}</span>
        <b className="text-base text-rose-700 tabular-nums">{fmt(imp?.houses?.total ?? 0)}</b>
      </div>
      <div className="grid grid-cols-5 gap-1 text-center">
        {(imp?.houses?.byClass ?? [0, 0, 0, 0, 0]).map((v, i) => (
          <div key={i} className="rounded px-1 py-0.5" style={{ background: `${HOUSE_COLORS[i]}33` }}>
            <b className="block tabular-nums">{fmt(v)}</b><span className="block text-[11px] leading-tight text-slate-700">{HOUSE_LABELS[i]}</span>
          </div>
        ))}
      </div>
      <div className="flex items-center justify-between">
        <span className="text-slate-600 flex items-center gap-1"><FaRoad /> {t('digitalTwin.sim.roads')}</span>
        <b className="text-base text-amber-700 tabular-nums">{fmt(imp?.roads?.km_total ?? 0, 1)} km</b>
      </div>
      <div className="grid grid-cols-4 gap-1 text-center">
        {(imp?.roads?.km_by_class ?? [0, 0, 0, 0]).map((v, i) => (
          <div key={i} className="rounded px-1 py-0.5" style={{ background: `${ROAD_DEPTH_STOPS[i][1]}33` }}>
            <b className="block tabular-nums">{fmt(v, 1)}</b><span className="block text-[11px] leading-tight text-slate-700">{ROAD_LABELS[i]}</span>
          </div>
        ))}
      </div>
    </>
  );
}

// Số liệu của chế độ mô phỏng diễn biến lũ: thượng nguồn (hồ), hạ du (trạm), tác động Hội An, thời gian + mưa.
// Chỉ hiển thị – số liệu do map/simulation.js tính cho từng giờ.
const useFmt = () => {
  const locale = useTranslation().i18n.language === 'en' ? 'en-GB' : 'vi-VN';
  return [(v, d = 0) => (v == null ? '–' : Number(v).toLocaleString(locale, { maximumFractionDigits: d })), locale];
};
const Head = ({ icon, children }) => <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">{icon} {children}</h3>;
const FLY_BTN = 'w-full px-3 min-h-9 rounded-lg text-xs font-semibold bg-slate-800 text-white hover:bg-slate-900 flex items-center justify-center gap-2';

/** Thời gian đang xem, thay chỗ thanh tình hình: nhãn đầu nói rõ đây là trận đã qua hay dự báo, không phải hiện tại. */
export function SimTime({ snap }) {
  const { t } = useTranslation();
  const [fmt, locale] = useFmt();
  const time = new Date(`${snap.time}+07:00`).toLocaleString(locale, { weekday: 'short', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  const rain = snap.rain_mm ?? 0;
  const rainLabel = rain >= 10 ? t('digitalTwin.sim.rainHeavy') : rain >= 3 ? t('digitalTwin.sim.rainModerate') : rain > 0.2 ? t('digitalTwin.sim.rainLight') : t('digitalTwin.sim.rainNone');
  const fc = snap.forecast;              // chỉ có khi chạy gói dự báo theo LSTM

  return (
      <div className="pointer-events-none absolute inset-x-2 top-2 z-[1000] sm:left-[var(--rail,4rem)] sm:right-16 sm:top-3">
        <div className="mx-auto w-fit max-w-full flex flex-wrap justify-center items-center gap-x-3 px-4 py-1.5 rounded-2xl bg-slate-900/85 text-white shadow-lg animate-fade-in">
          {!fc && <span className="text-xs font-semibold rounded-full px-2 py-0.5 bg-slate-600">{t('map3d.sim.past')}</span>}
          {fc && (
            <span className={`text-xs font-semibold rounded-full px-2 py-0.5 ${FC_PHASE_CLASS[fc.phase]}`}>
              {fc.lead === 0 ? t('digitalTwin.sim.fcNow') : fc.lead < 0 ? t('digitalTwin.sim.fcPast', { h: -fc.lead }) : t('digitalTwin.sim.fcLead', { h: fc.lead })}
            </span>
          )}
          <span className="text-sm font-semibold tabular-nums">{time}</span>
          <span className={`flex items-center gap-1.5 text-xs ${rain >= 3 ? 'text-sky-300' : 'text-slate-300'}`}>
            <FaCloudRain className={rain >= 3 ? 'animate-pulse' : ''} /> {fmt(rain, 1)} mm/{t('digitalTwin.sim.hour')} · {rainLabel}
          </span>
        </div>
        {fc && fc.phase !== 'past' && (
          <p className="mx-auto mt-1 w-fit text-xs text-white bg-slate-900/80 rounded-full px-3 py-0.5">
            {t(`digitalTwin.sim.fcPhase.${fc.phase}`, { scenario: fc.scenario })}
          </p>
        )}
      </div>
  );
}

/** Thượng nguồn: Q đến, Q xả, mực nước và chế độ vận hành từng hồ. */
export function Upstream({ snap, onFly }) {
  const { t } = useTranslation();
  const [fmt] = useFmt();
  const [allLakes, setAllLakes] = useState(false);
  const fc = snap.forecast;
  const lakes = [...snap.lakes].sort((a, b) => (b.q_in ?? 0) - (a.q_in ?? 0));
  const shown = allLakes ? lakes : lakes.slice(0, 7);
  return (
        <div>
          <div className="flex items-center justify-between">
            <Head icon={<FaMountain className="text-emerald-600" />}>{t('digitalTwin.sim.upstream')}</Head>
            <button onClick={onFly} title={t('digitalTwin.sim.flyUpstream')} aria-label={t('digitalTwin.sim.flyUpstream')} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-blue-50 hover:text-blue-700"><FaPlane /></button>
          </div>
          <p className="text-xs leading-snug text-slate-600 mb-1.5">{t(fc ? 'digitalTwin.sim.upstreamHintForecast' : 'digitalTwin.sim.upstreamHint')}</p>
          <div className="space-y-1.5">
            {shown.map(l => {
              const trend = l.q_in != null && l.q_in_prev3 != null ? l.q_in - l.q_in_prev3 : 0;   // so với 3 giờ trước
              const full = l.h != null && l.MNDBT != null ? l.h >= l.MNDBT : false;
              return (
                <div key={l.id} className="rounded-lg border border-slate-100 bg-white/70 px-2 py-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <b className="text-[13px] text-slate-800 truncate">{l.name}</b>
                    {l.mode && (
                      <span className="text-[11px] font-semibold rounded px-1.5 py-0.5 shrink-0" style={{ background: MODE_COLOR[l.mode], color: inkOn(MODE_COLOR[l.mode]) }}>
                        {t(`digitalTwin.sim.modes.${l.mode}`)}
                      </span>
                    )}
                  </div>
                  <div className="mt-0.5 grid grid-cols-3 gap-1 text-xs tabular-nums">
                    <span title={t('digitalTwin.sim.qIn')}>↓ {fmt(l.q_in)}<i className={`not-italic ml-0.5 ${trend > 50 ? 'text-red-600' : trend < -50 ? 'text-emerald-600' : 'text-slate-400'}`}>{trend > 50 ? '▲' : trend < -50 ? '▼' : '•'}</i></span>
                    <span title={t('digitalTwin.sim.qOut')} className={l.q_out > (l.q_in ?? 0) * 1.1 ? 'text-blue-700 font-semibold' : ''}>↑ {fmt(l.q_out)}</span>
                    <span title="H" className={full ? 'text-red-600 font-semibold' : 'text-slate-600'}>H {fmt(l.h, 1)}</span>
                  </div>
                  {l.rain > 0 && <div className="text-xs text-sky-700">{t('digitalTwin.sim.rain')} {fmt(l.rain, 1)} mm</div>}
                </div>
              );
            })}
          </div>
          {lakes.length > 7 && (
            <button onClick={() => setAllLakes(v => !v)} className="mt-1 min-h-8 text-xs font-semibold text-blue-700 hover:underline">
              {allLakes ? t('digitalTwin.sim.showLess') : t('digitalTwin.sim.showAll', { n: lakes.length })}
            </button>
          )}
          <p className="mt-2 text-xs text-slate-600 leading-snug">↓ {t('digitalTwin.sim.qIn')} · ↑ {t('digitalTwin.sim.qOut')} (m³/s) · {t(fc ? 'digitalTwin.sim.forecastNote' : 'digitalTwin.sim.noForecast')}</p>
        </div>
  );
}

/** Hạ du: mực nước các trạm so với báo động. */
export function Downstream({ snap }) {
  const { t } = useTranslation();
  const [fmt] = useFmt();
  return (
      <div>
        <Head icon={<FaWater className="text-blue-600" />}>{t('digitalTwin.sim.downstream')}</Head>
        <div className="mt-1.5 grid grid-cols-1 gap-1">
          {snap.stations.map(s => (
            <div key={s.code} className="flex items-center justify-between text-[13px] rounded-md px-2 py-1 bg-white/70 border border-slate-100">
              <span className="text-slate-700">{s.name}</span>
              <span className="flex items-center gap-1.5 tabular-nums">
                <b className="text-slate-800">{s.h == null ? '–' : `${fmt(s.h, 2)} m`}</b>
                {s.level != null && (
                  <span className="text-[11px] font-semibold rounded px-1.5 py-0.5" style={{ background: ALARM_COLOR[s.level], color: inkOn(ALARM_COLOR[s.level]) }}>
                    {s.level ? `BĐ ${['', 'I', 'II', 'III'][s.level]}` : t('digitalTwin.sim.belowAlarm')}
                  </span>
                )}
              </span>
            </div>
          ))}
        </div>
      </div>
  );
}

/** Nhà và đường bị ngập ở Hội An, ở khu tự dựng. */
export function Impacts({ snap, hoianReady, onBuildHoian, onFlyHoian }) {
  const { t } = useTranslation();
  const [fmt] = useFmt();
  const imp = snap.impact;
  return (
      <div>
        <Head icon={<FaHome className="text-rose-600" />}>{t('digitalTwin.sim.impact')}</Head>
        {!hoianReady ? (
          <div className="mt-1.5 text-xs text-slate-600">
            {t('digitalTwin.sim.buildHint')}
            <button onClick={onBuildHoian} className="mt-1.5 w-full px-3 min-h-9 rounded-lg text-xs font-semibold bg-rose-600 text-white hover:bg-rose-700">{t('digitalTwin.sim.build')}</button>
          </div>
        ) : (
          <div className="mt-1.5 space-y-2 text-xs">
            <Impact imp={imp} t={t} fmt={fmt} />
            <p className="text-xs text-slate-600 leading-snug">{t('digitalTwin.sim.roadHint')}</p>
            <button onClick={onFlyHoian} className={FLY_BTN}><FaPlane /> {t('digitalTwin.sim.flyHoian')}</button>
          </div>
        )}
        {imp?.area && (
          <>
            <div className="mt-3"><Head icon={<FaCube className="text-orange-500" />}>{imp.area.name}</Head></div>
            <div className="mt-1.5 space-y-2 text-xs"><Impact imp={imp.area} t={t} fmt={fmt} /></div>
          </>
        )}
      </div>
  );
}

/** Máy tính: thượng nguồn bên trái, hạ du và tác động bên phải, chừa chỗ cho thanh thời gian phía dưới. */
export default function SimulationHUD({ snap, showLeft, showRight, onFlyUpstream, ...impact }) {
  const card = `${PANEL} absolute top-[5.25rem] z-[999] max-h-[calc(100%-23.25rem)] overflow-y-auto p-3 animate-fade-in`;
  return (
    <>
      {showLeft && <div className={`${card} left-[var(--rail,4rem)] w-[300px]`}><Upstream snap={snap} onFly={onFlyUpstream} /></div>}
      {showRight && <div className={`${card} right-[4.25rem] w-[300px] space-y-3`}><Downstream snap={snap} /><Impacts snap={snap} {...impact} /></div>}
    </>
  );
}
