import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FaCompress, FaCube, FaExpand, FaHome, FaMinus, FaPlus } from 'react-icons/fa';
import { ToolButton } from '../../map2d/panels/ui';
import { flyHome, orbit } from '../map/viewer.js';

const TOP_DOWN = -75;                          // cúi quá mức này (độ) coi như đang nhìn thẳng từ trên xuống

/** Cột nút bên phải: khung nhìn. Điện thoại phóng to, thu nhỏ bằng hai ngón nên bớt nút. */
export default function ViewControls({ viewer, isMobile, home = flyHome, homeLabel }) {
  const { t } = useTranslation();
  const needle = useRef(null);
  const [topDown, setTopDown] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);

  useEffect(() => viewer.scene.postRender.addEventListener(() => {
    if (needle.current) needle.current.style.transform = `rotate(${-viewer.camera.heading}rad)`;
    setTopDown((viewer.camera.pitch * 180) / Math.PI < TOP_DOWN);
  }), [viewer]);
  useEffect(() => {
    const sync = () => setFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', sync);
    return () => document.removeEventListener('fullscreenchange', sync);
  }, []);
  const toggleFullscreen = () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen())?.catch(() => {});

  return (
    <div className="absolute right-2 top-16 z-[1000] flex flex-col gap-2 sm:right-3 sm:top-3">
      {!isMobile && <ToolButton side="left" icon={<FaPlus size={14} />} label={t('mapPanel.zoomIn')} onClick={() => orbit(viewer, { zoom: 0.5 }, home)} />}
      {!isMobile && <ToolButton side="left" icon={<FaMinus size={14} />} label={t('mapPanel.zoomOut')} onClick={() => orbit(viewer, { zoom: 2 }, home)} />}
      <ToolButton side="left" icon={<FaHome />} label={homeLabel ?? t('digitalTwin.home')} onClick={() => home(viewer)} />
      <ToolButton side="left" label={t('map3d.view.north')} onClick={() => orbit(viewer, { heading: 0 }, home)} icon={(
        <svg ref={needle} viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M12 2l4.5 10h-9z" fill="#dc2626" /><path d="M12 22l4.5-10h-9z" fill="#94a3b8" /></svg>
      )} />
      <ToolButton side="left" icon={topDown ? <FaCube size={15} /> : <b className="text-[13px]">2D</b>}
        label={t(topDown ? 'map3d.view.tilt' : 'map3d.view.topDown')} onClick={() => orbit(viewer, { pitch: topDown ? -42 : -89.9 }, home)} />
      {!isMobile && document.fullscreenEnabled && (
        <ToolButton side="left" icon={fullscreen ? <FaCompress size={14} /> : <FaExpand size={14} />} label={t(fullscreen ? 'map2d.tool.exitFullscreen' : 'mapPanel.fullscreen')} onClick={toggleFullscreen} />
      )}
    </div>
  );
}
