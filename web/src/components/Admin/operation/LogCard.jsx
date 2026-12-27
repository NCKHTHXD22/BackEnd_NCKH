import { useTranslation } from "react-i18next";
import adminApi from "../../../api/adminApi";
import mapApi from "../../../api/mapApi";
import { Button, DataTable, Panel, StatusPill, useAction, useFormat } from "../ui";
import { levelKey, levelKind } from "./level";

export default function LogCard({ op, lakeId, lakeName }) {
  const { t } = useTranslation();
  const f = useFormat();
  const { run: act, busy } = useAction();

  const check = () => act("check", async () => {
    await adminApi.checkAlerts();
    const [alerts, logs] = await Promise.all([mapApi.getReservoirAlerts(), mapApi.getOperationLogs(lakeId, 30)]);
    op.setReservoirAlerts(alerts);
    op.setOpLogs(logs);
    return alerts.find((a) => String(a.lake_id) === String(lakeId));
  }, { done: (alert) => t("admin.operation.checked", { lake: lakeName, state: t(`admin.operation.state.${levelKey(alert?.alert_level ?? "normal")}`).toLowerCase() }) });

  const metric = (key, digits) => ({ key, header: t(`admin.operation.log.${key}`), align: "right", render: (r) => f.number(r[key], digits) });
  return (
    <Panel title={t("admin.operation.logTitle")} actions={<Button busy={busy === "check"} onClick={check}>{t(busy ? "admin.operation.checking" : "admin.operation.check")}</Button>}>
      <DataTable label={t("admin.operation.logTitle")} rows={op.opLogs} pageSize={10} minWidth={980} empty={t("admin.operation.noLog")} columns={[
        { key: "at", header: t("admin.common.time"), render: (r) => <span className="whitespace-nowrap">{f.dateTime(r.logged_at)}</span> },
        metric("htl", 2), metric("q_in", 1), metric("q_out", 1), metric("q_recommended", 1), metric("power_mw", 1), metric("htl_forecast_max", 2),
        { key: "level", header: t("admin.operation.log.level"), render: (r) => (
          <><StatusPill kind={levelKind(r.alert_level)}>{t(`admin.operation.state.${levelKey(r.alert_level)}`)}</StatusPill>
            {r.reason && <div className="mt-1 text-[13px] text-admin-muted">{r.reason}</div>}</>
        ) },
      ]} />
    </Panel>
  );
}
