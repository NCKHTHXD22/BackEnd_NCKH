import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import adminApi from "../../api/adminApi";
import AuthCard, { AuthMessage } from "../../components/Admin/shell/AuthCard";
import { Button, Field } from "../../components/Admin/ui";
import { setAdminToken } from "../../services/auth";

const ERROR_KEY = { 401: "wrong", 403: "pending", 429: "tooMany" };

export default function AdminLogin() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const expired = useLocation().state?.expired;
  const [form, setForm] = useState({ username: "", password: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const { token } = await adminApi.login(form);
      setAdminToken(token);
      navigate("/admin/dashboard", { replace: true });
    } catch (err) {
      setError(ERROR_KEY[err.response?.status] || "failed");
      setBusy(false);
    }
  };

  return (
    <AuthCard title={t("admin.auth.loginTitle")} onSubmit={submit}>
      <Field label={t("admin.auth.username")} autoComplete="username" required value={form.username} onChange={set("username")} />
      <Field label={t("admin.auth.password")} type="password" autoComplete="current-password" required value={form.password} onChange={set("password")} />
      {error && <AuthMessage kind="error">{t(`admin.auth.loginError.${error}`)}</AuthMessage>}
      {!error && expired && <AuthMessage>{t("admin.auth.expired")}</AuthMessage>}
      <Button type="submit" variant="primary" busy={busy}>{busy ? t("admin.common.sending") : t("admin.auth.login")}</Button>
      <Button variant="link" to="/admin/register">{t("admin.auth.toRegister")}</Button>
    </AuthCard>
  );
}
