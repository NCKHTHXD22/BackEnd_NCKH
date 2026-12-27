import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import adminApi from "../../api/adminApi";
import { Button, DataTable, Field, Page, Panel, StatusPill, parseDecimal, toDecimalText, useAction, useApiError, useFormat, useLakes, useLoad } from "../../components/Admin/ui";
import { matches } from "./search";

const FIELDS = ["MNC", "MNDBT", "MNGC", "total_volume", "capacity_mw", "max_turbine_flow"];

function SpecForm({ lake, name, busy, onSave, onCancel }) {
  const { t, i18n } = useTranslation();
  const f = useFormat();
  const [values, setValues] = useState(() => Object.fromEntries(FIELDS.map((k) => [k, toDecimalText(lake[k], i18n.language)])));
  const [problem, setProblem] = useState(null);
  const save = (e) => {
    e.preventDefault();
    const n = Object.fromEntries(FIELDS.map((k) => [k, parseDecimal(values[k])]));
    if (FIELDS.some((k) => Number.isNaN(n[k]))) return setProblem(t("admin.common.badNumber"));
    if (["MNC", "MNDBT", "MNGC"].some((k) => n[k] == null) || !(n.MNC <= n.MNDBT && n.MNDBT <= n.MNGC)) return setProblem(t("admin.lakes.order"));
    if (lake.crest != null && n.MNGC > lake.crest) return setProblem(t("admin.lakes.crest", { crest: f.number(lake.crest, 1) }));
    if (FIELDS.some((k) => n[k] < 0)) return setProblem(t("admin.lakes.negative"));
    return onSave(n);
  };
  return (
    <Panel title={t("admin.lakes.editTitle", { name })}>
      <form onSubmit={save} noValidate>
        <div className="grid gap-4 min-[600px]:grid-cols-2 min-[1100px]:grid-cols-3">
          {FIELDS.map((k, i) => (
            <Field key={k} label={t(`admin.lakes.field.${k}`)} type="decimal" autoFocus={i === 0} value={values[k]}
              onChange={(e) => { setValues((v) => ({ ...v, [k]: e.target.value })); setProblem(null); }} />
          ))}
        </div>
        {problem && <p role="alert" className="mb-0 mt-3 font-semibold text-admin-danger">{problem}</p>}
        <div className="mt-4 flex flex-wrap gap-3">
          <Button type="submit" variant="primary" busy={busy}>{t("admin.lakes.save")}</Button>
          <Button onClick={onCancel}>{t("admin.common.cancel")}</Button>
        </div>
      </form>
    </Panel>
  );
}

export default function Lakes() {
  const { t } = useTranslation();
  const f = useFormat();
  const explain = useApiError();
  const { lakeName } = useLakes();
  const { data, error, loading, reload } = useLoad(adminApi.lakeSpecs);
  const { run: act, busy } = useAction(reload);
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState(null);
  const formRef = useRef(null);

  const lake = data?.find((l) => l.lake_id === editing);
  const edit = (id) => { setEditing(id); requestAnimationFrame(() => formRef.current?.scrollIntoView({ block: "nearest" })); };
  const save = async (values) => {
    const old = Object.fromEntries(FIELDS.map((k) => [k, lake[k] ?? null]));
    const ok = await act("save", () => adminApi.updateLakeSpec(lake.lake_id, { ...values, updated_at: lake.updated_at }), {
      done: () => t("admin.lakes.saved", { name: lakeName(lake.lake_id) }),
      undo: (after) => adminApi.updateLakeSpec(lake.lake_id, { ...old, updated_at: after.updated_at, edited_fields: lake.edited_fields ?? [] }),
    });
    if (ok) setEditing(null);
  };
  const metres = (key) => ({ key, header: t(`admin.lakes.column.${key}`), align: "right", render: (l) => f.number(l[key], Number.isInteger(l[key]) ? 0 : 2) });

  return (
    <Page title={t("admin.nav.lakes")} description={t("admin.pages.lakes")}>
      <Field label={t("admin.library.search")} type="search" className="max-w-[320px]" value={query} placeholder={t("admin.lakes.searchHint")} onChange={(e) => setQuery(e.target.value)} />
      <div ref={formRef}>
        {lake && <SpecForm key={`${lake.lake_id}${lake.updated_at}`} lake={lake} name={lakeName(lake.lake_id)} busy={busy === "save"} onSave={save} onCancel={() => setEditing(null)} />}
      </div>
      <DataTable label={t("admin.nav.lakes")} rows={data?.filter((l) => matches(query, l.name, l.river))} loading={loading} error={error && !data ? explain(error) : undefined} onRetry={reload}
        minWidth={980} empty={t("admin.common.noMatch")} columns={[
          { key: "name", header: t("admin.common.lake"), render: (l) => <><div className="font-semibold">{lakeName(l.lake_id)}</div><div className="text-[13px] text-admin-muted">{l.river}</div></> },
          ...["MNC", "MNDBT", "MNGC", "total_volume", "capacity_mw"].map(metres),
          { key: "zv", header: t("admin.lakes.zv"), render: (l) => <StatusPill kind={l.has_zv ? "ok" : "wait"}>{t(l.has_zv ? "admin.lakes.zvYes" : "admin.lakes.zvNo")}</StatusPill> },
          { key: "edit", header: <span className="sr-only">{t("admin.common.actions")}</span>, align: "right", render: (l) => (
            <Button aria-label={t("admin.lakes.editAria", { name: lakeName(l.lake_id) })} onClick={() => edit(l.lake_id)}>{t("admin.common.edit")}</Button>
          ) },
        ]} />
    </Page>
  );
}
