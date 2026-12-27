import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import mapApi from "../../api/mapApi";
import { fetchRainForecast, buildRainLabelMap } from "../../api/openMeteoApi";
import { buildStatusNarrative, computeRecommendation, getLakeConst } from "./rules";

// Hours of past data kept in the combined chart/table — the redesign favors
// the forecast horizon over a long history trail.
const HISTORY_WINDOW_HOURS = 5;

/**
 * Số liệu và phép tính vận hành của một hồ, tách nguyên từ OperationDashboard.jsx.
 * Dùng cho bảng hồ trên bản đồ công khai và tab Vận hành hồ của trang quản trị.
 * lakeId: khóa vào một hồ; bỏ trống thì tự tải danh sách và cho chọn.
 */
// futureOnly: chỉ lấy đỉnh trong 12 giờ tới. Trang công khai chưa bật nên vẫn tính cả giờ dự báo đã qua.
export default function useOperation(lakeId, { futureOnly = false } = {}) {
    const { t, i18n } = useTranslation();
    const [reservoirs, setReservoirs] = useState([]);
    const [selectedReservoir, setSelectedReservoir] = useState(lakeId || "");
    const [chartData, setChartData] = useState([]);
    const [latestHydro, setLatestHydro] = useState({ qvao: 0, luuluongxa: 0, htl: 0 });
    const [selectedModel, setSelectedModel] = useState('lstm'); // lstm | arimax | rf
    const [forecastData, setForecastData] = useState([]);   // forecast for the selected model
    const [forecastError, setForecastError] = useState(null); // non-null = model thật sự lỗi/gián đoạn (khác rỗng-nhưng-ok)

    // ── Dữ liệu từ API (thay thế LAKE_CONSTANTS hard-code) ────────────────────
    const [lakeSpec, setLakeSpec]       = useState(null);   // thông số kỹ thuật
    const [volumeInfo, setVolumeInfo]   = useState(null);   // V hồ từ Z-V nội suy
    const [powerInfo, setPowerInfo]     = useState(null);   // công suất real-time
    const [recFromDB, setRecFromDB]     = useState(null);   // khuyến nghị từ backend

    // ── Phase 4: Cảnh báo & Nhật ký vận hành ─────────────────────────────────
    const [reservoirAlerts, setReservoirAlerts] = useState([]);
    const [opLogs, setOpLogs]                   = useState([]);

    // ── Mưa dự báo Open-Meteo (best_match) ───────────────────────────────────
    const [rainLabelMap, setRainLabelMap] = useState(new Map()); // fullLabel → { bestMatch }

    // Ưu tiên: LakeSpec từ DB → LAKE_CONSTANTS frontend → null (hiển thị cảnh báo)
    const c = lakeSpec ? {
        MNC:      lakeSpec.MNC,
        MNDBT:    lakeSpec.MNDBT,
        MNGC:     lakeSpec.MNGC,
        crest:    lakeSpec.crest,
        totalVol: lakeSpec.total_volume,
        deadVol:  lakeSpec.dead_volume,
        floodVol: lakeSpec.flood_volume,
        turbines: lakeSpec.turbines,
        capacity: lakeSpec.capacity_mw,
        maxTurbineFlow: lakeSpec.max_turbine_flow,
    } : getLakeConst(lakeId || selectedReservoir);
    // c === null → hồ chưa có thông số, UI sẽ hiện cảnh báo

    // NOTE: clock is in <LiveClock /> — no state here to avoid re-rendering

    // Max P90 in next 12h — used for recommendation
    const forecastPeak = useMemo(() => {
        if (!forecastData.length) return latestHydro.qvao;
        const nowMs = Date.now();
        const future = forecastData.filter(d => d.isForecast && (!futureOnly || (d._ts > nowMs && d._ts <= nowMs + 12 * 3600e3)));
        if (!future.length) return latestHydro.qvao;
        return Math.max(...future.map(d => d.p50 || 0));
    }, [forecastData, latestHydro.qvao, futureOnly]);

    // Khuyến nghị: ưu tiên từ DB, fallback tính local
    // Normalize: backend trả q_rec (snake_case), local dùng qRec (camelCase)
    const rec = useMemo(() => {
        const computed = computeRecommendation({
            htl: latestHydro.htl,
            qvao: latestHydro.qvao,
            luuluongxa: latestHydro.luuluongxa,
            forecastPeak,
            // Dùng đúng "c" (ưu tiên lakeSpec từ DB, fallback LAKE_CONSTANTS) —
            // KHÔNG dùng getLakeConst() riêng vì nó bỏ qua lakeSpec đã fetch,
            // sinh ngưỡng giả (MNC=0) cho hồ có specs thật trong DB.
            lakeConst: c,
            t,
        });
        return {
            level:   recFromDB?.level  ?? computed.level,
            reason:  computed.reason,
            detail:  computed.detail,
            actions: recFromDB?.actions ?? computed.actions ?? [],
            qRec:    recFromDB?.q_rec ?? computed.qRec ?? 0,
        };
    }, [recFromDB, latestHydro, forecastPeak, i18n.language, lakeSpec, selectedReservoir, lakeId]);

    const statusNarrative = useMemo(() =>
        buildStatusNarrative({
            htl: latestHydro.htl,
            qvao: latestHydro.qvao,
            luuluongxa: latestHydro.luuluongxa,
            t,
        }),
    [latestHydro, i18n.language]);

    // ─── Thời gian đến ngưỡng (ước tính tuyến tính dùng tỷ lệ dung tích) ────────
    // deltaQ > 0 = đang tích nước, < 0 = đang xả
    const timeToThreshold = useMemo(() => {
        if (!c) return null;
        const { htl, qvao, luuluongxa } = latestHydro;
        const deltaQ = qvao - luuluongxa; // m³/s, dương = tích
        if (Math.abs(deltaQ) < 0.1) return null; // cân bằng → không tính

        // Thể tích cần thay đổi để đến ngưỡng (Mm³ → m³ × 1e6)
        // Dùng tỷ lệ tuyến tính: ΔV = (Δhtl / (crest - MNC)) × totalVol
        const zRange = c.crest - c.MNC;
        const totalM3 = (c.totalVol ?? 0) * 1e6;

        const hoursTo = (targetZ) => {
            if (deltaQ > 0 && targetZ <= htl) return null; // đã vượt
            if (deltaQ < 0 && targetZ >= htl) return null;
            const volNeeded = Math.abs(targetZ - htl) / zRange * totalM3; // m³
            return (volNeeded / Math.abs(deltaQ) / 3600).toFixed(1);      // giờ
        };

        return {
            filling: deltaQ > 0,
            deltaQ,
            hToMNDBT: hoursTo(c.MNDBT),
            hToMNGC:  hoursTo(c.MNGC),
            hToMNC:   hoursTo(c.MNC),
        };
    }, [c, latestHydro]);

    // Lưu lượng môi trường tối thiểu (từ LakeSpec hoặc mặc định 0)
    const minEnvFlow = lakeSpec?.min_env_flow ?? 0;

    // ─── Reset dữ liệu phụ thuộc hồ khi đổi hồ ────────────────────────────────
    // Tránh hiển thị nhầm specs/công suất/khuyến nghị của hồ trước trong lúc
    // các fetch mới đang chạy (đặc biệt khi fetch lỗi và .catch nuốt lỗi).
    useEffect(() => {
        setLakeSpec(null);
        setVolumeInfo(null);
        setPowerInfo(null);
        setRecFromDB(null);
    }, [lakeId, selectedReservoir]);

    // ─── Fetch all reservoirs (if no lakeId locked) ───────────────────────────
    useEffect(() => {
        if (lakeId) return;
        (async () => {
            try {
                const resp = await mapApi.getReservoirs();
                const list = resp?.data ?? (Array.isArray(resp) ? resp : []);
                setReservoirs(list);
                if (list.length > 0) setSelectedReservoir(list[0].Id_Lake);
            } catch (e) {
                console.error("Error fetching reservoirs", e);
            }
        })();
    }, []);

    // ─── Fetch live hydrological data — refresh every 1 hour ─────────────────
    useEffect(() => {
        const id = lakeId || selectedReservoir;
        if (!id) return;

        let cancelled = false;
        const fetchHydro = async () => {
            try {
                const data = await mapApi.getLiveHydro(id);
                if (cancelled) return;
                setLatestHydro({
                    qvao: data.qvao || 0,
                    luuluongxa: data.luuluongxa || 0,
                    htl: data.htl || 0,
                });

                if (Array.isArray(data.history)) {
                    // Sort ascending (earliest → latest) so x-axis goes left→right
                    const sorted = [...data.history].sort(
                        (a, b) => new Date(a.time) - new Date(b.time)
                    );
                    const mapped = sorted.map(d => {
                        const dt = new Date(d.time);
                        return {
                            _ts: dt,
                            time: dt.getHours().toString().padStart(2, "0") + ":00",
                            fullLabel:
                                dt.getDate().toString().padStart(2, "0") +
                                "/" +
                                (dt.getMonth() + 1).toString().padStart(2, "0") +
                                "/" +
                                dt.getFullYear() +
                                " " +
                                dt.getHours().toString().padStart(2, "0") +
                                ":00",
                            qIn: d.qvao || 0,
                            qOut: d.luuluongxa || 0,
                            q_turbine: d.q_turbine || 0,
                            q_spillway: d.q_spillway || 0,
                            waterLevel: d.htl || 0,
                            rain: d.rain || 0,
                            isForecast: false,
                        };
                    });
                    setChartData(mapped);
                }
            } catch (e) {
                console.error("Error fetching live hydro", e);
            }
        };

        fetchHydro(); // initial load
        const timer = setInterval(fetchHydro, 60 * 60 * 1000); // refresh every 1 hour
        return () => { cancelled = true; clearInterval(timer); };
    }, [selectedReservoir, lakeId]);

    // ─── Fetch forecast for the selected model — refresh every 1 hour ─────────
    // ARIMAX stores one 24h forecast batch per run — keep only the newest createdAt.
    const latestArimaxBatch = (docs) => {
        if (!Array.isArray(docs) || docs.length === 0) return [];
        const newest = docs.reduce((max, d) => (d.createdAt > max ? d.createdAt : max), docs[0].createdAt);
        return docs.filter(d => d.createdAt === newest);
    };

    // KHÔNG .catch() ở đây nữa — để lỗi thật (network/500) văng lên cho
    // fetchForecast() phân biệt với "chưa có dữ liệu" (mảng rỗng hợp lệ).
    const fetchRawForecast = async (id, model) => {
        if (model === 'rf') {
            const rf = await mapApi.getForecastRf(id);
            return Array.isArray(rf) ? rf : [];
        }
        if (model === 'xgboost') {
            const xgb = await mapApi.getForecastXgb(id);
            return Array.isArray(xgb) ? xgb : [];
        }
        if (model === 'arimax') {
            // "station" — same default rain source used when the Forecast tab first loads.
            const docs = await mapApi.getForecastHistory(id, 'station');
            return latestArimaxBatch(docs);
        }
        const lstm = await mapApi.getForecastLstm(id);
        if (!lstm) return [];
        return Array.isArray(lstm) ? lstm : (lstm.predictions || []);
    };

    useEffect(() => {
        const id = lakeId || selectedReservoir;
        if (!id) return;

        let cancelled = false;
        const fetchForecast = async () => {
            try {
                const arr = await fetchRawForecast(id, selectedModel);
                if (cancelled) return;
                const mapped = arr.map(d => {
                    const dt = new Date(d.forecastTime || d.targetTime || d.time);
                    return {
                        _ts: dt,
                        fullLabel:
                            dt.getDate().toString().padStart(2, "0") +
                            "/" +
                            (dt.getMonth() + 1).toString().padStart(2, "0") +
                            "/" +
                            dt.getFullYear() +
                            " " +
                            dt.getHours().toString().padStart(2, "0") +
                            ":00",
                        p50: d.qvao_forecast ?? d.p50 ?? d.value ?? null,
                        p10: d.p10 ?? null,
                        p90: d.p90 ?? null,
                        isForecast: true,
                    };
                });
                setForecastData(mapped);
                setForecastError(null);
            } catch (e) {
                if (cancelled) return;
                console.error("Error fetching forecast", e);
                setForecastData([]);
                setForecastError(selectedModel);
            }
        };

        fetchForecast(); // initial load
        const timer = setInterval(fetchForecast, 60 * 60 * 1000); // refresh every 1 hour
        return () => { cancelled = true; clearInterval(timer); };
    }, [selectedReservoir, lakeId, selectedModel]);

    // ─── Fetch lake spec từ DB (thay LAKE_CONSTANTS hard-code) ────────────────
    useEffect(() => {
        const id = lakeId || selectedReservoir;
        if (!id) return;
        mapApi.getLakeSpec(id)
            .then(spec => setLakeSpec(spec))
            .catch((e) => console.error("Error fetching lake spec (fallback to LAKE_CONSTANTS)", e));
    }, [selectedReservoir, lakeId]);

    // ─── Fetch volume (Z→V nội suy) + power + khuyến nghị khi hydro thay đổi ─
    useEffect(() => {
        const id  = lakeId || selectedReservoir;
        const htl = latestHydro.htl;
        const q   = latestHydro.luuluongxa;
        if (!id || !htl) return;

        // Dung tích hồ từ Z-V curve
        mapApi.getVolume(id, htl)
            .then(v => setVolumeInfo(v))
            .catch((e) => console.error("Error fetching volume", e));

        // Công suất phát điện
        if (q > 0) {
            mapApi.getPower(id, htl, q)
                .then(p => setPowerInfo(p))
                .catch((e) => console.error("Error fetching power", e));
        }

        // Khuyến nghị vận hành từ backend
        mapApi.operationRec(id, {
            htl,
            q_in:  latestHydro.qvao,
            q_out: q,
            forecast_peak: forecastPeak || latestHydro.qvao,
        })
            .then(r => setRecFromDB(r))
            .catch((e) => console.error("Error fetching operation recommendation (fallback to local compute)", e));
    }, [latestHydro, forecastPeak, selectedReservoir, lakeId]);

    // ─── Phase 4: Fetch alerts & op-logs — poll mỗi 5 phút ───────────────────
    useEffect(() => {
        const id = lakeId || selectedReservoir;
        const fetchAlerts = async () => {
            try {
                const [alerts, logs] = await Promise.all([
                    mapApi.getReservoirAlerts(),
                    mapApi.getOperationLogs(id || undefined, 30),
                ]);
                setReservoirAlerts(Array.isArray(alerts) ? alerts : []);
                setOpLogs(Array.isArray(logs) ? logs : []);
            } catch (e) { console.error("Error fetching alerts/op-logs", e); }
        };
        fetchAlerts();
        const t = setInterval(fetchAlerts, 5 * 60 * 1000); // 5 phút
        return () => clearInterval(t);
    }, [selectedReservoir, lakeId]);

    // ─── Fetch mưa dự báo Open-Meteo (best_match, 3 ngày) ────────────────────
    useEffect(() => {
        const id = lakeId || selectedReservoir;
        if (!id) return;
        let cancelled = false;
        (async () => {
            const rainData = await fetchRainForecast(id, ["best_match", "ecmwf_ifs025", "gfs025", "jma_seamless"], 3);
            if (!cancelled) setRainLabelMap(buildRainLabelMap(rainData));
        })();
        return () => { cancelled = true; };
    }, [selectedReservoir, lakeId]);

    // ─── Merge history + forecast + rain into unified timeline ────────────────
    const unifiedData = useMemo(() => {
        // Build a map: fullLabel → point
        const map = new Map();

        // Historical points — keep only the last HISTORY_WINDOW_HOURS so the chart
        // stays focused on the forecast horizon instead of a long history trail.
        const recentHistory = chartData.slice(-HISTORY_WINDOW_HOURS);
        recentHistory.forEach(d => {
            map.set(d.fullLabel, { ...d });
        });

        // Forecast points: only add strictly-future points (after last historical timestamp)
        const lastHistTs = chartData.length ? chartData[chartData.length - 1]._ts : new Date(0);
        forecastData.forEach(d => {
            if (d._ts > lastHistTs) {
                map.set(d.fullLabel, { ...d, qIn: null, qOut: null, waterLevel: null });
            }
        });

        // Merge rain: Use ACTUAL rain from history if available, else use FORECAST rain
        map.forEach((point, label) => {
            const rainFc = rainLabelMap.get(label);
            const actualRain = point.rain;
            
            // if we have actual rain (from history), prioritize it. 
            // if not, and it is a forecast point, use the rain forecast.
            map.set(label, { 
                ...point, 
                rainBest: actualRain !== undefined ? actualRain : (rainFc ? rainFc.bestMatch : null)
            });
        });

        // Sort chronologically
        const sorted = Array.from(map.values()).sort((a, b) => a._ts - b._ts);

        // ── Bridge: nối Q vào thực đo với đường dự báo P50 ──
        if (forecastData.length > 0) {
            let lastRealIdx = -1;
            for (let i = sorted.length - 1; i >= 0; i--) {
                if (sorted[i].qIn != null) { lastRealIdx = i; break; }
            }
            let firstForecastIdx = -1;
            for (let i = 0; i < sorted.length; i++) {
                if (sorted[i].p50 != null) { firstForecastIdx = i; break; }
            }
            if (lastRealIdx !== -1 && firstForecastIdx !== -1) {
                const bridgeQin = sorted[lastRealIdx].qIn;
                sorted[lastRealIdx] = {
                    ...sorted[lastRealIdx],
                    p50: bridgeQin,
                    p10: sorted[firstForecastIdx].p10 != null ? bridgeQin : null,
                    p90: sorted[firstForecastIdx].p90 != null ? bridgeQin : null,
                };
            }
        }

        return sorted;
    }, [chartData, forecastData, rainLabelMap]);

    // Label of the "now" divider
    const nowLabel = useMemo(() => {
        if (!chartData.length) return null;
        const last = chartData[chartData.length - 1];
        return last?.fullLabel;
    }, [chartData]);

    // Label of the last point — used to shade the forecast zone from "now" to the end
    const lastLabel = unifiedData.length ? unifiedData[unifiedData.length - 1].fullLabel : null;

    // Rows for the detailed forecast table — next 12 forecast hours of the selected model
    const forecastRows = useMemo(() =>
        unifiedData
            .filter(d => d.isForecast)
            .slice(0, 12)
            .map(d => ({
                ...d,
                hourLabel: d._ts.getHours().toString().padStart(2, '0') + ':00',
            })),
    [unifiedData]);


    return {
        reservoirs, selectedReservoir, setSelectedReservoir, latestHydro, selectedModel, setSelectedModel,
        forecastData, forecastError, lakeSpec, volumeInfo, powerInfo, recFromDB,
        reservoirAlerts, setReservoirAlerts, opLogs, setOpLogs, c, forecastPeak,
        rec, statusNarrative, timeToThreshold, minEnvFlow, unifiedData, nowLabel,
        lastLabel, forecastRows,
    };
}
