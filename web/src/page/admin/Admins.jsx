import { useState } from "react";
import { useTranslation } from "react-i18next";
import adminApi from "../../api/adminApi";
import { getAdminId } from "../../services/auth";
import { Button, DataTable, Field, Page, Panel, StatusPill, useAction, useApiError, useFeedback, useLoad } from "../../components/Admin/ui";

const EMPTY = { username: "", email: "", password: "" };
const MIN_PASSWORD = 6;

export default function Admins() {
  const { t } = useTranslation();
  const explain = useApiError();
  const { confirm } = useFeedback();
  const { data, error, loading, reload } = useLoad(adminApi.listAdmins);
  const { run: act, busy } = useAction(reload);
  const [form, setForm] = useState(EMPTY);
  const me = getAdminId();

  const add = async (e) => {
    e.preventDefault();
    const username = form.username.trim();
    if (await act("add", () => adminApi.createAdmin({ ...form, username, email: form.email.trim() }), { done: () => t("admin.admins.added", { name: username }) })) setForm(EMPTY);
  };
  const approve = (a) => act(a._id, () => adminApi.approveAdmin(a._id), { done: () => t("admin.admins.approved", { name: a.username }), undo: () => adminApi.reopenAdmin(a._id) });
  const remove = async (a) => {
    const ok = await confirm({ title: t("admin.admins.deleteTitle", { name: a.username }), body: t("admin.admins.deleteBody"), confirmLabel: t("admin.common.delete") });
    if (ok) act(a._id, () => adminApi.deleteAdmin(a._id), { done: () => t("admin.admins.deleted", { name: a.username }) });
  };
  const field = (key, props) => <Field label={t(`admin.admins.${key}`)} required value={form[key]} onChange={(e) => setForm((s) => ({ ...s, [key]: e.target.value }))} {...props} />;

  return (
    <Page title={t("admin.nav.admins")} description={t("admin.pages.admins")}>
      <div className="flex flex-col gap-5 min-[1100px]:flex-row min-[1100px]:items-start">
        <div className="min-w-0 flex-1">
          <DataTable label={t("admin.nav.admins")} minWidth={560} rows={data && [...data].sort((a, b) => (b.status === "pending") - (a.status === "pending"))} loading={loading}
            error={error && !data ? explain(error) : undefined} onRetry={reload} columns={[
              { key: "name", header: t("admin.admins.account"), render: (a) => <><div className="font-semibold">{a.username}</div><div className="text-[13px] text-admin-muted">{[a.name, a.email].filter(Boolean).join(", ")}</div></> },
              { key: "status", header: t("admin.common.state"), render: (a) => <StatusPill kind={a.status === "pending" ? "wait" : "ok"}>{t(`admin.admins.status.${a.status === "pending" ? "pending" : "active"}`)}</StatusPill> },
              { key: "act", header: <span className="sr-only">{t("admin.common.actions")}</span>, align: "right", render: (a) => (a._id === me
                ? <span className="text-admin-muted">{t("admin.admins.you")}</span>
                : (
                  <span className="inline-flex gap-2">
                    {a.status === "pending" && <Button busy={busy === a._id} disabled={Boolean(busy)} aria-label={t("admin.admins.approveAria", { name: a.username })} onClick={() => approve(a)}>{t("admin.common.approve")}</Button>}
                    <Button variant="danger" disabled={Boolean(busy)} aria-label={t("admin.admins.deleteAria", { name: a.username })} onClick={() => remove(a)}>{t("admin.common.delete")}</Button>
                  </span>
                )) },
            ]} />
        </div>
        <Panel title={t("admin.admins.addTitle")} className="min-[1100px]:w-[340px]">
          <form onSubmit={add} className="flex flex-col gap-4">
            {field("username", { autoComplete: "off" })}
            {field("email", { type: "email", autoComplete: "off" })}
            {field("password", { type: "password", autoComplete: "new-password", minLength: MIN_PASSWORD, hint: t("admin.auth.passwordHint", { min: MIN_PASSWORD }) })}
            <Button type="submit" variant="primary" busy={busy === "add"}>{t("admin.admins.add")}</Button>
          </form>
        </Panel>
      </div>
    </Page>
  );
}
