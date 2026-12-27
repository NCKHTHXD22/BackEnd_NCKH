import { useTranslation } from "react-i18next";
import logo from "../../../assets/images/Logo_V1_transparent.png";
import AdminFrame from "./AdminFrame";

/** Khung dùng chung cho đăng nhập và đăng ký. */
export default function AuthCard({ title, onSubmit, children }) {
  const { t } = useTranslation();
  return (
    <AdminFrame className="flex min-h-screen items-center justify-center bg-admin-side px-5 py-10">
      <form onSubmit={onSubmit} className="flex w-full max-w-[400px] flex-col gap-[18px] rounded-[10px] bg-white p-6 min-[480px]:p-8">
        <div className="flex items-center gap-3.5">
          <img src={logo} alt="" className="h-[52px] w-[52px] object-contain" />
          <div>
            <h1 className="m-0 text-xl font-bold leading-tight">{title}</h1>
            <div className="text-[13px] text-admin-muted">{t("admin.brand.subtitle")}</div>
          </div>
        </div>
        {children}
      </form>
    </AdminFrame>
  );
}

export function AuthMessage({ kind = "info", children }) {
  const error = kind === "error";
  return (
    <div role={error ? "alert" : "status"}
      className={`rounded-lg px-3.5 py-2.5 ${error ? "bg-admin-bad-bg text-admin-bad" : "bg-admin-using-bg text-admin-using"}`}>
      {children}
    </div>
  );
}
