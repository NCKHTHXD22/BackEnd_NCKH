// Quy tắc vận hành phía web, tách từ OperationDashboard.jsx để trang quản trị và bảng hồ công khai dùng chung.

// ─── Heuristic: recommend discharge (per-lake thresholds) ─────────────────────
// Nhận lakeConst để dùng đúng MNC/MNDBT/MNGC/crest theo từng hồ
export function computeRecommendation({ htl, qvao, luuluongxa, forecastPeak, lakeConst, t }) {
    const MNC    = lakeConst?.MNC   ?? 0;
    const MNDBT  = lakeConst?.MNDBT ?? htl * 1.05;
    const MNGC   = lakeConst?.MNGC  ?? MNDBT * 1.01;

    const fill = MNC < MNDBT
        ? Math.max(0, Math.min(1, (htl - MNC) / (MNDBT - MNC)))
        : 0;

    const qPeak = forecastPeak || qvao;

    let level = "ok";
    let qRec  = luuluongxa;
    let reason = "";
    let detail = "";

    const tr = t || ((k) => k); // fallback if t not provided

    if (htl >= MNGC) {
        level  = "danger";
        qRec   = Math.max(qvao * 1.5, luuluongxa * 1.3, 1);
        reason = tr('operation.reason_danger');
        detail = tr('operation.detail_danger', { htl: htl.toFixed(2), mngc: MNGC, qRec: qRec.toFixed(0) });
    } else if (htl >= MNDBT) {
        level  = "warning";
        qRec   = Math.max(qvao * 1.2, luuluongxa * 1.1, 1);
        reason = tr('operation.reason_warning_mndbt');
        detail = tr('operation.detail_warning_mndbt', { htl: htl.toFixed(2), mndbt: MNDBT, qRec: qRec.toFixed(0), qPeak: qPeak.toFixed(0) });
    } else if (fill > 0.85) {
        level  = "warning";
        qRec   = qvao > luuluongxa ? qvao * 1.05 : luuluongxa;
        reason = tr('operation.reason_warning_85');
        detail = tr('operation.detail_warning_85', { fill: (fill * 100).toFixed(1), qRec: qRec.toFixed(0) });
    } else if (fill < 0.3 && qvao < 20) {
        level  = "ok";
        qRec   = Math.max(luuluongxa * 0.8, 0);
        reason = tr('operation.reason_low');
        detail = tr('operation.detail_low', { fill: (fill * 100).toFixed(1), htl: htl.toFixed(2), qRec: qRec.toFixed(0) });
    } else {
        level  = "ok";
        qRec   = luuluongxa;
        reason = tr('operation.reason_ok');
        detail = tr('operation.detail_ok', { fill: (fill * 100).toFixed(1), htl: htl.toFixed(2), qRec: qRec.toFixed(0), qPeak: qPeak.toFixed(0) });
    }

    return { level, qRec, reason, detail };
}

// ─── Reservoir status narrative ────────────────────────────────────────────────
export function buildStatusNarrative({ htl, qvao, luuluongxa, t }) {
    const tr = t || ((k) => k);
    const base = tr('operation.narrative_base', { htl: htl.toFixed(2), qvao: qvao.toFixed(1), luuluongxa: luuluongxa.toFixed(1) });
    const trend = qvao > luuluongxa
        ? tr('operation.narrative_filling')
        : qvao < luuluongxa
        ? tr('operation.narrative_discharging')
        : tr('operation.narrative_balanced');
    return `${base} ${trend}`;
}

