import { useState } from "react";
import { useTranslation } from "react-i18next";
import axiosClient from "../../api/axiosClient";
import AuthCard, { AuthMessage } from "../../components/Admin/shell/AuthCard";
import { Button, Field } from "../../components/Admin/ui";

const MIN_PASSWORD = 6; // khớp với POST /api/admin/auth/register
const ERROR_KEY = { 400: "invalid", 429: "tooMany" };

export default function AdminRegister() {
  const { t } = useTranslation();
  const [form, setForm] = useState({ fullname: "", email: "", username: "", password: "", confirm: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [mismatch, setMismatch] = useState(false);
  const [done, setDone] = useState(false);
  const set = (key) => (e) => { setMismatch(false); setForm((f) => ({ ...f, [key]: e.target.value })); };

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    const { confirm, ...body } = form;
    if (body.password !== confirm) { setMismatch(true); return; }
    setBusy(true);
    try {
      await axiosClient.post("/admin/auth/register", body);
      setDone(true);
    } catch (err) {
      setError(ERROR_KEY[err.response?.status] || "failed");
    } finally {
      setBusy(false);
    }
  };

  if (done) {
    return (
      <AuthCard title={t("admin.auth.registerTitle")}>
        <AuthMessage>{t("admin.auth.registered")}</AuthMessage>
        <Button variant="primary" to="/admin/login">{t("admin.auth.backToLogin")}</Button>
      </AuthCard>
    );
  }

  return (
    <AuthCard title={t("admin.auth.registerTitle")} onSubmit={submit}>
      <Field label={t("admin.auth.fullname")} autoComplete="name" required value={form.fullname} onChange={set("fullname")} />
      <Field label={t("admin.auth.email")} type="email" autoComplete="email" required value={form.email} onChange={set("email")} />
      <Field label={t("admin.auth.username")} autoComplete="username" required value={form.username} onChange={set("username")} />
      <Field label={t("admin.auth.password")} type="password" autoComplete="new-password" required minLength={MIN_PASSWORD}
        hint={t("admin.auth.passwordHint", { min: MIN_PASSWORD })} value={form.password} onChange={set("password")} />
      <Field label={t("admin.auth.confirm")} type="password" autoComplete="new-password" required
        error={mismatch ? t("admin.auth.mismatch") : undefined} value={form.confirm} onChange={set("confirm")} />
      {error && <AuthMessage kind="error">{t(`admin.auth.registerError.${error}`)}</AuthMessage>}
      <Button type="submit" variant="primary" busy={busy}>{busy ? t("admin.common.sending") : t("admin.auth.register")}</Button>
      <Button variant="link" to="/admin/login">{t("admin.auth.toLogin")}</Button>
    </AuthCard>
  );
}
