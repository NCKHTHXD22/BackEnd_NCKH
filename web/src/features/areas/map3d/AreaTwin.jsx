import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useSearchParams } from 'react-router-dom';
import 'cesium/Build/Cesium/Widgets/widgets.css';
import { FaDatabase, FaEye, FaLayerGroup, FaMap, FaSlidersH } from 'react-icons/fa';
import NavbarPublic from '../../../components/NavbarPublic';
import useIsMobile from '../../../hooks/useIsMobile';
import ToolRail from '../../digitalTwin/components/ToolRail.jsx';
import ViewControls from '../../digitalTwin/components/ViewControls.jsx';
import { currentView, flyToPoint } from '../../digitalTwin/map/viewer.js';
import AreaStrip from '../components/AreaStrip';
import LevelPanel from '../components/LevelPanel';
import ReadinessPanel from '../components/ReadinessPanel';
import { areaUrl } from '../registry';
import { useAreaInfo } from '../useArea';
import useAreaFlood from '../useAreaFlood';
import { FeatureCard, SceneDisplayPanel, SceneLayersPanel, ViewsPanel } from './panels';
import { createAreaScene, SCENE_LAYERS } from './scene';

const SETTERS = { basemap: 'setBasemap', hour: 'setHour', quality: 'setQuality', shadows: 'setShadows' };

