import * as Cesium from 'cesium';
import { loadJson } from '../../map2d/useGeoJson';
import { pick } from '../../map2d/pick';
import { roadFlooded } from '../flood';
import { houseShader, waterShader } from './shaders';
import { loadTerrain } from './terrain';

const css = (hex, a = 1) => Cesium.Color.fromCssColorString(hex).withAlpha(a);
const rad = Cesium.Math.toRadians;
const ROAD = { 1: { color: css('#ffd27a', 0.95), width: 5 }, 2: { color: css('#ffe9bd', 0.95), width: 3.6 }, 3: { color: css('#efece4', 0.72), width: 2 } };
const ROAD_WET = css('#ff3b30');
const LABEL = { water: { font: 'italic 600 30px', fill: css('#d8f3fa') }, main: { font: '600 28px', fill: Cesium.Color.WHITE }, place: { font: '600 25px', fill: Cesium.Color.WHITE } };
const DETAIL = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';
/** Lớp bật tắt được, theo thứ tự hiện trong bảng. false: mặc định tắt. */
export const SCENE_LAYERS = { buildings: true, trees: true, roads: true, bridge: true, border: true, places: true, boats: true, observed: false };

/** Dựng cảnh 3D của một khu vực mô phỏng từ bộ tệp ở dataUrl. alive(): false khi người xem đã rời trang, dừng dựng ngay. */
export async function createAreaScene(container, { dataUrl, info, lang, onStep, alive }) {
  const url = file => `${dataUrl}/${file}`;
  const step = (id, percent) => { if (!alive()) throw new Error('left'); onStep(id, percent); };
  step('terrain', 5);
  const { provider, heightAt } = await loadTerrain(dataUrl, info);

  step('imagery', 25);
  const widget = new Cesium.CesiumWidget(container, {
    baseLayer: false, terrainProvider: provider, scene3DOnly: true, shadows: false,
    contextOptions: { webgl: { powerPreference: 'high-performance' } },
  });
  try {
    return await build();
  } catch (e) {
    widget.destroy();
    throw e;
  }

  async function build() {
    const { scene, camera, imageryLayers } = widget, { globe } = scene;
    globe.depthTestAgainstTerrain = true;
    globe.baseColor = css('#124a68');
    scene.fog.density = 1.1e-4; scene.fog.minimumBrightness = 0.2;
    scene.screenSpaceCameraController.minimumZoomDistance = 25;
    scene.screenSpaceCameraController.maximumZoomDistance = 60000;
    widget.creditContainer.style.fontSize = '10px';
    widget.clock.shouldAnimate = false;

    const image = async (file, bounds) => imageryLayers.addImageryProvider(await Cesium.SingleTileImageryProvider.fromUrl(url(file), { rectangle: Cesium.Rectangle.fromDegrees(...bounds) }));
    const [w, s, e, n] = info.core, mx = (w + e) / 2, my = (s + n) / 2;
    await image(info.imagery.wide.file, info.imagery.wide.bounds);
    await Promise.all([[w, my, mx, n], [mx, my, e, n], [w, s, mx, my], [mx, s, e, my]].map((b, i) => image(info.imagery.tiles[i], b)));
    // vân hạt mịn phủ lên ảnh 10 m để mặt đất không nhòe khi nhìn gần
    const grain = imageryLayers.addImageryProvider(new Cesium.UrlTemplateImageryProvider({ url: url('hat.png'), rectangle: Cesium.Rectangle.fromDegrees(...info.core), maximumLevel: 20, tileWidth: 256, tileHeight: 256, enablePickFeatures: false }));
    const observed = await image(info.observed.file, info.core);
    observed.show = SCENE_LAYERS.observed;
    let detail = null;

    step('water', 45);
    const local = Cesium.Transforms.eastNorthUpToFixedFrame(Cesium.Cartesian3.fromDegrees(...info.origin, 0));
    const model = (file, options) => Cesium.Model.fromGltfAsync({ url: url(file), forwardAxis: Cesium.Axis.X, ...options });
    const waterLook = waterShader(dataUrl), houseLook = houseShader();
    const water = scene.primitives.add(await model('nuoc.glb', { modelMatrix: local, customShader: waterLook, shadows: Cesium.ShadowMode.DISABLED, allowPicking: false }));

    step('buildings', 65);
    const budget = { maximumScreenSpaceError: 16, cacheBytes: 7e8, maximumCacheOverflowBytes: 3e8, dynamicScreenSpaceError: false };
    const [buildings, trees, bridge] = await Promise.all([
      Cesium.Cesium3DTileset.fromUrl(url('tiles/nha.json'), { ...budget, customShader: houseLook }),
      Cesium.Cesium3DTileset.fromUrl(url('tiles/cay.json'), budget),
      Cesium.Cesium3DTileset.fromUrl(url('bim/cau.json'), budget),
    ]);
    const tilesets = [buildings, trees, bridge];
    tilesets.forEach(t => scene.primitives.add(t));
    scene.primitives.add(await model('ganh_da_dia.glb', { modelMatrix: local }));
    const boats = await Promise.all(info.boats.map(async ([lon, lat, radius, speed, phase, inLagoon]) => (
      { lon, lat, radius, speed, phase, inLagoon, model: scene.primitives.add(await model('thuyen.glb', { scale: 1.7, allowPicking: false })) })));

    step('roads', 82);
    const [roads, borders] = await Promise.all(['duong', 'ranhgioi'].map(f => loadJson(url(`${f}.json`))));
    const roadLayers = [1, 2, 3].map(kind => scene.groundPrimitives.add(new Cesium.GroundPolylinePrimitive({
      appearance: new Cesium.PolylineColorAppearance(), allowPicking: false, releaseGeometryInstances: true,
      geometryInstances: roads.map((r, id) => r.c === kind && new Cesium.GeometryInstance({
        id,
        geometry: new Cesium.GroundPolylineGeometry({ positions: Cesium.Cartesian3.fromDegreesArray(r.p), width: ROAD[kind].width }),
        attributes: {
          color: Cesium.ColorGeometryInstanceAttribute.fromColor(ROAD[kind].color),
          ...(kind === 3 && { distanceDisplayCondition: new Cesium.DistanceDisplayConditionGeometryInstanceAttribute(0, 7000) }),
        },
      })).filter(Boolean),
    })));
    const border = widget.entities.add({});
    for (const ring of borders[info.commune]) {
      widget.entities.add({ parent: border, polyline: { positions: Cesium.Cartesian3.fromDegreesArray(ring), width: 4, clampToGround: true, material: new Cesium.PolylineDashMaterialProperty({ color: css('#fff3b0'), dashLength: 22 }) } });
    }
    const labels = scene.primitives.add(new Cesium.LabelCollection({ scene }));
    const names = info.places.map(p => [p, labels.add({
      text: pick(p, 'name', lang), position: Cesium.Cartesian3.fromDegrees(p.lon, p.lat, Math.max(heightAt(p.lon, p.lat), 0) + p.h),
      font: `${LABEL[p.kind].font} Inter, "Segoe UI", sans-serif`, fillColor: LABEL[p.kind].fill, scale: 0.5,
      style: Cesium.LabelStyle.FILL_AND_OUTLINE, outlineWidth: 6, outlineColor: css('#0b3547'),
      horizontalOrigin: Cesium.HorizontalOrigin.CENTER, verticalOrigin: Cesium.VerticalOrigin.BOTTOM, disableDepthTestDistance: 2500,
      scaleByDistance: new Cesium.NearFarScalar(1500, 1.15, 30000, 0.8), translucencyByDistance: new Cesium.NearFarScalar(26000, 1, 45000, 0),
    })]);

    // ---- Mực nước ----
    let level = 0, night = 0, hour = 8.5, dirtyRoads = false;
    const wet = roads.map(() => false);
    /** Tô lại đoạn đường vừa ngập hoặc vừa rút. Đường dựng nền chưa xong thì thử lại ở khung hình sau. */
    const paintRoads = () => {
      dirtyRoads = false;
      roads.forEach((r, i) => {
        const now = roadFlooded(r, level);
        if (now === wet[i]) return;
        const layer = roadLayers[r.c - 1], attributes = layer.ready && layer.show && layer.getGeometryInstanceAttributes(i);
        if (!attributes) { dirtyRoads = true; return; }
        attributes.color = Cesium.ColorGeometryInstanceAttribute.toValue(now ? ROAD_WET : ROAD[r.c].color, attributes.color);
        wet[i] = now;
      });
    };
    const setLevel = v => { level = v; waterLook.setUniform('u_L', v); houseLook.setUniform('u_L', v); dirtyRoads = true; };

    // ---- Giờ trong ngày ----
    const axes = Cesium.Matrix4.getMatrix3(local, new Cesium.Matrix3());
    const setHour = h => {
      hour = h;
      const angle = ((h - 12) / 12) * Math.PI, height = Math.cos(angle) * 0.92 - 0.02, day = Cesium.Math.clamp(height * 4 + 0.25, 0, 1);
      night = 1 - day;
      const sun = height < -0.05 ? new Cesium.Cartesian3(0.4, -0.5, 0.8) : new Cesium.Cartesian3(-Math.sin(angle), -0.32, Math.max(height, 0.12));
      Cesium.Cartesian3.negate(Cesium.Cartesian3.normalize(sun, sun), sun);
      const warm = Cesium.Math.clamp(1 - height * 2.2, 0, 1) * day, dark = night > 0.9;
      scene.light = new Cesium.DirectionalLight({
        direction: Cesium.Matrix3.multiplyByVector(axes, sun, new Cesium.Cartesian3()),
        color: dark ? new Cesium.Color(0.5, 0.62, 1) : Cesium.Color.lerp(new Cesium.Color(1, 0.97, 0.92), new Cesium.Color(1, 0.66, 0.4), warm, new Cesium.Color()),
        intensity: dark ? 0.5 : 0.6 + 2.1 * day,
      });
      widget.clock.currentTime = Cesium.JulianDate.fromDate(new Date(Date.UTC(2026, 3, 1) + (h - 7) * 3600e3));
      for (let i = 0; i < imageryLayers.length; i++) {
        const l = imageryLayers.get(i);
        if (l !== observed) { l.brightness = 0.2 + 0.8 * day; l.saturation = 1 - 0.45 * night; l.hue = -0.05 * night; }
      }
      scene.skyAtmosphere.brightnessShift = -0.62 * night;
      globe.atmosphereBrightnessShift = -0.6 * night;
      houseLook.setUniform('u_night', night);
      for (const t of tilesets) t.imageBasedLighting.imageBasedLightingFactor = new Cesium.Cartesian2(1 - 0.82 * night, 1 - 0.75 * night);
      water.imageBasedLighting.imageBasedLightingFactor = new Cesium.Cartesian2(1 - 0.85 * night, 1 - 0.7 * night);
    };

    const shows = {
      buildings: on => { buildings.show = on; }, trees: on => { trees.show = on; }, bridge: on => { bridge.show = on; },
      roads: on => { roadLayers.forEach(l => { l.show = on; }); dirtyRoads = true; },
      border: on => { border.show = on; }, places: on => { labels.show = on; }, observed: on => { observed.show = on; },
      boats: on => boats.forEach(b => { b.model.show = on; }),
    };

    // ---- Khung nhìn ----
    const flyTo = (id, duration = 2.4) => {
      const v = info.views.find(x => x.id === id);
      camera.flyTo({ destination: Cesium.Cartesian3.fromDegrees(v.lon, v.lat, v.h), orientation: { heading: rad(v.heading), pitch: rad(v.pitch), roll: 0 }, duration });
    };

    // ---- Chọn nhà hoặc cấu kiện cầu ----
    let picked = null;
    const select = feature => {
      if (picked) { try { picked.color = Cesium.Color.WHITE; } catch { /* ô chứa nhà này đã được giải phóng */ } }
      picked = feature ?? null;
      if (!feature) return null;
      feature.color = css('#7ef0ff');
      const get = k => feature.getProperty(k), part = get('bim');
      if (part) {
        const [name, type, id, ...rows] = part.split('|');
        return { kind: 'bridge', name, rows: [['IFC', type], ['ID', id], ...rows.map(r => { const i = r.indexOf(':'); return [r.slice(0, i), r.slice(i + 1).trim()]; })] };
      }
      return { kind: 'building', no: get('so'), height: get('cao'), ground: get('nen'), k: get('k'), threshold: get('nguong'), floors: get('tang'), area: get('dt'), source: get('nguon'), commune: get('xa') };
    };
    let onPick = () => {};
    widget.screenSpaceEventHandler.setInputAction(ev => {
      const f = scene.pick(ev.position);
      onPick(select(f instanceof Cesium.Cesium3DTileFeature ? f : null));
    }, Cesium.ScreenSpaceEventType.LEFT_CLICK);
    widget.screenSpaceEventHandler.removeInputAction(Cesium.ScreenSpaceEventType.LEFT_DOUBLE_CLICK);

    // ---- Chuyển động: sóng nước và thuyền (tắt khi máy đặt giảm chuyển động) ----
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches, start = performance.now();
    const hpr = new Cesium.HeadingPitchRoll();
    scene.preRender.addEventListener(() => {
      const t = still ? 0 : (performance.now() - start) / 1000;
      waterLook.setUniform('u_t', t % 3600);
      if (dirtyRoads) paintRoads();
      for (const b of boats) {
        const a = b.phase + t * b.speed, dir = Math.sign(b.speed);
        hpr.heading = Math.atan2(-Math.sin(a) * dir, 0.6 * Math.cos(a) * dir) - Math.PI / 2;
        hpr.pitch = 0.02 * Math.sin(t + b.phase); hpr.roll = 0.03 * Math.sin(t * 1.1 + b.phase);
        const at = Cesium.Cartesian3.fromDegrees(b.lon + (b.radius * Math.cos(a)) / 108300, b.lat + (b.radius * 0.6 * Math.sin(a)) / 110640, (b.inLagoon ? level : 0) + 0.1 + 0.08 * Math.sin(t * 1.3 + b.phase));
        Cesium.Transforms.headingPitchRollToFixedFrame(at, hpr, undefined, undefined, b.model.modelMatrix);
      }
    });

    setHour(hour);
    step('done', 100);
    return {
      widget, setLevel, setHour, flyTo, select: () => select(null),
      onPick: fn => { onPick = fn; },
      setLayer: (id, on) => shows[id](on),
      setShadows: on => { const m = scene.shadowMap; m.enabled = on; m.maximumDistance = 2600; m.size = 2048; m.softShadows = true; m.darkness = 0.45; },
      setLanguage: l => names.forEach(([p, label]) => { label.text = pick(p, 'name', l); }),
      setQuality: q => {
        const high = q === 'high';
        widget.useBrowserRecommendedResolution = !high;
        widget.resolutionScale = high ? Math.min(1, 1.5 / (window.devicePixelRatio || 1)) : 1;
        scene.msaaSamples = high ? 4 : 1;
        scene.postProcessStages.fxaa.enabled = !high;
        globe.maximumScreenSpaceError = high ? 1.6 : 2.5;
        tilesets.forEach(t => { t.maximumScreenSpaceError = high ? 16 : 28; });
      },
      /** Ảnh nền: 'own' là ảnh kèm khu vực, 'detail' là ảnh Esri trên mạng. */
      setBasemap: key => {
        if (key === 'detail' && !detail) {
          detail = imageryLayers.addImageryProvider(new Cesium.UrlTemplateImageryProvider({ url: DETAIL, maximumLevel: 19, credit: '© Esri, Maxar, Earthstar Geographics' }), imageryLayers.indexOf(grain));
          setHour(hour);
        }
        if (detail) detail.show = key === 'detail';
        grain.show = key !== 'detail';
      },
      destroy: () => { if (!widget.isDestroyed()) widget.destroy(); },
    };
  }
}

