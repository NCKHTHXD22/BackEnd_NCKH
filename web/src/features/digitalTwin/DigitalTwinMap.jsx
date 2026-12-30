import { useEffect, useRef, useState, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import * as Cesium from 'cesium';
import 'cesium/Build/Cesium/Widgets/widgets.css';
import { FaCube, FaLayerGroup, FaMap, FaSlidersH, FaWater } from 'react-icons/fa';
import { MdWarning } from 'react-icons/md';
import { createViewer, flyHome, flyTo, flyToEntity, flyToPoint, currentView, setBasemap, setNight, setQuality } from './map/viewer.js';
import { loadLayer, entityProps } from './map/layers.js';
import { loadHoiAnBuildings, loadHoiAnRoads, loadHoiAnTrees, createFloodLayer } from './hoian/hoian.js';
import { loadDams } from './map/dams.js';
import { loadFloodHand } from './map/floodHand.js';
import { loadSimulation } from './map/simulation.js';
import { loadRainStations, loadWaterStations } from './map/stations.js';
import { loadForecast } from './map/forecast.js';
import LayerPanel from './components/LayerPanel.jsx';
import InfoPanel from './components/InfoPanel.jsx';
import FloodPanel from './components/FloodPanel.jsx';
import FloodTimelinePanel from './components/FloodTimelinePanel.jsx';
import SimulationHUD, { Downstream, Impacts, SimTime, Upstream } from './components/SimulationHUD.jsx';
import AreaBuilderPanel from './components/AreaBuilderPanel.jsx';
import DisplayPanel from './components/DisplayPanel.jsx';
import ScenarioPanel from './components/ScenarioPanel.jsx';
import SceneLegend from './components/SceneLegend.jsx';
import ToolRail from './components/ToolRail.jsx';
import ViewControls from './components/ViewControls.jsx';
import AlertsPanel from '../map2d/panels/AlertsPanel';
import StatusStrip from '../map2d/panels/StatusStrip';
import useMapData from '../map2d/useMapData';
import { LAKE_COLORS } from '../../utils/hydroStatus';
import LakeModal from '../../components/Map/LakeModal';
import useIsMobile from '../../hooks/useIsMobile';

// Kiểu lớp → hàm nạp. Lớp mới có kiểu riêng thì đăng ký thêm ở đây.
const LOADERS = {
  geojson: loadLayer, hoian_buildings: loadHoiAnBuildings, hoian_roads: loadHoiAnRoads, hoian_trees: loadHoiAnTrees, dams: loadDams, flood_hand: loadFloodHand,
  rain_stations: loadRainStations, wl_stations: loadWaterStations, forecast: loadForecast,
};
const CATALOG_URL = '/data/dt/layers.json';

// Loại kết quả tìm kiếm → lớp 3D và mã đối tượng trong lớp
const PLACE_LAYER = { reservoirs: ['reservoirs', id => `HO-${id}`], water: ['wl_stations', id => id], rain: ['rain_stations', id => id], ward: ['admin', id => id] };
// Số liệu hiện tại: tạm ẩn khi xem mô phỏng, vì mô phỏng vẽ trạm và hồ theo giờ của trận lũ
const LIVE_LAYERS = ['rain_stations', 'wl_stations', 'forecast'];
const ALERTED = ['watch', 'warning', 'danger'];

export default function DigitalTwinMap({ place }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const isMobile = useIsMobile();
  const compact = useIsMobile(1100);            // không đủ chỗ cho hai bảng mô phỏng hai bên
  const data = useMapData();
  const box = useRef(null);
  const viewerRef = useRef(null);
  const handles = useRef({});
  const pending = useRef({});
  const catalogRef = useRef(null);
  const floodRef = useRef(null);
  const [catalog, setCatalog] = useState(null);
  const [layerState, setLayerState] = useState({});
  const [info, setInfo] = useState(null);
  const [env, setEnv] = useState(null);
  const [failed, setFailed] = useState(false);
  const [basemap, setBm] = useState('satellite');
  const [exag, setExag] = useState(1);   // tỷ lệ thật – có công trình 3D (đập, nhà) nên mặc định không phóng đại
  const [night, setNightState] = useState(false);
  // HD mặc định trên máy tính, tiêu chuẩn trên điện thoại; nhớ lựa chọn của người dùng
  const [quality, setQualityState] = useState(() => {
    try { const q = localStorage.getItem('dt.quality'); if (q) return q; } catch { /* trình duyệt chặn localStorage */ }
    return typeof window !== 'undefined' && window.innerWidth < 640 ? 'standard' : 'high';
  });
  const [flood, setFlood] = useState({ open: false, ready: false, curve: null });
  const [panel, setPanel] = useState(null);    // bảng đang mở: 'layers' | 'alerts' | 'scenario' | 'area' | 'display'
  const [activeLake, setActiveLake] = useState(null);
  // Mô phỏng diễn biến lũ theo giờ (map/simulation.js) – gắn với lớp "Ngập theo trận lũ"
  const simRef = useRef(null);                 // { dir, ctl, method }
  const simSeq = useRef(0);                    // lượt nạp dữ liệu trận (hủy lượt cũ khi đổi trận)
  const hourSeq = useRef(0);                   // lượt cập nhật giờ (bỏ kết quả về muộn)
  const simHourRef = useRef(null);
  const hudShown = useRef(false);
  const [sim, setSim] = useState(null);        // controller đang dùng (để truyền xuống thanh thời gian)
  const [simSnap, setSimSnap] = useState(null);
  const [eventGroup, setEventGroup] = useState(null);
  const [hoianReady, setHoianReady] = useState(false);
  // "Dựng khu này" (builder/areaBuilder.js) – khu tự dựng đăng ký vào handles.current.area để bấm chọn và mô phỏng dùng
  const [areaMounted, setAreaMounted] = useState(false);
  const [areaHandle, setAreaHandle] = useState(null);
  // Bản ghi hồ theo dạng LakeModal đang đọc. Hồ chưa có trong API inflowLake: dùng tên từ bản đồ, viết hoa như các hồ khác
  const lakeOf = id => data.reservoirs.find(r => r.id === Number(id));
  const lakeRecord = id => lakeOf(id)?.raw ?? { Id_Lake: id, name: info?.props?.name?.toLocaleUpperCase('vi') };

  const patch = (id, p) => setLayerState(s => ({ ...s, [id]: { ...s[id], ...p } }));

  const select = useCallback(picked => {
    const viewer = viewerRef.current;
    if (!viewer) return;
    viewer.__selectedHandle?.highlight?.(null);
    viewer.__selectedHandle = null;
    let h = picked?.layerId && handles.current[picked.layerId];
    let tab;
    if (h?.redirect) {                     // bấm vào đập 3D, nhãn dự báo → chọn hồ chứa tương ứng (có thể mở sẵn một thẻ)
      const r = h.redirect(picked);
      tab = r.tab;
      picked = handles.current[r.layerId]?.find(r.code) ?? null;
      h = picked && handles.current[r.layerId];
    }
    if (!h) { setInfo(null); viewer.selectedEntity = undefined; viewer.scene.requestRender(); return; }
    if (h.propsOf) {                       // đối tượng trong Primitive (nhà, đường Hội An)
      viewer.selectedEntity = undefined;
      h.highlight(picked);
      viewer.__selectedHandle = h;
      setInfo({ layer: h.def, props: h.propsOf(picked), pickId: picked });
    } else {
      viewer.selectedEntity = picked;
      setInfo({ layer: h.def, props: entityProps(picked), tab });
    }
    viewer.scene.requestRender();
  }, []);

  /** Nạp lớp (một lần) rồi trả về handle. */
  const ensureLayer = useCallback(id => {
    if (handles.current[id]) return Promise.resolve(handles.current[id]);
    if (pending.current[id]) return pending.current[id];
    const def = catalogRef.current.layers.find(l => l.id === id);
    patch(id, { status: 'loading' });
    pending.current[id] = LOADERS[def.type](viewerRef.current, { ...def, visible: true })
      .then(h => { handles.current[id] = h; patch(id, { status: 'ready', visible: true, opacity: 1 }); return h; })
      .catch(e => { delete pending.current[id]; console.warn(id, e); patch(id, { status: 'error', visible: false }); throw e; });
    return pending.current[id];
  }, []);

  useEffect(() => {
    // StrictMode (dev) gắn–gỡ–gắn lại component: viewer tạo xong sau khi đã gỡ thì hủy ngay,
    // và mọi viewer đều hủy khi rời trang để không rò WebGL context.
    let destroyed = false;
    let viewer = null;
    let click = null;
    (async () => {
      const r = await createViewer(box.current);
      viewer = r.viewer;
      if (destroyed) { viewer.destroy(); return; }
      viewerRef.current = viewer;
      if (import.meta.env.DEV) window.vgtbViewer = viewer;
      setQuality(viewer, quality);
      setEnv({ terrainName: r.terrainName, hasIonToken: r.hasIonToken });
      const lat = Number(params.get('lat')), lon = Number(params.get('lon'));
      if (lat && lon) flyToPoint(viewer, lon, lat, Number(params.get('zoom')) || 12);
      else flyHome(viewer, 0);

      const cat = await (await fetch(CATALOG_URL)).json();
      if (destroyed) return;
      catalogRef.current = cat;
      setCatalog(cat);
      for (const def of cat.layers.filter(l => LOADERS[l.type])) {
        if (def.lazy) { patch(def.id, { status: 'idle', visible: false }); continue; }
        patch(def.id, { status: 'loading', visible: def.visible, opacity: 1 });
        LOADERS[def.type](viewer, def)
          .then(h => { if (!destroyed) { handles.current[def.id] = h; patch(def.id, { status: 'ready' }); } })
          .catch(e => { console.warn(def.id, e); patch(def.id, { status: 'error', visible: false }); });
      }

      click = new Cesium.ScreenSpaceEventHandler(viewer.scene.canvas);
      click.setInputAction(ev => {
        if (viewer.__drawing) return;            // đang vẽ khung "Dựng khu này"
        const p = viewer.scene.pick(ev.position);
        select(Cesium.defined(p) ? p.id : null);
      }, Cesium.ScreenSpaceEventType.LEFT_CLICK);
      // Đổi con trỏ khi rê qua đối tượng bấm được. scene.pick vẽ lại cả khung để dò → rất tốn: chỉ dò tối đa
      // ~7 lần/giây và bỏ qua khi đang kéo/xoay bản đồ (nguyên nhân chính gây khựng khi di chuyển).
      let dragging = false, lastPick = 0;
      const T = Cesium.ScreenSpaceEventType;
      for (const [down, up] of [[T.LEFT_DOWN, T.LEFT_UP], [T.RIGHT_DOWN, T.RIGHT_UP], [T.MIDDLE_DOWN, T.MIDDLE_UP]]) {
        click.setInputAction(() => { dragging = true; }, down);
        click.setInputAction(() => { dragging = false; }, up);
      }
      click.setInputAction(ev => {
        const now = performance.now();
        if (dragging || now - lastPick < 140) return;
        lastPick = now;
        const p = viewer.scene.pick(ev.endPosition);
        viewer.canvas.style.cursor = Cesium.defined(p) && p.id?.layerId ? 'pointer' : '';
      }, T.MOUSE_MOVE);
    })().catch(e => { console.error('Khởi tạo bản đồ 3D lỗi:', e); if (!viewer) setFailed(true); });
    return () => {
      destroyed = true;
      click?.destroy();
      simRef.current = null;
      if (viewer && !viewer.isDestroyed()) viewer.destroy();
      viewerRef.current = null;
      handles.current = {}; pending.current = {}; floodRef.current = null;
      if (import.meta.env.DEV) delete window.vgtbViewer;
    };
    // tham số URL chỉ dùng lúc mở trang
  }, [select]); // eslint-disable-line react-hooks/exhaustive-deps

  const onToggle = (id, on) => {
    const h = handles.current[id];
    if (!h) { if (on) ensureLayer(id).then(x => x.flyTo?.()).catch(() => {}); return; }
    h.setVisible(on); patch(id, { visible: on });
  };
  const onOpacity = (id, a) => { handles.current[id]?.setOpacity(a); patch(id, { opacity: a }); };

  const onGoto = (layerId, code) => {
    const h = handles.current[layerId];
    const e = h?.find?.(code);
    if (!e) return;
    if (!h.dataSource.show) onToggle(layerId, true);
    select(e);
    flyToEntity(viewerRef.current, e);
  };
  const retryLayer = id => { ensureLayer(id).catch(() => {}); };

  /** Bay tới một nơi (ô tìm kiếm, cảnh báo, thanh tình hình), bật lớp chứa nơi đó và mở thẻ thông tin. */
  const goTo = (kind, at, tab) => {
    if (!viewerRef.current) return;
    if (isMobile) setPanel(null);
    const [layerId, code] = PLACE_LAYER[kind];
    const show = () => {
      const h = handles.current[layerId], e = h?.find?.(code(at.id));
      if (!viewerRef.current || !e) return;
      if (!h.dataSource.show) onToggle(layerId, true);
      select(e);
      if (tab && layerId !== 'reservoirs') setInfo(x => x && { ...x, tab });   // trạm: mở thẳng thẻ Hiện trạng
    };
    flyToPoint(viewerRef.current, at.lon, at.lat, kind === 'ward' ? 12 : 13, 1.5);
    if (catalogRef.current) ensureLayer(layerId).then(show, () => {});
  };
  useEffect(() => { if (place) goTo(place.kind, place); }, [place]); // eslint-disable-line react-hooks/exhaustive-deps

  // Viền chấm hồ theo mức cảnh báo, như viền ghim hồ trên bản đồ 2D
  const lakesReady = layerState.reservoirs?.status === 'ready';
  useEffect(() => {
    const h = handles.current.reservoirs;
    if (!lakesReady || !h) return;
    for (const r of data.reservoirs) {
      const e = h.find(`HO-${r.id}`);
      if (!e?.point) continue;
      const alerted = ALERTED.includes(r.status);
      e.outlineBase = alerted ? Cesium.Color.fromCssColorString(LAKE_COLORS[r.status]) : Cesium.Color.WHITE;
      e.point.outlineColor = e.outlineBase;
      e.point.outlineWidth = alerted ? 5 : 2.5;
    }
    viewerRef.current?.scene.requestRender();
  }, [data.reservoirs, lakesReady]);

  const simOn = Boolean(simSnap);
  const liveStatus = LIVE_LAYERS.map(id => layerState[id]?.status).join();   // trạm tải xong sau khi đã vào mô phỏng vẫn phải ẩn
  useEffect(() => {
    for (const id of LIVE_LAYERS) {
      const h = handles.current[id];
      if (h) h.dataSource.show = !simOn && Boolean(layerState[id]?.visible);
    }
    if (viewerRef.current && !viewerRef.current.isDestroyed()) viewerRef.current.scene.requestRender();
  }, [simOn, liveStatus]); // eslint-disable-line react-hooks/exhaustive-deps

  const openPanel = id => {
    if (isMobile && info) select(null);           // điện thoại chỉ có chỗ cho một ngăn
    if (id === 'area') setAreaMounted(true);
    setPanel(id);
  };
  const togglePanel = id => (panel === id && !(isMobile && info) ? setPanel(null) : openPanel(id));

  // Mở bảng vận hành hồ (LakeModal sẵn có của web)
  const onOpenLake = lakeId => setActiveLake({ id: lakeId, data: lakeRecord(lakeId) });

  // Số liệu hồ cho thẻ Hiện trạng/Dự báo khi đang chọn một hồ
  const selectedLakeId = info?.layer.id === 'reservoirs' ? info.props.lake_id : null;
  const lakeData = selectedLakeId == null || (data.loading && !data.updatedAt) ? null : lakeRecord(selectedLakeId);

  // ---- Khu thí điểm Hội An -------------------------------------------------------------
  const openHoiAn = async () => {
    if (layerState.flood_hand?.visible) closeTimeline();     // mỗi lúc chỉ một kịch bản vẽ vùng ngập
    flyTo(viewerRef.current, 'hoian');
    setFlood(f => ({ ...f, open: true }));
    const [bld, roads] = await Promise.all([ensureLayer('hoian_buildings'), ensureLayer('hoian_roads')]);
    if (!viewerRef.current) return;
    if (!floodRef.current) floodRef.current = createFloodLayer(viewerRef.current, bld.grid);
    roads.setNight?.(night);
    bld.setNight?.(night);
    // cây (~68 nghìn khối 3D) nạp sau, không chặn bảng ngập; điện thoại tự bật trong danh sách lớp nếu muốn
    if (!isMobile) ensureLayer('hoian_trees').then(tr => tr.setNight?.(night)).catch(() => {});
    const curve = [];
    for (let wl = 0.5; wl <= 5.001; wl += 0.25) {
      curve.push({ wl, area: floodRef.current.stats(wl).areaKm2, houses: bld.countFlooded(wl) });
    }
    setFlood(f => ({ ...f, ready: true, curve }));             // người dùng có thể đã đóng bảng trong lúc dựng
  };
  const onLevel = wl => {
    const s = floodRef.current.setLevel(wl);
    const houses = handles.current.hoian_buildings.setLevel(wl);
    const roadKm = handles.current.hoian_roads?.setLevel?.(wl) ?? 0;
    setInfo(i => (i?.pickId ? { ...i, props: handles.current[i.layer.id].propsOf(i.pickId) } : i));
    return { ...s, houses, roadKm };
  };
  const closeFlood = () => {
    floodRef.current?.setLevel(null);
    handles.current.hoian_buildings?.setLevel(null);
    handles.current.hoian_roads?.setLevel?.(null);
    setFlood(f => ({ ...f, open: false }));
  };
  // ---- Mô phỏng diễn biến lũ ------------------------------------------------------------
  const hoianHandles = () => ({ buildings: handles.current.hoian_buildings, roads: handles.current.hoian_roads, area: handles.current.area });
  const stopSim = useCallback(() => {
    simSeq.current++;
    simRef.current?.ctl.destroy(hoianHandles());
    simRef.current = null;
    simHourRef.current = null;
    setSim(null); setSimSnap(null);
  }, []);
  const onSimEvent = async ev => {
    // gói dự báo (26_forecast_package.py) dựng mặt nước theo mực nước trạm suy từ Q → cùng phương án 'stage'
    setEventGroup(ev?.group ?? null);
    const method = ev?.group === 'stage' || ev?.group === 'forecast' ? 'stage' : ev?.group === 'flow' ? 'flow' : null;
    if (!method || !ev.dir) { stopSim(); return; }
    if (simRef.current?.dir === ev.dir && simRef.current.base === ev.simBase) { simRef.current.method = method; return; }
    stopSim();
    const seq = simSeq.current;
    try {
      const ctl = await loadSimulation(viewerRef.current, { dir: ev.dir, base: ev.simBase });
      if (seq !== simSeq.current || !viewerRef.current) { ctl.destroy(); return; }
      simRef.current = { dir: ev.dir, base: ev.simBase, ctl, method };
      setSim(ctl);
    } catch (e) { console.warn('Không nạp được dữ liệu mô phỏng', e); }
  };
  const runSimHour = h => {
    const s = simRef.current;
    if (!s) return;
    simHourRef.current = h;
    if (h == null) { s.ctl.setVisible(false); hoianHandles().buildings?.setDepths(null); hoianHandles().roads?.setDepths(null); setSimSnap(null); return; }
    if (flood.open) closeFlood();                       // kịch bản Hội An cũ cùng tô màu nhà → tắt
    s.ctl.setVisible(true);
    const seq = ++hourSeq.current;
    const snap = s.ctl.setHour(h, {
      method: s.method, ...hoianHandles(),
      // tác động Hội An tính xong sau (lần đầu tải lưới, lấy mẫu địa hình) → cập nhật riêng phần đó
      onImpact: (impact, hh) => { if (simRef.current === s && simHourRef.current === hh) setSimSnap(x => (x ? { ...x, impact } : x)); },
    });
    if (seq === hourSeq.current) {
      setSimSnap(snap);
      if (!hudShown.current && !isMobile) { hudShown.current = true; setPanel(null); }   // nhường chỗ cho bảng thượng nguồn
    }
  };
  // Bảng "Kịch bản lũ": dự báo 12 giờ (theo LSTM; ScenarioPanel chờ máy chủ tính xong mới mở), xem lại trận lũ, hoặc mực nước giả định tại Hội An
  const [floodRequest, setFloodRequest] = useState(null);
  const openTimeline = async group => {
    if (flood.open) closeFlood();
    const events = catalogRef.current.layers.find(l => l.id === 'flood_hand').events;
    setFloodRequest({ id: events.find(e => e.group === group).id });
    const h = handles.current.flood_hand ?? await ensureLayer('flood_hand').catch(() => null);
    if (!h || !viewerRef.current) return;
    h.setVisible(true); patch('flood_hand', { visible: true });
    if (group === 'forecast') flyHome(viewerRef.current); else h.flyTo();   // dự báo: nhìn từ hồ thượng nguồn tới hạ du
  };
  const closeTimeline = () => { onToggle('flood_hand', false); setFloodRequest(null); };
  const openScenario = id => {
    setPanel(null);
    if (id === 'hoian') openHoiAn(); else openTimeline(id === 'forecast' ? 'forecast' : 'stage');
  };
  const stopScenario = () => (flood.open ? closeFlood() : closeTimeline());
  const buildHoian = async () => {
    await Promise.all([ensureLayer('hoian_buildings'), ensureLayer('hoian_roads')]);
    setHoianReady(true);
    if (simHourRef.current != null) runSimHour(simHourRef.current);
  };
  useEffect(() => { if (!layerState.flood_hand?.visible) stopSim(); }, [layerState.flood_hand?.visible, stopSim]);
  const onAreaBuilt = h => {
    handles.current.area = h;
    setAreaHandle(h);
    if (simHourRef.current != null) runSimHour(simHourRef.current);   // khu mới tham gia mô phỏng ngay
  };
  const clearArea = () => {
    const h = handles.current.area;
    if (!h) return;
    if (viewerRef.current?.__selectedHandle === h) select(null);
    h.destroy();
    delete handles.current.area;
    setAreaHandle(null);
    if (simHourRef.current != null) runSimHour(simHourRef.current);
  };

  const changeNight = on => {
    setNightState(on);
    setNight(viewerRef.current, on);
    handles.current.hoian_roads?.setNight?.(on);
    handles.current.hoian_buildings?.setNight?.(on);
    handles.current.hoian_trees?.setNight?.(on);
  };
  const changeQuality = q => {
    setQualityState(q);
    setQuality(viewerRef.current, q);
    try { localStorage.setItem('dt.quality', q); } catch { /* bỏ qua */ }
  };
  const changeBasemap = key => { setBm(key); setBasemap(viewerRef.current, key, night); };
  const changeExag = v => {
    setExag(v);
    viewerRef.current.scene.verticalExaggeration = v; viewerRef.current.scene.requestRender();
    handles.current.dams?.setExaggeration?.(v);   // đập/lòng hồ tự dựng phải phóng đại theo địa hình
  };
  const back2d = () => {
    const v = viewerRef.current && currentView(viewerRef.current);
    navigate(v ? `/?lat=${v.lat}&lon=${v.lon}&zoom=${v.zoom}` : '/');
  };

  // Quan hệ giữa đối tượng: hồ ↔ lưu vực bộ phận của hồ
  const related = [];
  if (info?.layer.id === 'reservoirs' && handles.current.catchments?.find(`LVH-${info.props.lake_id}`)) {
    related.push({ layerId: 'catchments', code: `LVH-${info.props.lake_id}`, labelKey: 'digitalTwin.info.gotoCatchment' });
  }
  if (info?.layer.id === 'catchments' && info.props.reservoir_code) {
    related.push({ layerId: 'reservoirs', code: info.props.reservoir_code, labelKey: 'digitalTwin.info.gotoReservoir' });
  }

  // Bố cục: máy tính – cột chức năng bên trái, khung nhìn bên phải, bảng nổi hai bên, thanh thời gian phía dưới.
  // Điện thoại – thanh chức năng dưới đáy, mỗi lúc một ngăn; ngăn không hiện vẫn giữ trạng thái (đang phát, đang dựng).
  const viewer = env && viewerRef.current;
  const handFlood = layerState.flood_hand?.visible && handles.current.flood_hand;
  const sheetOwner = info ? 'info' : panel ?? (flood.open ? 'flood' : handFlood ? 'time' : null);
  const onSheet = (owner, cls = '') => (isMobile && sheetOwner !== owner ? 'hidden' : cls);
  const sheet = 'absolute inset-x-2 bottom-2 z-[1001] max-h-[50vh]';
  const right = flood.open ? 'right-[440px]' : 'right-[4.25rem]';
  const infoPos = isMobile ? sheet : `absolute top-16 z-[1000] w-[340px] max-h-[calc(100%-5.5rem)] ${right}`;
  const wideInfoPos = isMobile ? 'absolute inset-x-2 bottom-2 z-[1002] max-h-[88%]'
    : 'absolute right-[4.25rem] top-16 z-[1001] w-[min(1120px,calc(100%-10.5rem))] max-h-[calc(100%-5.5rem)]';
  const floodPos = isMobile ? sheet : 'absolute right-[4.25rem] top-16 z-[1000] w-[360px] max-h-[calc(100%-5.5rem)]';
  const areaPos = isMobile ? sheet : 'absolute left-[var(--rail)] top-16 z-[1001] w-80 max-h-[calc(100%-6rem)]';

  const impact = { hoianReady: hoianReady || Boolean(handles.current.hoian_buildings), onBuildHoian: buildHoian, onFlyHoian: () => flyTo(viewerRef.current, 'hoian') };
  const flyUpstream = () => sim?.flyUpstream();
  const details = compact && simSnap ? [
    ['up', t('map3d.sim.tabLakes'), <Upstream snap={simSnap} onFly={flyUpstream} />],
    ['down', t('map3d.sim.tabStations'), <Downstream snap={simSnap} />],
    ['impact', t('map3d.sim.tabImpact'), <Impacts snap={simSnap} {...impact} />],
  ] : [];

  const scenario = flood.open ? 'hoian' : handFlood ? (eventGroup === 'forecast' ? 'forecast' : 'replay') : null;
  const tool = (id, icon, extra) => ({ id, icon, name: t(`map3d.rail.${id}`), title: t(`map3d.rail.${id}Title`), active: panel === id && !(isMobile && info), onClick: () => togglePanel(id), ...extra });
  const tools = [
    [tool('layers', <FaLayerGroup />), tool('alerts', <MdWarning size={20} />, { badge: data.alerts.length })],
    [tool('scenario', <FaWater />), tool('area', <FaCube />)],
    [tool('display', <FaSlidersH />), tool('map2d', <FaMap />, { active: undefined, onClick: back2d })],
  ];

  return (
    <div className="absolute inset-0 flex flex-col" style={{ '--rail': '5.75rem' }}>
      <div className="relative min-h-0 flex-1">
        <div ref={box} className="absolute inset-0" />

        {/* Đang xem mô phỏng thì thay thanh tình hình hiện tại bằng thời điểm của mô phỏng, để không lẫn hai loại số liệu */}
        {handFlood && simSnap ? <SimTime snap={simSnap} /> : <StatusStrip data={data} onFocus={(layer, item) => goTo(layer, item, 'live')} onAlerts={() => openPanel('alerts')} />}
        {viewer && <ViewControls viewer={viewer} isMobile={isMobile} />}

        {panel === 'layers' && !(isMobile && info) && (
          <LayerPanel catalog={catalog} state={layerState} paused={simSnap ? LIVE_LAYERS : []} onToggle={onToggle} onOpacity={onOpacity} onRetry={retryLayer} onClose={() => setPanel(null)}
            footer={env && <>{t('digitalTwin.terrainSource', { name: env.terrainName })}{!env.hasIonToken && <> · {t('digitalTwin.noIonToken')}</>}</>} />
        )}
        {panel === 'alerts' && !(isMobile && info) && (
          <AlertsPanel alerts={data.alerts} failed={data.failed} loading={data.loading} onPick={a => goTo(a.layer, a.item, 'live')} onClose={() => setPanel(null)} />
        )}
        {panel === 'scenario' && !(isMobile && info) && (
          <ScenarioPanel events={catalog?.layers.find(l => l.id === 'flood_hand')?.events} active={scenario} onOpen={openScenario} onStop={stopScenario} onClose={() => setPanel(null)} />
        )}
        {panel === 'display' && !(isMobile && info) && (
          <DisplayPanel basemap={basemap} onBasemap={changeBasemap} night={night} onNight={changeNight} quality={quality} onQuality={changeQuality}
            exag={exag} onExag={changeExag} isMobile={isMobile} onClose={() => setPanel(null)} />
        )}
        {areaMounted && viewer && (   // chuyển sang bảng khác thì chỉ ẩn đi, để việc dựng khu đang chạy không bị hủy
          <AreaBuilderPanel viewer={viewer} built={areaHandle} onBuilt={onAreaBuilt} onClear={clearArea} active={panel === 'area'}
            onClose={() => { setPanel(null); setAreaMounted(false); }} className={`${areaPos} overflow-y-auto ${panel === 'area' ? onSheet('area') : 'hidden'}`} />
        )}

        {handFlood && simSnap && !compact && (
          <SimulationHUD snap={simSnap} showLeft={!panel} showRight={!info && !flood.open} onFlyUpstream={flyUpstream} {...impact} />
        )}
        {flood.open && <FloodPanel ready={flood.ready} curve={flood.curve} onLevel={onLevel} onClose={closeFlood} className={`${floodPos} ${onSheet('flood')}`} />}

        <div className="pointer-events-none absolute inset-x-2 bottom-2 z-[1000] flex flex-col items-end gap-2 sm:bottom-7 sm:left-[var(--rail)] sm:right-3">
          {!(isMobile && sheetOwner) && !info && !flood.open && !simSnap && <SceneLegend key={handFlood ? 'time' : 'map'} folded={Boolean(handFlood)} catalog={catalog} state={layerState} lakeAlerts={data.reservoirs.some(r => ALERTED.includes(r.status))} />}
          {handFlood && (
            <div className={`pointer-events-auto w-full max-w-[780px] self-center xl:mr-20 ${onSheet('time')}`}>
              <FloodTimelinePanel handle={handles.current.flood_hand} onClose={stopScenario} compact={compact} details={details}
                sim={sim} onEvent={onSimEvent} onHour={runSimHour} request={floodRequest} />
            </div>
          )}
        </div>
        <InfoPanel info={info} related={related} onClose={() => select(null)} onGoto={onGoto} onOpenLake={onOpenLake}
          lakeData={lakeData} lakeNow={lakeOf(selectedLakeId)} className={infoPos} wideClassName={wideInfoPos} />

        {!env && (
          <div role="status" className="absolute inset-0 flex items-center justify-center p-4">
            {failed ? (
              <div className="max-w-sm rounded-xl bg-white p-4 text-center text-sm text-slate-700 shadow-lg">
                <p>{t('map3d.failed')}</p>
                <button type="button" onClick={() => navigate('/')} className="mt-3 h-9 rounded-lg bg-blue-600 px-4 font-semibold text-white hover:bg-blue-700">{t('digitalTwin.back2d')}</button>
              </div>
            ) : <p className="rounded-xl bg-white/90 px-4 py-2 text-sm text-slate-600 shadow animate-pulse-soft">{t('digitalTwin.loadingViewer')}</p>}
          </div>
        )}
      </div>
      <ToolRail groups={tools} label={t('map3d.rail.label')} />
      {/* đưa ra ngoài khung bản đồ, nếu không thanh đầu trang che mất tiêu đề và nút Đóng */}
      {createPortal(<LakeModal lakeId={activeLake?.id} lakeData={activeLake?.data} onClose={() => setActiveLake(null)} />, document.body)}
    </div>
  );
}
