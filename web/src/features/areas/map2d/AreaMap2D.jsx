import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { MapContainer } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import { FaCube, FaDatabase, FaLayerGroup, FaPaperPlane } from 'react-icons/fa';
import mapApi from '../../../api/mapApi';
import NavbarPublic from '../../../components/NavbarPublic';
import SubmitFloodReportModal from '../../../components/Map/SubmitFloodReportModal';
import { basinPadding, BASEMAPS } from '../../map2d/basemaps';
import { toPosts } from '../../map2d/data';
import MapTools, { CursorReadout, HereMarker, MapNotice, PopupWatch } from '../../map2d/MapTools';
import MeasureTool from '../../map2d/MeasureTool';
import { ToolButton } from '../../map2d/panels/ui';
import useMapTools, { calm, viewOf } from '../../map2d/useMapTools';
import '../../map2d/map2d.css';
import '../areas.css';
import AreaStrip from '../components/AreaStrip';
import LevelPanel from '../components/LevelPanel';
import ReadinessPanel from '../components/ReadinessPanel';
import { areaUrl } from '../registry';
import { useAreaInfo } from '../useArea';
import useAreaFlood from '../useAreaFlood';
import AreaLayersPanel from './AreaLayersPanel';
import AreaMarkers, { PointPopup } from './AreaMarkers';
import AreaOverlays from './AreaOverlays';
import { loadFloodGrid } from './floodGrid';

const LAYERS = { flood: true, observed: false, roads: true, border: true, places: true, stations: true, posts: true };
/** Chừa thêm chỗ cho thanh mực nước ở dưới. */
const framing = () => { const p = basinPadding(); return { ...p, paddingBottomRight: [p.paddingBottomRight[0], window.innerHeight >= 640 ? 210 : 100] }; };

