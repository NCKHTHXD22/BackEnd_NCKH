import { useEffect } from "react";
import { useTranslation } from "react-i18next";

const FONT = "https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@400;500;600;700&display=swap";

/** Nền chung của khu quản trị: phông, màu chữ. Phông chỉ nạp ở /admin nên trang công khai không đổi. */
export default function AdminFrame({ className = "", children }) {
  const { i18n } = useTranslation();
  useEffect(() => {
    const previous = document.documentElement.lang;
    document.documentElement.lang = i18n.language;
    return () => { document.documentElement.lang = previous; };
  }, [i18n.language]);
  return (
    <div className={`font-admin text-sm leading-normal text-admin-ink ${className}`}>
      <link rel="stylesheet" href={FONT} />
      {children}
    </div>
  );
}
