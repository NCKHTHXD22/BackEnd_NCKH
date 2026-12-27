import { useTranslation } from "react-i18next";
import Button from "./Button";

const BOX = "rounded-[10px] border border-admin-line bg-white px-5 py-7 text-center text-admin-muted";

export function Loading() {
  const { t } = useTranslation();
  return <div role="status" className={BOX}>{t("admin.common.loading")}</div>;
}

export function Empty({ children }) {
  const { t } = useTranslation();
  return <div className={BOX}>{children || t("admin.common.empty")}</div>;
}

export function ErrorState({ message, onRetry }) {
  const { t } = useTranslation();
  return (
    <div role="alert" className={`${BOX} flex flex-col items-center gap-3`}>
      <span className="font-semibold text-admin-danger">{message || t("admin.common.loadError")}</span>
      {onRetry && <Button onClick={onRetry}>{t("admin.common.retry")}</Button>}
    </div>
  );
}
