import * as Cesium from 'cesium';
import mapApi from '../../../api/mapApi';
import { renderBurst } from './viewer.js';
import { ALARM_COLORS, GREY, LEVEL_ONLY, alarmLevel, isStale, rainColor } from '../../../utils/hydroStatus.js';

// Lớp trạm quan trắc lấy trực tiếp từ API backend: trạm đo mưa (VRain) và trạm thủy văn (KTTV qua PCTT, trạm tự động
// muangap/VRain). Tự làm mới khi lớp đang bật; trạm không có số liệu mới quá STALE_MS tô xám.
const css = c => Cesium.Color.fromCssColorString(c);
const REFRESH_MS = 10 * 60e3;

function addPoint(ds, layerId, { code, lon, lat, color, size, alpha, label, labelFar, props }) {
  const e = ds.entities.add({
    id: `${layerId}:${code}`,
    position: Cesium.Cartesian3.fromDegrees(lon, lat),
    point: {
      pixelSize: size, color: css(color).withAlpha(alpha), outlineColor: Cesium.Color.WHITE.withAlpha(alpha), outlineWidth: 2,
      heightReference: Cesium.HeightReference.CLAMP_TO_GROUND, disableDepthTestDistance: Number.POSITIVE_INFINITY,
      scaleByDistance: new Cesium.NearFarScalar(6e4, 1, 2.5e5, 0.65),      // nhìn cả lưu vực: chấm nhỏ lại cho đỡ che sông, hồ
    },
    label: label ? {
      text: label, font: '600 24px "Segoe UI", sans-serif', scale: 0.5,
      fillColor: Cesium.Color.WHITE, outlineColor: Cesium.Color.BLACK, outlineWidth: 5, style: Cesium.LabelStyle.FILL_AND_OUTLINE,
      pixelOffset: new Cesium.Cartesian2(0, -15), heightReference: Cesium.HeightReference.CLAMP_TO_GROUND,
      distanceDisplayCondition: new Cesium.DistanceDisplayCondition(0, labelFar), disableDepthTestDistance: Number.POSITIVE_INFINITY,
    } : undefined,
    properties: { code, ...props },
  });
  e.layerId = layerId;
  e.baseColor = color;
  return e;
}

/** Lớp điểm làm mới định kỳ: build(ds, alpha) dựng lại toàn bộ entity từ số liệu mới. */
export async function liveLayer(viewer, def, build) {
  const ds = new Cesium.CustomDataSource(def.id);
  ds.show = Boolean(def.visible);
  await viewer.dataSources.add(ds);
  let alpha = 1, loading = null;
  const refresh = () => (loading ??= build(ds, alpha)
    .then(() => renderBurst(viewer, 500))
    .finally(() => { loading = null; }));
  await refresh();
  const timer = setInterval(() => {
    if (viewer.isDestroyed()) { clearInterval(timer); return; }
    if (ds.show) refresh().catch(e => console.warn(def.id, e));
  }, REFRESH_MS);
  return {
    def, dataSource: ds,
    setVisible(on) { ds.show = on; if (on) refresh().catch(() => {}); renderBurst(viewer); },
    setOpacity(a) {
      alpha = a;
      for (const e of ds.entities.values) {
        if (!e.point) continue;
        e.point.color = css(e.baseColor).withAlpha(a);
        e.point.outlineColor = Cesium.Color.WHITE.withAlpha(a);
      }
      renderBurst(viewer);
    },
    find(code) { return ds.entities.values.find(e => e.properties?.code?.getValue() === code); },
  };
}

// ---- Trạm đo mưa (vrain.vn, cập nhật mỗi giờ bởi job fetchRainData) -------------------------------------------
export function loadRainStations(viewer, def) {
  return liveLayer(viewer, def, async (ds, alpha) => {
    const list = await mapApi.getRainStations();
    ds.entities.suspendEvents();
    ds.entities.removeAll();
    for (const s of Array.isArray(list) ? list : []) {
      const lat = Number(s.location?.lat), lon = Number(s.location?.lng);
      if (!lat || !lon) continue;
      const stale = isStale(s.lastUpdate);
      const mm = stale ? null : Number(s.sumDepth) || 0;
      addPoint(ds, def.id, {
        code: s.uuid, lon, lat, alpha, size: mm >= 10 ? 13 : 10, color: rainColor(mm),
        label: mm >= 1 ? `${mm.toLocaleString('vi-VN', { maximumFractionDigits: 1 })} mm` : null, labelFar: 120000,
        props: {
          name: s.name, uuid: s.uuid, rain_mm: mm, rain_level: stale ? null : s.level,
          area: s.area?.name ? `${s.area.type ?? ''} ${s.area.name}`.trim() : null, address: s.address,
          last_update: s.lastUpdate ? new Date(s.lastUpdate) : null, stale,
        },
      });
    }
    ds.entities.resumeEvents();
  });
}

// ---- Trạm thủy văn -------------------------------------------------------------------------------------------
export function loadWaterStations(viewer, def) {
  return liveLayer(viewer, def, async (ds, alpha) => {
    const list = await mapApi.getWaterLevelStations();
    ds.entities.suspendEvents();
    ds.entities.removeAll();
    for (const s of Array.isArray(list) ? list : []) {
      const lat = Number(s.location?.lat), lon = Number(s.location?.lng);
      if (!lat || !lon || !s.code) continue;
      const kttv = s.kind === 'river_kttv';
      const stale = isStale(s.level_time);
      const level = stale ? null : s.level;
      const alarm = alarmLevel(level, s.thresholds);
      const color = level == null ? GREY : alarm == null ? LEVEL_ONLY : ALARM_COLORS[alarm];
      const th = s.thresholds ?? {};
      addPoint(ds, def.id, {
        code: s.code, lon, lat, alpha, size: kttv ? 15 : 11, color,
        label: `${s.name}${level != null ? ` · ${level.toLocaleString('vi-VN', { maximumFractionDigits: 2 })} m` : ''}`,
        labelFar: kttv ? 250000 : 60000,
        props: {
          name: s.name, station_kind: s.kind, river: s.river, level_m: level, alarm,
          level1: th.level1, level2: th.level2, level3: th.level3, decision_level: s.decision_level,
          level_time: s.level_time ? new Date(s.level_time) : null, stale, no_hourly: kttv && level == null,
          location_note: s.location_note, thresholds: s.thresholds ?? null,
        },
      });
    }
    ds.entities.resumeEvents();
  });
}
