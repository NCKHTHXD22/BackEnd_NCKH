import { useTranslation } from "react-i18next";
import adminApi from "../../api/adminApi";
import { Button, DataTable, Page, Panel, StatusPill, useAction, useApiError, useFormat, useLoad } from "../../components/Admin/ui";

const KIND = { approved: "ok", pending: "wait", revoked: "bad" };

function Quota({ label, value, max }) {
  const f = useFormat();
  const text = `${f.number(value)} / ${f.number(max)}`;
  return (
    <div className="min-w-[240px] flex-1">
      <div className="mb-1.5 flex flex-wrap justify-between gap-2"><span>{label}</span><span className="font-semibold tabular-nums">{text}</span></div>
      <div role="meter" aria-label={label} aria-valuenow={value} aria-valuemin={0} aria-valuemax={max} aria-valuetext={text} className="h-2.5 rounded-full bg-admin-off-bg">
        <div className="h-full rounded-full bg-admin-primary" style={{ width: value ? `max(4px, ${Math.min(100, (value / max) * 100)}%)` : 0 }} />
      </div>
    </div>
  );
}

export default function HecDevices() {
  const { t } = useTranslation();
  const f = useFormat();
  const explain = useApiError();
  const { data, error, loading, reload } = useLoad(adminApi.hecDevices);
  const { run: act, busy } = useAction(reload);

  // Hạn mức tính riêng cho từng máy nên thanh đo lấy máy đang gửi nhiều nhất
  const top = data?.items.reduce((a, b) => (b.used_values > (a?.used_values ?? -1) ? b : a), null);
  const change = (d, status) => {
    const approve = () => adminApi.approveDevice(d._id), revoke = () => adminApi.revokeDevice(d._id);
    return act(d._id, status === "approved" ? approve : revoke, {
      done: () => t(status === "approved" ? "admin.devices.approved" : "admin.devices.revoked", { name: d.machine_name }),
      // Máy đang chờ duyệt không quay lại "chờ" được: hoàn tác là về trạng thái chưa được gửi
      undo: status === "approved" ? revoke : approve,
    });
  };

  return (
    <Page title={t("admin.nav.hecDevices")} description={t("admin.pages.hecDevices")}>
      {top && (
        <Panel title={t("admin.devices.quotaTitle", { hours: data.quota.hours })}>
          <div className="flex flex-wrap gap-x-10 gap-y-4">
            <Quota label={t("admin.devices.values")} value={top.used_values} max={data.quota.values} />
            <Quota label={t("admin.devices.runs")} value={top.used_runs} max={data.quota.runs} />
          </div>
          <p className="mb-0 mt-3 text-[13px] text-admin-muted">{t("admin.devices.quotaNote", { name: top.machine_name })}</p>
        </Panel>
      )}
      <DataTable label={t("admin.nav.hecDevices")} rows={data?.items.map((d) => ({ ...d, key: d._id ?? d.machine_name }))} rowKey="key" loading={loading} minWidth={860}
        error={error && explain(error)} onRetry={reload} empty={t("admin.devices.empty")} columns={[
          { key: "name", header: t("admin.devices.machine"), render: (d) => (
            <><div className="font-semibold">{d.machine_name}</div>
              <div className="text-[13px] text-admin-muted">{d.manual ? t("admin.devices.manual") : [d.os_version, d.app_version && `hec_push ${d.app_version}`].filter(Boolean).join(", ")}</div></>
          ) },
          { key: "status", header: t("admin.common.state"), render: (d) => <StatusPill kind={KIND[d.status]}>{t(`admin.devices.status.${d.status}`)}</StatusPill> },
          { key: "ip", header: t("admin.devices.ip"), render: (d) => d.ip?.replace(/^::ffff:/, "") ?? "–" },
          { key: "seen", header: t("admin.devices.lastSeen"), render: (d) => f.dateTime(d.last_seen_at ?? d.last_run_at) },
          { key: "sent", header: t("admin.devices.sent"), align: "right", render: (d) => f.number(d.total_runs) },
          { key: "act", header: <span className="sr-only">{t("admin.common.actions")}</span>, align: "right", render: (d) => !d.manual && (
            d.status === "approved"
              ? <Button variant="danger" busy={busy === d._id} disabled={Boolean(busy)} aria-label={t("admin.devices.revokeAria", { name: d.machine_name })} onClick={() => change(d, "revoked")}>{t("admin.devices.revoke")}</Button>
              : <Button busy={busy === d._id} disabled={Boolean(busy)} aria-label={t("admin.devices.approveAria", { name: d.machine_name })} onClick={() => change(d, "approved")}>{t(d.status === "revoked" ? "admin.devices.unlock" : "admin.devices.approve")}</Button>
          ) },
        ]} />
      <p className="m-0 max-w-[84ch] text-[13px] text-admin-muted">{t("admin.devices.note")}</p>
    </Page>
  );
}
