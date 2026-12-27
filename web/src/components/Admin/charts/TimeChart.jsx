import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useFormat } from "../ui";
import { timeTicks, valueAt, valueTicks } from "./scale";

const PAD = { top: 12, right: 14, bottom: 28, left: 58 };
const HOUR = 3600e3;

const linePath = (points, x, y) => {
  let d = "", pen = false;
  for (const [t, v] of points) {
    if (v == null) { pen = false; continue; }
    d += `${pen ? "L" : "M"}${x(t).toFixed(1)} ${y(v).toFixed(1)}`;
    pen = true;
  }
  return d;
};

/** Mỗi đoạn liền có đủ cận dưới và cận trên thành một vùng khép kín. */
const bandPath = (points, x, y) => {
  let d = "", part = [];
  const close = () => {
    if (part.length > 1) {
      d += part.map(([t, , hi], i) => `${i ? "L" : "M"}${x(t).toFixed(1)} ${y(hi).toFixed(1)}`).join("");
      d += part.reverse().map(([t, lo]) => `L${x(t).toFixed(1)} ${y(lo).toFixed(1)}`).join("") + "Z";
    }
    part = [];
  };
  for (const p of points) { if (p[1] == null || p[2] == null) close(); else part.push(p); }
  close();
  return d;
};

/**
 * Biểu đồ đường theo giờ (giờ Việt Nam). Rê chuột, chạm, hoặc bấm phím mũi tên để đọc số.
 * series: [{ key, label, stroke: lớp Tailwind "stroke-…", swatch: "bg-…", dash?, points: [[t, v]] }]
 * bands:  [{ key, label, points: [[t, thấp, cao]] }] – vẽ dưới các đường; now: vạch "hiện tại".
 */
export default function TimeChart({ series, bands = [], label, summary, unit = "m³/s", digits = 0, height = 280, now, zero = true }) {
  const { t } = useTranslation();
  const f = useFormat();
  const box = useRef(null);
  const [width, setWidth] = useState(0);
  const [cursor, setCursor] = useState(null);

  useEffect(() => {
    const watcher = new ResizeObserver(([entry]) => setWidth(Math.round(entry.contentRect.width)));
    watcher.observe(box.current);
    return () => watcher.disconnect();
  }, []);

  const domain = useMemo(() => {
    const times = [], values = zero ? [0] : [];
    for (const s of series) for (const [time, v] of s.points) { times.push(time); if (v != null) values.push(v); }
    for (const b of bands) for (const [, lo, hi] of b.points) { if (lo != null && hi != null) values.push(lo, hi); }
    const extent = (a) => a.reduce(([lo, hi], v) => [v < lo ? v : lo, v > hi ? v : hi], [Infinity, -Infinity]);
    return { time: extent(times), value: extent(values) };
  }, [series, bands, zero]);

  const [from, to] = domain.time;
  const ready = width > 0 && to > from;
  const plotW = width - PAD.left - PAD.right, plotH = height - PAD.top - PAD.bottom;
  const yTicks = ready ? valueTicks(...domain.value) : [];
  const { step, ticks } = ready ? timeTicks(from, to, plotW) : { ticks: [] };
  const x = (time) => PAD.left + (plotW * (time - from)) / (to - from);
  const y = (v) => PAD.top + plotH * (1 - (v - yTicks[0]) / (yTicks.at(-1) - yTicks[0]));

  const readAt = (time) => setCursor(Math.min(to, Math.max(from, Math.round(time / HOUR) * HOUR)));
  const onPointer = (e) => {
    const at = e.clientX - box.current.getBoundingClientRect().left;
    readAt(from + ((at - PAD.left) / plotW) * (to - from));
  };
  const onKey = (e) => {
    const move = { ArrowLeft: -1, ArrowRight: 1, PageUp: -24, PageDown: 24 }[e.key];
    if (e.key === "Escape") setCursor(null);
    else if (move) { e.preventDefault(); readAt((cursor ?? from) + move * HOUR); }
  };

  const reading = cursor == null || !ready ? null : series.map((s) => ({ key: s.key, label: s.label, value: valueAt(s.points, cursor) }));
  const tickDigits = yTicks.length && !Number.isInteger(yTicks[1] - yTicks[0]) ? 1 : 0;
  const tickLabel = (time) => (step >= 24 * HOUR ? f.dayMonth(time) : f.hour(time) === "00:00" ? f.dayMonth(time) : f.hour(time));

  return (
    <div>
      <ul className="m-0 flex list-none flex-wrap gap-x-4 gap-y-1 p-0 text-[13px]">
        {series.map((s) => (
          <li key={s.key} className="flex items-center gap-2">
            <svg width="20" height="4" aria-hidden="true"><path d="M0 2H20" className={s.stroke} strokeWidth="3" strokeDasharray={s.dash} fill="none" /></svg>
            {s.label}
          </li>
        ))}
        {bands.map((b) => (
          <li key={b.key} className="flex items-center gap-2"><span aria-hidden="true" className="h-3 w-5 rounded-sm bg-admin-band" />{b.label}</li>
        ))}
      </ul>
      <p aria-live="polite" className="mb-1 mt-2 min-h-[42px] text-[13px] tabular-nums text-admin-muted min-[700px]:min-h-[21px]">
        {reading
          ? <><strong className="text-admin-ink">{f.dateTime(cursor)}</strong>{reading.map((r) => <span key={r.key}>{" · "}{r.label}: <strong className="text-admin-ink">{f.number(r.value, digits)}</strong></span>)} {unit}</>
          : summary || t("admin.chart.hint")}
      </p>
      <div ref={box} style={{ height }}>
        {ready && (
          <svg width={width} height={height} role="img" aria-label={label} tabIndex={0} onKeyDown={onKey}
            onPointerMove={onPointer} onPointerDown={onPointer} onPointerLeave={() => setCursor(null)} onBlur={() => setCursor(null)}
            className="block touch-pan-y rounded admin-focus">
            {bands.map((b) => <path key={b.key} d={bandPath(b.points, x, y)} className="fill-admin-band" />)}
            <path d={yTicks.map((v) => `M${PAD.left} ${y(v).toFixed(1)}H${width - PAD.right}`).join("")} className="fill-none stroke-admin-line" />
            {yTicks.map((v) => <text key={v} x={PAD.left - 8} y={y(v) + 4} textAnchor="end" fontSize="13" className="fill-admin-muted">{f.number(v, tickDigits)}</text>)}
            {ticks.map((time) => (
              <text key={time} x={Math.min(x(time), width - 20)} y={height - 8} textAnchor="middle" fontSize="13" className="fill-admin-muted">{tickLabel(time)}</text>
            ))}
            {now > from && now < to && (
              <g>
                <path d={`M${x(now)} ${PAD.top}V${PAD.top + plotH}`} className="stroke-admin-muted" strokeDasharray="4 4" />
                <text x={x(now) + 6} y={PAD.top + 12} fontSize="13" className="fill-admin-muted">{t("admin.chart.now")}</text>
              </g>
            )}
            {series.map((s) => (
              <path key={s.key} d={linePath(s.points, x, y)} className={`fill-none ${s.stroke}`} strokeWidth="2" strokeDasharray={s.dash} strokeLinejoin="round" strokeLinecap="round" />
            ))}
            {cursor != null && <path d={`M${x(cursor)} ${PAD.top}V${PAD.top + plotH}`} className="stroke-admin-muted" />}
          </svg>
        )}
      </div>
    </div>
  );
}
