"""Mặt nước nội suy từ mực nước trạm → độ sâu → ảnh, trên lưới đã dựng sẵn. Phần tính theo từng giờ của stage_map.py, tách
riêng để dự báo chạy trên máy chủ (28_forecast_static.py) không phải dựng lại đồ thị sông và đọc chuỗi lịch sử."""
import numpy as np
from PIL import Image
from scipy import ndimage

OUT_SCALE = 2
PALETTE = [(0.0, (180, 220, 255)), (0.5, (110, 180, 245)), (1.0, (50, 130, 220)), (2.0, (25, 80, 190)), (4.0, (10, 40, 130))]


class StageGrid:
    """Wt: trọng số (nguồn × ô sông) theo khoảng cách dọc sông; owner_v: ô sông gần nhất của mỗi ô trên khung nhìn."""

    def __init__(self, codes, Wt, dem_v, floodable_v, owner_v, river_v, smooth):
        self.codes, self.Wt, self.dem_v, self.floodable_v = list(codes), Wt, dem_v, floodable_v
        self.owner_v, self.river_v, self.smooth = owner_v, river_v, int(smooth)
        self._m = self._b = None

    def wse_field(self, h_row):
        """Mặt nước (m, hệ cao độ trạm) trên khung nhìn cho một giờ."""
        avail = np.isfinite(h_row)
        num = h_row[avail] @ self.Wt[avail]
        den = self.Wt[avail].sum(0)
        ws = np.where(den > 0, num / np.where(den > 0, den, 1), np.nan)
        f = np.where(self.floodable_v, ws[self.owner_v], np.nan)
        m = np.isfinite(f)
        a = ndimage.gaussian_filter(np.where(m, f, 0.0), self.smooth)
        if self._m is None or not np.array_equal(m, self._m):      # vùng có mặt nước thường giống nhau ở mọi giờ
            self._m, self._b = m, ndimage.gaussian_filter(m.astype(float), self.smooth)
        b = self._b
        return np.where(m & (b > 1e-3), a / np.maximum(b, 1e-3), np.nan)

    def depth_of(self, wse, shift):
        d = np.where(np.isfinite(wse), wse + shift - self.dem_v, 0.0)
        return np.where(self.river_v, 0.0, np.clip(d, 0, None))


def colorize(depth):
    rgba = np.zeros(depth.shape + (4,), np.uint8)
    wet = depth > 0.05
    for lim, col in PALETTE:
        rgba[wet & (depth >= lim), :3] = col
    rgba[wet, 3] = np.clip(120 + depth[wet] * 40, 120, 220).astype(np.uint8)
    return rgba


def save_png(depth, path):
    d = depth[: depth.shape[0] // OUT_SCALE * OUT_SCALE, : depth.shape[1] // OUT_SCALE * OUT_SCALE]
    d = d.reshape(d.shape[0] // OUT_SCALE, OUT_SCALE, d.shape[1] // OUT_SCALE, OUT_SCALE).mean(axis=(1, 3))
    Image.fromarray(colorize(d), "RGBA").quantize(colors=24, method=Image.Quantize.FASTOCTREE).save(path, optimize=True)
