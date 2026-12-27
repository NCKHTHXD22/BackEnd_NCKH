import { useCallback } from "react";
import { useTranslation } from "react-i18next";

/** Đổi lỗi axios thành câu cho người dùng. Máy chủ trả câu tiếng Việt nên tiếng Anh chỉ dùng câu theo mã lỗi. */
export default function useApiError() {
  const { t, i18n } = useTranslation();
  return useCallback((error) => {
    const status = error?.response?.status;
    const message = error?.response?.data?.error;
    if (i18n.language === "vi" && typeof message === "string" && status < 500) return message;
    if (status === 409) return t("admin.common.conflict");
    if (status === 400) return t("admin.common.invalid");
    if (status === 404) return t("admin.common.notFound");
    return t(error?.config?.method === "get" ? "admin.common.loadError" : "admin.common.saveError");
  }, [t, i18n.language]);
}
