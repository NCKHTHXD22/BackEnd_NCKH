import { useCallback, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import adminApi from "../../../api/adminApi";
import TimeChart from "../charts/TimeChart";
import { Button, DataTable, ErrorState, Loading, useApiError, useFormat, useLoad } from "../ui";

const HOUR = 3600e3, PAGE = 24;
const MODEL = "FLOW", OBSERVED = "FLOW-OBSERVED";
const pointsOf = (series, parameter) => series?.find((s) => s.parameter === parameter)?.points ?? [];

/** Bảng số từng giờ. Đọc riêng từng ngày để có giá trị gốc, không phải điểm đã rút gọn của biểu đồ. */
function HourTable({ run, location }) {
  const { t } = useTranslation();
  const f = useFormat();
  const explain = useApiError();
  const [page, setPage] = useState(1);
  const first = Math.ceil(Date.parse(run.period_start) / HOUR) * HOUR;
  const total = Math.floor((Date.parse(run.period_end) - first) / HOUR) + 1;
  const from = first + (page - 1) * PAGE * HOUR;
  const { data, error, loading, reload } = useLoad(useCallback(
    () => adminApi.hecSeries(run._id, { location, from: new Date(from).toISOString(), to: new Date(from + (PAGE - 1) * HOUR).toISOString() }),
    [run._id, location, from],
  ));
  const at = (parameter) => new Map(pointsOf(data, parameter));
  const model = at(MODEL), observed = at(OBSERVED);
  const rows = Array.from({ length: Math.min(PAGE, total - (page - 1) * PAGE) }, (_, i) => {
    const time = from + i * HOUR;
    return { _id: time, model: model.get(time), observed: observed.get(time) };
  });
  return (
    <DataTable label={t("admin.hec.tableLabel")} minWidth={420} rows={data ? rows : []} loading={loading} error={error && explain(error)} onRetry={reload}
      total={total} page={page} pageSize={PAGE} onPageChange={setPage}
      columns={[
        { key: "time", header: t("admin.common.time"), render: (r) => f.dateTime(r._id) },
        { key: "model", header: t("admin.hec.model"), align: "right", render: (r) => f.number(r.model, 1) },
        { key: "observed", header: t("admin.hec.observed"), align: "right", render: (r) => f.number(r.observed, 1) },
      ]} />
  );
}

export default function RunChart({ run, location, result, onDownload, downloading }) {
  const { t } = useTranslation();
  const f = useFormat();
  const explain = useApiError();
  const [table, setTable] = useState(false);
  const { data, error, loading, reload } = useLoad(useCallback(() => adminApi.hecSeries(run._id, { location }), [run._id, location]));

  const series = useMemo(() => [
    { key: "observed", label: t("admin.hec.observed"), stroke: "stroke-admin-observed", points: pointsOf(data, OBSERVED) },
    { key: "model", label: t("admin.hec.model"), stroke: "stroke-admin-primary", points: pointsOf(data, MODEL) },
  ].filter((s) => s.points.length), [data, t]);

  const summary = result?.has_observed
    ? t("admin.hec.peaks", { model: f.number(result.model_peak), modelAt: f.dateTime(result.model_peak_at), observed: f.number(result.observed_peak), observedAt: f.dateTime(result.observed_peak_at) })
    : undefined;

  return (
    <div className="flex flex-col gap-3">
      <h3 className="m-0 text-sm font-semibold">{t("admin.hec.chartTitle", { location })}</h3>
      {table ? <HourTable run={run} location={location} />
        : error ? <ErrorState message={explain(error)} onRetry={reload} />
        : loading && !data ? <Loading />
        : <TimeChart series={series} summary={summary} label={t("admin.hec.chartAlt", { run: run.run_name })} />}
      <div className="flex flex-wrap gap-3">
        <Button onClick={() => setTable((v) => !v)}>{t(table ? "admin.common.showChart" : "admin.common.showTable")}</Button>
        <Button onClick={onDownload} busy={downloading}>{t("admin.hec.download")}</Button>
      </div>
    </div>
  );
}
