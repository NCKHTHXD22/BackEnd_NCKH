import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { GeoJSON, ImageOverlay, Pane, TileLayer, useMap } from 'react-leaflet';
import vietnamBoundary from '../../utils/vietnamBoundary.json';
import { BASEMAPS, RELIEF } from './basemaps';
import useGeoJson from './useGeoJson';

const DT = '/data/dt';
const BORDER = { color: '#ec4899', weight: 2, fillOpacity: 0, dashArray: '6,5' };
const BASIN = { color: '#b45309', weight: 2.5, fillOpacity: 0 };
const RIVER = { color: '#1d4ed8', weight: 2.5, opacity: 0.85 };
const WARD = { color: '#7c3aed', weight: 1.2, fillColor: '#7c3aed', fillOpacity: 0.03 };
const WARD_ON = { weight: 3, fillOpacity: 0.14 };
const PLACE = { sticky: true, className: 'm2-place' };

/** Bản đồ nền và các lớp vùng, đường nằm dưới lớp trạm. */
export default function MapOverlays({ settings, onStatus }) {
  const { t, i18n } = useTranslation();
  const map = useMap();
  const { layers, flood, floodOpacity } = settings;
  const base = BASEMAPS[settings.base];
  const basin = useGeoJson(`${DT}/basin.geojson`, layers.basin);
  const rivers = useGeoJson(`${DT}/osm_rivers.geojson`, layers.rivers);
  const wards = useGeoJson(`${DT}/admin_wards.geojson`, layers.wards);
  const meta = useGeoJson(flood && `${DT}/flood_scenarios/${flood}/meta.json`, Boolean(flood));

  // Bảng lớp ghi "lỗi" cạnh lớp không tải được
  const errors = [basin.error && 'basin', rivers.error && 'rivers', wards.error && 'wards', meta.error && 'flood'].filter(Boolean).join();
  useEffect(() => onStatus(errors ? errors.split(',') : []), [errors, onStatus]);

  const wardPopup = (f, layer) => {
    const p = f.properties, n = v => Number(v).toLocaleString(i18n.language === 'en' ? 'en-GB' : 'vi-VN');
    const rows = [
      p.dan_so != null && [t('map2d.ward.population'), n(p.dan_so)], p.dtich_km2 != null && [t('map2d.ward.area'), `${n(p.dtich_km2)} km²`],
      p.sap_nhap && [t('map2d.ward.merged'), p.sap_nhap],
    ].filter(Boolean);
    layer.bindTooltip(p.name, PLACE);
    layer.bindPopup(() => {
      const box = document.createElement('div');
      const title = box.appendChild(document.createElement('strong'));
      title.textContent = p.name;
      for (const [k, v] of rows) box.appendChild(document.createElement('div')).textContent = `${k} ${v}`;
      return box;
    });
    layer.on({ mouseover: () => layer.setStyle(WARD_ON), mouseout: () => layer.setStyle(WARD) });
  };
  const riverName = (f, layer) => { if (f.properties.name) layer.bindTooltip(f.properties.name, PLACE); };

  const b = meta.data?.bounds;
  // Chọn vùng ngập khi đang nhìn quá xa hoặc nhìn chỗ khác thì đưa bản đồ tới đó
  useEffect(() => {
    if (!b) return;
    const area = [[b[1], b[0]], [b[3], b[2]]];
    if (map.getZoom() < 10 || !map.getBounds().intersects(area)) map.flyToBounds(area, { duration: 0.8 });
  }, [map, b]);
  return (
    <>
      <TileLayer key={settings.base} url={base.url} attribution={base.attribution} maxNativeZoom={base.maxNativeZoom ?? 19} maxZoom={19} />
      {layers.relief && <TileLayer url={RELIEF.url} attribution={RELIEF.attribution} maxNativeZoom={RELIEF.maxNativeZoom} maxZoom={19} opacity={0.55} className="m2-relief" zIndex={5} />}
      {/* Mỗi nhóm một tầng để thứ tự chồng không đổi khi bật tắt: ngập, vùng, đường, rồi tới trạm */}
      <Pane name="flood" style={{ zIndex: 350, pointerEvents: 'none' }}>
        {b && <ImageOverlay key={flood} url={`${DT}/flood_scenarios/${flood}/${meta.data.max.file}`} bounds={[[b[1], b[0]], [b[3], b[2]]]} opacity={floodOpacity} />}
      </Pane>
      <Pane name="zones" style={{ zIndex: 410 }}>
        {layers.wards && wards.data && <GeoJSON key={i18n.language} data={wards.data} style={WARD} onEachFeature={wardPopup} />}
      </Pane>
      <Pane name="lines" style={{ zIndex: 420 }}>
        {layers.border && <GeoJSON data={vietnamBoundary} style={BORDER} interactive={false} />}
        {layers.basin && basin.data && <GeoJSON data={basin.data} style={BASIN} interactive={false} />}
        {layers.rivers && rivers.data && <GeoJSON data={rivers.data} style={RIVER} onEachFeature={riverName} />}
      </Pane>
    </>
  );
}
