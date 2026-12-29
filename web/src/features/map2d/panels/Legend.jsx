import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FaChevronDown, FaChevronUp } from 'react-icons/fa';
import { ALARM_COLORS, GREY, LAKE_COLORS, LAKE_LEVELS, RAIN_CLASSES, RAIN_LIGHT, RAIN_NONE } from '../../../utils/hydroStatus';

const RAIN = [RAIN_NONE, RAIN_LIGHT, ...[...RAIN_CLASSES].reverse().map(c => c.color)];
const RAIN_AT = ['0', '', '10', '25', '50', '100'];
const Block = ({ title, children }) => <div className="mt-2.5 first:mt-0"><h3 className="mb-1 text-xs font-semibold text-slate-900">{title}</h3>{children}</div>;
const Swatch = ({ color, shape = 'rounded-full', children }) => (
  <span className="inline-flex items-center gap-1.5"><i className={`inline-block h-3 w-3 shrink-0 border border-slate-500/50 ${shape}`} style={{ background: color }} />{children}</span>
);
const Line = ({ color, dashed, children }) => (
  <span className="inline-flex items-center gap-1.5"><i className="inline-block w-[18px] shrink-0 border-t-[2.5px]" style={{ borderColor: color, borderStyle: dashed ? 'dashed' : 'solid' }} />{children}</span>
);

/** Chú giải: chỉ nêu các lớp đang bật. */
export default function Legend({ layers, flood }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(() => window.innerWidth >= 640);
  const lines = layers.basin || layers.rivers || layers.border || layers.wards;
  if (!(layers.rain || layers.water || layers.reservoirs || layers.posts || flood || lines)) return null;
  return (
    <section aria-label={t('map2d.legend.title')} className="absolute bottom-6 right-2 z-[1000] max-w-[calc(100%-1rem)] rounded-xl bg-white/95 text-xs text-slate-700 shadow-lg shadow-slate-900/10 sm:right-3 sm:w-[270px]">
      <button type="button" aria-expanded={open} onClick={() => setOpen(o => !o)} className="flex h-9 w-full items-center justify-between gap-3 px-3 text-[13px] font-semibold text-slate-900">
        {t('map2d.legend.title')} {open ? <FaChevronDown size={11} /> : <FaChevronUp size={11} />}
      </button>
      {open && (
        <div className="max-h-[42vh] overflow-y-auto px-3 pb-3">
          {layers.rain && (
            <Block title={t('map2d.legend.rain')}>
              <div className="flex">
                {RAIN.map((c, i) => (
                  <span key={c} className="flex-1"><i className="block h-2.5 border-y border-slate-500/40 first:border-l" style={{ background: c }} /><span className="tabular-nums">{RAIN_AT[i]}</span></span>
                ))}
              </div>
            </Block>
          )}
          {layers.water && (
            <Block title={t('map2d.legend.water')}>
              <div className="flex flex-wrap gap-x-3 gap-y-1">
                {ALARM_COLORS.map((c, i) => <Swatch key={c} color={c} shape="rounded-[3px]">{t(`map2d.legend.alarm${i}`)}</Swatch>)}
              </div>
            </Block>
          )}
          {layers.reservoirs && (
            <Block title={t('map2d.legend.lakes')}>
              <div className="flex flex-wrap gap-x-3 gap-y-1">{LAKE_LEVELS.map(k => <Swatch key={k} color={LAKE_COLORS[k]}>{t(`map2d.lakeLevel.${k}`)}</Swatch>)}</div>
            </Block>
          )}
          {(layers.rain || layers.water || layers.reservoirs) && <p className="mt-2"><Swatch color={GREY}>{t('map2d.legend.noData')}</Swatch></p>}
          {layers.posts && <p className="mt-2"><Swatch color="#f59e0b">{t('mapPanel.communityFloodLayer')}</Swatch></p>}
          {flood && (
            <Block title={t('map2d.legend.flood')}>
              <div className="flex flex-wrap gap-x-3 gap-y-1">
                <Swatch color="#b4dcff" shape="rounded-[3px]">{t('map2d.legend.depth0')}</Swatch><Swatch color="#3282dc" shape="rounded-[3px]">{t('map2d.legend.depth1')}</Swatch><Swatch color="#0a2882" shape="rounded-[3px]">{t('map2d.legend.depth2')}</Swatch>
              </div>
            </Block>
          )}
          {lines && (
            <div className="mt-2.5 flex flex-wrap gap-x-3 gap-y-1">
              {layers.basin && <Line color="#b45309">{t('map2d.layer.basin')}</Line>}
              {layers.rivers && <Line color="#1d4ed8">{t('map2d.layer.rivers')}</Line>}
              {layers.wards && <Line color="#7c3aed">{t('map2d.layer.wards')}</Line>}
              {layers.border && <Line color="#ec4899" dashed>{t('map2d.layer.border')}</Line>}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
