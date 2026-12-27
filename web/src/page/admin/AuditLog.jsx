import { useCallback, useState } from "react";
import { useTranslation } from "react-i18next";
import adminApi from "../../api/adminApi";
import { DataTable, Page, StatusFilter, useApiError, useFormat, useLakes, useLoad } from "../../components/Admin/ui";

const PAGE = 30;
const GROUPS = {
  all: undefined,
  model: "hec_run,hec_device",
  observation: "station,lake,job",
  community: "post,help,notification",
  accounts: "user,admin",
};
// Các trường có ích khi đọc nhật ký; phần còn lại vẫn nằm trong CSDL
const FIELDS = [
  "MNC", "MNDBT", "MNGC", "total_volume", "capacity_mw", "max_turbine_flow", "level1", "level2", "level3", "decision_level",
  "name", "email", "phone", "role", "description", "floodLevel", "floodTime", "areaType", "fromAddress", "toAddress",
];

export default function AuditLog() {
  const { t, i18n } = useTranslation();
  const f = useFormat();
  const explain = useApiError();
  const { lakeName } = useLakes();
  const [group, setGroup] = useState("all");
  const [page, setPage] = useState(1);
  const { data, error, loading, reload } = useLoad(useCallback(
    () => adminApi.audit({ target_type: GROUPS[group], page, limit: PAGE }), [group, page],
  ));

  const text = (v) => (v == null || v === "" ? "–" : typeof v === "number" ? f.number(v, Number.isInteger(v) ? 0 : 2) : String(v));
  const changes = ({ action, before, after }) => {
    if (!/\.update$|\.role$/.test(action)) return "";
    const a = { ...before, ...before?.thresholds }, b = { ...after, ...after?.thresholds };
    return FIELDS.filter((k) => k in b && a[k] !== b[k]).map((k) => `${t(`admin.audit.field.${k}`)} ${text(a[k])} → ${text(b[k])}`).join("; ");
  };
  const describe = (row) => {
    const { action, target_type, target_id, after, before } = row;
    const name = target_type === "job" ? t(`admin.sources.job.${target_id}.name`) : target_type === "lake" && target_id ? lakeName(target_id) : row.target_label || "–";
    const key = action === "hec.approve" && after?.is_active ? "hec.approve_use" : action;
    const known = i18n.exists(`admin.audit.action.${key}`) ? key : "other";
    const reason = after?.review_status === "rejected" ? after.review_note : after?.status === "rejected" ? after.rejectReason : null;
    return [
      t(`admin.audit.action.${known}`, { name, lake: lakeName(after?.lake_id ?? before?.lake_id) }),
      changes(row),
      reason && t("admin.audit.reason", { reason }),
    ].filter(Boolean).join(" ");
  };

  return (
    <Page title={t("admin.nav.audit")} description={t("admin.pages.audit")}>
      <StatusFilter label={t("admin.audit.filter")} value={group} onChange={(next) => { setGroup(next); setPage(1); }}
        options={Object.keys(GROUPS).map((value) => ({ value, label: t(`admin.audit.group.${value}`) }))} />
      <DataTable label={t("admin.nav.audit")} rows={data?.items} total={data?.total ?? 0} page={page} pageSize={PAGE} onPageChange={setPage}
        loading={loading} error={error && explain(error)} onRetry={reload} empty={t("admin.audit.empty")} columns={[
          { key: "at", header: t("admin.common.time"), render: (r) => <span className="whitespace-nowrap">{f.dateTime(r.at)}</span> },
          { key: "admin_name", header: t("admin.audit.who"), render: (r) => r.admin_name || "–" },
          { key: "part", header: t("admin.audit.part"), render: (r) => <span className="whitespace-nowrap">{t(`admin.audit.type.${r.target_type}`, { defaultValue: t("admin.audit.type.other") })}</span> },
          { key: "what", header: t("admin.audit.what"), render: describe },
        ]} />
    </Page>
  );
}
