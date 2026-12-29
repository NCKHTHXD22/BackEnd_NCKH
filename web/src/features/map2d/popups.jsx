import { useTranslation } from 'react-i18next';
import RainHistoryChart from '../../components/Map/RainHistoryChart';
import StationLevelChart from '../../components/Map/StationLevelChart';
import { ALARM_COLORS, LAKE_COLORS, rainColor } from '../../utils/hydroStatus';
import { formatLakeName } from '../../utils/lakeName';
import { FLOOD_LEVEL_TYPES, getReportTypeLabel } from '../../utils/reportTypes';
import { useMapFormat } from './format';

const Head = ({ kind, name, tag, color }) => (
  <header className="mb-2 border-b border-slate-200 pb-2 pr-7">
    <span className="block text-xs text-slate-500">{kind}</span>
    <strong className="block text-[15px] leading-snug text-slate-900">{name}</strong>
    {tag && (
      <span className="mt-1 inline-flex items-center gap-1.5 rounded-md bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-800">
        <i className="inline-block h-2.5 w-2.5 rounded-full border border-slate-500/40" style={{ background: color }} />{tag}
      </span>
    )}
  </header>
);
const Row = ({ label, children }) => (
  <div className="flex items-baseline justify-between gap-4 py-0.5">
    <span className="text-slate-500">{label}</span><span className="text-right font-semibold text-slate-900">{children}</span>
  </div>
);
const Note = ({ children }) => <p className="!my-2 rounded-md bg-slate-100 px-2.5 py-1.5 text-xs text-slate-700">{children}</p>;
const Foot = ({ children }) => <p className="!mb-0 !mt-2 text-xs text-slate-500">{children}</p>;
const Box = ({ children }) => <div className="w-[300px] max-w-full text-[13px]">{children}</div>;

export function RainPopup({ s }) {
  const { t } = useTranslation();
  const f = useMapFormat();
  return (
    <Box>
      <Head kind={t('mapPanel.rainStationLayer')} name={s.name || t('map.noName')} tag={t(`map2d.rainClass.${rainClass(s.mm)}`)} color={rainColor(s.mm)} />
      {s.stale && <Note>{t('digitalTwin.station.stale')}</Note>}
      <Row label={t('map2d.rainTotal')}>{f.number(s.mm, 1)} mm</Row>
      {s.place && <Row label={t('mapPanel.location')}>{s.place}</Row>}
      {s.uuid && <RainHistoryChart uuid={s.uuid} />}
      <Foot>{t('map.updatedAt')} {f.time(s.time)}</Foot>
    </Box>
  );
}
const rainClass = mm => (mm == null ? 'none' : mm >= 100 ? 'c100' : mm >= 50 ? 'c50' : mm >= 25 ? 'c25' : mm >= 10 ? 'c10' : mm > 0 ? 'light' : 'dry');

export function WaterPopup({ s }) {
  const { t } = useTranslation();
  const f = useMapFormat();
  const th = s.thresholds;
  return (
    <Box>
      <Head kind={t('map2d.waterStation')} name={s.name || t('map.noName')}
        tag={s.alarm == null ? null : t(`map2d.alarm.${s.alarm}`)} color={ALARM_COLORS[s.alarm]} />
      <Row label={t('map.waterLevel')}>{s.level == null ? t('map.waterLevelNoData') : `${f.number(s.level)} m`}</Row>
      {s.river && <Row label={t('map2d.river')}>{s.river}</Row>}
      {th?.level1 != null && <Row label={t('map.alarmLevels')}>{[th.level1, th.level2, th.level3].map(v => f.number(v)).join(' / ')} m</Row>}
      {s.stale && s.lastLevel != null && <Note>{t('map2d.lastLevel', { level: f.number(s.lastLevel), time: f.time(s.time) })}</Note>}
      {s.code && <StationLevelChart station={{ code: s.code, thresholds: s.thresholds }} />}
      {!s.stale && <Foot>{t('map.updatedAt')} {f.time(s.time)}</Foot>}
    </Box>
  );
}

