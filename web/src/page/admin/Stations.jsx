import { useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import adminApi from "../../api/adminApi";
import mapApi from "../../api/mapApi";
import { Button, DataTable, Field, Page, Panel, StatusFilter, parseDecimal, toDecimalText, useAction, useApiError, useFormat, useLoad } from "../../components/Admin/ui";

const LEVELS = ["level1", "level2", "level3"];
const missing = (s) => s.level == null;
const GROUPS = {
  all: () => true,
  vuGia: (s) => /^Vu Gia/.test(s.river ?? ""),
  thuBon: (s) => /^Thu Bồn/.test(s.river ?? ""),
  camLe: (s) => /^Cẩm Lệ/.test(s.river ?? ""),
  missing,
};

function ThresholdForm({ station, busy, onSave, onCancel }) {
  const { t, i18n } = useTranslation();
  const [values, setValues] = useState(() => LEVELS.map((k) => toDecimalText(station.thresholds?.[k], i18n.language)));
  const [bad, setBad] = useState(null);
  const save = (e) => {
    e.preventDefault();
    const n = values.map(parseDecimal);
    if (n.some((v) => v == null || Number.isNaN(v))) return setBad(t("admin.common.badNumber"));
    if (!(n[0] < n[1] && n[1] < n[2])) return setBad(t("admin.stations.order"));
    return onSave(Object.fromEntries(LEVELS.map((k, i) => [k, n[i]])));
  };
  return (
    <Panel title={t("admin.stations.editTitle", { name: station.name })}>
      <form onSubmit={save} noValidate>
        <div className="grid gap-4 min-[600px]:grid-cols-3">
          {LEVELS.map((k, i) => (
            <Field key={k} label={t(`admin.stations.${k}`)} type="decimal" autoFocus={i === 0} value={values[i]}
              onChange={(e) => { setValues((v) => v.with(i, e.target.value)); setBad(null); }} />
          ))}
        </div>
        {bad && <p role="alert" className="mb-0 mt-3 font-semibold text-admin-danger">{bad}</p>}
        <div className="mt-4 flex flex-wrap gap-3">
          <Button type="submit" variant="primary" busy={busy}>{t("admin.stations.save")}</Button>
          <Button onClick={onCancel}>{t("admin.common.cancel")}</Button>
        </div>
      </form>
    </Panel>
  );
}

export default function Stations() {
  const { t } = useTranslation();
  const f = useFormat();
  const explain = useApiError();
  const { data, error, loading, reload } = useLoad(mapApi.getWaterLevelStations);
  const { run: act, busy } = useAction(reload);
  const [group, setGroup] = useState("all");
  const [editing, setEditing] = useState(null);
  const formRef = useRef(null);

  const rows = useMemo(() => data?.filter(GROUPS[group]), [data, group]);
  const station = data?.find((s) => s._id === editing);
  const edit = (id) => { setEditing(id); requestAnimationFrame(() => formRef.current?.scrollIntoView({ block: "nearest" })); };

  const save = async (thresholds) => {
    const ok = await act("save", () => adminApi.updateStation(station._id, { thresholds }), {
      done: () => t("admin.stations.saved", { name: station.name }),
      undo: () => adminApi.updateStation(station._id, { thresholds: station.thresholds, thresholds_edited: Boolean(station.thresholds_edited) }),
    });
    if (ok) setEditing(null);
  };

  return (
    <Page title={t("admin.nav.stations")} description={t("admin.pages.stations")}>
      <StatusFilter label={t("admin.stations.filter")} value={group} onChange={setGroup}
        options={Object.entries(GROUPS).map(([value, test]) => ({ value, label: t(`admin.stations.group.${value}`), count: data?.filter(test).length }))} />
      <div ref={formRef}>
        {station && <ThresholdForm key={station._id} station={station} busy={busy === "save"} onSave={save} onCancel={() => setEditing(null)} />}
      </div>
      <DataTable label={t("admin.nav.stations")} rows={rows} loading={loading} error={error && !data ? explain(error) : undefined} onRetry={reload} pageSize={30} minWidth={820} empty={t("admin.stations.empty")} columns={[
        { key: "name", header: t("admin.stations.station"), render: (s) => (
          <><div className="font-semibold">{s.name}</div>
            <div className="text-[13px] text-admin-muted">{missing(s) ? t("admin.stations.noData") : f.dateTime(s.level_time)}</div></>
        ) },
        { key: "river", header: t("admin.stations.river"), render: (s) => s.river || "–" },
        { key: "level", header: t("admin.stations.level"), align: "right", render: (s) => f.number(s.level, 2) },
        { key: "thresholds", header: t("admin.stations.thresholds"), align: "right", render: (s) => (
          <span className="whitespace-nowrap">{LEVELS.map((k) => f.number(s.thresholds?.[k], 1)).join(" / ")}</span>
        ) },
        { key: "decision", header: t("admin.stations.decision"), align: "right", render: (s) => f.number(s.decision_level, 1) },
        { key: "edit", header: <span className="sr-only">{t("admin.common.actions")}</span>, align: "right", render: (s) => (
          <Button aria-label={t("admin.stations.editAria", { name: s.name })} onClick={() => edit(s._id)}>{t("admin.stations.edit")}</Button>
        ) },
      ]} />
      <p className="m-0 max-w-[84ch] text-[13px] text-admin-muted">{t("admin.stations.note")}</p>
    </Page>
  );
}
