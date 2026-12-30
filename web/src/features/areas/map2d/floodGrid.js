import { DEPTHS, depthAt, DRY, MIN_DEPTH } from '../flood';

const STEP = 2;                                // lấy 1 trên 2 ô: khoảng 20 m, vẫn mịn hơn ô địa hình 30 m
const RGBA = DEPTHS.map(d => { const n = parseInt(d.water.slice(1), 16); return ((0xd9 << 24) | ((n & 255) << 16) | (n & 0xff00) | (n >> 16)) >>> 0; });   // ABGR, máy little-endian

async function pixels(url) {
  const img = new Image();
  img.crossOrigin = 'anonymous';               // dữ liệu nằm ở máy chủ API, không có dòng này thì không đọc được điểm ảnh
  img.src = url;
  await img.decode();
  const c = document.createElement('canvas');
  c.width = img.naturalWidth; c.height = img.naturalHeight;
  const x = c.getContext('2d', { willReadFrequently: true });
  x.drawImage(img, 0, 0);
  return x.getImageData(0, 0, c.width, c.height);
}

/** Lưới ngập cho bản đồ 2D. flood.png: R mực đầm bắt đầu ngập, G hệ số mặt nước, B cao độ nền. water.png: mặt nước thường xuyên. */
export async function loadFloodGrid(dataUrl, [west, south, east, north]) {
  const [flood, water] = await Promise.all([pixels(`${dataUrl}/flood.png`), pixels(`${dataUrl}/water.png`)]);
  const w = flood.width / STEP, h = flood.height / STEP;
  const cell = i => ({ threshold: (flood.data[i] / 255) * 4.25, k: (flood.data[i + 1] / 255) * 8.5, ground: (flood.data[i + 2] / 255) * 12.75 - 1 });
  const threshold = new Float32Array(w * h), k = new Float32Array(w * h), ground = new Float32Array(w * h);
  for (let y = 0, n = 0; y < h; y++) {
    for (let x = 0; x < w; x++, n++) {
      const i = (y * STEP * flood.width + x * STEP) * 4;
      const c = cell(i);
      threshold[n] = water.data[i] > 127 || water.data[i + 2] > 127 ? Infinity : c.threshold;      // sông, đầm, biển: không tô ngập
      k[n] = c.k; ground[n] = c.ground;
    }
  }
  return {
    width: w, height: h,
    paint(canvas, level) {
      const ctx = canvas.getContext('2d');
      if (level <= DRY) { ctx.clearRect(0, 0, w, h); return; }
      const img = ctx.createImageData(w, h), out = new Uint32Array(img.data.buffer);
      for (let n = 0; n < out.length; n++) {
        if (level <= threshold[n]) continue;
        const d = k[n] * level - ground[n];
        if (d > MIN_DEPTH) out[n] = RGBA[d < 0.5 ? 0 : d < 1 ? 1 : d < 2 ? 2 : 3];
      }
      ctx.putImageData(img, 0, 0);
    },
    /** Một điểm trên bản đồ: cao độ nền, mực đầm bắt đầu ngập, độ sâu ở mực đang xem. null khi ra ngoài lưới. */
    at(lat, lon, level) {
      const x = Math.floor(((lon - west) / (east - west)) * flood.width), y = Math.floor(((north - lat) / (north - south)) * flood.height);
      if (x < 0 || y < 0 || x >= flood.width || y >= flood.height) return null;
      const i = (y * flood.width + x) * 4;
      if (water.data[i] > 127) return { water: true };
      const c = cell(i);
      return { ground: c.ground, threshold: flood.data[i] >= 255 ? null : c.threshold, depth: depthAt(level, c), highGround: flood.data[i + 2] >= 255 };
    },
  };
}
