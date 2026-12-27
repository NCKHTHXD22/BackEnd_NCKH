import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import mapApi from "../../../api/mapApi";
import TimeChart from "../charts/TimeChart";
import { Button, DataTable, Panel, StatusPill, useFormat, useLoad } from "../ui";
import { levelKey, levelKind } from "./level";
import { MODELS } from "./models";

/** Thử một mức xả: máy chủ tính cân bằng nước từng giờ theo đường Z–V. */
function TryRelease({ lakeId, htl, inflow, start, max }) {
  const { t } = useTranslation();
  const f = useFormat();
  const [release, setRelease] = useState(Math.round(start));
  const [settled, setSettled] = useState(release);
  useEffect(() => { const timer = setTimeout(() => setSettled(release), 250); return () => clearTimeout(timer); }, [release]);
  const { data, error } = useLoad(useCallback(
    () => mapApi.waterBalance(lakeId, { htl_now: htl, q_in_series: inflow, q_out: settled }), [lakeId, htl, inflow, settled],
  ));
  const last = data?.forecast?.at(-1);
  return (
    <div className="flex flex-wrap items-center gap-x-8 gap-y-3 rounded-lg bg-admin-bg px-4 py-3.5">
      <label className="flex min-w-[240px] flex-1 flex-col gap-2 font-semibold">
        <span>{t("admin.operation.tryValue", { value: f.number(release) })}</span>
        <input type="range" min="0" max={max} step="1" value={release} onChange={(e) => setRelease(Number(e.target.value))} className="h-11 w-full accent-admin-primary admin-focus" />
      </label>
      <div aria-live="polite">
        <div className="text-[13px] text-admin-muted">{t("admin.operation.levelAfter", { hours: inflow.length })}</div>
        <div className="text-xl font-bold tabular-nums">{error ? t("admin.operation.tryFailed") : last ? `${f.number(last.htl, 2)} m` : "…"}</div>
        {last && <div className="text-[13px] text-admin-muted">{t("admin.operation.tryMax", { level: f.number(data.max_htl, 2) })}</div>}
      </div>
    </div>
  );
}

