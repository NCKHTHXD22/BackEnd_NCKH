import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Circle, GeoJSON, MapContainer, Marker, ScaleControl, useMapEvents } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { FaCompress, FaCrosshairs, FaCube, FaExpand, FaHome, FaLayerGroup, FaMinus, FaPaperPlane, FaPlus, FaRulerCombined, FaShareAlt } from 'react-icons/fa';
import { MdWarning } from 'react-icons/md';
import NavbarPublic from '../../components/NavbarPublic';
import LakeModal from '../../components/Map/LakeModal';
import SubmitFloodReportModal from '../../components/Map/SubmitFloodReportModal';
import { BASIN_BOUNDS, basinPadding } from '../../features/map2d/basemaps';
import { hereIcon } from '../../features/map2d/icons';
import MapMarkers from '../../features/map2d/MapMarkers';
import MapOverlays from '../../features/map2d/MapOverlays';
import MeasureTool from '../../features/map2d/MeasureTool';
import AlertsPanel from '../../features/map2d/panels/AlertsPanel';
import FloodBanner from '../../features/map2d/panels/FloodBanner';
import LayersPanel from '../../features/map2d/panels/LayersPanel';
import Legend from '../../features/map2d/panels/Legend';
import StatusStrip from '../../features/map2d/panels/StatusStrip';
import { ToolButton } from '../../features/map2d/panels/ui';
import { loadJson } from '../../features/map2d/useGeoJson';
import useMapData from '../../features/map2d/useMapData';
import useMapSettings, { shareUrl } from '../../features/map2d/useMapSettings';
import '../../features/map2d/map2d.css';

const WARD = { color: '#7c3aed', weight: 3.5, fillColor: '#7c3aed', fillOpacity: 0.12 };
const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const viewOf = map => { const c = map.getCenter(); return { lat: c.lat, lon: c.lng, zoom: map.getZoom() }; };

/** Báo khi có thẻ trạm đang mở: trên điện thoại hai cột nút tạm ẩn để không che thẻ. */
function PopupWatch({ onChange }) {
    useMapEvents({ popupopen: () => onChange(true), popupclose: () => onChange(false) });
    return null;
}

/** Tọa độ dưới con trỏ, ghi thẳng vào thẻ để không vẽ lại cả bản đồ theo từng lần rê chuột. */
function CursorReadout({ target }) {
    useMapEvents({
        mousemove: e => { if (target.current) target.current.textContent = `${e.latlng.lat.toFixed(5)}, ${e.latlng.lng.toFixed(5)}`; },
        mouseout: () => { if (target.current) target.current.textContent = ''; },
    });
    return null;
}

