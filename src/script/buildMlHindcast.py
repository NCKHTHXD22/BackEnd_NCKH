"""Gom dự báo lại của LSTM và XGBoost cho mùa lũ 2025 (01/9–30/12) để so với HEC-HMS trên cùng trận lũ.

Bảng dự báo trong CSDL chỉ có từ 2026, còn các lần chạy HEC-HMS là lũ 2025, nên hai bên không trùng thời gian.
Script này chỉ đọc bộ dữ liệu đã dựng sẵn trên máy và ghi src/data/ml_hindcast_2025.json; không gọi mạng, không đụng CSDL.

Mùa lũ 2025 nằm ngoài tập huấn luyện của cả hai mô hình (XGBoost học tới 23/06/2025, LSTM v2 kiểm định từ 01/9/2025).
Đây là bản LSTM v2 trong kho mã; máy chủ đang chạy một bản LSTM cũ hơn không có trọng số ở đây.
Lưu ý khi đọc kết quả: mưa của 24 giờ tới là mưa ĐÃ ĐO, không phải mưa dự báo, nên sai số thực tế khi vận hành lớn hơn.

Chạy từ thư mục gốc: LSTM_Py_Backend/lstm_service/venv/Scripts/python src/script/buildMlHindcast.py
"""
import io
import json
import zipfile
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[2]
XGB_DIR = ROOT / "XGBoost_Py_Backend"
V2_ZIP = ROOT / "LSTM_Py_Backend_v2/result_all_reservoirs.zip"
V2_SETS = ROOT / "LSTM_Py_Backend_v2/datasets"
OUT = ROOT / "src/data/ml_hindcast_2025.json"
LAKES = {1: (0, "HO_A_VUONG"), 2: (1, "HO_DAK_MI_4"), 3: (2, "HO_SONG_BUNG_4"), 4: (3, "HO_SONG_TRANH_2"), 14: (10, "HO_DAK_MI_3")}
START, END = np.datetime64("2025-09-01T00:00:00", "s"), np.datetime64("2025-12-30T01:00:00", "s")
HOURS = int((END - START) / np.timedelta64(1, "h")) + 1
LEADS = (6, 12, 24)
QUANTILES = ("p10", "p50", "p90")


def at_lead(ts, preds, lead):
    """preds (N, 24, 3) phát lúc ts−1h; lấy giá trị của giờ thứ `lead` rồi đặt vào lưới giờ chung."""
    out = np.full((HOURS, 3), np.nan)
    k = ((ts - START) / np.timedelta64(1, "h")).astype(int) + lead - 1
    ok = (k >= 0) & (k < HOURS)
    out[k[ok]] = preds[ok, lead - 1]
    return out


def run_lstm():
    """Kết quả kiểm định có sẵn của LSTM v2 (mỗi hồ một mô hình, huấn luyện 8/2026). Chỉ có giá trị giữa, không có P10–P90."""
    result = {}
    with zipfile.ZipFile(V2_ZIP) as z:
        for lake, (_, folder) in LAKES.items():
            preds, truth = (np.load(io.BytesIO(z.read(f"{folder}/{folder}/test_{n}.npy"))) for n in ("preds", "targets"))
            ts = START + np.arange(len(preds)) * np.timedelta64(1, "h")
            # Bảo đảm dòng đầu của kết quả đúng là 01/9/2025 bằng cách đối chiếu nhãn với bộ dữ liệu
            all_ts, y = np.load(V2_SETS / folder / "v2_timestamps.npy"), np.load(V2_SETS / folder / "v2_y.npy")
            k = int(np.searchsorted(all_ts, START))
            assert np.median(np.abs(y[k:k + len(truth)] ** 2 - truth)) < 0.1, f"{folder}: lệch thời gian"
            result[lake] = (ts, np.stack([np.full_like(preds, np.nan), np.clip(preds, 0, None), np.full_like(preds, np.nan)], axis=2))
    return result


def run_xgb():
    import xgboost as xgb
    boosters = {}
    for h in range(24):
        for q, name in enumerate(("q10", "q50", "q90")):
            boosters[h, q] = xgb.Booster()
            boosters[h, q].load_model(str(XGB_DIR / f"artifacts/xgb/h{h + 1:02d}_{name}.json"))
    result = {}
    for lake, (idx, folder) in LAKES.items():
        d = V2_SETS / folder
        ts = np.load(d / "v2_timestamps.npy")
        pick = np.where((ts >= START - np.timedelta64(24, "h")) & (ts <= END))[0]
        # Cùng cách ghép đặc trưng với XGBoost_Py_Backend/data/tabular_dataset.py
        last = np.array(np.load(d / "v2_X_hindcast.npy", mmap_mode="r")[pick, -1, :], dtype=np.float32)
        nwp = np.array(np.load(d / "v2_X_nwp.npy", mmap_mode="r")[pick, 0, :], dtype=np.float32)
        onehot = np.zeros((len(pick), 16), dtype=np.float32)
        onehot[:, idx] = 1
        m = xgb.DMatrix(np.concatenate([last, nwp, onehot], axis=1))
        preds = np.stack([np.stack([boosters[h, q].predict(m) for q in range(3)], axis=1) for h in range(24)], axis=1)
        preds = np.sort(np.clip(preds, 0, None) ** 2, axis=2)
        mask = np.load(d / "v2_obs_mask.npy")[pick]
        result[lake] = (ts[pick], preds, np.load(d / "v2_y.npy")[pick] ** 2, mask)
    return result


def nse(o, s):
    ok = np.isfinite(o) & np.isfinite(s)
    return 1 - np.sum((o[ok] - s[ok]) ** 2) / np.sum((o[ok] - o[ok].mean()) ** 2)


def main():
    runs = {"xgb": run_xgb(), "lstm": run_lstm()}
    data = {}
    for lake in LAKES:
        ts, _, truth, mask = runs["xgb"][lake]
        observed = at_lead(ts, np.repeat(np.where(mask, truth, np.nan)[:, :, None], 3, axis=2), 1)[:, 0]
        entry = {"observed": observed, "models": {}}
        for name, res in runs.items():
            entry["models"][name] = {}
            for lead in LEADS:
                v = at_lead(res[lake][0], res[lake][1], lead)
                entry["models"][name][str(lead)] = {q: v[:, i] for i, q in enumerate(QUANTILES) if np.isfinite(v[:, i]).any()}
                print(f"hồ {lake:2d} {name:4s} +{lead:2d}h NSE {nse(observed, v[:, 1]):.3f}  đỉnh {np.nanmax(v[:, 1]):.0f} / đo {np.nanmax(observed):.0f}")
        i = int(np.nanargmax(observed))
        print(f"   đỉnh đo lúc {START + np.timedelta64(i, 'h')}, {np.isfinite(observed).mean():.0%} giờ có số đo thật")
        data[str(lake)] = entry

    def plain(o):
        if isinstance(o, dict):
            return {k: plain(v) for k, v in o.items()}
        return [None if not np.isfinite(x) else round(float(x), 1) if x < 100 else round(float(x)) for x in o]

    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps({
        "start": "2025-09-01T00:00:00+07:00", "interval_seconds": 3600, "count": HOURS, "leads": list(LEADS),
        "future_rain": "observed", "lakes": plain(data)}, separators=(",", ":")), encoding="utf-8")
    print(f"{OUT.relative_to(ROOT)}: {OUT.stat().st_size / 1e3:.0f} KB")


if __name__ == "__main__":
    main()
