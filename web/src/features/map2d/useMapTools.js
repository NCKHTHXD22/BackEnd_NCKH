import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

export const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
export const viewOf = map => { const c = map.getCenter(); return { lat: c.lat, lon: c.lng, zoom: map.getZoom() }; };

/** Thao tác với khung bản đồ 2D: bay tới, định vị, đo, chia sẻ, toàn màn hình và dòng thông báo. Dùng chung cho mọi khu vực. */
export default function useMapTools(map, page) {
  const { t } = useTranslation();
  const [measuring, setMeasuring] = useState(false);
  const [here, setHere] = useState(null);
  const [notice, setNotice] = useState('');
  const [fullscreen, setFullscreen] = useState(false);

  useEffect(() => {
    if (!notice) return undefined;
    const timer = setTimeout(() => setNotice(''), 6000);
    return () => clearTimeout(timer);
  }, [notice]);
  useEffect(() => {
    const sync = () => setFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', sync);
    return () => document.removeEventListener('fullscreenchange', sync);
  }, []);

  const flyTo = useCallback((place, zoom, then) => {
    if (!map) return;
    map.closePopup();
    if (then) map.once('moveend', () => setTimeout(then, 60));     // đợi ghim của lớp vừa bật được vẽ
    map.flyTo([place.lat, place.lon], Math.max(map.getZoom(), zoom), calm() ? { animate: false } : { duration: 0.8 });
  }, [map]);
  const locate = () => {
    if (!navigator.geolocation) { setNotice(t('map2d.locate.unsupported')); return; }
    setNotice(t('map2d.locate.searching'));
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        const at = { lat: coords.latitude, lon: coords.longitude, accuracy: coords.accuracy };
        setHere(at); setNotice(''); flyTo(at, 14);
      },
      e => setNotice(t(e.code === 1 ? 'map2d.locate.denied' : 'map2d.locate.failed')),
      { enableHighAccuracy: true, timeout: 10000 },
    );
  };
  const share = async url => {
    try { await navigator.clipboard.writeText(url); setNotice(t('map2d.share.copied')); }
    catch { setNotice(t('map2d.share.manual', { url })); }
  };
  const toggleFullscreen = () => (document.fullscreenElement ? document.exitFullscreen() : page.current?.requestFullscreen())?.catch(() => {});
  const toggleMeasure = () => { setMeasuring(m => !m); map?.closePopup(); };

  return { measuring, setMeasuring, toggleMeasure, here, notice, fullscreen, flyTo, locate, share, toggleFullscreen };
}