export default function HomePage() {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    // Quay lại từ bản đồ số 3D (?lat=&lon=&zoom=) thì mở đúng vị trí đó; mặc định là trọn lưu vực
    const lat = Number(searchParams.get('lat')), lon = Number(searchParams.get('lon'));
    const start = lat && lon ? { center: [lat, lon], zoom: Number(searchParams.get('zoom')) || 12 } : { bounds: BASIN_BOUNDS, boundsOptions: basinPadding() };

    const data = useMapData();
    const { settings, patch, setLayer } = useMapSettings(searchParams);
    const [map, setMap] = useState(null);
    const [frame, setFrame] = useState(null);
    const markers = useRef({});
    const cursor = useRef(null);
    const page = useRef(null);

    const [panel, setPanel] = useState(null);             // 'layers' | 'alerts'
    const [activeLake, setActiveLake] = useState(null);
    const [showSubmitModal, setShowSubmitModal] = useState(false);
    const [measuring, setMeasuring] = useState(false);
    const [here, setHere] = useState(null);
    const [ward, setWard] = useState(null);
    const [layerErrors, setLayerErrors] = useState([]);
    const [fullscreen, setFullscreen] = useState(false);
    const [cardOpen, setCardOpen] = useState(false);
    const [notice, setNotice] = useState('');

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

    /** Bay tới một trạm hoặc hồ và mở thẻ của nó; lớp đang tắt thì bật lên. */
    const focusItem = (layer, item) => {
        setLayer(layer, true);
        setMeasuring(false);
        if (window.innerWidth < 640) setPanel(null);                   // ngăn dưới đáy che mất thẻ
        flyTo(item, 12, () => markers.current[`${layer}:${item.id}`]?.openPopup());
    };
    const onPlace = async place => {
        setWard(null);
        if (place.kind !== 'ward') { focusItem(place.kind, place); return; }
        flyTo(place, 12);
        const all = await loadJson('/data/dt/admin_wards.geojson').catch(() => null);
        setWard(all?.features.find(f => f.properties.code === place.id) ?? null);
    };

    const home = () => map?.flyToBounds(BASIN_BOUNDS, { ...basinPadding(), ...(calm() ? { animate: false } : { duration: 0.8 }) });
    const open3d = () => {
        const v = map && viewOf(map);
        navigate(v ? `/ban-do-so?lat=${v.lat.toFixed(5)}&lon=${v.lon.toFixed(5)}&zoom=${v.zoom}` : '/ban-do-so');
    };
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
    const share = async () => {
        const url = shareUrl(viewOf(map), settings);
        try { await navigator.clipboard.writeText(url); setNotice(t('map2d.share.copied')); }
        catch { setNotice(t('map2d.share.manual', { url })); }
    };
    const toggleFullscreen = () => (document.fullscreenElement ? document.exitFullscreen() : page.current?.requestFullscreen())?.catch(() => {});
    const toggle = name => setPanel(p => (p === name ? null : name));

    const counts = { rain: data.rain.length, water: data.water.length, reservoirs: data.reservoirs.length, posts: data.posts.length };
    const errors = [...layerErrors, ...data.failed];

    return (
        <div ref={page} className="relative flex h-screen h-[100dvh] w-full flex-col overflow-hidden bg-gray-100 font-map m2-page">
            <NavbarPublic onPlace={onPlace} />

            <main ref={setFrame} className={`relative min-h-0 flex-1 ${measuring ? 'm2-measuring' : ''}`}>
                <div className="absolute inset-0 z-0">
                    <MapContainer ref={setMap} {...start} zoomSnap={0.5} scrollWheelZoom zoomControl={false} maxZoom={19} style={{ height: '100%', width: '100%' }}>
                        <MapOverlays settings={settings} onStatus={setLayerErrors} />
                        <MapMarkers data={data} layers={settings.layers} markers={markers} onOpenLake={r => setActiveLake({ id: r.id, data: r.raw })} />
                        {ward && <GeoJSON key={ward.properties.code} data={ward} style={WARD} interactive={false} />}
                        {here && <Circle center={[here.lat, here.lon]} radius={here.accuracy} pathOptions={{ color: '#2563eb', weight: 1, fillOpacity: 0.1, interactive: false }} />}
                        {here && <Marker position={[here.lat, here.lon]} icon={hereIcon()} alt={t('map2d.locate.here')} interactive={false} zIndexOffset={5000} />}
                        {measuring && <MeasureTool host={frame} onClose={() => setMeasuring(false)} />}
                        <PopupWatch onChange={setCardOpen} />
                        <CursorReadout target={cursor} />
                        <ScaleControl position="bottomleft" imperial={false} />
                    </MapContainer>
                </div>

                <StatusStrip data={data} onFocus={focusItem} onAlerts={() => setPanel('alerts')} />
                {settings.flood && !measuring && <FloodBanner id={settings.flood} onClose={() => patch({ flood: '' })} />}

                {/* Cột trái: xem gì trên bản đồ. Cột phải: thao tác với khung bản đồ. */}
                <div className={`absolute left-2 top-14 z-[1000] flex flex-col gap-2 sm:left-3 sm:top-3 ${cardOpen ? 'max-sm:hidden' : ''}`}>
                    <ToolButton icon={<FaLayerGroup />} label={t('map2d.layers.title')} active={panel === 'layers'} onClick={() => toggle('layers')} />
                    <ToolButton icon={<MdWarning size={19} />} look="alert" label={t('mapPanel.disasterWarning')} badge={data.alerts.length} active={panel === 'alerts'} onClick={() => toggle('alerts')} />
                    <ToolButton icon={<FaCube />} label={t('mapPanel.view3d')} onClick={open3d} />
                    <ToolButton icon={<FaPaperPlane size={14} />} look="main" label={t('mapPanel.submitFlood')} onClick={() => setShowSubmitModal(true)} />
                </div>
                <div className={`absolute right-2 top-14 z-[1000] flex flex-col gap-2 sm:right-3 sm:top-3 ${cardOpen ? 'max-sm:hidden' : ''}`}>
                    <ToolButton side="left" icon={<FaPlus size={14} />} label={t('mapPanel.zoomIn')} onClick={() => map?.zoomIn()} />
                    <ToolButton side="left" icon={<FaMinus size={14} />} label={t('mapPanel.zoomOut')} onClick={() => map?.zoomOut()} />
                    <ToolButton side="left" icon={<FaHome />} label={t('map2d.tool.basin')} onClick={home} />
                    <ToolButton side="left" icon={<FaCrosshairs />} label={t('mapPanel.locate')} onClick={locate} />
                    <ToolButton side="left" icon={<FaRulerCombined />} label={t('map2d.tool.measure')} active={measuring} onClick={() => { setMeasuring(m => !m); map?.closePopup(); }} />
                    <ToolButton side="left" icon={<FaShareAlt />} label={t('map2d.tool.share')} onClick={share} />
                    {document.fullscreenEnabled && (
                        <ToolButton side="left" icon={fullscreen ? <FaCompress size={14} /> : <FaExpand size={14} />} label={t(fullscreen ? 'map2d.tool.exitFullscreen' : 'mapPanel.fullscreen')} onClick={toggleFullscreen} />
                    )}
                </div>

                <Legend layers={settings.layers} flood={settings.flood} />
                <output ref={cursor} className="pointer-events-none absolute bottom-3 left-1/2 z-[1000] hidden -translate-x-1/2 rounded-md bg-white/90 px-2 py-0.5 text-xs tabular-nums text-slate-700 empty:!hidden sm:block" />

                {panel === 'layers' && <LayersPanel settings={settings} patch={patch} setLayer={setLayer} counts={counts} errors={errors} onClose={() => setPanel(null)} />}
                {panel === 'alerts' && <AlertsPanel alerts={data.alerts} failed={data.failed} loading={data.loading} onPick={a => focusItem(a.layer, a.item)} onClose={() => setPanel(null)} />}

                <div role="status" className="pointer-events-none absolute inset-x-2 bottom-14 z-[1003] flex justify-center">
                    {notice && <p className="pointer-events-auto max-w-lg break-words rounded-xl bg-slate-900 px-4 py-2.5 text-sm text-white shadow-xl">{notice}</p>}
                </div>
            </main>

            <LakeModal lakeId={activeLake?.id} lakeData={activeLake?.data} onClose={() => setActiveLake(null)} />
            <SubmitFloodReportModal open={showSubmitModal} onClose={() => setShowSubmitModal(false)} onSubmitted={() => data.reload(['posts'])} />
        </div>
    );
}
