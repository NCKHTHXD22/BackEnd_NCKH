import React, { useState, useEffect, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { formatLakeName } from "../../utils/lakeName";
import useIsMobile from "../../hooks/useIsMobile";
import mapApi from "../../api/mapApi";
import { getAdminToken } from "../../services/auth";
import useOperation from "../../features/operation/useOperation";
import { getLakeConst } from "../../features/operation/rules";
import FullscreenChartWrapper from "../../components/Admin/AdminPage/FullscreenChartWrapper";
import {
    ComposedChart,
    Line,
    Bar,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
    ResponsiveContainer,
    ReferenceLine,
    ReferenceArea,
    Area,
} from "recharts";
import {
    Settings,
    Droplets,
    Droplet,
    Zap,
    Clock,
    LogOut,
    Map as MapIcon,
    TrendingUp,
    Database,
    AlertTriangle,
    CheckCircle,
    Info,
    ChevronDown,
    ChevronUp,
    Activity,
    Shield,
    ArrowRight,
    Trees,
} from "lucide-react";

// ─── Forecast models available in the Operation tab's chart/table ───────────
const FORECAST_MODELS = [
    { id: 'lstm', label: 'LSTM', color: '#2a78d6', icon: <Zap size={13} /> },
    { id: 'arimax', label: 'ARIMAX', color: '#4a3aa7', icon: <TrendingUp size={13} /> },
    { id: 'rf', label: 'Random Forest', color: '#eb6834', icon: <Trees size={13} /> },
    { id: 'xgboost', label: 'XGBoost', color: '#c026d3', icon: <Activity size={13} /> },
];

// ─── Khuyến nghị theo Quy trình liên hồ (trường regulation do backend tính – src/services/lienHo.js) ──
const REG_MODE_STYLE = {
    cut: 'bg-red-100 text-red-700', safety: 'bg-purple-100 text-purple-700', maintain: 'bg-amber-100 text-amber-700',
    lower: 'bg-blue-100 text-blue-700', lower_to_pre_flood: 'bg-blue-100 text-blue-700', store: 'bg-cyan-100 text-cyan-700',
    normal: 'bg-emerald-100 text-emerald-700',
};
const regNum = v => (v == null ? '—' : Array.isArray(v) ? (v[0] === v[1] ? `${v[0]}` : `${v[0]}–${v[1]}`) : `${v}`);
function RegulationPanel({ reg, t }) {
    if (!reg?.applicable) return null;
    const q = reg.q_out_required;
    return (
        <div className="mt-3 pt-3 border-t border-slate-200 text-sm">
            <div className="flex flex-wrap items-center gap-2 mb-1.5">
                <span className="font-bold text-slate-700">{t('operation.regTitle')}</span>
                <span className="text-[11px] text-slate-400">{reg.decision}</span>
                {reg.mode && (
                    <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${REG_MODE_STYLE[reg.mode] || 'bg-slate-100 text-slate-600'}`}>
                        {t(`operation.regMode.${reg.mode}`, reg.mode)}
                    </span>
                )}
                <span className="text-[11px] text-slate-500">
                    {reg.season === 'flood' ? `${t('operation.regFlood')} · ${reg.window}` : `${t('operation.regDry')} · ${t('operation.regPeriod')} ${reg.dry_period ?? '—'}`}
                </span>
            </div>
            <p className="text-slate-600 leading-relaxed">{reg.reason}</p>
            <dl className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 text-[12px] text-slate-500">
                {reg.table1 && <><dt>{t('operation.regTable1')}</dt><dd className="font-semibold text-slate-700">{regNum(reg.table1)} m</dd></>}
                {reg.table2 && <><dt>{t('operation.regTable2')}</dt><dd className="font-semibold text-slate-700">{regNum(reg.table2)} m</dd></>}
                {reg.flow_thresholds && <><dt>{t('operation.regFlow')}</dt><dd className="font-semibold text-slate-700">{reg.flow_thresholds.start} / {regNum(reg.flow_thresholds.maintain)} / &gt;{reg.flow_thresholds.cut} m³/s</dd></>}
                {reg.table3 && <><dt>{t('operation.regTable3')}</dt><dd className="font-semibold text-slate-700">{reg.table3.map(s => `${s.station} ${regNum(s.range)} m`).join(' · ')}</dd></>}
                {reg.level_range && <><dt>{t('operation.regAnnex3')}</dt><dd className="font-semibold text-slate-700">{regNum(reg.level_range)} m</dd></>}
                {q && <><dt>{t('operation.regQout')}</dt><dd className="font-semibold text-slate-700">{q.min != null ? `≥ ${q.min}` : regNum([q.from, q.to])} m³/s</dd></>}
                {reg.authority && <><dt>{t('operation.regAuthority')}</dt><dd className="font-semibold text-slate-700">{reg.authority}</dd></>}
            </dl>
            {reg.notes?.length > 0 && (
                <ul className="mt-2 list-disc pl-5 text-[12px] text-slate-500 space-y-0.5">
                    {reg.notes.map((n, i) => <li key={i}>{n}</li>)}
                </ul>
            )}
        </div>
    );
}

// ─── Animated Dam Cross-Section (SVG) ─────────────────────────────────────────
function DamCrossSection({ htl, qvao, luuluongxa, q_turbine, q_spillway, lakeId, maxTurbineFlow: maxTurbFlowProp, t: tProp }) {
    const { t: tHook } = useTranslation();
    const t = tProp || tHook;
    const c = getLakeConst(lakeId);
    if (!c) return (
        <div className="flex items-center justify-center h-full text-slate-400 text-xs text-center p-4">
            {t('operation.noSpecs')}
        </div>
    );
    const SVG_W = 380, SVG_H = 270;
    // Vertical mapping: MNC → y=235, crest → y=38
    const yRange = 235 - 38;
    const zRange = c.crest - c.MNC;
    const zToY = (z) => 235 - ((z - c.MNC) / zRange) * yRange;

    const waterY    = Math.min(235, Math.max(40, zToY(htl)));
    const mncY      = zToY(c.MNC);
    const mndbtY    = zToY(c.MNDBT);
    const mngcY     = zToY(c.MNGC);
    const fillPct   = Math.max(0, Math.min(100, ((htl - c.MNC) / (c.crest - c.MNC)) * 100));
    const isFlood   = htl >= c.MNGC;
    const isWarn    = htl >= c.MNDBT;
    const waterColor = isFlood ? "#ef4444" : isWarn ? "#f59e0b" : "#3b82f6";
    const waterAlpha = isFlood ? 0.75 : 0.6;

    // Dùng giá trị thực từ API; fallback nếu chưa có dữ liệu phân tách
    const qtran = q_spillway ?? luuluongxa;
    const qmay  = q_turbine  ?? 0;

    // Gate opening proportional to discharge flow
    const maxTurb  = maxTurbFlowProp ?? c?.maxTurbineFlow ?? luuluongxa;
    const gateOpen = luuluongxa > 0 ? Math.min(28, Math.max(6, (luuluongxa / Math.max(maxTurb * 0.5, luuluongxa, 1)) * 28)) : 0;

    // All y-coordinates: ground=245, crest=40, yRange=205
    // Upstream: x=0..214  |  Dam: trapezoid  |  Downstream: x=258..380
    const GROUND  = 245;
    const DAM_TL  = 214, DAM_TR = 234;   // crest top-left / top-right x
    const DAM_BL  = 198, DAM_BR = 265;   // base bottom-left / bottom-right x
    const DOWN_X  = 265;                 // start of downstream
    const UP_CLIP = 216;                 // upstream clip width
    const GAUGE_X = 362;                 // gauge x position

    const waterHeight = Math.max(0, GROUND - waterY);

    return (
        <svg viewBox={`0 0 ${SVG_W} ${SVG_H}`} width="100%" height="100%" style={{ overflow: 'hidden' }}>
            <defs>
                <linearGradient id="damGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#94a3b8" />
                    <stop offset="100%" stopColor="#64748b" />
                </linearGradient>
                <linearGradient id="waterGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={waterColor} stopOpacity={waterAlpha} />
                    <stop offset="100%" stopColor={waterColor} stopOpacity={0.2} />
                </linearGradient>
                <linearGradient id="downGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#7dd3fc" stopOpacity={0.7} />
                    <stop offset="100%" stopColor="#3b82f6" stopOpacity={0.3} />
                </linearGradient>
                <linearGradient id="skyGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#e0f2fe" stopOpacity={0.4}/>
                    <stop offset="100%" stopColor="#bfdbfe" stopOpacity={0.1}/>
                </linearGradient>
                <clipPath id="upstreamClip">
                    <rect x="0" y="0" width={UP_CLIP} height={SVG_H} />
                </clipPath>
            </defs>

            {/* ── Sky / background ── */}
            <rect x="0" y="0" width={SVG_W} height={GROUND} fill="url(#skyGrad)" />

            {/* ── Ground / River bed ── */}
            <rect x="0" y={GROUND} width={SVG_W} height={SVG_H - GROUND} fill="#c8c8c8" />
            {/* Ground texture */}
            {[5,25,45,65,85,105,125,145,165,185,205,225,245,265,285,305,325,345,365].map(x => (
                <line key={x} x1={x} y1={GROUND} x2={x+8} y2={SVG_H} stroke="#b0b0b0" strokeWidth="0.5" opacity="0.5" />
            ))}

            {/* ── Upstream water body ── */}
            <rect x="2" y={waterY} width={UP_CLIP - 4} height={waterHeight}
                fill="url(#waterGrad)" clipPath="url(#upstreamClip)" />

            {/* ── Animated wave on water surface ── */}
            <g clipPath="url(#upstreamClip)">
                <path d={`M-96,${waterY} Q-72,${waterY-6} -48,${waterY} Q-24,${waterY+6} 0,${waterY} Q24,${waterY-6} 48,${waterY} Q72,${waterY+6} 96,${waterY} Q120,${waterY-6} 144,${waterY} Q168,${waterY+6} 192,${waterY} Q216,${waterY-5} 240,${waterY} Q264,${waterY+5} 288,${waterY}`}
                    fill="none" stroke={waterColor} strokeWidth="2.5" opacity="0.85">
                    <animateTransform attributeName="transform" type="translate" from="96,0" to="0,0" dur="3s" repeatCount="indefinite" />
                </path>
                <path d={`M0,${waterY+2} Q30,${waterY-3} 60,${waterY+2} Q90,${waterY+7} 120,${waterY+2} Q150,${waterY-3} 180,${waterY+2} Q210,${waterY+7} 240,${waterY+2}`}
                    fill="none" stroke={waterColor} strokeWidth="1.2" opacity="0.4">
                    <animateTransform attributeName="transform" type="translate" from="-60,0" to="60,0" dur="5s" repeatCount="indefinite" />
                </path>
            </g>

            {/* ── Dam body (trapezoid) ── */}
            <polygon points={`${DAM_TL},40 ${DAM_TR},40 ${DAM_BR},${GROUND} ${DAM_BL},${GROUND}`} fill="url(#damGrad)" />
            {/* Concrete horizontal texture lines */}
            {[70,100,130,160,190,220].map(y => {
                const frac = (y - 40) / (GROUND - 40);
                const lx = DAM_TL + frac * (DAM_BL - DAM_TL);
                const rx = DAM_TR + frac * (DAM_BR - DAM_TR);
                return <line key={y} x1={lx} y1={y} x2={rx} y2={y}
                    stroke="#475569" strokeWidth="0.6" opacity="0.35" />;
            })}
            {/* Dam crest top line */}
            <line x1={DAM_TL} y1="40" x2={DAM_TR} y2="40" stroke="#94a3b8" strokeWidth="2" />
            <rect x="150" y="28" width="66" height="13" rx="3" fill="#f1f5f9" opacity="0.85" />
            <text x="183" y="38" fontSize="8.5" fill="#475569" textAnchor="middle" fontWeight="bold">{t('operation.damCrest', { elev: c.crest })}</text>

            {/* ── Spillway gate (cửa xả tràn) — hiển thị khi có xả ── */}
            {luuluongxa > 0 && (() => {
                // Vị trí cửa xả: trên mặt đập phía hạ lưu, gần đỉnh
                const gateH = Math.min(22, Math.max(8, gateOpen));
                const gateY = 50;   // y-start của cửa (gần đỉnh đập)
                const gateX = DAM_TR - 3; // bên mặt hạ lưu đập
                return (
                    <g>
                        {/* Khung cửa van */}
                        <rect x={gateX} y={gateY} width="9" height={gateH + 4}
                            fill="#94a3b8" opacity="0.9" rx="1" />
                        {/* Cửa van (màu đỏ = đang mở) */}
                        <rect x={gateX + 1} y={gateY + 2} width="7" height={gateH}
                            fill="#ef4444" opacity="0.92" rx="1" />
                        {/* Highlight cửa */}
                        <rect x={gateX + 2} y={gateY + 3} width="2" height={gateH - 2}
                            fill="white" opacity="0.3" rx="0.5" />
                    </g>
                );
            })()}

            {/* ── Đường nước cong chảy qua tràn — luôn hiển thị khi luuluongxa > 0 ── */}
            {luuluongxa > 0 && (() => {
                // Điểm bắt đầu: đỉnh đập phía hạ lưu (DAM_TR, 40)
                // Đường cong: từ mặt đập → xuống hạ lưu theo đường cong tự nhiên
                const sx = DAM_TR;
                const sy = 42;
                const ex = DAM_BR + 22;
                const ey = GROUND - 18;
                // Control points tạo đường cong mượt mà
                const cx1 = DAM_TR + 6;
                const cy1 = 85;
                const cx2 = DAM_TR + 20;
                const cy2 = 165;
                const w1 = Math.min(6, 2.5 + luuluongxa / 40);
                const w2 = Math.min(4, 1.5 + luuluongxa / 60);
                return (
                    <g>
                        {/* Đường nước chính */}
                        <path d={`M${sx},${sy} C${cx1},${cy1} ${cx2},${cy2} ${ex},${ey}`}
                            fill="none" stroke="#7dd3fc" strokeWidth={w1} opacity="0.9" strokeLinecap="round">
                            <animate attributeName="stroke-dasharray"
                                values={`0 300;${w1*20} ${w1*8};0 300`}
                                dur="1s" repeatCount="indefinite" />
                        </path>
                        {/* Đường nước phụ (offset nhỏ để tạo chiều rộng) */}
                        <path d={`M${sx+3},${sy+2} C${cx1+4},${cy1+8} ${cx2+5},${cy2+5} ${ex+6},${ey+2}`}
                            fill="none" stroke="#38bdf8" strokeWidth={w2} opacity="0.6" strokeLinecap="round">
                            <animate attributeName="stroke-dasharray"
                                values={`0 300;${w2*18} ${w2*6};0 300`}
                                dur="1.3s" repeatCount="indefinite" />
                        </path>
                        {/* Label Vận xả tràn */}
                        <rect x={DAM_TR + 12} y={90} width="72" height="18" rx="4" fill="#0284c7" opacity="0.92" />
                        <text x={DAM_TR + 48} y={103} fontSize="7.5" fill="white" textAnchor="middle" fontWeight="bold">
                            {t('operation.spillway', { flow: qtran.toFixed(0) })}
                        </text>
                    </g>
                );
            })()}

            {/* ── Downstream water (tail water) ── */}
            <rect x={DOWN_X} y={GROUND - 22} width={SVG_W - DOWN_X} height="22" fill="url(#downGrad)" rx="0" />
            <path d={`M${DOWN_X},${GROUND-20} Q${DOWN_X+18},${GROUND-25} ${DOWN_X+36},${GROUND-20} Q${DOWN_X+54},${GROUND-15} ${DOWN_X+72},${GROUND-20} Q${DOWN_X+90},${GROUND-25} ${DOWN_X+108},${GROUND-20}`}
                fill="none" stroke="#7dd3fc" strokeWidth="1.5" opacity="0.6">
                <animateTransform attributeName="transform" type="translate" from="0,0" to="-36,0" dur="2s" repeatCount="indefinite" />
            </path>

            {/* ── Turbine symbol ── */}
            <circle cx={DOWN_X + 20} cy={GROUND - 11} r="10" fill="#1e3a8a" opacity="0.9" />
            <text x={DOWN_X + 20} y={GROUND - 7} fontSize="11" fill="white" textAnchor="middle" fontWeight="bold">⚙</text>

            {/* ── Q chạy máy label ── */}
            {qmay > 0 && (
                <g>
                    <rect x={DOWN_X + 34} y={GROUND - 42} width="82" height="17" rx="4" fill="#1e3a8a" opacity="0.9" />
                    <text x={DOWN_X + 75} y={GROUND - 30} fontSize="8" fill="white" textAnchor="middle" fontWeight="bold">
                        {t('operation.turbine', { flow: qmay.toFixed(0) })}
                    </text>
                </g>
            )}

            {/* ── Inflow arrow ── */}
            {qvao > 0 && (
                <g>
                    <defs>
                        <marker id="arrowQ" markerWidth="7" markerHeight="7" refX="3.5" refY="3.5" orient="auto">
                            <path d="M0,0 L7,3.5 L0,7 Z" fill="#f59e0b" />
                        </marker>
                    </defs>
                    <path d="M6,170 L46,170" stroke="#f59e0b" strokeWidth="3" markerEnd="url(#arrowQ)">
                        <animate attributeName="stroke-dasharray" values="0 60;60 0" dur="1.2s" repeatCount="indefinite" />
                    </path>
                    <rect x="2" y="154" width="58" height="15" rx="3" fill="#f59e0b" opacity="0.9" />
                    <text x="31" y="165" fontSize="8" fill="white" textAnchor="middle" fontWeight="bold">
                        {t('operation.inflow', { flow: qvao.toFixed(0) })}
                    </text>
                </g>
            )}

            {/* ── Level reference lines ── */}
            {/* MNC */}
            {mncY > 40 && mncY < GROUND - 5 && <g>
                <line x1="2" y1={mncY} x2={UP_CLIP - 4} y2={mncY} stroke="#64748b" strokeWidth="1" strokeDasharray="4 3" opacity="0.6" />
                <rect x="2" y={mncY - 9} width="34" height="10" rx="2" fill="#64748b" opacity="0.8" />
                <text x="19" y={mncY - 1} fontSize="7" fill="white" textAnchor="middle" fontWeight="bold">MNC</text>
            </g>}
            {/* MNDBT */}
            {mndbtY > 40 && mndbtY < GROUND - 5 && <g>
                <line x1="2" y1={mndbtY} x2={UP_CLIP - 4} y2={mndbtY} stroke="#f59e0b" strokeWidth="1.3" strokeDasharray="5 3" />
                <rect x="2" y={mndbtY - 9} width="42" height="10" rx="2" fill="#f59e0b" opacity="0.9" />
                <text x="23" y={mndbtY - 1} fontSize="7" fill="white" textAnchor="middle" fontWeight="bold">MNDBT</text>
            </g>}
            {/* MNGC */}
            {mngcY > 40 && mngcY < GROUND - 5 && <g>
                <line x1="2" y1={mngcY} x2={UP_CLIP - 4} y2={mngcY} stroke="#ef4444" strokeWidth="1.3" strokeDasharray="5 3" />
                <rect x="2" y={mngcY - 9} width="38" height="10" rx="2" fill="#ef4444" opacity="0.9" />
                <text x="21" y={mngcY - 1} fontSize="7" fill="white" textAnchor="middle" fontWeight="bold">MNGC</text>
            </g>}

            {/* ── Current HTL line ── */}
            <line x1="2" y1={waterY} x2={UP_CLIP - 4} y2={waterY} stroke={waterColor} strokeWidth="2.5" opacity="0.95">
                <animate attributeName="opacity" values="0.95;0.45;0.95" dur="2s" repeatCount="indefinite" />
            </line>
            <rect x="120" y={waterY - 12} width="60" height="13" rx="3" fill={waterColor} opacity="0.95" />
            <text x="150" y={waterY - 2} fontSize="8" fill="white" textAnchor="middle" fontWeight="bold">
                Z = {htl.toFixed(2)} m
            </text>

            {/* ── Vertical gauge (right edge) ── */}
            <g transform={`translate(${GAUGE_X}, 40)`}>
                {/* Track background */}
                <rect x="0" y="0" width="10" height={GROUND - 40} rx="4"
                    fill="#f1f5f9" stroke="#e2e8f0" strokeWidth="1" />
                {/* Water fill in gauge */}
                <rect x="0" y={waterY - 40} width="10" height={GROUND - waterY} rx="3" fill={waterColor} opacity="0.7">
                    <animate attributeName="height"
                        values={`${GROUND - waterY};${GROUND - waterY + 4};${GROUND - waterY}`}
                        dur="2.5s" repeatCount="indefinite" />
                    <animate attributeName="y"
                        values={`${waterY - 40};${waterY - 44};${waterY - 40}`}
                        dur="2.5s" repeatCount="indefinite" />
                </rect>
                {/* Tick marks for MNC/MNDBT/MNGC */}
                {[c.MNC, c.MNDBT, c.MNGC, c.crest].map((z, i) => {
                    const ty = zToY(z) - 40;
                    const cols = ['#64748b','#f59e0b','#ef4444','#475569'];
                    return <g key={z}>
                        <line x1="-5" y1={ty} x2="0" y2={ty} stroke={cols[i]} strokeWidth="1.5" />
                        <text x="-7" y={ty + 3} fontSize="6.5" fill={cols[i]} textAnchor="end" fontWeight="bold">{z}</text>
                    </g>;
                })}
                {/* Current level pointer */}
                <polygon points={`12,${waterY-40} 18,${waterY-37} 18,${waterY-43}`} fill={waterColor} />
            </g>

            {/* Fill % label */}
            <text x={SVG_W - 4} y={SVG_H - 3} fontSize="8.5" fill="#64748b" textAnchor="end" fontWeight="bold">
                {t('operation.fillPct', { pct: fillPct.toFixed(1) })}
            </text>
        </svg>
    );
}

// ─── Isolated clock: updates every second WITHOUT re-rendering the parent ──────
function LiveClock() {
    const [now, setNow] = useState(new Date());
    useEffect(() => {
        const t = setInterval(() => setNow(new Date()), 1000);
        return () => clearInterval(t);
    }, []);
    return <span className="text-blue-800 font-mono font-black ml-2">{now.toLocaleString('vi-VN')}</span>;
}

// ─── Main Component ────────────────────────────────────────────────────────────
export default function OperationDashboard({ lakeId }) {
    const { t, i18n } = useTranslation();
    const isMobile = useIsMobile();
    const {
        reservoirs, selectedReservoir, setSelectedReservoir, latestHydro, selectedModel, setSelectedModel,
        forecastData, forecastError, lakeSpec, recFromDB,
        reservoirAlerts, setReservoirAlerts, opLogs, setOpLogs, c, forecastPeak,
        rec, statusNarrative, unifiedData, nowLabel,
        lastLabel, forecastRows,
    } = useOperation(lakeId);
    const [showExplain, setShowExplain] = useState(true);
    const [showRec, setShowRec]       = useState(true);
    const [showOpLog, setShowOpLog]             = useState(false);
    const [alertChecking, setAlertChecking]     = useState(false);
    const selectedModelInfo = FORECAST_MODELS.find(m => m.id === selectedModel) || FORECAST_MODELS[0];

    // ─── Chart legend (rendered outside the SVG so it never overlaps the plot) ──
    const chartLegend = useMemo(() => ([
        { key: 'rainBest', name: t('operation.legend_rain'), color: '#0ea5e9', swatch: 'bar' },
        { key: 'band', name: t('operation.legend_band'), color: '#8b5cf6', swatch: 'area' },
        { key: 'waterLevel', name: t('operation.legend_wl'), color: '#3b82f6', swatch: 'line' },
        { key: 'qIn', name: t('operation.legend_qin'), color: '#f59e0b', swatch: 'dot' },
        { key: 'qOut', name: t('operation.legend_qout'), color: '#ef4444', swatch: 'dash' },
        { key: 'p50', name: t('operation.legend_p50'), color: '#8b5cf6', swatch: 'dash' },
        { key: 'p90', name: t('operation.legend_p90'), color: '#dc2626', swatch: 'dashThin' },
        { key: 'p10', name: t('operation.legend_p10'), color: '#6366f1', swatch: 'dashThin' },
    ]), [i18n.language]);

    // ─── Colour helpers ────────────────────────────────────────────────────────
    const recColor = rec.level === "danger" ? "#ef4444" : rec.level === "warning" ? "#f59e0b" : "#10b981";
    const recBg    = rec.level === "danger" ? "bg-red-50 border-red-200" : rec.level === "warning" ? "bg-amber-50 border-amber-200" : "bg-emerald-50 border-emerald-200";
    const recIcon  = rec.level === "danger"
        ? <AlertTriangle size={20} className="text-red-500" />
        : rec.level === "warning"
        ? <AlertTriangle size={20} className="text-amber-500" />
        : <CheckCircle size={20} className="text-emerald-500" />;

    return (
        <div className="flex flex-col bg-white text-slate-600 font-sans mt-8 rounded-xl border border-slate-200 shadow-xl overflow-hidden">

            {/* ── Header ── */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 p-4 sm:p-5 bg-slate-50 border-b border-slate-200">
                <div className="text-lg sm:text-xl font-bold flex items-center text-blue-900">
                    <Droplets className="text-blue-600 mr-2" size={24} /> {t('lakeModal.tabs.operation')}
                </div>
                <div className="flex items-center gap-4">
                    <div className="flex flex-col items-start sm:items-end w-full sm:w-auto">
                        <span className="text-[10px] text-slate-400 uppercase font-bold tracking-wider">{t('operation.viewingReservoir')}</span>
                        <div className="flex items-center gap-2 w-full sm:w-auto">
                            <MapIcon size={16} className="text-blue-500" />
                            {!lakeId ? (
                                <select
                                    className="w-full sm:w-auto min-w-0 bg-white text-sm font-bold text-slate-700 outline-none border border-slate-300 px-4 py-2 rounded-lg cursor-pointer hover:border-blue-400 transition-colors shadow-sm"
                                    value={selectedReservoir}
                                    onChange={e => setSelectedReservoir(e.target.value)}
                                >
                                    <option value="" disabled>{t('operation.selectReservoir')}</option>
                                    {reservoirs.map(res => (
                                        <option key={res.Id_Lake} value={res.Id_Lake}>
                                            {t('operation.hydroPower', { name: formatLakeName(res.name, i18n.language) })}
                                        </option>
                                    ))}
                                </select>
                            ) : (
                                <span className="bg-blue-50 text-blue-700 text-sm font-bold px-4 py-2 rounded-lg border border-blue-100 italic">
                                    {t('operation.lakeCode')} {lakeId}
                                </span>
                            )}
                        </div>
                    </div>
                </div>
            </div>

            {/* ── Cảnh báo thiếu thông số kỹ thuật ── */}
            {!c && (lakeId || selectedReservoir) && (
                <div className="mx-5 mt-4 bg-yellow-50 border border-yellow-300 border-l-4 border-l-yellow-500 rounded-xl px-4 py-3 flex items-center gap-3">
                    <span className="text-xl">⚠️</span>
                    <div>
                        <p className="text-sm font-bold text-yellow-800">{t('operation.noSpecs')}</p>
                        <p className="text-xs text-yellow-700">{t('operation.noSpecsDetail')}</p>
                    </div>
                </div>
            )}

            {/* ── Alert Banner (Phase 4) — chỉ hiện alert của hồ đang chọn ── */}
            {reservoirAlerts.filter(a => a.alert_level !== 'normal' && String(a.lake_id) === String(lakeId || selectedReservoir)).length > 0 && (
                <div className="mx-5 mt-4 rounded-xl overflow-hidden border shadow-lg">
                    {reservoirAlerts.filter(a => a.alert_level !== 'normal' && String(a.lake_id) === String(lakeId || selectedReservoir)).map(alert => {
                        const cfg = {
                            danger:  { bg: 'bg-red-50',    border: 'border-red-300',   icon: '🔴', text: 'text-red-800',   badge: 'bg-red-600',   label: t('operation.alertEmergency') },
                            warning: { bg: 'bg-amber-50',  border: 'border-amber-300', icon: '🟡', text: 'text-amber-800', badge: 'bg-amber-500', label: t('operation.alertWarning') },
                            watch:   { bg: 'bg-blue-50',   border: 'border-blue-200',  icon: '🔵', text: 'text-blue-800',  badge: 'bg-blue-500',  label: t('operation.alertWatch') },
                        }[alert.alert_level] || {};
                        return (
                            <div key={alert.lake_id} className={`${cfg.bg} ${cfg.border} border-l-4 px-4 py-3 flex items-start gap-3`}>
                                <span className="text-xl mt-0.5">{cfg.icon}</span>
                                <div className="flex-1 min-w-0">
                                    <div className="flex items-center gap-2 mb-1">
                                        <span className={`text-[10px] font-black px-2 py-0.5 rounded-full text-white ${cfg.badge}`}>{cfg.label}</span>
                                        <span className={`text-xs font-black ${cfg.text}`}>{formatLakeName(alert.lake_name, i18n.language)}</span>
                                        <span className="text-[10px] text-slate-500 ml-auto">
                                            {alert.checked_at ? new Date(alert.checked_at).toLocaleTimeString('vi-VN') : ''}
                                        </span>
                                    </div>
                                    <p className={`text-xs font-bold ${cfg.text}`}>{alert.reason}</p>
                                    <div className="flex flex-wrap gap-3 mt-1 text-[10px] text-slate-600">
                                        <span>{t('operation.alertHtl')} <b>{alert.htl_current?.toFixed(2)}m</b></span>
                                        <span>{t('operation.alertZmax')} <b className={alert.alert_level==='danger'?'text-red-600':'text-amber-600'}>{alert.htl_forecast_max?.toFixed(2)}m</b></span>
                                        <span>{t('operation.alertPeakAfter')} <b>{alert.hour_to_max}h</b></span>
                                        <span>{t('operation.alertQrec')} <b>{alert.q_recommended?.toFixed(0)} m³/s</b></span>
                                    </div>
                                    {alert.actions?.length > 0 && (
                                        <ul className="mt-1.5 space-y-0.5">
                                            {alert.actions.map((a, i) => (
                                                <li key={i} className={`text-[10px] font-semibold ${cfg.text} flex items-center gap-1`}>
                                                    <span>›</span> {a}
                                                </li>
                                            ))}
                                        </ul>
                                    )}
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}

            {/* ── Dashboard Content ── */}
            <div className="p-6 flex flex-col gap-6">
                
                {/* ── Row 1: Dam Section & Stats Cards ── */}
                <div className="grid grid-cols-1 lg:grid-cols-4 gap-4">
                    
                    {/* Dam Cross Section */}
                    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden flex flex-col min-h-[320px]">
                        <div className="px-4 py-3 bg-slate-900 text-white flex items-center justify-between">
                            <div className="flex items-center gap-2">
                                <Activity size={16} className="text-blue-400" />
                                <span className="text-[10px] font-black uppercase tracking-widest">{t('operation.damSection')}</span>
                            </div>
                            <span className="text-[9px] font-black px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">ONLINE</span>
                        </div>
                        <div className="p-4 bg-gradient-to-b from-slate-50 to-white flex-1 relative">
                            <div className="h-[200px] w-full">
                                <DamCrossSection
                                    htl={latestHydro.htl}
                                    qvao={latestHydro.qvao}
                                    luuluongxa={latestHydro.luuluongxa}
                                    q_turbine={latestHydro.q_turbine}
                                    q_spillway={latestHydro.q_spillway}
                                    lakeId={lakeId || selectedReservoir}
                                    maxTurbineFlow={c?.maxTurbineFlow}
                                />
                            </div>
                            <div className="mt-2 grid grid-cols-2 gap-2">
                                <div className="text-center p-1.5 rounded-lg bg-blue-50 border border-blue-100">
                                    <p className="text-[8px] font-black text-blue-400 uppercase">{t('operation.waterLevelMini')}</p>
                                    <p className="text-sm font-black text-blue-700">{latestHydro.htl.toFixed(2)}m</p>
                                </div>
                                <div className="text-center p-1.5 rounded-lg bg-amber-50 border border-amber-100">
                                    <p className="text-[8px] font-black text-amber-400 uppercase">{t('operation.capacityMini')}</p>
                                    <p className="text-sm font-black text-amber-700">{c ? (((latestHydro.htl-c.MNC)/(c.MNDBT-c.MNC))*100).toFixed(1) : 0}%</p>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Card 1: Ngưỡng vận hành */}
                    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 flex flex-col gap-4">
                        <div className="flex items-center gap-3 border-b border-slate-100 pb-3">
                            <div className="p-2 bg-amber-100 rounded-lg text-amber-600"><AlertTriangle size={18} /></div>
                            <span className="font-black text-xs uppercase tracking-wider text-slate-700">{t('operation.operatingThreshold')}</span>
                        </div>
                        <div className="flex-1 flex flex-col justify-around">
                            <div className="flex justify-between items-center group cursor-help" title={t('operation.deadLevelTitle')}>
                                <span className="text-xs font-bold text-slate-500 flex items-center gap-2">
                                    <div className="w-1.5 h-1.5 rounded-full bg-slate-400" /> {t('operation.mnc')}
                                </span>
                                <span className="font-black text-slate-700">{c?.MNC?.toFixed(2) || '—'} m</span>
                            </div>
                            <div className="flex justify-between items-center group cursor-help" title={t('operation.normalPoolTitle')}>
                                <span className="text-xs font-bold text-amber-600 flex items-center gap-2">
                                    <div className="w-1.5 h-1.5 rounded-full bg-amber-500" /> {t('operation.mndbt')}
                                </span>
                                <span className="font-black text-amber-600">{c?.MNDBT?.toFixed(2) || '—'} m</span>
                            </div>
                            <div className="flex justify-between items-center group cursor-help" title={t('operation.reinforcedLevelTitle')}>
                                <span className="text-xs font-bold text-red-600 flex items-center gap-2">
                                    <div className="w-1.5 h-1.5 rounded-full bg-red-500" /> {t('operation.mngc')}
                                </span>
                                <span className="font-black text-red-600">{c?.MNGC?.toFixed(2) || '—'} m</span>
                            </div>
                        </div>
                        <div className="bg-slate-50 rounded-xl p-3 border border-slate-100">
                            <div className="flex justify-between text-[10px] font-black text-slate-400 uppercase mb-1">
                                <span>{t('operation.reservoirStatus')}</span>
                                <span className={latestHydro.htl >= (c?.MNDBT||0) ? 'text-red-600' : 'text-blue-600'}>
                                    {latestHydro.htl >= (c?.MNGC||0) ? t('operation.statusDanger') : latestHydro.htl >= (c?.MNDBT||0) ? t('operation.statusNearFull') : t('operation.statusSafe')}
                                </span>
                            </div>
                            <div className="h-1.5 bg-slate-200 rounded-full overflow-hidden">
                                <div className={`h-full transition-all duration-1000 ${latestHydro.htl >= (c?.MNDBT||0) ? 'bg-red-500' : 'bg-blue-500'}`}
                                     style={{ width: `${Math.max(5, Math.min(100, ((latestHydro.htl-(c?.MNC||0))/((c?.MNGC||c?.MNDBT||1)-(c?.MNC||0)))*100))}%` }} />
                            </div>
                        </div>
                    </div>

                    {/* Card 2: Thông số thiết kế */}
                    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 flex flex-col gap-4">
                        <div className="flex items-center gap-3 border-b border-slate-100 pb-3">
                            <div className="p-2 bg-blue-100 rounded-lg text-blue-600"><Settings size={18} /></div>
                            <span className="font-black text-xs uppercase tracking-wider text-slate-700">{t('operation.designSpecs')}</span>
                        </div>
                        <div className="grid grid-cols-2 gap-y-4">
                            <div>
                                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-tighter">{t('operation.totalVolume')}</p>
                                <p className="text-sm font-black text-slate-700">{c?.totalVol || '—'} <span className="text-[10px] font-bold">Mm³</span></p>
                            </div>
                            <div>
                                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-tighter">{t('operation.installedCapacity')}</p>
                                <p className="text-sm font-black text-slate-700">{c?.capacity || '—'} <span className="text-[10px] font-bold">MW</span></p>
                            </div>
                            <div>
                                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-tighter">{t('operation.turbineCount')}</p>
                                <p className="text-sm font-black text-slate-700">{c?.turbines || '—'} <span className="text-[10px] font-bold">{t('operation.unit')}</span></p>
                            </div>
                            <div>
                                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-tighter">{t('operation.maxDischarge')}</p>
                                <p className="text-sm font-black text-red-600">{c?.maxTurbineFlow || '—'} <span className="text-[10px] font-bold">m³/s</span></p>
                            </div>
                        </div>
                    </div>

                    {/* Card 3: Vận hành phát điện */}
                    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 flex flex-col gap-4">
                        <div className="flex items-center gap-3 border-b border-slate-100 pb-3">
                            <div className="p-2 bg-emerald-100 rounded-lg text-emerald-600"><Zap size={18} /></div>
                            <span className="font-black text-xs uppercase tracking-wider text-slate-700">{t('operation.powerOperation')}</span>
                        </div>
                        <div className="flex-1 flex flex-col justify-center gap-4">
                            <div className="flex items-center justify-between">
                                <div className="flex items-center gap-2">
                                    <div className={`p-1.5 rounded-full ${latestHydro.luuluongxa > 0 ? 'bg-emerald-500 animate-spin' : 'bg-slate-200'}`}>
                                        <Zap size={12} className="text-white" />
                                    </div>
                                    <span className="text-xs font-bold text-slate-600">{t('operation.powerFlow')}</span>
                                </div>
                                <span className="font-black text-emerald-600 text-base">{latestHydro.luuluongxa.toFixed(1)} <span className="text-[10px]">m³/s</span></span>
                            </div>
                            <div className="flex items-center justify-between">
                                <div className="flex items-center gap-2">
                                    <div className="p-1.5 rounded-full bg-blue-600">
                                        <TrendingUp size={12} className="text-white" />
                                    </div>
                                    <span className="text-xs font-bold text-slate-600">{t('operation.currentPower')}</span>
                                </div>
                                <span className="font-black text-blue-700 text-base">
                                    {c ? (latestHydro.luuluongxa * 0.85 * 9.81 * (latestHydro.htl - (c.MNC+5)) / 1000).toFixed(1) : '—'} 
                                    <span className="text-[10px]"> MW</span>
                                </span>
                            </div>
                        </div>
                        <div className="mt-auto pt-2">
                            <div className="flex justify-between text-[9px] font-black text-slate-400 uppercase mb-1">
                                <span>{t('operation.turbineEff')}</span>
                                <span className="text-emerald-600">85%</span>
                            </div>
                            <div className="h-1 bg-slate-100 rounded-full">
                                <div className="h-full bg-emerald-500 rounded-full" style={{ width: '85%' }} />
                            </div>
                        </div>
                    </div>
                </div>

                {/* ── Row 2: Forecast-focused chart + detailed forecast table ── */}
                <div className="flex flex-col gap-3">
                    {/* Header: title, model picker, live status */}
                    <div className="w-full bg-white rounded-2xl border border-slate-200 shadow-sm flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3 p-4">
                        <div className="flex items-center gap-3 text-[10px] text-slate-500 font-black uppercase tracking-widest shrink-0">
                            <Activity size={14} className="text-blue-500 shrink-0" />
                            <span>{t('operation.chartHeader')}</span>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-[9px] font-black text-slate-400 uppercase tracking-wider mr-1">{t('operation.modelSelectorLabel')}</span>
                            {FORECAST_MODELS.map(m => (
                                <button
                                    key={m.id}
                                    onClick={() => setSelectedModel(m.id)}
                                    className={`px-2.5 py-1.5 text-[10px] rounded-lg font-black flex items-center gap-1.5 transition-all border ${selectedModel === m.id
                                        ? 'text-white shadow-sm border-transparent'
                                        : 'border-slate-200 bg-white text-slate-500 hover:bg-slate-50'
                                        }`}
                                    style={selectedModel === m.id ? { backgroundColor: m.color } : {}}
                                >
                                    {m.icon} {m.label}
                                </button>
                            ))}
                        </div>

                        <div className="flex flex-wrap items-center gap-2 sm:gap-4">
                            <div className="flex items-center gap-2 text-[10px] font-bold text-slate-500">
                                <Clock size={14} className="text-slate-400" />
                                <span>{t('operation.updatedAt')} <LiveClock /></span>
                            </div>
                            {forecastData.length > 0 && (
                                <span className="text-[9px] px-2 py-0.5 rounded font-black text-white" style={{ backgroundColor: selectedModelInfo.color }}>
                                    {t('operation.forecastActive', { model: selectedModelInfo.label })}
                                </span>
                            )}
                        </div>
                    </div>

                    {forecastError === selectedModel && (
                        <div className="w-full bg-red-50 border border-red-200 text-red-700 rounded-xl px-4 py-2.5 text-[12px] font-bold flex items-center gap-2">
                            <AlertTriangle size={14} className="shrink-0" />
                            {t('operation.forecastUnavailable', { model: selectedModelInfo.label })}
                        </div>
                    )}

                    <div className="grid grid-cols-1 lg:grid-cols-4 gap-3">
                        {/* Chart card */}
                        <div className="lg:col-span-3 w-full bg-white rounded-2xl border border-slate-200 shadow-sm flex flex-col overflow-hidden">
                            {/* Custom legend — rendered as normal DOM so it wraps cleanly and never overlaps the plot/reference-line label */}
                            {unifiedData.length > 0 && (
                                <div className="flex flex-wrap justify-center gap-x-3 gap-y-1.5 px-4 pt-3 pb-1 border-b border-slate-50">
                                    {chartLegend.map(item => (
                                        <div key={item.key} className="flex items-center gap-1.5 text-[9px] sm:text-[10px] font-bold text-slate-600">
                                            {item.swatch === 'bar' && <span className="w-2.5 h-2.5 rounded-sm shrink-0" style={{ backgroundColor: item.color, opacity: 0.7 }} />}
                                            {item.swatch === 'area' && <span className="w-3 h-2 rounded-sm shrink-0" style={{ backgroundColor: item.color, opacity: 0.25, border: `1px solid ${item.color}` }} />}
                                            {item.swatch === 'line' && <span className="w-3.5 h-0 border-t-[3px] rounded-full shrink-0" style={{ borderColor: item.color }} />}
                                            {item.swatch === 'dot' && <span className="w-3.5 h-0 border-t-2 rounded-full shrink-0" style={{ borderColor: item.color }} />}
                                            {item.swatch === 'dash' && <span className="w-3.5 h-0 border-t-2 border-dashed shrink-0" style={{ borderColor: item.color }} />}
                                            {item.swatch === 'dashThin' && <span className="w-3.5 h-0 border-t border-dashed shrink-0" style={{ borderColor: item.color }} />}
                                            <span>{item.name}</span>
                                        </div>
                                    ))}
                                </div>
                            )}

                            <FullscreenChartWrapper className="w-full p-4 h-[480px]" label="Toàn màn hình biểu đồ">
                                {unifiedData.length === 0 ? (
                                    <div className="flex items-center justify-center h-full text-slate-400 text-xs italic">
                                        {t('operation.processingChart')}
                                    </div>
                                ) : (
                                    <ResponsiveContainer width="100%" height="100%">
                                        <ComposedChart data={unifiedData} margin={{ top: 16, right: isMobile ? 8 : 40, left: isMobile ? 0 : 10, bottom: isMobile ? 60 : 50 }} barCategoryGap="10%">
                                            <defs>
                                                <linearGradient id="forecastBand" x1="0" y1="0" x2="0" y2="1">
                                                    <stop offset="5%"  stopColor="#8b5cf6" stopOpacity={0.3} />
                                                    <stop offset="95%" stopColor="#8b5cf6" stopOpacity={0.05} />
                                                </linearGradient>
                                                <linearGradient id="rainBarGrad" x1="0" y1="0" x2="0" y2="1">
                                                    <stop offset="0%"  stopColor="#0ea5e9" stopOpacity={0.8} />
                                                    <stop offset="100%" stopColor="#0ea5e9" stopOpacity={0.2} />
                                                </linearGradient>
                                            </defs>
                                            <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                                            {/* Shade the forecast horizon so the chart reads as forecast-first */}
                                            {nowLabel && lastLabel && (
                                                <ReferenceArea yAxisId="left" x1={nowLabel} x2={lastLabel} fill="#8b5cf6" fillOpacity={0.045} />
                                            )}
                                            <XAxis
                                                dataKey="fullLabel"
                                                stroke="#94a3b8"
                                                fontSize={isMobile ? 8 : 9}
                                                fontWeight="700"
                                                axisLine={false}
                                                tickLine={false}
                                                interval={isMobile ? Math.max(1, Math.ceil(unifiedData.length / 6)) : Math.max(1, Math.floor(unifiedData.length / 12))}
                                                height={isMobile ? 62 : 55}
                                                angle={-45}
                                                textAnchor="end"
                                                tickFormatter={val => {
                                                    if (!val || typeof val !== 'string') return val;
                                                    const [d, time] = val.split(' ');
                                                    return isMobile ? time : `${time} ${d.substring(0, 5)}`;
                                                }}
                                            />
                                            <YAxis
                                                yAxisId="left"
                                                width={isMobile ? 32 : 60}
                                                stroke="#64748b"
                                                fontSize={9}
                                                fontWeight="800"
                                                axisLine={false}
                                                tickLine={false}
                                                domain={['auto', 'auto']}
                                                tickFormatter={v => v.toLocaleString()}
                                            />
                                            <YAxis
                                                yAxisId="rain"
                                                orientation="right"
                                                reversed={true}
                                                width={isMobile ? 28 : 45}
                                                stroke="#0ea5e9"
                                                fontSize={9}
                                                fontWeight="800"
                                                domain={[0, 100]}
                                                axisLine={false}
                                                tickLine={false}
                                                tickFormatter={v => `${v}mm`}
                                            />
                                            <Tooltip
                                                content={({ active, payload, label }) => {
                                                    if (!active || !payload?.length) return null;
                                                    const pt = payload[0].payload;
                                                    return (
                                                        <div className="bg-white/95 backdrop-blur shadow-xl border border-slate-100 rounded-xl p-3 text-[11px] min-w-[180px]">
                                                            <div className="border-b border-slate-100 pb-1.5 mb-2 flex justify-between items-center">
                                                                <span className="font-black text-slate-500">{label}</span>
                                                                <span className={`px-1.5 py-0.5 rounded-[4px] text-[8px] font-black ${pt.isForecast ? 'bg-purple-600 text-white' : 'bg-blue-600 text-white'}`}>
                                                                    {pt.isForecast ? t('operation.forecastBadge') : t('operation.actualBadge')}
                                                                </span>
                                                            </div>
                                                            <div className="space-y-1.5">
                                                                {payload.map((e, i) => e.value != null && (
                                                                    <div key={i} className="flex justify-between items-center">
                                                                        <div className="flex items-center gap-1.5">
                                                                            <div className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: e.color }} />
                                                                            <span className="font-bold text-slate-500 uppercase text-[9px]">{e.name}</span>
                                                                        </div>
                                                                        <span className="font-black text-slate-800">{Number(e.value).toFixed(1)}</span>
                                                                    </div>
                                                                ))}
                                                            </div>
                                                        </div>
                                                    );
                                                }}
                                            />
                                            <Bar
                                                yAxisId="rain"
                                                dataKey="rainBest"
                                                name={t('operation.legend_rain')}
                                                fill="url(#rainBarGrad)"
                                                maxBarSize={25}
                                                radius={[0, 0, 4, 4]}
                                                isAnimationActive={false}
                                            />
                                            <Area
                                                yAxisId="left"
                                                type="monotone"
                                                dataKey="p90"
                                                stroke="none"
                                                fill="url(#forecastBand)"
                                                name={t('operation.legend_band')}
                                                connectNulls
                                                isAnimationActive={false}
                                            />
                                            <Line yAxisId="left" type="monotone" dataKey="waterLevel" name={t('operation.legend_wl')} stroke="#3b82f6" strokeWidth={3} dot={false} connectNulls isAnimationActive={false} />
                                            <Line yAxisId="left" type="monotone" dataKey="qIn" name={t('operation.legend_qin')} stroke="#f59e0b" strokeWidth={2} dot={{ r: 3, fill: '#f59e0b' }} connectNulls isAnimationActive={false} />
                                            <Line yAxisId="left" type="monotone" dataKey="qOut" name={t('operation.legend_qout')} stroke="#ef4444" strokeWidth={2} strokeDasharray="5 5" dot={false} connectNulls isAnimationActive={false} />
                                            <Line yAxisId="left" type="monotone" dataKey="p50" name={t('operation.legend_p50')} stroke={selectedModelInfo.color} strokeWidth={3} strokeDasharray="8 4" dot={false} connectNulls isAnimationActive={false} />
                                            <Line yAxisId="left" type="monotone" dataKey="p90" name={t('operation.legend_p90')} stroke="#dc2626" strokeWidth={1} strokeDasharray="3 3" dot={false} connectNulls isAnimationActive={false} />
                                            <Line yAxisId="left" type="monotone" dataKey="p10" name={t('operation.legend_p10')} stroke="#6366f1" strokeWidth={1} strokeDasharray="3 3" dot={false} connectNulls isAnimationActive={false} />
                                            {nowLabel && (
                                                <ReferenceLine
                                                    yAxisId="left"
                                                    x={nowLabel}
                                                    stroke="#ef4444"
                                                    strokeWidth={2}
                                                    strokeDasharray="4 4"
                                                    label={{ value: t('operation.currentRef'), position: "top", fill: "#ef4444", fontSize: 9, fontWeight: "900" }}
                                                />
                                            )}
                                        </ComposedChart>
                                    </ResponsiveContainer>
                                )}
                            </FullscreenChartWrapper>
                        </div>

                        {/* Detailed forecast table */}
                        <div className="lg:col-span-1 bg-white rounded-2xl border border-slate-200 shadow-sm p-4 flex flex-col">
                            <h3 className="text-slate-700 font-black text-[11px] uppercase tracking-wide mb-0.5 flex items-center gap-1.5">
                                <Clock size={14} className="text-slate-400" /> {t('operation.forecastTableTitle')}
                            </h3>
                            <p className="text-[10px] text-slate-400 mb-3 italic">
                                {t('operation.forecastTableSubtitle', { model: selectedModelInfo.label })}
                            </p>
                            {forecastRows.length === 0 ? (
                                <div className="flex-1 flex items-center justify-center text-center text-slate-300 text-[11px] italic py-8">
                                    {t('operation.noForecastRows')}
                                </div>
                            ) : (
                                <div className="flex-1 overflow-auto border border-slate-100 rounded-lg max-h-[440px]">
                                    <table className="w-full text-xs text-left">
                                        <thead className="bg-slate-50 text-slate-500 font-black border-b text-[9px] uppercase tracking-wider sticky top-0">
                                            <tr>
                                                <th className="px-2 py-2">{t('operation.colHour')}</th>
                                                <th className="px-1.5 py-2 text-center text-cyan-600">{t('operation.colRain')}</th>
                                                <th className="px-1.5 py-2 text-center text-indigo-500">{t('operation.colMin')}</th>
                                                <th className="px-1.5 py-2 text-center">{t('operation.colAvg')}</th>
                                                <th className="px-1.5 py-2 text-center text-red-600">{t('operation.colMax')}</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {forecastRows.map((d, i) => (
                                                <tr key={i} className={`border-b border-slate-50 hover:bg-purple-50/50 transition-colors ${i % 2 ? 'bg-slate-50/40' : ''}`}>
                                                    <td className="px-2 py-2 font-bold text-slate-600">{d.hourLabel}</td>
                                                    <td className="px-1.5 py-2 text-center text-cyan-600 font-medium">
                                                        {d.rainBest > 0 ? d.rainBest.toFixed(1) : <span className="text-slate-300">—</span>}
                                                    </td>
                                                    <td className="px-1.5 py-2 text-center text-indigo-500 font-medium">{d.p10 != null ? d.p10.toFixed(1) : '—'}</td>
                                                    <td className="px-1.5 py-2 text-center font-black text-slate-700">{d.p50 != null ? d.p50.toFixed(1) : '—'}</td>
                                                    <td className="px-1.5 py-2 text-center text-red-500 font-medium">{d.p90 != null ? d.p90.toFixed(1) : '—'}</td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            </div>

            {/* ── Explanation + Recommendation Section ── */}
            <div className="px-6 pb-6 flex flex-col gap-4">

                {/* Status Explanation */}
                <div className="bg-white rounded-xl border border-slate-100 shadow-md overflow-hidden">
                    <button
                        onClick={() => setShowExplain(v => !v)}
                        className="w-full flex items-center justify-between p-4 bg-gradient-to-r from-blue-50 to-cyan-50 border-b border-blue-100 hover:from-blue-100 hover:to-cyan-100 transition-colors"
                    >
                        <div className="flex items-center gap-3 font-bold text-blue-900 text-sm">
                            <div className="p-1.5 bg-blue-600 rounded-lg text-white">
                                <Info size={15} />
                            </div>
                            {t('operation.statusExplainTitle')}
                        </div>
                        {showExplain ? <ChevronUp size={18} className="text-blue-600" /> : <ChevronDown size={18} className="text-blue-600" />}
                    </button>

                    {showExplain && (
                        <div className="p-5 grid grid-cols-1 md:grid-cols-2 gap-6 text-sm">
                            {/* Current status */}
                            <div>
                                <h4 className="font-bold text-slate-700 mb-3 flex items-center gap-2">
                                    <Activity size={16} className="text-blue-600" /> {t('operation.currentStatusTitle')}
                                </h4>
                                <p className="text-slate-500 leading-relaxed bg-blue-50/50 p-4 rounded-lg border border-blue-100">
                                    {statusNarrative}
                                </p>
                                <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                                    <div className="bg-slate-50 rounded-lg p-2.5 border border-slate-100">
                                        <div className="text-blue-700 font-black text-base">{latestHydro.htl.toFixed(2)}<span className="text-xs font-normal"> m</span></div>
                                        <div className="text-[10px] text-slate-400 mt-0.5">{t('operation.upstreamLevelLabel')}</div>
                                    </div>
                                    <div className="bg-slate-50 rounded-lg p-2.5 border border-slate-100">
                                        <div className="text-amber-600 font-black text-base">{latestHydro.qvao.toFixed(1)}<span className="text-xs font-normal"> m³/s</span></div>
                                        <div className="text-[10px] text-slate-400 mt-0.5">{t('operation.qInLabel')}</div>
                                    </div>
                                    <div className="bg-slate-50 rounded-lg p-2.5 border border-slate-100">
                                        <div className="text-red-600 font-black text-base">{latestHydro.luuluongxa.toFixed(1)}<span className="text-xs font-normal"> m³/s</span></div>
                                        <div className="text-[10px] text-slate-400 mt-0.5">{t('operation.qOutLabel')}</div>
                                    </div>
                                </div>
                            </div>

                            {/* Forecast explanation */}
                            <div>
                                <h4 className="font-bold text-slate-700 mb-3 flex items-center gap-2">
                                    <TrendingUp size={16} className="text-purple-600" /> {t('operation.lstmExplainTitle')}
                                </h4>
                                {forecastData.length > 0 ? (
                                    <>
                                        <p className="text-slate-500 leading-relaxed bg-purple-50/50 p-4 rounded-lg border border-purple-100">
                                            {t('operation.lstmDesc1', { hours: forecastData.length })}&nbsp;
                                            <span className="text-indigo-600 font-bold">{t('operation.p10Short')}</span>,&nbsp;
                                            <span className="text-purple-700 font-bold">{t('operation.p50Short')}</span>,&nbsp;
                                            <span className="text-red-500 font-bold">{t('operation.p90Short')}</span>.&nbsp;
                                            {t('operation.lstmDesc2')}&nbsp;
                                            <strong className="text-purple-700">{forecastPeak.toFixed(1)} m³/s</strong>.
                                        </p>
                                        <div className="mt-3 grid grid-cols-2 gap-2 text-[11px]">
                                            <div className="flex items-center gap-2 bg-indigo-50 p-2.5 rounded-lg border border-indigo-100">
                                                <span className="w-6 border-t-2 border-indigo-500 border-dashed inline-block"></span>
                                                <span className="text-indigo-700 font-bold">{t('operation.p10Full')}</span>
                                            </div>
                                            <div className="flex items-center gap-2 bg-purple-50 p-2.5 rounded-lg border border-purple-100">
                                                <span className="w-6 border-t-2 border-purple-600 border-dashed inline-block"></span>
                                                <span className="text-purple-700 font-bold">{t('operation.p50Full')}</span>
                                            </div>
                                            <div className="flex items-center gap-2 bg-red-50 p-2.5 rounded-lg border border-red-100 col-span-2">
                                                <span className="w-6 border-t-2 border-red-500 border-dashed inline-block"></span>
                                                <span className="text-red-600 font-bold">{t('operation.p90Full')}</span>
                                            </div>
                                        </div>
                                    </>
                                ) : (
                                    <p className="text-slate-400 italic bg-slate-50 p-4 rounded-lg border border-slate-100">
                                        {t('operation.noLstmData')}
                                    </p>
                                )}
                            </div>
                        </div>
                    )}
                </div>

                {/* Discharge Recommendation */}
                <div className="bg-white rounded-xl border border-slate-100 shadow-md overflow-hidden">
                    <button
                        onClick={() => setShowRec(v => !v)}
                        className="w-full flex items-center justify-between p-4 hover:bg-slate-50 transition-colors border-b border-slate-100"
                        style={{ background: `linear-gradient(to right, ${rec.level === 'danger' ? '#fff1f2, #fff1f2' : rec.level === 'warning' ? '#fffbeb, #fef9c3' : '#f0fdf4, #ecfdf5'})` }}
                    >
                        <div className="flex items-center gap-3 font-bold text-slate-800 text-sm">
                            <div className={`p-1.5 rounded-lg text-white ${rec.level === 'danger' ? 'bg-red-500' : rec.level === 'warning' ? 'bg-amber-500' : 'bg-emerald-500'}`}>
                                <Shield size={15} />
                            </div>
                            {t('operation.recTitle')}
                            <span className={`ml-2 px-2.5 py-0.5 rounded-full text-xs font-black ${rec.level === 'danger' ? 'bg-red-100 text-red-700' : rec.level === 'warning' ? 'bg-amber-100 text-amber-700' : 'bg-emerald-100 text-emerald-700'}`}>
                                {rec.level === 'danger' ? t('operation.lvlDanger') : rec.level === 'warning' ? t('operation.lvlWarning') : t('operation.lvlNormal')}
                            </span>
                        </div>
                        {showRec ? <ChevronUp size={18} className="text-slate-500" /> : <ChevronDown size={18} className="text-slate-500" />}
                    </button>

                    {showRec && (
                        <div className="p-5">
                            {/* Main recommendation */}
                            <div className={`flex items-center gap-4 p-4 rounded-xl border-2 mb-5 ${recBg}`}>
                                {recIcon}
                                <div className="flex-1">
                                    <div className="font-bold text-slate-700 text-sm mb-0.5">{rec.reason}</div>
                                    <div className="text-xs text-slate-400">{t('operation.recBasis')}</div>
                                </div>
                                <div className="text-right">
                                    <div className="text-[10px] text-slate-400 uppercase font-bold mb-1">{t('operation.propDischarge')}</div>
                                    <div className="font-black text-2xl" style={{ color: recColor }}>{rec.qRec.toFixed(0)}</div>
                                    <div className="text-xs text-slate-400 font-bold">m³/s</div>
                                </div>
                            </div>

                            {/* Flow indicator */}
                            <div className="grid grid-cols-1 sm:flex sm:items-center gap-2 sm:gap-3 mb-5 text-sm font-bold text-slate-500">
                                <div className="flex-1 bg-amber-50 border border-amber-200 rounded-lg p-3 text-center">
                                    <div className="text-amber-700 text-xs mb-0.5">{t('operation.qInCurrent')}</div>
                                    <div className="text-amber-800 text-lg font-black">{latestHydro.qvao.toFixed(1)} <span className="text-xs font-normal">m³/s</span></div>
                                </div>
                                <ArrowRight size={20} className="hidden sm:block text-slate-400 shrink-0" />
                                <div className="flex-1 bg-red-50 border border-red-200 rounded-lg p-3 text-center">
                                    <div className="text-red-600 text-xs mb-0.5">{t('operation.qOutCurrent')}</div>
                                    <div className="text-red-700 text-lg font-black">{latestHydro.luuluongxa.toFixed(1)} <span className="text-xs font-normal">m³/s</span></div>
                                </div>
                                <ArrowRight size={20} className="hidden sm:block text-slate-400 shrink-0" />
                                <div className="flex-1 border-2 rounded-lg p-3 text-center" style={{ borderColor: recColor, background: `${recColor}10` }}>
                                    <div className="text-xs mb-0.5 font-bold" style={{ color: recColor }}>{t('operation.suggestDischarge')}</div>
                                    <div className="text-lg font-black" style={{ color: recColor }}>{rec.qRec.toFixed(0)} <span className="text-xs font-normal">m³/s</span></div>
                                </div>
                            </div>

                            {/* Detailed explanation */}
                            <div className="bg-slate-50 rounded-xl border border-slate-200 p-4">
                                <h5 className="font-bold text-slate-600 text-sm mb-2 flex items-center gap-2">
                                    <Info size={14} className="text-blue-600" /> {t('operation.detailExplainTitle')}
                                </h5>
                                <p className="text-slate-500 text-sm leading-relaxed">
                                    {rec.detail}
                                </p>
                                <RegulationPanel reg={recFromDB?.regulation} t={t} />
                                <div className="mt-3 pt-3 border-t border-slate-200 text-[11px] text-slate-400 flex items-center gap-2">
                                    <Shield size={12} className="text-blue-500" />
                                    {t('operation.recFooter1')} {recFromDB?.regulation?.decision || lakeSpec?.regulation_doc || 'QĐ 2138/QĐ-TTg'} {t('operation.recFooter2')}
                                </div>
                            </div>
                        </div>
                    )}
                </div>

                {/* ── Nhật ký vận hành (Phase 4) ── */}
                <div className="bg-white rounded-xl border border-slate-100 shadow-md overflow-hidden">
                    <div
                        role="button"
                        tabIndex={0}
                        onClick={() => setShowOpLog(v => !v)}
                        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setShowOpLog(v => !v); } }}
                        className="w-full flex items-center justify-between p-4 bg-gradient-to-r from-slate-50 to-slate-50 border-b border-slate-100 hover:bg-slate-100 transition-colors cursor-pointer"
                    >
                        <div className="flex items-center gap-3 font-bold text-slate-800 text-sm">
                            <div className="p-1.5 bg-slate-700 rounded-lg text-white">
                                <Database size={15} />
                            </div>
                            {t('operation.opLogTitle')}
                            <span className="ml-1 text-[10px] bg-slate-200 text-slate-600 px-2 py-0.5 rounded-full font-black">
                                {t('operation.records', { count: opLogs.length })}
                            </span>
                        </div>
                        <div className="flex items-center gap-2">
                            {getAdminToken() && <button
                                onClick={async (e) => {
                                    e.stopPropagation();
                                    setAlertChecking(true);
                                    try { await mapApi.triggerAlertCheck(); }
                                    catch (err) { console.error("Error triggering alert check", err); }
                                    setTimeout(async () => {
                                        try {
                                            const id = lakeId || selectedReservoir;
                                            const [alerts, logs] = await Promise.all([
                                                mapApi.getReservoirAlerts(),
                                                mapApi.getOperationLogs(id || undefined, 30),
                                            ]);
                                            setReservoirAlerts(Array.isArray(alerts) ? alerts : []);
                                            setOpLogs(Array.isArray(logs) ? logs : []);
                                        } catch (err) { console.error("Error refreshing alerts/op-logs", err); }
                                        setAlertChecking(false);
                                    }, 5000);
                                }}
                                className="text-[10px] font-black px-3 py-1.5 rounded-lg bg-blue-600 text-white hover:bg-blue-700 transition flex items-center gap-1"
                            >
                                {alertChecking ? t('operation.checking') : t('operation.checkNow')}
                            </button>}
                            {showOpLog ? <ChevronUp size={18} className="text-slate-500" /> : <ChevronDown size={18} className="text-slate-500" />}
                        </div>
                    </div>

                    {showOpLog && (
                        <div className="overflow-x-auto">
                            {opLogs.length === 0 ? (
                                <p className="text-center text-slate-400 text-sm py-8">{t('operation.noOpLog')}</p>
                            ) : (
                                <table className="w-full text-[11px]">
                                    <thead>
                                        <tr className="bg-slate-50 border-b border-slate-100">
                                            {[t('operation.log_time'), t('operation.log_lake'), t('operation.log_htl'), t('operation.log_qin'), t('operation.log_qout'), t('operation.log_qrec'), t('operation.log_power'), t('operation.log_zfore'), t('operation.log_level'), t('operation.log_reason')].map(h => (
                                                <th key={h} className="px-3 py-2 text-left font-black text-slate-500 uppercase tracking-wide whitespace-nowrap">{h}</th>
                                            ))}
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {opLogs.map((log, i) => {
                                            const levelCfg = {
                                                danger:  'bg-red-100 text-red-700',
                                                warning: 'bg-amber-100 text-amber-700',
                                                watch:   'bg-blue-100 text-blue-700',
                                                low:     'bg-slate-100 text-slate-600',
                                                normal:  'bg-emerald-50 text-emerald-700',
                                            }[log.alert_level] || 'bg-slate-50 text-slate-500';
                                            const logDate = new Date(log.logged_at);
                                            const timeStr = logDate.toLocaleDateString('vi-VN',{day:'2-digit',month:'2-digit'}) + ' ' + logDate.toLocaleTimeString('vi-VN',{hour:'2-digit',minute:'2-digit'});
                                            return (
                                                <tr key={i} className={`border-b border-slate-50 hover:bg-slate-50 ${i % 2 === 0 ? '' : 'bg-slate-50/40'}`}>
                                                    <td className="px-3 py-2 font-mono text-slate-500 whitespace-nowrap">{timeStr}</td>
                                                    <td className="px-3 py-2 font-bold text-slate-700 whitespace-nowrap">{formatLakeName(log.lake_name, i18n.language)}</td>
                                                    <td className="px-3 py-2 font-black text-blue-700">{log.htl?.toFixed(2)}</td>
                                                    <td className="px-3 py-2 text-amber-600 font-bold">{log.q_in?.toFixed(0)}</td>
                                                    <td className="px-3 py-2 text-red-600 font-bold">{log.q_out?.toFixed(0)}</td>
                                                    <td className="px-3 py-2 font-black text-slate-800">{log.q_recommended?.toFixed(0)}</td>
                                                    <td className="px-3 py-2 text-yellow-600 font-bold">{log.power_mw != null ? `${log.power_mw.toFixed(1)} MW` : '—'}</td>
                                                    <td className="px-3 py-2 font-bold text-purple-700">{log.htl_forecast_max?.toFixed(2) ?? '—'}</td>
                                                    <td className="px-3 py-2">
                                                        <span className={`px-2 py-0.5 rounded-full font-black text-[10px] ${levelCfg}`}>
                                                            {log.alert_level?.toUpperCase()}
                                                        </span>
                                                    </td>
                                                    <td className="px-3 py-2 text-slate-500 max-w-[200px] truncate" title={log.reason}>{log.reason}</td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            )}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}

