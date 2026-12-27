import { useTranslation } from "react-i18next";
import { Panel, StatusPill, useFormat } from "../ui";
import { levelKey, levelKind } from "./level";

const TOP = 10, BOTTOM = 210;

/** Mặt cắt hồ: cột nước và ba mốc chết, bình thường, gia cường. */
function Reservoir({ htl, marks, label }) {
  const { t } = useTranslation();
  const f = useFormat();
  const low = marks.at(-1).level, high = marks[0].level;
  const span = (high - low) * 1.12 || 1, floor = low - (high - low) * 0.12;
  const y = (z) => TOP + (BOTTOM - TOP) * (1 - Math.min(1, Math.max(0, (z - floor) / span)));
  let last = -Infinity;
  const placed = marks.map((m) => { last = Math.max(y(m.level) + 5, last + 18); return { ...m, y: y(m.level), text: last }; });
  return (
    <svg viewBox="0 0 250 224" role="img" aria-label={label} className="h-auto w-full max-w-[270px]">
      <rect x="10" y={TOP} width="70" height={BOTTOM - TOP} className="fill-admin-line-soft" />
      <rect x="10" y={y(htl)} width="70" height={BOTTOM - y(htl)} className="fill-admin-primary" />
      {placed.map((m) => (
        <g key={m.key}>
          <path d={`M10 ${m.y}H88`} className="stroke-admin-ink" strokeWidth="1.5" />
          <text x="96" y={m.text} fontSize="14" className="fill-admin-ink">{t(`admin.operation.mark.${m.key}`, { level: f.number(m.level, Number.isInteger(m.level) ? 0 : 2) })}</text>
        </g>
      ))}
    </svg>
  );
}

export default function LevelCard({ hydro, time, spec, level, narrative }) {
  const { t } = useTranslation();
  const f = useFormat();
  const marks = spec && ["MNGC", "MNDBT", "MNC"].map((key) => ({ key, level: spec[key] })).filter((m) => Number.isFinite(m.level));
  return (
    <Panel className="min-[1100px]:w-[330px] min-[1100px]:shrink-0">
      <div className="flex flex-col gap-4">
        <div>
          <div className="text-admin-muted">{time ? t("admin.operation.levelAt", { time: f.dateTime(time) }) : t("admin.operation.level")}</div>
          <div className="my-1 text-[32px] font-bold leading-tight tabular-nums">{f.number(hydro.htl, 2)} m</div>
          <StatusPill kind={levelKind(level)}>{t(`admin.operation.state.${levelKey(level)}`)}</StatusPill>
        </div>
        {marks?.length === 3
          ? <Reservoir htl={hydro.htl} marks={marks} label={t("admin.operation.reservoirAlt", { level: f.number(hydro.htl, 2), normal: f.number(spec.MNDBT, 2) })} />
          : <p className="m-0 text-admin-muted">{t("admin.operation.noSpec")}</p>}
        <dl className="m-0 grid grid-cols-2 gap-4">
          {[["inflow", hydro.qvao], ["outflow", hydro.luuluongxa]].map(([key, v]) => (
            <div key={key}><dt className="text-[13px] text-admin-muted">{t(`admin.operation.${key}`)}</dt><dd className="m-0 text-lg font-bold tabular-nums">{f.number(v, 1)} m³/s</dd></div>
          ))}
        </dl>
        {spec && (
          <dl className="m-0 grid grid-cols-2 gap-x-4 gap-y-2 border-t border-admin-line-soft pt-3">
            {[["totalVol", 2, "totalVol"], ["capacity", 1, "capacity"], ["maxTurbineFlow", 1, "maxTurbineFlow"], ["turbines", 0, "turbines"]].map(([key, digits, field]) => (
              <div key={key}><dt className="text-[13px] text-admin-muted">{t(`admin.operation.spec.${key}`)}</dt><dd className="m-0 font-medium tabular-nums">{f.number(spec[field], digits)}</dd></div>
            ))}
          </dl>
        )}
        <p className="m-0 text-[13px] text-admin-muted">{narrative}</p>
      </div>
    </Panel>
  );
}