// ─── Reservoir operational constants (per lake) ───────────────────────────────
// MNC=chết, MNDBT=dâng bình thường, MNGC=gia cường, crest=đỉnh đập
// ID khớp với InflowLake.Id_Lake (15 hồ)
// Dự phòng khi API lake-specs lỗi – chép từ src/script/lakeSpecsData.js (Phụ lục I QĐ 2138/QĐ-TTg)
const LAKE_CONSTANTS = {
    1:  { MNC:340, MNDBT:380, MNGC:382.2, crest:383.4, totalVol:343.55, deadVol:77.07, floodVol:84.83, turbines:2, capacity:210, maxTurbineFlow:78.4 }, // A Vương
    2:  { MNC:240, MNDBT:258, MNGC:260.33, crest:262, totalVol:312.38, deadVol:154.12, floodVol:64.09, turbines:2, capacity:148, maxTurbineFlow:128 }, // Đắk Mi 4
    3:  { MNC:205, MNDBT:222.5, MNGC:228.11, crest:229, totalVol:510.8, deadVol:276.81, floodVol:97.02, turbines:2, capacity:156, maxTurbineFlow:166 }, // Sông Bung 4
    4:  { MNC:140, MNDBT:175, MNGC:178.51, crest:180, totalVol:729.2, deadVol:208.1, floodVol:194.33, turbines:2, capacity:190, maxTurbineFlow:245 }, // Sông Tranh 2
    7:  { MNC:95.4, MNDBT:97.4, MNGC:99.95, crest:101, totalVol:10.6, deadVol:9.02, floodVol:null, turbines:2, capacity:49, maxTurbineFlow:166.4 }, // Sông Bung 4A
    8:  { MNC:58.5, MNDBT:60, MNGC:67.22, crest:68, totalVol:20.27, deadVol:17.82, floodVol:null, turbines:2, capacity:57, maxTurbineFlow:239.24 }, // Sông Bung 5
    9:  { MNC:565, MNDBT:605, MNGC:608.14, crest:609, totalVol:91.28, deadVol:19.39, floodVol:26.06, turbines:2, capacity:100, maxTurbineFlow:34.5 }, // Sông Bung 2
    11: { MNC:31.8, MNDBT:31.8, MNGC:49.98, crest:50, totalVol:3.29, deadVol:3.29, floodVol:null, turbines:2, capacity:29, maxTurbineFlow:239.8 }, // Sông Bung 6
    12: { MNC:70.5, MNDBT:71.5, MNGC:75.9, crest:76.5, totalVol:34.1, deadVol:30.75, floodVol:null, turbines:2, capacity:62, maxTurbineFlow:301.6 }, // Sông Tranh 3
    13: { MNC:445, MNDBT:450, MNGC:457.27, crest:458, totalVol:1.12, deadVol:0.38, floodVol:null, turbines:2, capacity:30, maxTurbineFlow:53.4 }, // Za Hung
    14: { MNC:353, MNDBT:359, MNGC:363.96, crest:364.5, totalVol:5, deadVol:2.696, floodVol:null, turbines:2, capacity:63, maxTurbineFlow:76 }, // Đắk Mi 3
    15: { MNC:187.4, MNDBT:206.94, MNGC:211.78, crest:212.3, totalVol:50.98, deadVol:0.63, floodVol:null, turbines:2, capacity:9, maxTurbineFlow:11.3 }, // Khe Diên
    16: { MNC:276, MNDBT:278, MNGC:281.97, crest:283.5, totalVol:1.2, deadVol:0.5, floodVol:null, turbines:3, capacity:60, maxTurbineFlow:25 }, // Sông Côn 2
    17: { MNC:45.5, MNDBT:46.5, MNGC:51.9, crest:52.5, totalVol:24.81, deadVol:21.49, floodVol:null, turbines:2, capacity:48, maxTurbineFlow:298 }, // Sông Tranh 4
    18: { MNC:624, MNDBT:630, MNGC:636.42, crest:637.5, totalVol:1.611, deadVol:0.919, floodVol:null, turbines:2, capacity:98, maxTurbineFlow:44.36 }, // Đắk Mi 2
    19: { MNC:66.2, MNDBT:67.2, MNGC:68.86, crest:70.5, totalVol:2.67, deadVol:2.15, floodVol:null, turbines:2, capacity:18, maxTurbineFlow:140 }, // Đắk Mi 4C
};
export function getLakeConst(id) { return LAKE_CONSTANTS[Number(id)] || null; }
