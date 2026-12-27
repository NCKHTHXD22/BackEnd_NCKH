import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import adminApi from "../../api/adminApi";
import { Button, DataTable, Page, StatusPill, useAction, useApiError, useFormat, useLoad } from "../../components/Admin/ui";
import { JOB_KIND, scheduleText } from "./jobView";

const POLL_MS = 5000;

export default function Sources() {
  const { t } = useTranslation();
  const f = useFormat();
  const explain = useApiError();
  const { data, error, loading, reload } = useLoad(adminApi.jobs);
  const { run: act, busy } = useAction(reload);

  // Có tác vụ đang chạy thì hỏi lại cho tới khi xong
  const running = data?.items.some((j) => j.status === "running");
  useEffect(() => {
    if (!running) return undefined;
    const timer = setInterval(reload, POLL_MS);
    return () => clearInterval(timer);
  }, [running, reload]);

  const start = (job) => act(job.name, () => adminApi.runJob(job.name), { done: () => t("admin.sources.started", { name: t(`admin.sources.job.${job.name}.name`) }) });
  return (
    <Page title={t("admin.nav.sources")} description={t("admin.pages.sources")}>
      {data && !data.scheduler_on && <p className="m-0 rounded-lg bg-admin-wait-bg px-3.5 py-2.5 text-admin-wait">{t("admin.sources.schedulerOff")}</p>}
      <DataTable label={t("admin.nav.sources")} rows={data?.items} rowKey="name" loading={loading} error={error && !data ? explain(error) : undefined} onRetry={reload} minWidth={900} columns={[
        { key: "name", header: t("admin.sources.source"), render: (j) => (
          <div className="max-w-[440px]"><div className="font-semibold">{t(`admin.sources.job.${j.name}.name`)}</div>
            <div className="text-[13px] text-admin-muted">{j.message && j.status !== "running" ? j.message : t(`admin.sources.job.${j.name}.note`)}</div></div>
        ) },
        { key: "schedule", header: t("admin.sources.schedule"), render: (j) => <span className="whitespace-nowrap">{scheduleText(j.schedule, t)}</span> },
        { key: "last", header: t("admin.sources.last"), render: (j) => (
          <><div className="whitespace-nowrap">{f.dateTime(j.finished_at ?? j.started_at)}</div>
            {j.rows != null && <div className="text-[13px] text-admin-muted">{t("admin.sources.rows", { rows: f.number(j.rows) })}</div>}</>
        ) },
        { key: "status", header: t("admin.sources.condition"), render: (j) => <StatusPill kind={JOB_KIND[j.status]}>{t(`admin.sources.status.${j.status}`)}</StatusPill> },
        { key: "run", header: <span className="sr-only">{t("admin.common.actions")}</span>, align: "right", render: (j) => (
          <Button busy={busy === j.name} disabled={Boolean(busy) || j.status === "running"} aria-label={t("admin.sources.runAria", { name: t(`admin.sources.job.${j.name}.name`) })} onClick={() => start(j)}>{t("admin.sources.run")}</Button>
        ) },
      ]} />
    </Page>
  );
}
