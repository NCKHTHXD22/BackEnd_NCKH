import { useState } from "react";
import { useTranslation } from "react-i18next";
import Button from "./Button";
import { Empty, ErrorState, Loading } from "./States";

/**
 * Bảng có phân trang, cuộn ngang trong khung riêng.
 * columns: [{ key, header, align?: "right", render?: (row) => node }]
 * Phân trang ở máy chủ: truyền total, page (từ 1), onPageChange. Không truyền thì tự chia rows theo pageSize.
 */
export default function DataTable({
  label, columns, rows, rowKey = "_id", pageSize = 20, minWidth = 760,
  total, page, onPageChange, loading = false, error, onRetry, empty,
}) {
  const { t } = useTranslation();
  const [localPage, setLocalPage] = useState(1);

  if (error) return <ErrorState message={error} onRetry={onRetry} />;
  if (loading && !rows?.length) return <Loading />;
  if (!rows?.length) return <Empty>{empty}</Empty>;

  const remote = total != null;
  const count = remote ? total : rows.length;
  const pages = Math.max(1, Math.ceil(count / pageSize));
  const current = Math.min(remote ? page : localPage, pages);
  const from = (current - 1) * pageSize;
  const visible = remote ? rows : rows.slice(from, from + pageSize);
  const goTo = remote ? onPageChange : setLocalPage;

  return (
    <div className="flex flex-col gap-3">
      <div role="region" aria-label={label} tabIndex={0} aria-busy={loading || undefined}
        className="overflow-x-auto rounded-[10px] border border-admin-line bg-white admin-focus">
        <table className="w-full border-separate border-spacing-0 text-sm" style={{ minWidth }}>
          <thead>
            <tr>
              {columns.map((c) => (
                <th key={c.key} scope="col"
                  className={`whitespace-nowrap border-b border-admin-line px-3.5 py-2.5 text-[13px] font-semibold text-admin-muted ${c.align === "right" ? "text-right" : "text-left"}`}>
                  {c.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {visible.map((row) => (
              <tr key={row[rowKey]} className="[&:last-child>td]:border-b-0">
                {columns.map((c) => (
                  <td key={c.key}
                    className={`border-b border-admin-line-soft px-3.5 py-3 align-middle ${c.align === "right" ? "text-right tabular-nums" : "text-left"}`}>
                    {c.render ? c.render(row) : row[c.key]}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {pages > 1 && (
        <nav aria-label={t("admin.common.pagination")} className="flex flex-wrap items-center justify-between gap-3">
          <span className="text-[13px] text-admin-muted">
            {t("admin.common.range", { from: from + 1, to: from + visible.length, total: count })}
          </span>
          <div className="flex gap-2">
            <Button disabled={current <= 1} onClick={() => goTo(current - 1)}>{t("admin.common.prev")}</Button>
            <Button disabled={current >= pages} onClick={() => goTo(current + 1)}>{t("admin.common.next")}</Button>
          </div>
        </nav>
      )}
    </div>
  );
}