/** Bản đồ 2D của khu vực mô phỏng. Cùng khung, cùng nút với bản đồ Vu Gia – Thu Bồn, nhưng không có ô số liệu trực tiếp nào. */
export default function AreaMap2D({ area }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { data: info, error: infoError } = useAreaInfo(area);
  const { flood, error: floodError, level, setLevel } = useAreaFlood(area, info);
  const [map, setMap] = useState(null);
  const [frame, setFrame] = useState(null);
  const [grid, setGrid] = useState(null);
  const [gridError, setGridError] = useState(false);
  const [base, setBase] = useState(() => (BASEMAPS[params.get('base')] ? params.get('base') : 'own'));
  const [layers, setLayers] = useState(LAYERS);
  const [posts, setPosts] = useState(null);
  const [panel, setPanel] = useState(null);          // 'layers' | 'status'
  const [cardOpen, setCardOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const page = useRef(null), cursor = useRef(null), markers = useRef({});
  const tools = useMapTools(map, page);
  const { measuring, setMeasuring, flyTo } = tools;

  useEffect(() => {
    if (!info) return undefined;
    let alive = true;
    loadFloodGrid(area.dataUrl, info.core).then(g => alive && setGrid(g)).catch(() => alive && setGridError(true));
    return () => { alive = false; };
  }, [area, info]);

  const loadPosts = useCallback(() => mapApi.getPublicPosts().then(rows => { if (!Array.isArray(rows)) throw new Error('posts'); setPosts(toPosts(rows)); }).catch(() => setPosts(p => p ?? false)), []);
  useEffect(() => { loadPosts(); }, [loadPosts]);
  const near = useMemo(() => {
    if (!posts || !info) return [];
    const [w, s, e, n] = info.core;
    return posts.filter(p => p.lon >= w && p.lon <= e && p.lat >= s && p.lat <= n);
  }, [posts, info]);

  const setLayer = (id, on) => setLayers(l => ({ ...l, [id]: on }));
  const toggle = name => setPanel(p => (p === name ? null : name));
  const pickLevel = useCallback((v, preset) => { setLevel(v); if (preset?.observed) setLayers(l => ({ ...l, observed: false, flood: true })); }, [setLevel]);
  const onPlace = place => {
    if (window.innerWidth < 640) setPanel(null);
    setMeasuring(false);
    if (place.kind === 'ward') { home(); return; }
    const station = place.kind === 'rain' || place.kind === 'water';
    if (station) setLayer('stations', true);
    flyTo(place, station ? 12 : 15, station ? () => markers.current[place.id]?.openPopup() : undefined);
  };
  const home = () => map?.flyToBounds(info.bounds2d, { ...framing(), ...(calm() ? { animate: false } : { duration: 0.8 }) });
  const here = () => { if (!map) return {}; const v = viewOf(map); return { lat: v.lat.toFixed(5), lon: v.lon.toFixed(5), zoom: v.zoom }; };
  const extra = () => ({ ...here(), muc: level || null });
  const share = () => tools.share(window.location.origin + areaUrl('/', area.id, { ...extra(), base: base === 'own' ? null : base }));

  const lat = Number(params.get('lat')), lon = Number(params.get('lon'));
  const errors = [(floodError || gridError) && 'flood', floodError && 'roads', posts === false && 'posts'].filter(Boolean);

  return (
    <div ref={page} className="relative flex h-screen h-[100dvh] w-full flex-col overflow-hidden bg-gray-100 font-map m2-page">
      <NavbarPublic onPlace={onPlace} />
      <main ref={setFrame} className={`relative min-h-0 flex-1 ${measuring ? 'm2-measuring' : ''}`}>
        {!info ? <p role="status" className="absolute inset-0 flex items-center justify-center text-sm text-slate-600">{t(infoError ? 'map2d.loadError' : 'map2d.loading')}</p> : (
          <>
            <div className="absolute inset-0 z-0">
              <MapContainer ref={setMap} {...(lat && lon ? { center: [lat, lon], zoom: Number(params.get('zoom')) || 13 } : { bounds: info.bounds2d, boundsOptions: framing() })}
                zoomSnap={0.5} scrollWheelZoom zoomControl={false} minZoom={8} maxZoom={19} style={{ height: '100%', width: '100%' }}>
                <AreaOverlays area={area} info={info} base={base} layers={layers} level={level} grid={grid} flood={flood} />
                <AreaMarkers info={info} layers={layers} posts={near} markers={markers} />
                <PointPopup grid={grid} level={level} disabled={measuring} />
                <HereMarker here={tools.here} />
                {measuring && <MeasureTool host={frame} onClose={() => setMeasuring(false)} />}
                <PopupWatch onChange={setCardOpen} />
                <CursorReadout target={cursor} />
              </MapContainer>
            </div>

            <AreaStrip level={level} onStatus={() => setPanel('status')} />
            <div className={`absolute left-2 top-14 z-[1000] flex flex-col gap-2 sm:left-3 sm:top-3 ${cardOpen ? 'max-sm:hidden' : ''}`}>
              <ToolButton icon={<FaLayerGroup />} label={t('map2d.layers.title')} active={panel === 'layers'} onClick={() => toggle('layers')} />
              <ToolButton icon={<FaDatabase size={15} />} label={t('areas.readiness.title')} active={panel === 'status'} onClick={() => toggle('status')} />
              <ToolButton icon={<FaCube />} label={t('mapPanel.view3d')} onClick={() => navigate(areaUrl('/ban-do-so', area.id, extra()))} />
              <ToolButton icon={<FaPaperPlane size={14} />} look="main" label={t('mapPanel.submitFlood')} onClick={() => setSubmitting(true)} />
            </div>
            <MapTools map={map} tools={tools} homeLabel={t('areas.home')} onHome={home} onShare={share} hidden={cardOpen} />

            <div className="pointer-events-none absolute inset-x-2 bottom-5 z-[1000] flex justify-center sm:inset-x-16">
              <LevelPanel info={info} flood={flood} error={floodError} level={level} onLevel={pickLevel} />
            </div>
            <output ref={cursor} className="pointer-events-none absolute bottom-1 left-2 z-[1000] hidden rounded bg-white/85 px-1.5 text-[11px] tabular-nums text-slate-700 empty:!hidden sm:block" />

            {panel === 'layers' && <AreaLayersPanel info={info} base={base} onBase={setBase} layers={layers} setLayer={setLayer} counts={{ stations: info.stations.length, posts: posts ? near.length : null }} errors={errors} onClose={() => setPanel(null)} />}
            {panel === 'status' && <ReadinessPanel info={info} onClose={() => setPanel(null)} />}
            <MapNotice text={tools.notice} />
          </>
        )}
      </main>
      <SubmitFloodReportModal open={submitting} area={area} onClose={() => setSubmitting(false)} onSubmitted={loadPosts} />
    </div>
  );
}
