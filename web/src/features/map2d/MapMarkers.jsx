import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Marker, Popup, Tooltip, useMapEvents } from 'react-leaflet';
import useIsMobile from '../../hooks/useIsMobile';
import { formatLakeName } from '../../utils/lakeName';
import { useMapFormat } from './format';
import { lakeIcon, postIcon, rainIcon, tierOf, waterIcon } from './icons';
import { LakePopup, PostPopup, RainPopup, WaterPopup } from './popups';

const canHover = !window.matchMedia('(hover: none)').matches;     // màn hình chạm: bấm là mở thẻ, không cần nhãn nổi

/** Trạm, hồ chứa, tin cộng đồng. `markers` (ref) giữ từng ghim theo khóa "lớp:id" để ô tìm kiếm và bảng cảnh báo mở đúng thẻ. */
export default function MapMarkers({ data, layers, markers, onOpenLake }) {
  const { t, i18n } = useTranslation();
  const f = useMapFormat();
  const [tier, setTier] = useState(null);
  const map = useMapEvents({ zoomend: () => setTier(tierOf(map.getZoom())) });
  const shown = tier ?? tierOf(map.getZoom());
  // Chừa chỗ cho thanh tình hình phía trên và hai cột nút
  const popup = useIsMobile()
    ? { maxWidth: 300, maxHeight: 400, autoPanPaddingTopLeft: [8, 64], autoPanPaddingBottomRight: [8, 12] }
    : { maxWidth: 320, autoPanPaddingTopLeft: [70, 74], autoPanPaddingBottomRight: [70, 20] };

  const mark = (layer, x, icon, z, card, hint) => (
    <Marker key={`${layer}:${x.id}`} position={[x.lat, x.lon]} icon={icon} zIndexOffset={z} alt={x.name || ''}
      ref={m => { if (m) markers.current[`${layer}:${x.id}`] = m; else delete markers.current[`${layer}:${x.id}`]; }}>
      <Popup {...popup}>{card}</Popup>
      {canHover && <Tooltip direction="top" offset={[0, -8]} opacity={1}><span className="text-xs font-semibold">{hint}</span></Tooltip>}
    </Marker>
  );

  return (
    <>
      {layers.rain && data.rain.map(s => mark('rain', s, rainIcon(s.mm, shown), Math.round(s.mm ?? -1) * 5, <RainPopup s={s} />,
        `${s.name || t('map.noName')}: ${s.mm == null ? t('map2d.rainClass.none') : `${f.number(s.mm, 1)} mm`}`))}
      {layers.water && data.water.map(s => {
        const text = `${s.name}${s.level != null ? ` ${f.number(s.level)} m` : ''}`;
        return mark('water', s, waterIcon(s, shown, text), 1000 + (s.alarm ?? 0) * 1000, <WaterPopup s={s} />,
          s.alarm > 0 ? `${text}, ${t(`map2d.alarm.${s.alarm}`)}` : text);
      })}
      {layers.reservoirs && data.reservoirs.map(r => {
        const name = formatLakeName(r.name, i18n.language) || t('map.noName');
        return mark('reservoirs', r, lakeIcon(r.status, shown, name), 1500, <LakePopup r={r} onOpen={() => onOpenLake(r)} />,
          <>{name}<br />Q: {f.number(r.inflow)} m³/s, H: {f.number(r.level)} m</>);
      })}
      {layers.posts && data.posts.map(p => mark('posts', p, postIcon(), 1200, <PostPopup p={p} />,
        [p.location?.district, p.floodLevel != null && `${p.floodLevel} cm`].filter(Boolean).join(', ') || t('mapPanel.communityFloodLayer')))}
    </>
  );
}
