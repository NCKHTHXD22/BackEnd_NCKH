import { useTranslation } from 'react-i18next';
import { Circle, Marker, useMapEvents } from 'react-leaflet';
import { FaCompress, FaCrosshairs, FaExpand, FaHome, FaMinus, FaPlus, FaRulerCombined, FaShareAlt } from 'react-icons/fa';
import { hereIcon } from './icons';
import { ToolButton } from './panels/ui';

/** Báo khi có thẻ trạm đang mở: trên điện thoại hai cột nút tạm ẩn để không che thẻ. */
export function PopupWatch({ onChange }) {
  useMapEvents({ popupopen: () => onChange(true), popupclose: () => onChange(false) });
  return null;
}

/** Tọa độ dưới con trỏ, ghi thẳng vào thẻ để không vẽ lại cả bản đồ theo từng lần rê chuột. */
export function CursorReadout({ target }) {
  useMapEvents({
    mousemove: e => { if (target.current) target.current.textContent = `${e.latlng.lat.toFixed(5)}, ${e.latlng.lng.toFixed(5)}`; },
    mouseout: () => { if (target.current) target.current.textContent = ''; },
  });
  return null;
}

export function HereMarker({ here }) {
  const { t } = useTranslation();
  if (!here) return null;
  return (
    <>
      <Circle center={[here.lat, here.lon]} radius={here.accuracy} pathOptions={{ color: '#2563eb', weight: 1, fillOpacity: 0.1, interactive: false }} />
      <Marker position={[here.lat, here.lon]} icon={hereIcon()} alt={t('map2d.locate.here')} interactive={false} zIndexOffset={5000} />
    </>
  );
}

/** Cột nút bên phải: phóng, về toàn cảnh, định vị, đo, chia sẻ, toàn màn hình. */
export default function MapTools({ map, tools, homeLabel, onHome, onShare, hidden }) {
  const { t } = useTranslation();
  return (
    <div className={`absolute right-2 top-14 z-[1000] flex flex-col gap-2 sm:right-3 sm:top-3 ${hidden ? 'max-sm:hidden' : ''}`}>
      <ToolButton side="left" icon={<FaPlus size={14} />} label={t('mapPanel.zoomIn')} onClick={() => map?.zoomIn()} />
      <ToolButton side="left" icon={<FaMinus size={14} />} label={t('mapPanel.zoomOut')} onClick={() => map?.zoomOut()} />
      <ToolButton side="left" icon={<FaHome />} label={homeLabel} onClick={onHome} />
      <ToolButton side="left" icon={<FaCrosshairs />} label={t('mapPanel.locate')} onClick={tools.locate} />
      <ToolButton side="left" icon={<FaRulerCombined />} label={t('map2d.tool.measure')} active={tools.measuring} onClick={tools.toggleMeasure} />
      <ToolButton side="left" icon={<FaShareAlt />} label={t('map2d.tool.share')} onClick={onShare} />
      {document.fullscreenEnabled && (
        <ToolButton side="left" icon={tools.fullscreen ? <FaCompress size={14} /> : <FaExpand size={14} />} label={t(tools.fullscreen ? 'map2d.tool.exitFullscreen' : 'mapPanel.fullscreen')} onClick={tools.toggleFullscreen} />
      )}
    </div>
  );
}

export function MapNotice({ text }) {
  return (
    <div role="status" className="pointer-events-none absolute inset-x-2 bottom-14 z-[1003] flex justify-center">
      {text && <p className="pointer-events-auto max-w-lg break-words rounded-xl bg-slate-900 px-4 py-2.5 text-sm text-white shadow-xl">{text}</p>}
    </div>
  );
}
