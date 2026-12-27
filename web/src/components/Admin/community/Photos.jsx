import { useTranslation } from "react-i18next";

/** Ảnh người gửi kèm; bấm để mở ảnh gốc ở thẻ mới. */
export default function Photos({ urls }) {
  const { t } = useTranslation();
  if (!urls?.length) {
    return <div className="flex h-[200px] items-center justify-center rounded-lg bg-admin-bg px-4 text-center text-admin-muted">{t("admin.community.noPhoto")}</div>;
  }
  return (
    <div className={`grid gap-2 ${urls.length > 1 ? "grid-cols-2" : ""}`}>
      {urls.map((url, i) => (
        <a key={url} href={url} target="_blank" rel="noreferrer" className="block rounded-lg admin-focus">
          <img src={url} alt={t("admin.community.photoAlt", { index: i + 1, total: urls.length })} loading="lazy"
            className={`w-full rounded-lg bg-admin-bg object-cover ${urls.length > 1 ? "h-[96px]" : "h-[200px]"}`} />
        </a>
      ))}
    </div>
  );
}
