import { useTranslation } from 'react-i18next';
import RainHistoryChart from '../../../components/Map/RainHistoryChart';
import StationLevelChart from '../../../components/Map/StationLevelChart';

const NOTE = 'mt-2 text-xs rounded-md px-2.5 py-2';

/** Thẻ "Hiện trạng" của trạm quan trắc trên bản đồ 3D: biểu đồ mực nước (trạm thủy văn) hoặc mưa 24 giờ (trạm mưa). */
export default function StationLive({ layerId, props }) {
  const { t } = useTranslation();
  if (layerId === 'wl_stations') {
    return (
      <>
        {props.no_hourly && <p className={`${NOTE} bg-amber-50 text-amber-900`}>{t('digitalTwin.station.noHourly')}</p>}
        {!props.no_hourly && props.stale && <p className={`${NOTE} bg-slate-100 text-slate-700`}>{t('digitalTwin.station.stale')}</p>}
        <div className="mt-2 -ml-1"><StationLevelChart station={{ code: props.code, thresholds: props.thresholds }} /></div>
      </>
    );
  }
  return (
    <>
      {props.stale && <p className={`${NOTE} bg-slate-100 text-slate-700`}>{t('digitalTwin.station.stale')}</p>}
      <RainHistoryChart uuid={props.uuid} />
    </>
  );
}
