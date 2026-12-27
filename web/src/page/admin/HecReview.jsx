import { useCallback, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import adminApi from "../../api/adminApi";
import RunDetail from "../../components/Admin/hec/RunDetail";
import { runStatus } from "../../components/Admin/hec/actions";
import { Page, SplitView, StatusFilter, StatusPill, useApiError, useFormat, useLakes, useLoad } from "../../components/Admin/ui";
import { afterDecision, readList, statusOptions } from "./listState";

const PAGE = 20;

export default function HecReview() {
  const { t } = useTranslation();
  const f = useFormat();
  const explain = useApiError();
  const { lakeName } = useLakes();
  const [params, setParams] = useSearchParams();
  const { status, page, id } = readList(params);

  const { data, error, loading, reload } = useLoad(useCallback(
    () => adminApi.hecRuns({ review_status: status === "all" ? undefined : status, page, limit: PAGE }),
    [status, page],
  ));
  const items = data?.items;
  const selectedId = id ?? items?.[0]?._id;
  const setList = (next) => setParams({ status, ...next }, { replace: true });

  const onDecided = useCallback((doneId) => {
    if (doneId) setParams((p) => afterDecision(p, items, doneId), { replace: true });
    reload();
  }, [items, reload, setParams]);

  // Trang cuối vừa hết mục: lùi về trang trước
  useEffect(() => {
    if (!loading && page > 1 && items?.length === 0) setParams({ status, page: page - 1 }, { replace: true });
  }, [loading, page, items, status, setParams]);

  const summary = (run) => {
    const result = run.checks?.locations.find((l) => l.name === run.lake_location);
    const bad = result?.items.filter((i) => i.status !== "ok").length;
    if (!result?.has_observed) return { text: t("admin.hec.noObservedShort"), cls: "text-admin-muted" };
    return bad ? { text: t("admin.hec.toLook", { count: bad }), cls: "text-admin-wait" } : { text: t("admin.hec.allOk", { count: result.items.length }), cls: "text-admin-ok" };
  };

  return (
    <Page title={t("admin.nav.hecReview")} description={t("admin.pages.hecReview")}>
      <StatusFilter label={t("admin.common.filterStatus")} value={status} options={statusOptions(t, data?.counts)} onChange={(next) => setParams({ status: next })} />
      <SplitView label={t("admin.hec.listLabel")} items={items} selectedId={selectedId} loading={loading} error={error && explain(error)} onRetry={reload}
        onSelect={(next) => setList({ page, id: next })} page={page} pageSize={PAGE} total={data?.total ?? 0} onPageChange={(next) => setList({ page: next })}
        render={(run) => {
          const st = runStatus(run), note = summary(run);
          const peak = run.locations?.find((l) => l.name === run.lake_location)?.peak_flow;
          return (
            <>
              <span className="flex items-center justify-between gap-2">
                <span className="min-w-0 truncate text-[15px] font-bold">{run.run_name}</span>
                <StatusPill kind={st.kind}>{t(`admin.hec.status.${st.key}`)}</StatusPill>
              </span>
              <span className="text-admin-muted">{t("admin.hec.listLine", { lake: run.lake_id ? lakeName(run.lake_id) : t("admin.hec.noLake"), peak: f.number(peak) })}</span>
              <span className="flex flex-wrap justify-between gap-x-2 text-[13px]">
                <span className="text-admin-muted">{t("admin.hec.sentAt", { time: f.dateTime(run.completed_at) })}</span>
                <span className={`font-semibold ${note.cls}`}>{note.text}</span>
              </span>
            </>
          );
        }}
        detail={selectedId && <RunDetail key={selectedId} id={selectedId} onDecided={onDecided} />} />
    </Page>
  );
}