export function LakePopup({ r, onOpen }) {
  const { t, i18n } = useTranslation();
  const f = useMapFormat();
  const a = r.alert;
  const fill = a?.fill_pct > 0 ? Math.min(a.fill_pct, 100) : null;
  return (
    <Box>
      <Head kind={t('map2d.lake')} name={formatLakeName(r.name, i18n.language) || t('map.noName')}
        tag={r.status && t(`map2d.lakeLevel.${r.status}`)} color={LAKE_COLORS[r.status]} />
      {r.stale && <Note>{t('digitalTwin.station.stale')}</Note>}
      <Row label={t('map.upstreamLevel')}>{f.number(r.level)} m</Row>
      <Row label={t('map.inflow')}>{f.number(r.inflow)} m³/s</Row>
      <Row label={t('map.discharge')}>{f.number(r.release)} m³/s</Row>
      {r.spill > 0 && <Row label={t('map2d.spill')}>{f.number(r.spill)} m³/s</Row>}
      {a?.htl_forecast_max > 0 && <Row label={t('map2d.forecastMax')}>{f.number(a.htl_forecast_max)} m</Row>}
      {fill != null && (
        <div className="mb-1.5">
          <Row label={t('map2d.fill')}>{f.number(a.fill_pct, 0)}%</Row>
          <div className="mt-1 h-2 overflow-hidden rounded-full bg-slate-200"><div className="h-full rounded-full bg-blue-600" style={{ width: `${fill}%` }} /></div>
        </div>
      )}
      {r.status !== 'normal' && a?.reason && i18n.language !== 'en' && <Note>{a.reason}</Note>}
      <button onClick={onOpen} className="mt-2 min-h-10 w-full rounded-lg bg-blue-600 px-4 text-sm font-semibold text-white transition-colors hover:bg-blue-700">
        {t('map2d.openLake')}
      </button>
      <Foot>{t('map.updatedAt')} {f.time(r.time)}</Foot>
    </Box>
  );
}

const AI = { DANGEROUS: '#dc2626', DEEP: '#f97316', HIGH: '#f59e0b' };
export function PostPopup({ p }) {
  const { t } = useTranslation();
  const f = useMapFormat();
  const type = p.reportType || 'flood_point';
  const depth = FLOOD_LEVEL_TYPES.includes(type);
  return (
    <Box>
      <Head kind={t('mapPanel.communityFloodLayer')} name={getReportTypeLabel(type, t)} />
      <Row label={t('mapPanel.location')}>{[p.location?.address, p.location?.district, p.location?.province].filter(Boolean).join(', ') || '–'}</Row>
      {depth && p.floodLevel != null && <Row label={t('map2d.post.reported')}>{f.number(p.floodLevel, 0)} cm</Row>}
      {depth && p.aiFloodLevel != null && <Row label={t('map2d.post.ai')}>{f.number(p.aiFloodLevel, 0)} cm</Row>}
      {depth && p.aiLabel && (
        <Row label={t('map2d.post.aiLabel')}>
          <i className="mr-1.5 inline-block h-2.5 w-2.5 rounded-full" style={{ background: AI[p.aiLabel] ?? '#10b981' }} />
          {t(`map2d.post.ai_${p.aiLabel}`, { defaultValue: p.aiLabel })}{p.aiScore != null && ` (${Math.round(p.aiScore * 100)}%)`}
        </Row>
      )}
      {p.description && <p className="!my-2 text-slate-700">{p.description}</p>}
      {p.imageUrls?.[0] && <a href={p.imageUrls[0]} target="_blank" rel="noreferrer"><img src={p.imageUrls[0]} alt={getReportTypeLabel(type, t)} className="h-32 w-full rounded-lg object-cover" /></a>}
      <Foot>{t('map2d.post.time')} {f.time(p.floodTime || p.createdAt)}</Foot>
    </Box>
  );
}