/** Trang bản đồ 3D của khu vực mô phỏng: cùng thanh chức năng, cột khung nhìn với bản đồ 3D Vu Gia – Thu Bồn. */
export default function AreaTwin({ area }) {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const isMobile = useIsMobile();
  const { data: info, error: infoError } = useAreaInfo(area);
  const { flood, error: floodError, level, setLevel } = useAreaFlood(area, info);
  const box = useRef(null);
  const [scene, setScene] = useState(null);
  const [step, setStep] = useState({ id: 'terrain', percent: 0 });
  const [failed, setFailed] = useState(false);
  const [layers, setLayers] = useState(() => ({ ...SCENE_LAYERS, trees: !isMobile }));      // điện thoại: tự bật cây nếu muốn, để nhẹ máy
  const [look, setLook] = useState(() => ({ basemap: 'own', hour: 8.5, quality: window.innerWidth < 640 ? 'standard' : 'high', shadows: false }));
  const [panel, setPanel] = useState(null);           // 'layers' | 'views' | 'display' | 'status'
  const [item, setItem] = useState(null);

  useEffect(() => {
    if (!info) return undefined;
    let alive = true, made = null;
    createAreaScene(box.current, { dataUrl: area.dataUrl, info, lang: i18n.language, alive: () => alive, onStep: (id, percent) => setStep({ id, percent }) })
      .then(s => {
        if (!alive) { s.destroy(); return; }
        made = s;
        s.setQuality(look.quality);
        Object.entries(layers).forEach(([id, on]) => s.setLayer(id, on));
        s.onPick(x => { setItem(x); if (x && window.innerWidth < 640) setPanel(null); });
        const lat = Number(params.get('lat')), lon = Number(params.get('lon'));
        if (lat && lon) flyToPoint(s.widget, lon, lat, Number(params.get('zoom')) || 13); else s.flyTo('all', 0);
        if (import.meta.env.DEV) window.areaScene = s;
        setScene(s);
      })
      .catch(e => { if (alive) { console.error('Không dựng được cảnh 3D:', e); setFailed(true); } });
    return () => { alive = false; made?.destroy(); setScene(null); };
    // chỉ dựng một lần; ngôn ngữ, lớp và mực nước đổi sau qua các hàm của cảnh
  }, [area, info]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { scene?.setLevel(level); }, [scene, level]);
  useEffect(() => { scene?.setLanguage(i18n.language); }, [scene, i18n.language]);

  const onLayer = (id, on) => { scene?.setLayer(id, on); setLayers(l => ({ ...l, [id]: on })); };
  const onLook = (id, v) => { scene?.[SETTERS[id]](v); setLook(l => ({ ...l, [id]: v })); };
  const pickLevel = useCallback(v => setLevel(v), [setLevel]);
  const closeItem = () => { scene?.select(); setItem(null); };
  const onView = id => { scene?.flyTo(id); if (isMobile) setPanel(null); };
  const home = useCallback(() => scene?.flyTo('all'), [scene]);
  const onPlace = p => { if (!scene) return; if (p.kind === 'ward') home(); else flyToPoint(scene.widget, p.lon, p.lat, 15, 1.5); };
  const back2d = () => navigate(areaUrl('/', area.id, { ...(scene && currentView(scene.widget)), muc: level || null }));

  const tool = (id, icon, name) => ({ id, icon, name: t(name), title: t(`${name}Title`), active: panel === id, onClick: () => { if (isMobile) closeItem(); setPanel(p => (p === id ? null : id)); } });
  const tools = [
    [tool('layers', <FaLayerGroup />, 'map3d.rail.layers'), tool('views', <FaEye />, 'areas.rail.views')],
    [tool('display', <FaSlidersH />, 'map3d.rail.display'), tool('status', <FaDatabase />, 'areas.rail.status')],
    [{ id: 'map2d', icon: <FaMap />, name: t('map3d.rail.map2d'), title: t('map3d.rail.map2dTitle'), onClick: back2d }],
  ];
  const close = () => setPanel(null);
  const ready = scene && info;

  return (
    <div className="relative h-screen h-[100dvh] w-full overflow-hidden bg-slate-900 font-map">
      <NavbarPublic onPlace={onPlace} />
      <div className="absolute inset-x-0 bottom-0 top-16 z-0 flex flex-col" style={{ '--rail': '5.75rem' }}>
        <div className="relative min-h-0 flex-1">
          <div ref={box} className="absolute inset-0 [&_.cesium-widget]:h-full [&_canvas]:h-full [&_canvas]:w-full" />
          {ready && (
            <>
              <AreaStrip level={level} onStatus={() => setPanel('status')} />
              <ViewControls viewer={scene.widget} isMobile={isMobile} home={home} homeLabel={t('areas.home')} />
              {panel === 'layers' && <SceneLayersPanel info={info} layers={layers} onLayer={onLayer} onClose={close} />}
              {panel === 'views' && <ViewsPanel info={info} onView={onView} onClose={close} />}
              {panel === 'display' && <SceneDisplayPanel info={info} look={look} onLook={onLook} isMobile={isMobile} onClose={close} />}
              {panel === 'status' && <ReadinessPanel info={info} onClose={close} />}
              {item && <FeatureCard item={item} info={info} level={level} onClose={closeItem} className={isMobile ? 'absolute inset-x-2 bottom-2 z-[1002] max-h-[60%]' : 'absolute right-[4.25rem] top-16 z-[1001] max-h-[calc(100%-18rem)] w-[320px]'} />}
              <div className="pointer-events-none absolute inset-x-2 bottom-2 z-[1000] flex justify-center sm:bottom-7 sm:left-[var(--rail)] sm:right-16">
                <LevelPanel info={info} flood={flood} error={floodError} level={level} onLevel={pickLevel} houses />
              </div>
            </>
          )}
          {!ready && (
            <div role="status" className="absolute inset-0 flex items-center justify-center p-4">
              {failed || infoError ? (
                <div className="max-w-sm rounded-xl bg-white p-4 text-center text-sm text-slate-700 shadow-lg">
                  <p>{t('map3d.failed')}</p>
                  <button type="button" onClick={() => navigate(areaUrl('/', area.id))} className="mt-3 h-9 rounded-lg bg-blue-600 px-4 font-semibold text-white hover:bg-blue-700">{t('digitalTwin.back2d')}</button>
                </div>
              ) : (
                <div className="w-72 rounded-xl bg-white px-4 py-3 text-sm text-slate-700 shadow-lg">
                  <p>{t(`areas.loading.${step.id}`)}</p>
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-200"><div className="h-full bg-blue-600 transition-[width] duration-300" style={{ width: `${step.percent}%` }} /></div>
                </div>
              )}
            </div>
          )}
        </div>
        <ToolRail groups={tools} label={t('map3d.rail.label')} />
      </div>
    </div>
  );
}
