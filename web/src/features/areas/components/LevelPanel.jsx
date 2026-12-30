import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FaChevronDown, FaChevronUp, FaPause, FaPlay } from 'react-icons/fa';
import { useMapFormat } from '../../map2d/format';
import { pick } from '../../map2d/pick';
import { DEPTHS, DRY } from '../flood';

const SPEED = 0.16;                            // m mỗi giây khi chạy nước dâng
const BTN = 'h-9 shrink-0 rounded-lg px-3 text-[13px] font-semibold transition-colors focus-visible:outline focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-blue-500';

/** Thanh mực nước đầm, dùng chung cho bản đồ 2D và 3D. onLevel(mực, preset) khi người xem kéo, chạy hoặc chọn mức có sẵn. */
export default function LevelPanel({ info, flood, error, level, onLevel, houses = false, className = '' }) {
  const { t, i18n } = useTranslation();
  const f = useMapFormat();
  const lang = i18n.language;
  const { max, step, presets } = info.level;
  const [playing, setPlaying] = useState(false);
  const [open, setOpen] = useState(() => window.innerWidth >= 640 && window.innerHeight >= 640);
  const stats = useMemo(() => flood?.stats(level), [flood, level]);

  const now = useRef(level);
  useEffect(() => { now.current = level; }, [level]);
  useEffect(() => {
    if (!playing) return undefined;
    let last = performance.now(), at = now.current >= max - step ? 0 : now.current, frame;
    const tick = time => {
      at = Math.min(at + (Math.min(time - last, 200) / 1000) * SPEED, max);
      last = time;
      onLevel(Math.round(at * 100) / 100);
      if (at >= max) setPlaying(false);
      else frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playing, max, step, onLevel]);

  const set = (v, preset) => { setPlaying(false); onLevel(v, preset); };
  const cells = stats && [
    [`${f.number(stats.km2Commune, 1)} km²`, t('areas.level.areaCommune', { name: info.commune.replace(/^Xã/, 'xã') })],
    [`${f.number(stats.km2, 1)} km²`, t('areas.level.area')],
    [f.number(stats.buildings, 0), t('areas.level.buildings', { count: f.number(stats.inCommune, 0) })],
    [f.number(stats.deep, 0), t('areas.level.deep')],
    [`${f.number(stats.roadKm, 1)} km`, t('areas.level.roads')],
  ];

  return (
    <section aria-label={t('areas.level.title')} className={`pointer-events-auto max-h-[46vh] w-full max-w-[820px] overflow-y-auto rounded-2xl bg-white/95 px-3 py-2.5 text-sm text-slate-700 shadow-lg shadow-slate-900/20 sm:px-4 ${className}`}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <button type="button" onClick={() => setPlaying(p => !p)} className={`${BTN} flex items-center gap-2 bg-blue-600 text-white hover:bg-blue-700`}>
          {playing ? <FaPause size={11} /> : <FaPlay size={11} />} {t(playing ? 'areas.level.pause' : 'areas.level.play')}
        </button>
        <label htmlFor="area-level" className="order-first min-w-0 flex-[1_1_60%] font-semibold text-slate-900 sm:order-none sm:flex-1">
          {t('areas.level.title')} <output className="whitespace-nowrap tabular-nums text-blue-700">{level > DRY ? '+' : ''}{f.number(level)} m</output>
        </label>
        {presets.map(p => <button key={p.name} type="button" onClick={() => set(p.value, p)} className={`${BTN} border border-slate-300 bg-white text-slate-800 hover:bg-slate-100`}>{pick(p, 'name', lang)}</button>)}
        {level > DRY && <button type="button" onClick={() => set(0)} className={`${BTN} border border-slate-300 bg-white text-slate-800 hover:bg-slate-100`}>{t('areas.level.reset')}</button>}
        <button type="button" onClick={() => setOpen(o => !o)} aria-expanded={open} aria-label={t(open ? 'areas.level.less' : 'areas.level.more')} title={t(open ? 'areas.level.less' : 'areas.level.more')}
          className="ml-auto flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-800">{open ? <FaChevronDown size={13} /> : <FaChevronUp size={13} />}</button>
      </div>
      <input id="area-level" type="range" min="0" max={max} step={step} value={level} onChange={e => set(Number(e.target.value))} className="mt-1.5 h-6 w-full cursor-pointer accent-blue-600" />

      {!open && stats && level > DRY && <p className="text-[13px]">{t('areas.level.summary', { km2: f.number(stats.km2Commune, 1), name: info.commune.replace(/^Xã/, 'xã'), count: f.number(stats.buildings, 0) })}</p>}
      {open && (
        <>
          {error ? <p className="py-1 text-red-700">{t('map2d.loadError')}</p> : !cells ? <p className="py-1">{t('map2d.loading')}</p> : (
            <dl className="grid grid-cols-3 gap-x-4 gap-y-1.5 sm:grid-cols-5">
              {cells.map(([value, name]) => (
                <div key={name} className="flex flex-col-reverse justify-end"><dt className="text-xs leading-snug text-slate-600">{name}</dt><dd className="text-lg font-bold tabular-nums leading-tight text-slate-900">{value}</dd></div>
              ))}
            </dl>
          )}
          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
            <span className="font-semibold text-slate-900">{t('areas.level.depth')}</span>
            {DEPTHS.map((d, i) => (
              <span key={d.water} className="inline-flex items-center gap-1.5 whitespace-nowrap">
                <i className="inline-block h-3 w-4 rounded-[3px]" style={{ background: d.water }} />{houses && <i className="-ml-1 inline-block h-3 w-4 rounded-[3px]" style={{ background: d.house }} />}{t(`areas.level.d${i}`)}
              </span>
            ))}
            {houses && <span className="text-slate-600">{t('areas.level.colours')}</span>}
          </div>
          <details className="mt-1.5 text-xs leading-relaxed text-slate-600">
            <summary className="cursor-pointer font-semibold text-blue-700">{t('areas.level.about')}</summary>
            {(pick(info.level, 'about', lang)).map(p => <p key={p} className="mt-1 max-w-[80ch]">{p}</p>)}
          </details>
        </>
      )}
    </section>
  );
}