export default function ForecastCard({ op, lakeId, model, hec }) {
  const { t } = useTranslation();
  const f = useFormat();
  const [trying, setTrying] = useState(false);
  const [table, setTable] = useState(false);
  const [showHec, setShowHec] = useState(false);
  const { unifiedData, forecastRows, latestHydro, rec, forecastError, recFromDB } = op;
  const info = MODELS.find((m) => m.id === model);

  const { series, bands, now, range } = useMemo(() => {
    const at = (key) => unifiedData.map((d) => [d._ts.getTime(), d[key] ?? null]);
    const lastReal = unifiedData.findLast((d) => !d.isForecast);
    const lines = [
      { key: "observed", label: t("admin.operation.observedIn"), stroke: "stroke-admin-observed", points: at("qIn") },
      { key: "release", label: t("admin.operation.observedOut"), stroke: "stroke-admin-muted", dash: "3 4", points: at("qOut") },
      { key: "forecast", label: t("admin.operation.forecastBy", { model: info.label }), stroke: info.stroke, points: at("p50") },
    ].filter((s) => s.points.some(([, v]) => v != null));
    const band = unifiedData.filter((d) => d.p10 != null && d.p90 != null).map((d) => [d._ts.getTime(), d.p10, d.p90]);
    return {
      series: lines, now: lastReal?._ts.getTime(), range: unifiedData.length ? [unifiedData[0]._ts.getTime(), unifiedData.at(-1)._ts.getTime()] : null,
      bands: band.length ? [{ key: "band", label: t("admin.operation.band"), points: band }] : [],
    };
  }, [unifiedData, info, t]);

  const [from, to] = range ?? [0, 0];
  const overlaps = hec && range && Date.parse(hec.period_start) < to && Date.parse(hec.period_end) > from;
  const { data: hecLine } = useLoad(useCallback(
    () => (showHec && overlaps ? mapApi.getHecActive({ lake_id: lakeId, from: new Date(from).toISOString(), to: new Date(to).toISOString() }) : Promise.resolve(null)),
    [showHec, overlaps, lakeId, from, to],
  ));
  const all = hecLine?.series?.length ? [...series, { key: "hec", label: "HEC-HMS", stroke: "stroke-admin-primary", dash: "8 4", points: hecLine.series[0].points }] : series;

  const first = forecastRows[0];
  const inflow = useMemo(() => {
    const values = forecastRows.map((d) => d.p50).filter((v) => v != null);
    return values.length ? values : Array(12).fill(latestHydro.qvao);
  }, [forecastRows, latestHydro.qvao]);
  const summary = first && t("admin.operation.firstHour", { time: f.dateTime(first._ts), value: f.number(first.p50) })
    + (first.p10 != null ? ` ${t("admin.operation.between", { low: f.number(first.p10), high: f.number(first.p90) })}` : "");
  const peak = Math.max(latestHydro.qvao, latestHydro.luuluongxa, rec.qRec, ...inflow, 10);

  return (
    <Panel title={t("admin.operation.forecastTitle")} className="min-w-0 flex-1"
      actions={hec && (
        <label className="flex min-h-[44px] cursor-pointer items-center gap-2 font-medium">
          <input type="checkbox" checked={showHec} onChange={(e) => setShowHec(e.target.checked)} className="h-5 w-5 accent-admin-primary admin-focus" />{t("admin.operation.showHec")}
        </label>
      )}>
      <div className="flex flex-col gap-4">
        {forecastError === model && <p role="alert" className="m-0 rounded-lg bg-admin-bad-bg px-3.5 py-2.5 text-admin-bad">{t("operation.forecastUnavailable", { model: info.label })}</p>}
        {!forecastError && unifiedData.length > 0 && forecastRows.length === 0 && <p className="m-0 rounded-lg bg-admin-wait-bg px-3.5 py-2.5 text-admin-wait">{t("admin.operation.noForecast", { model: info.label })}</p>}
        {showHec && !overlaps && (
          <p className="m-0 rounded-lg bg-admin-using-bg px-3.5 py-2.5 text-admin-using">
            {t("admin.operation.hecElsewhere", { run: hec.run_name, from: f.date(hec.period_start), to: f.date(hec.period_end) })}{" "}
            <Link to="#compare" className="font-semibold text-admin-using underline admin-focus">{t("admin.operation.seeCompare")}</Link>
          </p>
        )}
        {table ? (
          <DataTable label={t("admin.operation.forecastTitle")} minWidth={480} rows={forecastRows.map((d) => ({ ...d, _id: d.fullLabel }))} columns={[
            { key: "time", header: t("admin.common.time"), render: (d) => f.dateTime(d._ts) },
            { key: "rain", header: t("admin.operation.rain"), align: "right", render: (d) => f.number(d.rainBest, 1) },
            ...["p10", "p50", "p90"].map((key) => ({ key, header: t(`admin.operation.${key}`), align: "right", render: (d) => f.number(d[key], 1) })),
          ]} />
        ) : unifiedData.length > 0 && <TimeChart series={all} bands={bands} now={now} summary={summary} label={t("admin.operation.forecastAlt", { model: info.label })} height={260} />}
        <div><Button onClick={() => setTable((v) => !v)}>{t(table ? "admin.common.showChart" : "admin.common.showTable")}</Button></div>

        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-admin-line-soft pt-4">
          <div className="min-w-[240px] flex-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="text-base font-bold">{t("admin.operation.release", { value: f.number(rec.qRec) })}</span>
              <StatusPill kind={levelKind(rec.level)}>{t(`admin.operation.state.${levelKey(rec.level)}`)}</StatusPill>
            </div>
            <div className="mt-1 text-admin-muted">{rec.reason}. {rec.detail}</div>
            {recFromDB?.actions?.length > 0 && <ul className="mb-0 mt-2 list-disc pl-5 text-[13px] text-admin-muted">{recFromDB.actions.map((a) => <li key={a}>{a}</li>)}</ul>}
          </div>
          <Button aria-expanded={trying} onClick={() => setTrying((v) => !v)}>{t(trying ? "admin.operation.tryClose" : "admin.operation.tryOpen")}</Button>
        </div>
        {trying && <TryRelease lakeId={lakeId} htl={latestHydro.htl} inflow={inflow} start={latestHydro.luuluongxa} max={Math.ceil((peak * 3) / 10) * 10} />}
      </div>
    </Panel>
  );
}
