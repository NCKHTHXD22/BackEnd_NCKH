import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import mapApi from '../../api/mapApi';

/** Mưa lũy kế 24 giờ của một trạm VRain: dùng trong thẻ trạm của bản đồ 2D và 3D. */
export default function RainHistoryChart({ uuid }) {
  const { t, i18n } = useTranslation();
  const locale = i18n.language === 'en' ? 'en-GB' : 'vi-VN';
  const [state, setState] = useState({ loading: true, data: [] });
  useEffect(() => {
    let alive = true;
    setState({ loading: true, data: [] });
    mapApi.getRainHistory24h(uuid)
      .then(rows => alive && setState({
        loading: false,
        data: (Array.isArray(rows) ? rows : []).map(r => ({ t: new Date(r.timestamp).getTime(), mm: Number(r.sumDepth) || 0 })).sort((a, b) => a.t - b.t),
      }))
      .catch(() => alive && setState({ loading: false, data: [], error: true }));
    return () => { alive = false; };
  }, [uuid]);
  const hour = v => new Date(v).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' });
  return (
    <>
      <h4 className="mt-2 mb-1 text-xs font-bold text-slate-600">{t('digitalTwin.station.rainTitle')}</h4>
      <div style={{ height: 150 }}>
        {state.loading ? <p className="text-xs text-slate-500 animate-pulse-soft">{t('map.levelChart.loading')}</p>
          : !state.data.length ? <p className="text-xs text-slate-500">{t(state.error ? 'map.levelChart.error' : 'digitalTwin.station.rainEmpty')}</p>
          : (
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={state.data} margin={{ top: 4, right: 8, bottom: 0, left: -18 }}>
                <CartesianGrid stroke="#e2e8f0" strokeDasharray="3 3" />
                <XAxis dataKey="t" type="number" scale="time" domain={['dataMin', 'dataMax']} tickFormatter={hour} tick={{ fontSize: 10 }} />
                <YAxis tick={{ fontSize: 10 }} allowDecimals={false} />
                <Tooltip labelFormatter={hour} formatter={v => [`${v} mm`, t('digitalTwin.field.rain_mm')]} />
                <Area type="stepAfter" dataKey="mm" stroke="#0284c7" fill="#7dd3fc" fillOpacity={0.5} isAnimationActive={false} />
              </AreaChart>
            </ResponsiveContainer>
          )}
      </div>
    </>
  );
}
