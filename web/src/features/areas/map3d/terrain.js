import * as Cesium from 'cesium';

async function grid(url) {
  const img = new Image();
  img.crossOrigin = 'anonymous';               // dữ liệu nằm ở máy chủ API, không có dòng này thì không đọc được điểm ảnh
  img.src = url;
  await img.decode();
  const c = document.createElement('canvas');
  c.width = img.naturalWidth; c.height = img.naturalHeight;
  const x = c.getContext('2d', { willReadFrequently: true });
  x.drawImage(img, 0, 0);
  const d = x.getImageData(0, 0, c.width, c.height).data;
  const a = new Float32Array(c.width * c.height);
  for (let i = 0; i < a.length; i++) a[i] = (d[i * 4] * 256 + d[i * 4 + 1]) * 0.02 - 20;     // cao độ ghi trong kênh đỏ và lục, bước 2 cm
  return { a, w: c.width, h: c.height };
}

function sample({ a, w, h }, [west, south, east, north], lon, lat) {
  const x = Math.min(Math.max(((lon - west) / (east - west)) * w - 0.5, 0), w - 1.001), y = Math.min(Math.max(((north - lat) / (north - south)) * h - 0.5, 0), h - 1.001);
  const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, k = j * w + i;
  return (a[k] * (1 - u) + a[k + 1] * u) * (1 - v) + (a[k + w] * (1 - u) + a[k + w + 1] * u) * v;
}

/** Địa hình riêng của khu vực: lưới chi tiết ở giữa, lưới thưa ở ngoài, hòa vào nhau ở mép. Cao độ so với mặt đầm bình thường. */
export async function loadTerrain(dataUrl, { core, wide }) {
  const [fine, coarse] = await Promise.all([grid(`${dataUrl}/dem.png`), grid(`${dataUrl}/dem_rong.png`)]);
  const heightAt = (lon, lat) => {
    if (lon < wide[0] || lon > wide[2] || lat < wide[1] || lat > wide[3]) return 0;
    const m = Math.min(lon - core[0], core[2] - lon, lat - core[1], core[3] - lat) / 0.004;
    if (m >= 1) return sample(fine, core, lon, lat);
    const far = sample(coarse, wide, lon, lat);
    return m <= 0 ? far : far * (1 - m) + sample(fine, core, lon, lat) * m;
  };
  const tilingScheme = new Cesium.GeographicTilingScheme(), N = 48, deg = Cesium.Math.toDegrees, lerp = Cesium.Math.lerp;
  const provider = new Cesium.CustomHeightmapTerrainProvider({
    width: N, height: N, tilingScheme,
    callback: (x, y, level) => {
      const r = tilingScheme.tileXYToRectangle(x, y, level), out = new Float32Array(N * N);
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) out[j * N + i] = heightAt(deg(lerp(r.west, r.east, i / (N - 1))), deg(lerp(r.north, r.south, j / (N - 1))));
      return out;
    },
  });
  return { provider, heightAt };
}
