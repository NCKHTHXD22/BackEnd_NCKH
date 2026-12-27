import { useCallback, useState } from "react";
import { useTranslation } from "react-i18next";
import adminApi from "../../../api/adminApi";
import { Button, ErrorState, Facts, Field, Loading, Panel, StatusPill, useAction, useApiError, useFormat, useLakes, useLoad } from "../ui";
import { downloadRun, runStatus, undoReview } from "./actions";
import RunChart from "./RunChart";
import RunChecks from "./RunChecks";

function ReviewForm({ run, location, onLocation, busy, decide }) {
  const { t } = useTranslation();
  const { lakes, lakeName } = useLakes();
  const [lake, setLake] = useState(run.lake_id ?? "");
  const [note, setNote] = useState("");
  const [problem, setProblem] = useState(null); // "lake" | "note"
  const locations = [...new Set(run.series.filter((s) => s.parameter === "FLOW").map((s) => s.location))];

  const approve = (activate) => {
    if (!lake) return setProblem("lake");
    return decide(activate ? "use" : "approve",
      { decision: "approve", lake_id: Number(lake), lake_location: location, activate, note },
      t(activate ? "admin.hec.done.use" : "admin.hec.done.approve", { run: run.run_name, lake: lakeName(lake) }));
  };
  const reject = () => {
    if (!note.trim()) return setProblem("note");
    return decide("reject", { decision: "reject", note }, t("admin.hec.done.reject", { run: run.run_name, note: note.trim() }));
  };

  return (
    <>
      <div className="flex flex-col gap-4 min-[700px]:flex-row">
        <Field as="select" label={t("admin.hec.lake")} className="min-[700px]:w-[220px]" value={lake} error={problem === "lake" ? t("admin.hec.needLake") : undefined}
          onChange={(e) => { setLake(e.target.value); setProblem(null); }}>
          <option value="" disabled>{t("admin.hec.pickLake")}</option>
          {lakes.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
        </Field>
        {locations.length > 1 && (
          <Field as="select" label={t("admin.hec.location")} className="min-[700px]:w-[220px]" value={location} onChange={(e) => onLocation(e.target.value)}>
            {locations.map((name) => <option key={name}>{name}</option>)}
          </Field>
        )}
        <Field label={t("admin.hec.note")} className="flex-1" value={note} maxLength={1000} placeholder={t("admin.hec.noteHint")}
          error={problem === "note" ? t("admin.hec.needNote") : undefined} onChange={(e) => { setNote(e.target.value); setProblem(null); }} />
      </div>
      <div className="mt-4 flex flex-wrap gap-3">
        <Button variant="primary" disabled={Boolean(busy)} busy={busy === "use"} onClick={() => approve(true)}>{t("admin.hec.approveUse")}</Button>
        <Button disabled={Boolean(busy)} busy={busy === "approve"} onClick={() => approve(false)}>{t("admin.hec.approveOnly")}</Button>
        <Button variant="danger" disabled={Boolean(busy)} busy={busy === "reject"} onClick={reject}>{t("admin.hec.reject")}</Button>
      </div>
    </>
  );
}

function Decided({ run, busy, decide }) {
  const { t } = useTranslation();
  const f = useFormat();
  const { lakeName } = useLakes();
  const key = runStatus(run).key;
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div>
        <div className="font-semibold">{t(`admin.hec.state.${key}`, { lake: lakeName(run.lake_id) })}</div>
        <div className="text-[13px] text-admin-muted">
          {t("admin.hec.reviewedBy", { name: run.reviewed_by || "–", time: f.dateTime(run.reviewed_at) })}
          {run.review_note && ` ${t("admin.hec.noteWas", { note: run.review_note })}`}
        </div>
      </div>
      <Button busy={busy === "reopen"} onClick={() => decide("reopen", { decision: "reopen" }, t("admin.hec.done.reopen", { run: run.run_name }))}>
        {t("admin.common.reopen")}
      </Button>
    </div>
  );
}

/** Chi tiết một bộ số liệu. Gắn key={id} để mọi trạng thái nhập liệu mới khi đổi bộ. */
export default function RunDetail({ id, onDecided }) {
  const { t } = useTranslation();
  const f = useFormat();
  const explain = useApiError();
  const { data: run, error, reload } = useLoad(useCallback(() => adminApi.hecRun(id), [id]));
  const [picked, setPicked] = useState(null);
  const { run: act, busy } = useAction(useCallback((result) => { reload(); onDecided(result ? id : null); }, [reload, onDecided, id]));
  const { run: download, busy: downloading } = useAction();

  if (error && !run) return <ErrorState message={explain(error)} onRetry={reload} />;
  if (!run) return <Loading />;

  const location = picked ?? run.lake_location;
  const result = run.checks?.locations.find((l) => l.name === location);
  const status = runStatus(run);
  const decide = (key, body, message) =>
    act(key, () => adminApi.reviewHecRun(run._id, { ...body, updatedAt: run.updatedAt }), { done: () => message, undo: (r) => undoReview(run, r) });
  const values = run.series.reduce((n, s) => n + s.count, 0);

  return (
    <Panel>
      <div className="flex flex-col gap-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="m-0 text-lg font-bold">{run.run_name}</h2>
            <div className="text-admin-muted">{t("admin.hec.origin", { project: run.project, engine: `${run.engine} ${run.engine_version}` })}</div>
          </div>
          <StatusPill kind={status.kind}>{t(`admin.hec.status.${status.key}`)}</StatusPill>
        </div>
        <RunChart run={run} location={location} result={result} downloading={Boolean(downloading)}
          onDownload={() => download("download", () => downloadRun(run), { done: () => t("admin.hec.downloaded", { run: run.run_name }) })} />
        <div>
          <h3 className="mb-2 mt-0 text-sm font-semibold">{t("admin.hec.checksTitle")}</h3>
          <RunChecks result={result} thresholds={run.thresholds} />
        </div>
        <Facts items={[
          { label: t("admin.hec.period"), value: t("admin.hec.fromTo", { from: f.dateTime(run.period_start), to: f.dateTime(run.period_end) }) },
          { label: t("admin.hec.executed"), value: f.dateTime(run.executed_at) },
          { label: t("admin.hec.sentFrom"), value: `${run.source}, ${f.dateTime(run.completed_at)}` },
          { label: t("admin.hec.size"), value: t("admin.hec.sizeValue", { series: run.series.length, values: f.number(values) }) },
        ]} />
        <div className="border-t border-admin-line pt-5">
          {run.review_status === "pending"
            ? <ReviewForm key={run.updatedAt} run={run} location={location} onLocation={setPicked} busy={busy} decide={decide} />
            : <Decided run={run} busy={busy} decide={decide} />}
        </div>
      </div>
    </Panel>
  );
}
