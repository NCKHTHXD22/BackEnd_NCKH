"""Bước 28 – Gói sẵn phần cố định của dự báo 24 giờ, để 26_forecast_package.py chạy nhẹ trên máy chủ mỗi giờ.

Chạy lại khi đổi lưới HAND (14), chuỗi mực nước trạm (17), hiệu chỉnh diễn toán (13, 20) hoặc thông số hồ; rồi dựng lại
ảnh Docker (digital_twin/forecast_service/README.md).
Đầu ra: data/work/forecast_static.npz, data/work/lake_specs.json
Chạy:   PYTHONUTF8=1 digital_twin/.venv/Scripts/python digital_twin/scripts/28_forecast_static.py
"""
import json

import numpy as np

import stage_map as sm
from config import WORK, lake_specs
from forecast_core import calibration_tidal, levels_table

LOW_PCT = 0.05      # mực nước thấp thường gặp của trạm: P5 chuỗi đo 2002–2025
low = levels_table().groupby("station_code").level_m.quantile(LOW_PCT).to_dict()
tidal = {k: {"inputs": m["inputs"], "lag_h": m["lag_h"], "beta": m["beta"].tolist()} for k, m in calibration_tidal().items()}
g = sm.grid
np.savez_compressed(
    WORK / "forecast_static.npz", Wt=g.Wt, dem_v=g.dem_v.astype(np.float32), floodable_v=g.floodable_v,
    owner_v=g.owner_v.astype(np.int32), river_v=g.river_v, transform=np.array(sm.T)[:6], view=[sm.r0, sm.c0, sm.vh, sm.vw],
    info=json.dumps({"codes": g.codes, "smooth": g.smooth, "view_bounds": sm.view_bounds, "low": low, "tidal": tidal}))
(WORK / "lake_specs.json").write_text(json.dumps(lake_specs(), ensure_ascii=False), encoding="utf-8")
print(f"Ghi forecast_static.npz ({(WORK / 'forecast_static.npz').stat().st_size / 1e6:.1f} MB), lake_specs.json")
