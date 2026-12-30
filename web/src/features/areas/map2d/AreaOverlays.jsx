import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import L from 'leaflet';
import { CircleMarker, ImageOverlay, Pane, Polygon, TileLayer, Tooltip, useMap, useMapEvents } from 'react-leaflet';
import { BASEMAPS } from '../../map2d/basemaps';
import useGeoJson from '../../map2d/useGeoJson';
import { pick } from '../../map2d/pick';
import { roadFlooded } from '../flood';

const box = ([w, s, e, n]) => [[s, w], [n, e]];
const latLngs = flat => Array.from({ length: flat.length / 2 }, (_, i) => [flat[2 * i + 1], flat[2 * i]]);
const COMMUNE = { color: '#facc15', weight: 3, dashArray: '8,6', fillOpacity: 0 };
const NEIGHBOUR = { color: '#ffffff', weight: 1.2, opacity: 0.75, fillOpacity: 0 };
const ROAD = { color: '#ffffff', weight: 0.9, opacity: 0.6 };
const ROAD_WET = { color: '#ff3b30', weight: 2.2, opacity: 0.95 };

/** Ảnh vệ tinh đi kèm khu vực: dùng được cả khi máy không vào được bản đồ nền trên mạng. Ngoài khung ảnh thì hiện nền Google. */
function OwnImagery({ info, url }) {
  const [w, s, e, n] = info.core, mx = (w + e) / 2, my = (s + n) / 2;
  const quads = [[w, my, mx, n], [mx, my, e, n], [w, s, mx, my], [mx, s, e, my]];
  return (
    <>
      <TileLayer pane="tilePane" url={BASEMAPS.google.url} attribution={BASEMAPS.google.attribution} maxZoom={19} />
      <ImageOverlay url={`${url}/${info.imagery.wide.file}`} bounds={box(info.imagery.wide.bounds)} attribution={info.imagery.credit} zIndex={1} />
      {info.imagery.tiles.map((file, i) => <ImageOverlay key={file} url={`${url}/${file}`} bounds={box(quads[i])} zIndex={2} />)}
    </>
  );
}

/** Lớp ảnh Leaflet vẽ bằng canvas, để tô lại vùng ngập ngay khi kéo mực nước. */
const CanvasOverlay = L.ImageOverlay.extend({
  _initImage() {
    const c = this._image = document.createElement('canvas');
    [c.width, c.height] = this.options.size;
    c.classList.add('leaflet-image-layer', 'leaflet-zoom-animated');
    c.onselectstart = c.onmousemove = L.Util.falseFn;
  },
});

function FloodLayer({ info, grid, level }) {
  const map = useMap();
  const layer = useRef(null);
  useEffect(() => {
    const l = new CanvasOverlay('', box(info.core), { size: [grid.width, grid.height], pane: 'flood' }).addTo(map);
    layer.current = l;
    return () => { l.remove(); layer.current = null; };
  }, [map, info, grid]);
  useEffect(() => { if (layer.current) grid.paint(layer.current.getElement(), level); }, [grid, level, map, info]);
  return null;
}

/** 6.347 đoạn đường vẽ trên một canvas; khi mực nước đổi chỉ tô lại đoạn vừa ngập hoặc vừa rút. */
function RoadLayer({ roads, level }) {
  const map = useMap();
  const lines = useRef([]);
  useEffect(() => {
    const renderer = L.canvas({ pane: 'roads', padding: 0.3 });
    const group = L.layerGroup(roads.map(r => {
      const line = L.polyline(latLngs(r.p), { ...ROAD, renderer, interactive: false });
      line.road = r; line.wet = false;
      return line;
    })).addTo(map);
    lines.current = group.getLayers();
    return () => { group.remove(); renderer.remove(); lines.current = []; };
  }, [map, roads]);
  useEffect(() => {
    for (const line of lines.current) {
      const wet = roadFlooded(line.road, level);
      if (wet !== line.wet) { line.setStyle(wet ? ROAD_WET : ROAD); line.wet = wet; }
    }
  }, [roads, level]);
  return null;
}

export default function AreaOverlays({ area, info, base, layers, level, grid, flood }) {
  const { i18n } = useTranslation();
  const borders = useGeoJson(`${area.dataUrl}/ranhgioi.json`, layers.border).data;
  const { main, others } = useMemo(() => ({
    main: (borders?.[info.commune] ?? []).map(latLngs),
    others: Object.entries(borders ?? {}).filter(([name]) => name !== info.commune).map(([name, parts]) => [name, parts.map(latLngs)]),
  }), [borders, info]);
  const tiles = BASEMAPS[base];
  const map = useMapEvents({ zoomend: () => setZoom(map.getZoom()) });
  const [zoom, setZoom] = useState(() => map.getZoom());
  const places = info.places.filter(p => p.kind !== 'place' || zoom >= 13);      // nhìn xa chỉ giữ tên chính, để chữ không đè nhau

  return (
    <>
      {tiles ? <TileLayer key={base} url={tiles.url} attribution={tiles.attribution} maxNativeZoom={tiles.maxNativeZoom ?? 19} maxZoom={19} />
        : <Pane name="own" style={{ zIndex: 210 }}><OwnImagery info={info} url={area.dataUrl} /></Pane>}
      <Pane name="flood" style={{ zIndex: 350, pointerEvents: 'none' }}>
        {grid && <FloodLayer info={info} grid={grid} level={layers.flood ? level : 0} />}
        {layers.observed && <ImageOverlay url={`${area.dataUrl}/${info.observed.file}`} bounds={box(info.core)} opacity={0.9} />}
      </Pane>
      <Pane name="roads" style={{ zIndex: 405, pointerEvents: 'none' }}>
        {layers.roads && flood && <RoadLayer roads={flood.roads} level={level} />}
      </Pane>
      <Pane name="zones" style={{ zIndex: 410, pointerEvents: 'none' }}>
        {others.map(([name, parts]) => <Polygon key={name} positions={parts.map(p => [p])} pathOptions={NEIGHBOUR} interactive={false} />)}
        {main.length > 0 && <Polygon positions={main.map(p => [p])} pathOptions={COMMUNE} interactive={false} />}
      </Pane>
      <Pane name="names" style={{ zIndex: 620, pointerEvents: 'none' }}>
        {layers.places && places.map(p => (
          <CircleMarker key={p.name + i18n.language} center={[p.lat, p.lon]} radius={1} pathOptions={{ opacity: 0, fillOpacity: 0 }} interactive={false}>
            <Tooltip permanent direction="center" pane="names" className={`area-name area-name-${p.kind}`}>{pick(p, 'name', i18n.language)}</Tooltip>
          </CircleMarker>
        ))}
      </Pane>
    </>
  );
}
