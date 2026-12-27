import { useCallback, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import adminApi from "../../../api/adminApi";
import TimeChart from "../charts/TimeChart";
import { Button, DataTable, Empty, ErrorState, Facts, Field, Loading, Panel, useApiError, useFormat, useLoad } from "../ui";
import { modelOf } from "./models";

const HOUR = 3600e3;
const LEADS = [6, 12, 24];

/** Cửa sổ dự báo: 3 ngày vừa qua và 24 giờ tới. */
const forecastWindow = () => {
  const now = Math.floor(Date.now() / HOUR) * HOUR;
  return { from: new Date(now - 72 * HOUR).toISOString(), to: new Date(now + 24 * HOUR).toISOString() };
};

/** Lưu lượng đến theo mô hình thủy văn, từng mô hình học máy và kịch bản kết hợp, so với thực đo trên cùng một trục giờ. */
export default function ComparePanel({ lakeId, hec }) {
  const { t } = useTranslation();
  const f = useFormat();
  const explain = useApiError();
  const [picked, setPicked] = useState(null); // "run" | "now"
  const [lead, setLead] = useState(12);
  const [table, setTable] = useState(false);
  const period = picked ?? (hec ? "run" : "now");

  const { data, error, loading, reload } = useLoad(useCallback(
    () => adminApi.compareInflow({ lake_id: lakeId, lead, ...(period === "now" && forecastWindow()) }), [lakeId, lead, period],
  ));

  const view = useMemo(() => {
    if (!data) return null;
    const at = (key) => data.points.map((p) => [p.t, p[key] ?? null]);
    const series = [
      { key: "observed", label: t("admin.compare.observed"), stroke: "stroke-admin-observed", points: at("observed") },
      ...data.models.map((m) => ({ ...modelOf(m.key), points: at(m.key) })),
      data.combined && { key: "mid", label: t("admin.compare.combined"), stroke: "stroke-admin-ink", dash: "7 5", points: at("mid") },
    ].filter((s) => s && s.points.some(([, v]) => v != null));
    const bands = data.combined ? [{ key: "range", label: t("admin.compare.range"), points: data.points.map((p) => [p.t, p.low, p.high]) }] : [];
    return { series, bands };
  }, [data, t]);

  const now = Date.now();
  const ahead = data?.points.filter((p) => p.t > now && p.mid != null) ?? [];
  const peakOf = (key) => { const p = ahead.reduce((a, b) => (b[key] > a[key] ? b : a)); return t("admin.compare.peakAt", { value: f.number(p[key]), time: f.dateTime(p.t) }); };
  const names = data?.models.map((m) => modelOf(m.key).label).join(", ");
  const hindcast = data?.models.some((m) => m.origin === "hindcast");
  const signed = (v, digits = 1) => (v == null ? "–" : `${v > 0 ? "+" : ""}${f.number(v, digits)}`);
  const metric = (key, header, show) => ({ key, header, align: "right", render: (r) => (r.metrics ? show(r.metrics[key]) : "–") });

  return (
    <Panel title={t("admin.compare.title")}>
      <div className="flex flex-col gap-5">
        <p className="m-0 max-w-[92ch] text-admin-muted">{t("admin.compare.intro")}</p>
        <div className="flex flex-wrap gap-4">
          <Field as="select" label={t("admin.compare.period")} className="w-full min-[600px]:w-[330px]" value={period} onChange={(e) => setPicked(e.target.value)}>
            {hec && <option value="run">{t("admin.compare.periodRun", { run: hec.run_name, from: f.date(hec.period_start), to: f.date(hec.period_end) })}</option>}
            <option value="now">{t("admin.compare.periodNow")}</option>
          </Field>
          {hindcast && (
            <Field as="select" label={t("admin.compare.lead")} className="w-full min-[600px]:w-[190px]" value={lead} onChange={(e) => setLead(Number(e.target.value))}>
              {LEADS.map((h) => <option key={h} value={h}>{t("admin.compare.leadHours", { hours: h })}</option>)}
            </Field>
          )}
        </div>
        {!hec && <p className="m-0 rounded-lg bg-admin-wait-bg px-3.5 py-2.5 text-admin-wait">{t("admin.compare.noHec")}</p>}
        {error ? <ErrorState message={explain(error)} onRetry={reload} /> : !view ? <Loading /> : !view.series.length ? <Empty>{t("admin.compare.empty")}</Empty> : (
          <div className="flex flex-col gap-5" aria-busy={loading || undefined}>
            {ahead.length > 0 && (
              <div>
                <h3 className="mb-2 mt-0 text-sm font-semibold">{t("admin.compare.scenarios", { hours: ahead.length, models: names })}</h3>
                <Facts columns={3} items={["low", "mid", "high"].map((k) => ({ label: t(`admin.compare.${k}`), value: peakOf(k) }))} />
              </div>
            )}
            {table ? (
              <DataTable label={t("admin.compare.title")} pageSize={24} rowKey="t" rows={data.points} columns={[
                { key: "t", header: t("admin.common.time"), render: (p) => f.dateTime(p.t) },
                { key: "observed", header: t("admin.compare.observed"), align: "right", render: (p) => f.number(p.observed, 1) },
                ...data.models.map((m) => ({ key: m.key, header: modelOf(m.key).label, align: "right", render: (p) => f.number(p[m.key], 1) })),
                ...(data.combined ? [{ key: "mid", header: t("admin.compare.combined"), align: "right", render: (p) => f.number(p.mid, 1) }] : []),
              ]} />
            ) : <TimeChart series={view.series} bands={view.bands} now={now} height={320} label={t("admin.compare.alt")} />}
            <div><Button onClick={() => setTable((v) => !v)}>{t(table ? "admin.common.showChart" : "admin.common.showTable")}</Button></div>
            {data.scored_hours > 1 ? (
              <div>
                <h3 className="mb-2 mt-0 text-sm font-semibold">{t("admin.compare.scoreTitle", { hours: f.number(data.scored_hours) })}</h3>
                <DataTable label={t("admin.compare.scoreTitle", { hours: data.scored_hours })} rowKey="key" minWidth={860}
                  rows={[...data.models, ...(data.combined ? [{ key: "combined", metrics: data.combined.metrics }] : [])]} columns={[
                    { key: "name", header: t("admin.compare.model"), render: (m) => (
                      <><div className="font-semibold">{m.key === "combined" ? t("admin.compare.combined") : modelOf(m.key).label}</div>
                        <div className="text-[13px] text-admin-muted">{m.key === "combined" ? names : m.origin === "hindcast" ? t("admin.compare.origin.hindcast", { hours: m.lead_hours }) : t(`admin.compare.origin.${m.origin ?? "hydrology"}`)}</div></>
                    ) },
                    metric("nse", "NSE", (v) => f.number(v, 2)),
                    metric("rmse", "RMSE, m³/s", (v) => f.number(v)),
                    metric("volume_bias_pct", t("admin.hec.check.volume_bias_pct"), (v) => `${signed(v)}%`),
                    metric("peak_bias_pct", t("admin.hec.check.peak_bias_pct"), (v) => `${signed(v)}%`),
                    metric("peak_time_hours", t("admin.compare.peakShift"), (v) => signed(v, 0)),
                  ]} />
              </div>
            ) : <p className="m-0 text-admin-muted">{t("admin.compare.noScore")}</p>}
            <div>
              <h3 className="mb-1 mt-0 text-sm font-semibold">{t("admin.compare.readTitle")}</h3>
              <ul className="m-0 list-disc pl-5 text-[13px] text-admin-muted">
                {data.run && <li>{t("admin.compare.note.hec")}</li>}
                {hindcast && <><li>{t("admin.compare.note.hindcast")}</li><li>{t("admin.compare.note.lstm")}</li></>}
                {data.dataset_offset_hours !== 0 && <li>{t("admin.compare.note.offset", { hours: Math.abs(data.dataset_offset_hours) })}</li>}
                {data.combined && <li>{t("admin.compare.note.combined")}</li>}
              </ul>
            </div>
          </div>
        )}
      </div>
    </Panel>
  );
}
