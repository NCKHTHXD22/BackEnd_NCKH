import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import adminApi from "../../api/adminApi";
import { Button, DataTable, Field, Page, Panel, StatusPill, useAction, useApiError, useFeedback, useFormat, useLoad } from "../../components/Admin/ui";
import { matches } from "./search";

const FIELDS = ["name", "email", "phone"];
const labelOf = (u) => u.name || u.email || u._id;

function UserForm({ user, busy, onSave, onDelete, onCancel }) {
  const { t } = useTranslation();
  const [values, setValues] = useState(() => Object.fromEntries(FIELDS.map((k) => [k, user[k] ?? ""])));
  return (
    <Panel title={t("admin.users.editTitle", { name: labelOf(user) })}>
      <form onSubmit={(e) => { e.preventDefault(); onSave(values); }}>
        <div className="grid gap-4 min-[600px]:grid-cols-3">
          {FIELDS.map((k, i) => (
            <Field key={k} label={t(`admin.users.${k}`)} type={{ email: "email", phone: "tel" }[k] ?? "text"} autoFocus={i === 0} autoComplete="off" value={values[k]}
              onChange={(e) => setValues((v) => ({ ...v, [k]: e.target.value }))} />
          ))}
        </div>
        <div className="mt-4 flex flex-wrap gap-3">
          <Button type="submit" variant="primary" busy={busy}>{t("admin.common.save")}</Button>
          <Button onClick={onCancel}>{t("admin.common.cancel")}</Button>
          <Button variant="danger" className="min-[600px]:ml-auto" onClick={onDelete}>{t("admin.users.delete")}</Button>
        </div>
      </form>
    </Panel>
  );
}

export default function Users() {
  const { t } = useTranslation();
  const f = useFormat();
  const explain = useApiError();
  const { confirm } = useFeedback();
  const { data, error, loading, reload } = useLoad(adminApi.getUsers);
  const { run: act, busy } = useAction(reload);
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState(null);
  const formRef = useRef(null);

  const rows = data?.filter((u) => matches(query, u.name, u.email));
  const user = data?.find((u) => u._id === editing);
  const edit = (id) => { setEditing(id); requestAnimationFrame(() => formRef.current?.scrollIntoView({ block: "nearest" })); };

  const save = async (values) => {
    const old = Object.fromEntries(FIELDS.map((k) => [k, user[k] ?? ""]));
    const ok = await act("save", () => adminApi.updateUser(user._id, values), { done: () => t("admin.users.saved", { name: values.name || labelOf(user) }), undo: () => adminApi.updateUser(user._id, old) });
    if (ok) setEditing(null);
  };
  const remove = async () => {
    const name = labelOf(user);
    if (!(await confirm({ title: t("admin.users.deleteTitle", { name }), body: t("admin.users.deleteBody"), confirmLabel: t("admin.users.delete") }))) return;
    if (await act("delete", () => adminApi.deleteUser(user._id), { done: () => t("admin.users.deleted", { name }) })) setEditing(null);
  };
  const setRole = (u, role) => act(u._id, () => adminApi.changeUserRole(u._id, role), { done: () => t("admin.users.roleChanged", { name: labelOf(u) }), undo: () => adminApi.changeUserRole(u._id, u.role) });
  const toggle = (u) => {
    const lock = () => adminApi.banUser(u._id), unlock = () => adminApi.unbanUser(u._id), banned = u.status === "banned";
    return act(u._id, banned ? unlock : lock, { done: () => t(banned ? "admin.users.unlocked" : "admin.users.locked", { name: labelOf(u) }), undo: banned ? lock : unlock });
  };

  return (
    <Page title={t("admin.nav.users")} description={t("admin.pages.users")}>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <Field label={t("admin.users.search")} type="search" className="w-full max-w-[320px]" value={query} placeholder={t("admin.users.searchHint")} onChange={(e) => setQuery(e.target.value)} />
        {data && <span className="text-admin-muted">{t("admin.users.count", { shown: f.number(rows.length), total: f.number(data.length) })}</span>}
      </div>
      <div ref={formRef}>
        {user && <UserForm key={user._id} user={user} busy={busy === "save"} onSave={save} onDelete={remove} onCancel={() => setEditing(null)} />}
      </div>
      <DataTable key={query} label={t("admin.nav.users")} rows={rows} loading={loading} error={error && !data ? explain(error) : undefined} onRetry={reload} empty={t("admin.common.noMatch")} columns={[
        { key: "name", header: t("admin.users.user"), render: (u) => <><div className="font-semibold">{u.name || "–"}</div><div className="text-[13px] text-admin-muted">{u.email}</div></> },
        { key: "role", header: t("admin.users.role"), render: (u) => (
          <select aria-label={t("admin.users.roleAria", { name: labelOf(u) })} value={u.role ?? "user"} disabled={Boolean(busy)} onChange={(e) => setRole(u, e.target.value)}
            className="min-h-[44px] rounded-lg border border-admin-field bg-white px-3 text-sm admin-focus">
            {["user", "admin"].map((r) => <option key={r} value={r}>{t(`admin.users.roles.${r}`)}</option>)}
          </select>
        ) },
        { key: "status", header: t("admin.common.state"), render: (u) => <StatusPill kind={u.status === "banned" ? "bad" : "ok"}>{t(`admin.users.status.${u.status === "banned" ? "banned" : "active"}`)}</StatusPill> },
        { key: "act", header: <span className="sr-only">{t("admin.common.actions")}</span>, align: "right", render: (u) => (
          <span className="inline-flex gap-2">
            <Button aria-label={t("admin.users.editAria", { name: labelOf(u) })} onClick={() => edit(u._id)}>{t("admin.common.edit")}</Button>
            <Button variant={u.status === "banned" ? "secondary" : "danger"} busy={busy === u._id} disabled={Boolean(busy)}
              aria-label={t(u.status === "banned" ? "admin.users.unlockAria" : "admin.users.lockAria", { name: labelOf(u) })} onClick={() => toggle(u)}>
              {t(u.status === "banned" ? "admin.users.unlock" : "admin.users.lock")}
            </Button>
          </span>
        ) },
      ]} />
    </Page>
  );
}
