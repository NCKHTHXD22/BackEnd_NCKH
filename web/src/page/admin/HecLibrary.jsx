import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import adminApi from "../../api/adminApi";
import { downloadRun, undoReview } from "../../components/Admin/hec/actions";
import { Button, DataTable, Empty, ErrorState, Field, Loading, Page, Panel, StatusPill, useAction, useApiError, useFormat, useLakes, useLoad } from "../../components/Admin/ui";
import { matches } from "./search";

const nseOf = (run) => run.checks?.locations.find((l) => l.name === run.lake_location)?.items.find((i) => i.key === "nse")?.value;

function Versions({ lake, versions, act, busy }) {
  const { t } = useTranslation();
  const f = useFormat();
  const use = (run) => act(`use${run._id}`, () => adminApi.activateHecRun(run._id, run.updatedAt), {
    done: () => t("admin.library.nowUsing", { lake, run: run.run_name }), undo: (r) => undoReview(run, r),
  });
  const revoke = (run) => act(`back${run._id}`, () => adminApi.reviewHecRun(run._id, { decision: "reopen", updatedAt: run.updatedAt }), {
    done: () => t("admin.library.revoked", { run: run.run_name }), undo: (r) => undoReview(run, r),
  });
  return (
    <Panel title={t("admin.library.versionsOf", { lake })}>
      <ul className="m-0 list-none p-0">
        {versions.map((run) => (
          <li key={run._id} className="flex flex-wrap items-center gap-x-5 gap-y-3 border-t border-admin-line-soft py-3.5 first:border-t-0 first:pt-0 last:pb-0">
            <div className="min-w-[200px] flex-1">
              <div className="font-semibold">{run.run_name}</div>
              <div className="text-[13px] text-admin-muted">
                {t("admin.library.versionInfo", { time: f.dateTime(run.executed_at), nse: f.number(nseOf(run), 2), name: run.reviewed_by || "–", at: f.dateTime(run.reviewed_at) })}
              </div>
            </div>
            <StatusPill kind={run.is_active ? "using" : "ok"}>{t(`admin.hec.status.${run.is_active ? "using" : "approved"}`)}</StatusPill>
            <div className="flex flex-wrap gap-2.5">
              {!run.is_active && <Button variant="primary" busy={busy === `use${run._id}`} disabled={Boolean(busy)} onClick={() => use(run)}>{t("admin.library.use")}</Button>}
              <Button busy={busy === `down${run._id}`} disabled={Boolean(busy)}
                onClick={() => act(`down${run._id}`, () => downloadRun(run), { done: () => t("admin.hec.downloaded", { run: run.run_name }) })}>{t("admin.hec.download")}</Button>
              <Button to={`/admin/operation?lake=${run.lake_id}#compare`}>{t("admin.library.compare")}</Button>
              <Button variant="danger" busy={busy === `back${run._id}`} disabled={Boolean(busy)} onClick={() => revoke(run)}>{t("admin.library.revoke")}</Button>
            </div>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

export default function HecLibrary() {
  const { t } = useTranslation();
  const f = useFormat();
  const explain = useApiError();
  const { lakes, lakeName } = useLakes();
  const { data, error, loading, reload } = useLoad(adminApi.hecLibrary);
  const { run: act, busy } = useAction(reload);
  const [query, setQuery] = useState("");
  const [picked, setPicked] = useState(null);
  const versionsRef = useRef(null);

  if (error && !data) return <ErrorState message={explain(error)} onRetry={reload} />;
  const rows = data?.lakes.map((l) => ({ ...l, _id: l.lake_id, name: lakeName(l.lake_id) })).filter((l) => matches(query, l.name));
  const shown = data?.lakes.find((l) => l.lake_id === picked) ?? data?.lakes[0];
  const open = (id) => { setPicked(id); requestAnimationFrame(() => versionsRef.current?.scrollIntoView({ block: "nearest" })); };

  return (
    <Page title={t("admin.nav.hecLibrary")} description={t("admin.pages.hecLibrary")}>
      {!data ? <Loading /> : (
        <>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <Field label={t("admin.library.search")} className="w-full max-w-[320px]" type="search" value={query} placeholder={t("admin.library.searchHint")} onChange={(e) => setQuery(e.target.value)} />
            <span className="font-semibold">{t("admin.library.coverage", { count: data.lakes.filter((l) => l.active).length, total: lakes.length || 16 })}</span>
          </div>
          {data.lakes.length === 0 ? <Empty>{t("admin.library.empty")}</Empty> : (
            <DataTable label={t("admin.nav.hecLibrary")} rows={rows} loading={loading} empty={t("admin.common.noMatch")} columns={[
              { key: "name", header: t("admin.common.lake"), render: (r) => <span className="font-semibold">{r.name}</span> },
              { key: "active", header: t("admin.library.current"), render: (r) => r.active?.run_name ?? <span className="text-admin-muted">{t("admin.library.noneActive")}</span> },
              { key: "period", header: t("admin.hec.period"), render: (r) => (r.active ? `${f.date(r.active.period_start)} – ${f.date(r.active.period_end)}` : "–") },
              { key: "nse", header: "NSE", align: "right", render: (r) => (r.active ? f.number(nseOf(r.active), 2) : "–") },
              { key: "count", header: t("admin.library.count"), align: "right", render: (r) => r.versions.length },
              { key: "open", header: <span className="sr-only">{t("admin.common.actions")}</span>, align: "right", render: (r) => (
                <Button aria-pressed={r.lake_id === shown.lake_id} aria-label={t("admin.library.openAria", { lake: r.name })} onClick={() => open(r.lake_id)}>
                  {t(r.lake_id === shown.lake_id ? "admin.library.viewing" : "admin.library.open")}
                </Button>
              ) },
            ]} />
          )}
          <div ref={versionsRef}>{shown && <Versions lake={lakeName(shown.lake_id)} versions={shown.versions} act={act} busy={busy} />}</div>
          {data.missing.length > 0 && (
            <Panel title={t("admin.library.missingTitle", { count: data.missing.length })}>
              <p className="m-0 max-w-[84ch] text-admin-muted">{t("admin.library.missingText", { lakes: data.missing.map(lakeName).join(", ") })}</p>
            </Panel>
          )}
        </>
      )}
    </Page>
  );
}
