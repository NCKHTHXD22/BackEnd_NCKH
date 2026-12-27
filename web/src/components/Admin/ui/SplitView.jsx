import { useRef } from "react";
import { useTranslation } from "react-i18next";
import Button from "./Button";
import { Empty, ErrorState, Loading } from "./States";

/**
 * Danh sách bên trái, chi tiết bên phải; màn hình hẹp thì xếp dọc và chọn xong sẽ cuộn tới phần chi tiết.
 * render(item) trả nội dung một dòng; detail là phần bên phải.
 */
export default function SplitView({ label, items, selectedId, onSelect, render, detail, page, pageSize, total, onPageChange, loading, error, onRetry, empty }) {
  const { t } = useTranslation();
  const detailRef = useRef(null);
  const pages = Math.max(1, Math.ceil(total / pageSize));

  const pick = (id) => {
    onSelect(id);
    if (window.matchMedia("(max-width: 899px)").matches) requestAnimationFrame(() => detailRef.current?.scrollIntoView({ block: "start" }));
  };

  if (error) return <ErrorState message={error} onRetry={onRetry} />;
  if (!items) return <Loading />;
  return (
    <div className="flex flex-col items-stretch gap-5 min-[900px]:flex-row min-[900px]:items-start">
      <section aria-label={label} aria-busy={loading || undefined} className="flex w-full shrink-0 flex-col gap-2 min-[900px]:w-[300px] min-[1200px]:w-[350px]">
        {items.map((item) => {
          const on = item._id === selectedId;
          return (
            <button key={item._id} type="button" aria-pressed={on} onClick={() => pick(item._id)}
              className={`flex flex-col gap-1.5 rounded-[10px] border px-4 py-3.5 text-left admin-focus ${
                on ? "border-admin-primary bg-admin-selected" : "border-admin-line bg-white hover:bg-admin-bg"}`}>
              {render(item)}
            </button>
          );
        })}
        {!items.length && <Empty>{empty}</Empty>}
        {pages > 1 && (
          <nav aria-label={t("admin.common.pagination")} className="flex items-center justify-between gap-2 pt-1">
            <Button disabled={page <= 1} onClick={() => onPageChange(page - 1)}>{t("admin.common.prev")}</Button>
            <span className="text-[13px] text-admin-muted">{page} / {pages}</span>
            <Button disabled={page >= pages} onClick={() => onPageChange(page + 1)}>{t("admin.common.next")}</Button>
          </nav>
        )}
      </section>
      <div ref={detailRef} className="min-w-0 flex-1 scroll-mt-4">{detail}</div>
    </div>
  );
}
